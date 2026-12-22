import { afterEach, describe, expect, it } from 'vitest';
import { io as ioClient, type Socket } from 'socket.io-client';
import {
  APP_VERSION,
  GOAL_CELEBRATION_SECONDS,
  KICKOFF_COUNTDOWN_SECONDS,
  KICKOFF_LOCK_TIMEOUT_SECONDS,
  PHYSICS,
  RATE_LIMITS,
  TICK_RATE,
  type AckResponse,
  type ClientToServerEvents,
  type CosmeticId,
  type EmoteType,
  type FieldConfig,
  type MatchEndSummary,
  type MatchSnapshot,
  type RematchVoteState,
  type RoomState,
  type RoomSummary,
  type RoomTeams,
  type ServerToClientEvents,
} from '@breakball/shared';
import { createBreakballServer, type BreakballServerInstance } from '../server.js';

type TestClient = Socket<ServerToClientEvents, ClientToServerEvents>;

function connectClient(port: number): Promise<TestClient> {
  return new Promise((resolve, reject) => {
    const client: TestClient = ioClient(`http://127.0.0.1:${port}`, {
      transports: ['websocket'],
      forceNew: true,
    });
    client.once('connect', () => resolve(client));
    client.once('connect_error', reject);
  });
}

describe('Breakball Express + Socket.IO integration', () => {
  let server: BreakballServerInstance | null = null;
  const clients: TestClient[] = [];

  afterEach(async () => {
    for (const c of clients) {
      c.disconnect();
    }
    clients.length = 0;
    if (server) {
      await server.close();
      server = null;
    }
  });

  it('exposes /health and /api/rooms with breakball metadata and runs full live multiplayer flow', async () => {
    server = createBreakballServer({ port: 0, corsOrigin: true });
    const port = await server.start(0);

    // 1. Health endpoint check
    const healthRes = await fetch(`http://127.0.0.1:${port}/health`);
    expect(healthRes.status).toBe(200);
    const healthJson = (await healthRes.json()) as {
      service: string;
      version: string;
      status: string;
    };
    expect(healthJson.service).toBe('breakball');
    expect(healthJson.version).toBe('v0.9.8');
    expect(healthJson.version).toBe(APP_VERSION);
    expect(healthJson.status).toBe('ok');

    // 2. Connect two Socket.IO clients
    const hostClient = await connectClient(port);
    const guestClient = await connectClient(port);
    clients.push(hostClient, guestClient);

    // 3. Ping measurement
    const pingAck = await new Promise<{ clientTime: number; serverTime: number }>((resolve) => {
      hostClient.emit('ping:measure', { clientTime: 12345 }, resolve);
    });
    expect(pingAck.clientTime).toBe(12345);
    expect(pingAck.serverTime).toBeGreaterThan(0);

    // 4. Create password-protected 1v1 room
    const createRes = await new Promise<AckResponse<{ room: RoomState; playerId: string }>>(
      (resolve) => {
        hostClient.emit(
          'room:create',
          {
            nickname: 'Kaptan',
            name: 'Final Arenasi',
            format: '1v1',
            password: 'mac2026',
          },
          resolve
        );
      }
    );
    expect(createRes.ok).toBe(true);
    if (!createRes.ok) return;
    const roomCode = createRes.data.room.code;

    // 5. REST /api/rooms/:code preview never exposes password
    const previewRes = await fetch(`http://127.0.0.1:${port}/api/rooms/${roomCode}`);
    expect(previewRes.status).toBe(200);
    const previewBody = await previewRes.text();
    expect(previewBody).not.toContain('mac2026');
    const previewJson = JSON.parse(previewBody) as { room: RoomSummary };
    expect(previewJson.room.hasPassword).toBe(true);
    expect(previewJson.room.code).toBe(roomCode);

    // 6. Guest joins with wrong password -> fails; then valid password -> succeeds
    const wrongJoin = await new Promise<AckResponse<{ room: RoomState; playerId: string }>>(
      (resolve) => {
        guestClient.emit('room:join', { nickname: 'Rakip', code: roomCode, password: 'nope' }, resolve);
      }
    );
    expect(wrongJoin.ok).toBe(false);

    const goodJoin = await new Promise<AckResponse<{ room: RoomState; playerId: string }>>(
      (resolve) => {
        guestClient.emit(
          'room:join',
          { nickname: 'Rakip', code: roomCode, password: 'mac2026' },
          resolve
        );
      }
    );
    expect(goodJoin.ok).toBe(true);

    // 7. Start match and receive live 60Hz snapshots
    const snapshotPromise = new Promise<MatchSnapshot>((resolve) => {
      guestClient.once('match:snapshot', resolve);
    });

    const startRes = await new Promise<AckResponse<{ ok: true }>>((resolve) => {
      hostClient.emit('match:start', resolve);
    });
    expect(startRes.ok).toBe(true);

    const firstSnapshot = await snapshotPromise;
    expect(firstSnapshot.tick).toBeGreaterThanOrEqual(1);
    expect(firstSnapshot.players).toHaveLength(2);

    // 8. Host disconnects -> guest becomes host; guest disconnects -> room deleted
    const hostTransferPromise = new Promise<RoomState>((resolve) => {
      guestClient.on('room:state', (state) => {
        if (state.hostId === guestClient.id) {
          resolve(state);
        }
      });
    });

    hostClient.disconnect();
    const transferredState = await hostTransferPromise;
    expect(transferredState.hostId).toBe(guestClient.id);

    guestClient.disconnect();

    // Wait briefly for disconnect cleanup on server
    await new Promise((r) => setTimeout(r, 100));
    expect(server.roomManager.getRoomCount()).toBe(0);
  });

  it('throttles rapid alternating ping:report events so room:state broadcasts are not spammed', async () => {
    server = createBreakballServer({ port: 0, corsOrigin: true, enableGameLoop: false });
    const port = await server.start(0);

    const hostClient = await connectClient(port);
    const guestClient = await connectClient(port);
    clients.push(hostClient, guestClient);

    const createRes = await new Promise<AckResponse<{ room: RoomState; playerId: string }>>(
      (resolve) => {
        hostClient.emit(
          'room:create',
          { nickname: 'HostPing', name: 'Ping Test Room', format: '1v1' },
          resolve
        );
      }
    );
    expect(createRes.ok).toBe(true);
    if (!createRes.ok) return;
    const roomCode = createRes.data.room.code;

    const joinRes = await new Promise<AckResponse<{ room: RoomState; playerId: string }>>(
      (resolve) => {
        guestClient.emit('room:join', { nickname: 'GuestPing', code: roomCode }, resolve);
      }
    );
    expect(joinRes.ok).toBe(true);

    // Let join-triggered room:state settle before counting ping-triggered broadcasts
    await new Promise((r) => setTimeout(r, 50));

    const receivedStates: RoomState[] = [];
    guestClient.on('room:state', (state) => {
      receivedStates.push(state);
    });

    // Spam 100 rapid alternating ping:report events from host
    for (let i = 0; i < 100; i++) {
      hostClient.emit('ping:report', { pingMs: i % 2 === 0 ? 25 : 40 });
    }

    await new Promise((r) => setTimeout(r, 150));

    // Only the first report should be accepted and broadcast within the throttle window
    expect(receivedStates).toHaveLength(1);
    const hostAfterBurst = receivedStates[0].players.find((p) => p.id === hostClient.id);
    expect(hostAfterBurst?.ping).toBe(25);

    // After the throttle window elapses, a new ping report should be accepted and broadcast
    await new Promise((r) => setTimeout(r, RATE_LIMITS.pingReportMinIntervalMs));
    const nextStatePromise = new Promise<RoomState>((resolve) => {
      guestClient.once('room:state', resolve);
    });
    hostClient.emit('ping:report', { pingMs: 55 });

    const updatedState = await nextStatePromise;
    const hostAfterWindow = updatedState.players.find((p) => p.id === hostClient.id);
    expect(hostAfterWindow?.ping).toBe(55);
  });

  it('disables Socket.IO compression and streams 30Hz snapshots over live 60Hz simulation', async () => {
    server = createBreakballServer({ port: 0, corsOrigin: true, enableGameLoop: true });
    const port = await server.start(0);

    // Verify Socket.IO engine compression is explicitly disabled for low latency
    const engineOpts = server.io.engine.opts as {
      perMessageDeflate?: unknown;
      httpCompression?: unknown;
    };
    expect(engineOpts.perMessageDeflate).toBe(false);
    expect(engineOpts.httpCompression).toBe(false);

    const hostClient = await connectClient(port);
    const guestClient = await connectClient(port);
    clients.push(hostClient, guestClient);

    const createRes = await new Promise<AckResponse<{ room: RoomState; playerId: string }>>(
      (resolve) => {
        hostClient.emit(
          'room:create',
          { nickname: 'HostHz', name: 'Rate Test Room', format: '1v1' },
          resolve
        );
      }
    );
    expect(createRes.ok).toBe(true);
    if (!createRes.ok) return;
    const roomCode = createRes.data.room.code;

    const joinRes = await new Promise<AckResponse<{ room: RoomState; playerId: string }>>(
      (resolve) => {
        guestClient.emit('room:join', { nickname: 'GuestHz', code: roomCode }, resolve);
      }
    );
    expect(joinRes.ok).toBe(true);

    const snapshots: MatchSnapshot[] = [];
    guestClient.on('match:snapshot', (snap) => {
      snapshots.push(snap);
    });

    const startRes = await new Promise<AckResponse<{ ok: true }>>((resolve) => {
      hostClient.emit('match:start', resolve);
    });
    expect(startRes.ok).toBe(true);

    await new Promise((r) => setTimeout(r, 320));

    // At 60Hz physics & 30Hz broadcast (~320ms => ~18-20 ticks, ~9-11 snapshots),
    // received snapshot count should be roughly half the elapsed simulation ticks
    expect(snapshots.length).toBeGreaterThanOrEqual(5);
    const lastTick = snapshots[snapshots.length - 1].tick;
    const firstTick = snapshots[0].tick;
    const tickSpan = lastTick - firstTick;
    expect(tickSpan).toBeGreaterThanOrEqual(8);
    expect(snapshots.length).toBeLessThan(tickSpan);
  });

  it('supports room:update_team and end-to-end match:vote_rematch over Socket.IO', async () => {
    server = createBreakballServer({ port: 0, corsOrigin: true, enableGameLoop: false });
    const port = await server.start(0);

    const hostClient = await connectClient(port);
    const guestClient = await connectClient(port);
    clients.push(hostClient, guestClient);

    const createRes = await new Promise<AckResponse<{ room: RoomState; playerId: string }>>(
      (resolve) => {
        hostClient.emit(
          'room:create',
          { nickname: 'HostV2', name: 'V2 Arena', format: '1v1', scoreLimit: 3 },
          resolve
        );
      }
    );
    expect(createRes.ok).toBe(true);
    if (!createRes.ok) return;
    const roomCode = createRes.data.room.code;

    const joinRes = await new Promise<AckResponse<{ room: RoomState; playerId: string }>>(
      (resolve) => {
        guestClient.emit('room:join', { nickname: 'GuestV2', code: roomCode }, resolve);
      }
    );
    expect(joinRes.ok).toBe(true);

    // 1. Update Team A (host) & Team B (guest) via room:update_team
    const teamARes = await new Promise<AckResponse<{ teams: RoomTeams }>>((resolve) => {
      hostClient.emit('room:update_team', { team: 'A', name: 'Fırtına', colorId: 'blue' }, resolve);
    });
    expect(teamARes.ok).toBe(true);
    if (teamARes.ok) {
      expect(teamARes.data.teams.A).toEqual({ name: 'Fırtına', colorId: 'blue' });
    }

    const conflictRes = await new Promise<AckResponse<{ teams: RoomTeams }>>((resolve) => {
      guestClient.emit('room:update_team', { team: 'B', colorId: 'blue' }, resolve);
    });
    expect(conflictRes.ok).toBe(false);
    if (!conflictRes.ok) expect(conflictRes.error.code).toBe('TEAM_COLOR_CONFLICT');

    const teamBRes = await new Promise<AckResponse<{ teams: RoomTeams }>>((resolve) => {
      guestClient.emit('room:update_team', { team: 'B', name: 'Aslanlar', colorId: 'gold' }, resolve);
    });
    expect(teamBRes.ok).toBe(true);

    // 2. Start match and play to score limit (3-0) deterministically
    const matchEndedPromise = new Promise<MatchEndSummary>((resolve) => {
      guestClient.once('match:ended', resolve);
    });
    const rematchEvents: RematchVoteState[] = [];
    guestClient.on('match:rematch_updated', (st) => rematchEvents.push(st));

    const startRes = await new Promise<AckResponse<{ ok: true }>>((resolve) => {
      hostClient.emit('match:start', resolve);
    });
    expect(startRes.ok).toBe(true);

    const engine = server.roomManager.getRoomEngine(roomCode)!;
    server.roomManager.stepRoomSimulation(
      roomCode,
      Math.ceil(KICKOFF_COUNTDOWN_SECONDS * TICK_RATE) + 2,
      10_000
    );
    for (let g = 0; g < 3; g++) {
      const debug = engine.getDebugState();
      debug.ball.x = engine.field.width + PHYSICS.ballRadius + 2;
      debug.ball.y = engine.field.height / 2;
      debug.ball.vx = 100;
      debug.ball.vy = 0;
      debug.ball.lastTouchedBy = hostClient.id!;
      debug.ball.lastTouchedTeam = 'A';
      server.roomManager.stepRoomSimulation(roomCode, 1, 20_000 + g * 5000);
      server.roomManager.stepRoomSimulation(
        roomCode,
        Math.ceil(GOAL_CELEBRATION_SECONDS * TICK_RATE) + 2,
        21_000 + g * 5000
      );
      if (g < 2) {
        server.roomManager.stepRoomSimulation(
          roomCode,
          Math.ceil(KICKOFF_COUNTDOWN_SECONDS * TICK_RATE) + 2,
          23_000 + g * 5000
        );
      }
    }

    const summary = await matchEndedPromise;
    expect(summary.mvpPlayerId).toBe(hostClient.id);
    expect(summary.playerStats[0]).toMatchObject({
      playerId: hostClient.id,
      goals: 3,
      assists: 0,
      isMvp: true,
    });

    // 3. Both players vote for quick rematch -> new match starts immediately
    const rematchStartedPromise = new Promise<{ snapshot: MatchSnapshot }>((resolve) => {
      guestClient.once('match:started', resolve);
    });

    const vote1 = await new Promise<AckResponse<{ rematch: RematchVoteState }>>((resolve) => {
      hostClient.emit('match:vote_rematch', resolve);
    });
    expect(vote1.ok).toBe(true);
    if (vote1.ok) {
      expect(vote1.data.rematch.votedPlayerIds).toHaveLength(1);
      expect(vote1.data.rematch.starting).toBe(false);
    }

    const vote2 = await new Promise<AckResponse<{ rematch: RematchVoteState }>>((resolve) => {
      guestClient.emit('match:vote_rematch', resolve);
    });
    expect(vote2.ok).toBe(true);
    if (vote2.ok) {
      expect(vote2.data.rematch.starting).toBe(true);
    }

    const rematchStarted = await rematchStartedPromise;
    expect(rematchStarted.snapshot.score).toEqual({ A: 0, B: 0 });
    expect(rematchStarted.snapshot.phase).toBe('countdown');
    expect(rematchEvents.some((e) => e.starting)).toBe(true);
  });

  it('handles room:quick_match (NO_AVAILABLE_ROOM when empty, matches open room only), 3 field types, and 12 team colors end-to-end over Socket.IO', async () => {
    server = createBreakballServer({ port: 0, corsOrigin: true, enableGameLoop: false });
    const port = await server.start(0);

    const browserClient = await connectClient(port);
    const player1 = await connectClient(port);
    const player2 = await connectClient(port);
    const player3 = await connectClient(port);
    const lockedHost = await connectClient(port);
    clients.push(browserClient, player1, player2, player3, lockedHost);

    // Create a password-protected 1v1 room that quick_match must skip
    const lockedRes = await new Promise<AckResponse<{ room: RoomState; playerId: string }>>(
      (resolve) => {
        lockedHost.emit(
          'room:create',
          {
            nickname: 'KilitHost',
            name: 'Ozel Oda',
            format: '1v1',
            password: 'gizli',
            fieldType: 'ice',
          },
          resolve
        );
      }
    );
    expect(lockedRes.ok).toBe(true);
    if (!lockedRes.ok) return;
    expect(lockedRes.data.room.settings.fieldType).toBe('ice');

    // Track rooms:updated on lobby browser client
    const lobbyUpdates: RoomSummary[][] = [];
    browserClient.on('rooms:updated', (rooms) => lobbyUpdates.push(rooms));

    // (a) player1 calls room:quick_match -> only a locked room exists -> NO_AVAILABLE_ROOM and no room created
    const qmEmpty = await new Promise<
      AckResponse<{ room: RoomState; playerId: string; matchedExisting: boolean }>
    >((resolve) => {
      player1.emit('room:quick_match', { nickname: 'HizliBir', format: '1v1' }, resolve);
    });
    expect(qmEmpty.ok).toBe(false);
    if (!qmEmpty.ok) expect(qmEmpty.error.code).toBe('NO_AVAILABLE_ROOM');
    expect(server.roomManager.getRoomCount()).toBe(1);

    // player1 creates an open 1v1 room, updates fieldType to 'futsal', and picks team color 'teal'
    const openCreate = await new Promise<AckResponse<{ room: RoomState; playerId: string }>>(
      (resolve) => {
        player1.emit(
          'room:create',
          { nickname: 'HizliBir', name: 'Acik Arena', format: '1v1' },
          resolve
        );
      }
    );
    expect(openCreate.ok).toBe(true);
    if (!openCreate.ok) return;
    expect(openCreate.data.room.code).not.toBe(lockedRes.data.room.code);
    expect(openCreate.data.room.settings.fieldType).toBe('classic');

    const updateFieldRes = await new Promise<AckResponse<{ ok: true }>>((resolve) => {
      player1.emit('room:update_settings', { fieldType: 'futsal' }, resolve);
    });
    expect(updateFieldRes.ok).toBe(true);

    const updateColorRes = await new Promise<AckResponse<{ teams: RoomTeams }>>((resolve) => {
      player1.emit('room:update_team', { team: 'A', colorId: 'teal' }, resolve);
    });
    expect(updateColorRes.ok).toBe(true);

    // (c) player1 calling room:quick_match while already in a room -> ALREADY_IN_ROOM
    const dupQm = await new Promise<
      AckResponse<{ room: RoomState; playerId: string; matchedExisting: boolean }>
    >((resolve) => {
      player1.emit('room:quick_match', { nickname: 'HizliBir', format: '1v1' }, resolve);
    });
    expect(dupQm.ok).toBe(false);
    if (!dupQm.ok) expect(dupQm.error.code).toBe('ALREADY_IN_ROOM');

    // (b) player2 calls room:quick_match for 1v1 -> skips locked room, joins player1's room on Team B (matchedExisting: true)
    const p1SeesJoinPromise = new Promise<RoomState>((resolve) => {
      player1.on('room:state', (st) => {
        if (st.players.length === 2) resolve(st);
      });
    });
    const p2RoomStatePromise = new Promise<RoomState>((resolve) => {
      player2.once('room:state', resolve);
    });

    const qm2 = await new Promise<
      AckResponse<{ room: RoomState; playerId: string; matchedExisting: boolean }>
    >((resolve) => {
      player2.emit('room:quick_match', { nickname: 'HizliIki', format: '1v1' }, resolve);
    });
    expect(qm2.ok).toBe(true);
    if (!qm2.ok) return;
    expect(qm2.data.matchedExisting).toBe(true);
    expect(qm2.data.room.code).toBe(openCreate.data.room.code);
    expect(qm2.data.room.settings.fieldType).toBe('futsal');
    expect(qm2.data.room.players.find((p) => p.id === player2.id)?.role).toBe('B');

    const [p1AfterJoin, p2AfterJoin] = await Promise.all([p1SeesJoinPromise, p2RoomStatePromise]);
    expect(p1AfterJoin.players).toHaveLength(2);
    expect(p2AfterJoin.code).toBe(openCreate.data.room.code);

    // (d) Now the open 1v1 room is full (2/2) -> player3 calling quick_match gets NO_AVAILABLE_ROOM
    const qmFull = await new Promise<
      AckResponse<{ room: RoomState; playerId: string; matchedExisting: boolean }>
    >((resolve) => {
      player3.emit('room:quick_match', { nickname: 'HizliUc', format: '1v1' }, resolve);
    });
    expect(qmFull.ok).toBe(false);
    if (!qmFull.ok) expect(qmFull.error.code).toBe('NO_AVAILABLE_ROOM');

    // player2 picks new v0.3 color 'amber' (and gets conflict on 'teal')
    const conflictColor = await new Promise<AckResponse<{ teams: RoomTeams }>>((resolve) => {
      player2.emit('room:update_team', { team: 'B', colorId: 'teal' }, resolve);
    });
    expect(conflictColor.ok).toBe(false);
    if (!conflictColor.ok) expect(conflictColor.error.code).toBe('TEAM_COLOR_CONFLICT');

    const amberColor = await new Promise<AckResponse<{ teams: RoomTeams }>>((resolve) => {
      player2.emit('room:update_team', { team: 'B', colorId: 'amber' }, resolve);
    });
    expect(amberColor.ok).toBe(true);

    // Lobby browser received live rooms:updated containing the futsal room
    await new Promise((r) => setTimeout(r, 50));
    const latestRooms = lobbyUpdates[lobbyUpdates.length - 1] ?? [];
    const listedQmRoom = latestRooms.find((r) => r.code === openCreate.data.room.code);
    expect(listedQmRoom).toBeDefined();
    expect(listedQmRoom?.settings.fieldType).toBe('futsal');
    expect(listedQmRoom?.playerCount).toBe(2);
  });

  it('supports v0.5 dual-color club teams and streams PowerShot pickup & buff state over WebSocket snapshots', async () => {
    server = createBreakballServer({ port: 0, corsOrigin: true, enableGameLoop: false });
    const port = await server.start(0);

    const hostClient = await connectClient(port);
    const guestClient = await connectClient(port);
    clients.push(hostClient, guestClient);

    const createRes = await new Promise<AckResponse<{ room: RoomState; playerId: string }>>(
      (resolve) => {
        hostClient.emit(
          'room:create',
          { nickname: 'Cimbom', name: 'Derbi Arena', format: '1v1' },
          resolve
        );
      }
    );
    expect(createRes.ok).toBe(true);
    if (!createRes.ok) return;
    const roomCode = createRes.data.room.code;

    const joinRes = await new Promise<AckResponse<{ room: RoomState; playerId: string }>>(
      (resolve) => {
        guestClient.emit('room:join', { nickname: 'Kanarya', code: roomCode }, resolve);
      }
    );
    expect(joinRes.ok).toBe(true);

    // Select dual-color club presets & verify conflict guard
    const gsRes = await new Promise<AckResponse<{ teams: RoomTeams }>>((resolve) => {
      hostClient.emit(
        'room:update_team',
        { team: 'A', name: 'Galatasaray', colorId: 'galatasaray' },
        resolve
      );
    });
    expect(gsRes.ok).toBe(true);
    if (gsRes.ok) {
      expect(gsRes.data.teams.A).toEqual({ name: 'Galatasaray', colorId: 'galatasaray' });
    }

    const conflictRes = await new Promise<AckResponse<{ teams: RoomTeams }>>((resolve) => {
      guestClient.emit('room:update_team', { team: 'B', colorId: 'galatasaray' }, resolve);
    });
    expect(conflictRes.ok).toBe(false);
    if (!conflictRes.ok) expect(conflictRes.error.code).toBe('TEAM_COLOR_CONFLICT');

    const fbRes = await new Promise<AckResponse<{ teams: RoomTeams }>>((resolve) => {
      guestClient.emit(
        'room:update_team',
        { team: 'B', name: 'Fenerbahçe', colorId: 'fenerbahce' },
        resolve
      );
    });
    expect(fbRes.ok).toBe(true);

    const bjkRes = await new Promise<AckResponse<{ teams: RoomTeams }>>((resolve) => {
      guestClient.emit('room:update_team', { team: 'B', colorId: 'besiktas' }, resolve);
    });
    expect(bjkRes.ok).toBe(true);
    if (bjkRes.ok) {
      expect(bjkRes.data.teams.B.colorId).toBe('besiktas');
    }

    // Start match and capture WebSocket snapshots
    const receivedSnapshots: MatchSnapshot[] = [];
    guestClient.on('match:snapshot', (snap) => receivedSnapshots.push(snap));

    const startRes = await new Promise<AckResponse<{ ok: true }>>((resolve) => {
      hostClient.emit('match:start', resolve);
    });
    expect(startRes.ok).toBe(true);

    // Advance past 3s countdown + up to 12.1s of open play so PowerShot is guaranteed to spawn
    server.roomManager.stepRoomSimulation(
      roomCode,
      Math.ceil(KICKOFF_COUNTDOWN_SECONDS * TICK_RATE) + 2,
      10_000
    );
    server.roomManager.stepRoomSimulation(roomCode, Math.ceil(12.1 * TICK_RATE), 20_000);
    await new Promise((r) => setTimeout(r, 60));

    const spawnSnap = receivedSnapshots.find((s) => s.powerShotPickup !== null);
    expect(spawnSnap).toBeDefined();
    expect(spawnSnap?.powerShotPickup?.radius).toBe(PHYSICS.powerShotRadius);

    // Move host onto the spawned pickup and step 1 tick -> WebSocket receives powershot_pickup + powerShotRemaining === 10
    const engine = server.roomManager.getRoomEngine(roomCode)!;
    const debug = engine.getDebugState();
    const pickup = debug.powerShotPickup!;
    expect(pickup).not.toBeNull();
    const hostPlayer = debug.players.get(hostClient.id!)!;
    hostPlayer.x = pickup.x;
    hostPlayer.y = pickup.y;
    hostPlayer.vx = 0;
    hostPlayer.vy = 0;

    receivedSnapshots.length = 0;
    server.roomManager.stepRoomSimulation(roomCode, 1, 40_000);
    await new Promise((r) => setTimeout(r, 50));

    const pickupBroadcast = receivedSnapshots.find((s) =>
      s.events.some((e) => e.type === 'powershot_pickup')
    );
    expect(pickupBroadcast).toBeDefined();
    expect(pickupBroadcast?.powerShotPickup).toBeNull();
    expect(
      pickupBroadcast?.players.find((p) => p.id === hostClient.id)?.powerShotRemaining
    ).toBe(10);

    // Kick ball with active PowerShot -> WebSocket receives powershot_kick event
    hostPlayer.x = 300;
    hostPlayer.y = 270;
    hostPlayer.vx = 0;
    hostPlayer.vy = 0;
    hostPlayer.kickCooldownMs = 0;
    debug.ball.x = 300 + 31.8;
    debug.ball.y = 270;
    debug.ball.vx = 0;
    debug.ball.vy = 0;

    receivedSnapshots.length = 0;
    server.roomManager.handlePlayerInput(hostClient.id!, {
      seq: 1,
      moveX: 0,
      moveY: 0,
      kick: true,
      dash: false,
    });
    server.roomManager.stepRoomSimulation(roomCode, 1, 41_000);
    await new Promise((r) => setTimeout(r, 50));

    const powerKickBroadcast = receivedSnapshots.find((s) =>
      s.events.some((e) => e.type === 'powershot_kick')
    );
    expect(powerKickBroadcast).toBeDefined();
    expect(powerKickBroadcast?.ball.vx).toBeCloseTo(
      PHYSICS.kickImpulse * PHYSICS.powerShotKickMultiplier,
      1
    );
  });

  it('streams v0.6 match:emote updates (with spectator/spam protection) and 10s kickoff timeout over Socket.IO', async () => {
    server = createBreakballServer({ port: 0, corsOrigin: true, enableGameLoop: false });
    const port = await server.start(0);

    const hostClient = await connectClient(port);
    const guestClient = await connectClient(port);
    const specClient = await connectClient(port);
    clients.push(hostClient, guestClient, specClient);

    const createRes = await new Promise<AckResponse<{ room: RoomState; playerId: string }>>(
      (resolve) => {
        hostClient.emit(
          'room:create',
          { nickname: 'HostEmote', name: 'V6 Arena', format: '1v1' },
          resolve
        );
      }
    );
    expect(createRes.ok).toBe(true);
    if (!createRes.ok) return;
    const roomCode = createRes.data.room.code;

    const joinGuest = await new Promise<AckResponse<{ room: RoomState; playerId: string }>>(
      (resolve) => {
        guestClient.emit('room:join', { nickname: 'GuestEmote', code: roomCode }, resolve);
      }
    );
    expect(joinGuest.ok).toBe(true);

    const joinSpec = await new Promise<AckResponse<{ room: RoomState; playerId: string }>>(
      (resolve) => {
        specClient.emit('room:join', { nickname: 'Izleyici', code: roomCode }, resolve);
      }
    );
    expect(joinSpec.ok).toBe(true);

    const snapshots: MatchSnapshot[] = [];
    guestClient.on('match:snapshot', (snap) => snapshots.push(snap));

    const startRes = await new Promise<AckResponse<{ ok: true }>>((resolve) => {
      hostClient.emit('match:start', resolve);
    });
    expect(startRes.ok).toBe(true);

    // Advance past kickoff countdown into playing
    server.roomManager.stepRoomSimulation(
      roomCode,
      Math.ceil(KICKOFF_COUNTDOWN_SECONDS * TICK_RATE) + 2,
      10_000
    );
    await new Promise((r) => setTimeout(r, 40));
    snapshots.length = 0;

    // 1. Spectator & invalid payloads are ignored safely
    specClient.emit('match:emote', { emote: 'laugh' });
    hostClient.emit('match:emote', { emote: 'not_valid' as EmoteType });
    hostClient.emit('match:emote', null as unknown as { emote: EmoteType });
    await new Promise((r) => setTimeout(r, 40));
    server.roomManager.stepRoomSimulation(roomCode, 2, 12_000);
    await new Promise((r) => setTimeout(r, 40));

    expect(snapshots.every((s) => s.players.every((p) => p.activeEmote === null))).toBe(true);

    // 2. Host sends valid 'laugh', then spams 'angry' immediately (blocked by rate limit)
    snapshots.length = 0;
    hostClient.emit('match:emote', { emote: 'laugh' });
    hostClient.emit('match:emote', { emote: 'angry' });
    await new Promise((r) => setTimeout(r, 40));

    // Step single tick -> immediately broadcast reliably
    server.roomManager.stepRoomSimulation(roomCode, 1, 13_000);
    await new Promise((r) => setTimeout(r, 40));

    const emoteSnap = snapshots.find(
      (s) => s.players.find((p) => p.id === hostClient.id)?.activeEmote === 'laugh'
    );
    expect(emoteSnap).toBeDefined();
    expect(emoteSnap?.players.find((p) => p.id === hostClient.id)?.emoteRemaining).toBeGreaterThan(2.9);

    // 3. After 179 more ticks (3.0s total), emote clears to null over WebSocket
    snapshots.length = 0;
    server.roomManager.stepRoomSimulation(roomCode, 179, 14_000);
    await new Promise((r) => setTimeout(r, 40));
    const clearedSnap = snapshots[snapshots.length - 1];
    expect(clearedSnap.players.find((p) => p.id === hostClient.id)?.activeEmote).toBeNull();
    expect(clearedSnap.players.find((p) => p.id === hostClient.id)?.emoteRemaining).toBe(0);

    // 4. Score a goal -> kickoff lock starts at 10s, stays 10s in countdown, auto-unlocks at 10s in playing
    const engine = server.roomManager.getRoomEngine(roomCode)!;
    const debug = engine.getDebugState();
    debug.ball.x = engine.field.width + PHYSICS.ballRadius + 2;
    debug.ball.y = engine.field.height / 2;
    debug.ball.vx = 100;
    debug.ball.vy = 0;
    server.roomManager.stepRoomSimulation(roomCode, 1, 20_000);
    server.roomManager.stepRoomSimulation(
      roomCode,
      Math.ceil(GOAL_CELEBRATION_SECONDS * TICK_RATE) + 1,
      21_000
    );
    server.roomManager.stepRoomSimulation(
      roomCode,
      Math.ceil(KICKOFF_COUNTDOWN_SECONDS * TICK_RATE),
      23_000
    );
    await new Promise((r) => setTimeout(r, 40));

    const startLockSnap = snapshots[snapshots.length - 1];
    expect(startLockSnap.phase).toBe('playing');
    expect(startLockSnap.kickoffTeam).toBe('B');
    expect(startLockSnap.kickoffLockRemaining).toBe(KICKOFF_LOCK_TIMEOUT_SECONDS);

    snapshots.length = 0;
    server.roomManager.stepRoomSimulation(
      roomCode,
      KICKOFF_LOCK_TIMEOUT_SECONDS * TICK_RATE,
      30_000
    );
    await new Promise((r) => setTimeout(r, 40));

    const unlockedSnap = snapshots[snapshots.length - 1];
    expect(unlockedSnap.kickoffTeam).toBeNull();
    expect(unlockedSnap.kickoffLockRemaining).toBe(0);
  });

  it('streams v0.7 SuperKeeper pickup, 5s shield state, shot block event, and expiry over Socket.IO', async () => {
    server = createBreakballServer({ port: 0, corsOrigin: true, enableGameLoop: false });
    const port = await server.start(0);

    const hostClient = await connectClient(port);
    const guestClient = await connectClient(port);
    clients.push(hostClient, guestClient);

    const createRes = await new Promise<AckResponse<{ room: RoomState; playerId: string }>>(
      (resolve) => {
        hostClient.emit(
          'room:create',
          { nickname: 'KaleciA', name: 'V7 Arena', format: '1v1' },
          resolve
        );
      }
    );
    expect(createRes.ok).toBe(true);
    if (!createRes.ok) return;
    const roomCode = createRes.data.room.code;

    const joinRes = await new Promise<AckResponse<{ room: RoomState; playerId: string }>>(
      (resolve) => {
        guestClient.emit('room:join', { nickname: 'ForvetB', code: roomCode }, resolve);
      }
    );
    expect(joinRes.ok).toBe(true);

    const receivedSnapshots: MatchSnapshot[] = [];
    guestClient.on('match:snapshot', (snap) => receivedSnapshots.push(snap));

    const startRes = await new Promise<AckResponse<{ ok: true }>>((resolve) => {
      hostClient.emit('match:start', resolve);
    });
    expect(startRes.ok).toBe(true);

    // Advance past 3s countdown + up to 18.1s of open play so SuperKeeper is guaranteed to spawn
    server.roomManager.stepRoomSimulation(
      roomCode,
      Math.ceil(KICKOFF_COUNTDOWN_SECONDS * TICK_RATE) + 2,
      10_000
    );
    server.roomManager.stepRoomSimulation(roomCode, Math.ceil(18.1 * TICK_RATE), 20_000);
    await new Promise((r) => setTimeout(r, 60));

    const spawnSnap = receivedSnapshots.find((s) => s.superKeeperPickup !== null);
    expect(spawnSnap).toBeDefined();
    expect(spawnSnap?.superKeeperPickup?.radius).toBe(PHYSICS.superKeeperRadius);

    // Host (Team A) collects SuperKeeper -> receives superkeeper_pickup + superKeeperRemaining.A === 5
    const engine = server.roomManager.getRoomEngine(roomCode)!;
    const debug = engine.getDebugState();
    const skPickup = debug.superKeeperPickup!;
    expect(skPickup).not.toBeNull();
    const hostPlayer = debug.players.get(hostClient.id!)!;
    hostPlayer.x = skPickup.x;
    hostPlayer.y = skPickup.y;
    hostPlayer.vx = 0;
    hostPlayer.vy = 0;

    receivedSnapshots.length = 0;
    server.roomManager.stepRoomSimulation(roomCode, 1, 45_000);
    await new Promise((r) => setTimeout(r, 50));

    const collectSnap = receivedSnapshots.find((s) =>
      s.events.some((e) => e.type === 'superkeeper_pickup')
    );
    expect(collectSnap).toBeDefined();
    expect(collectSnap?.superKeeperPickup).toBeNull();
    expect(collectSnap?.superKeeperRemaining).toEqual({ A: 5, B: 0 });

    // Fire fast ball into Team A goal -> blocked & superkeeper_block streamed over WebSocket
    hostPlayer.x = 400;
    hostPlayer.y = 100;
    debug.ball.x = 8;
    debug.ball.y = engine.field.height / 2;
    debug.ball.vx = -700;
    debug.ball.vy = 0;

    receivedSnapshots.length = 0;
    server.roomManager.stepRoomSimulation(roomCode, 1, 46_000);
    await new Promise((r) => setTimeout(r, 50));

    const blockSnap = receivedSnapshots.find((s) =>
      s.events.some((e) => e.type === 'superkeeper_block' && e.team === 'A')
    );
    expect(blockSnap).toBeDefined();
    expect(blockSnap?.score).toEqual({ A: 0, B: 0 });
    expect(blockSnap?.ball.vx).toBeGreaterThan(500);

    // Advance 300 ticks (5s) -> shield expires cleanly over WebSocket
    debug.ball.x = engine.field.width / 2;
    debug.ball.y = engine.field.height / 2;
    debug.ball.vx = 0;
    debug.ball.vy = 0;

    receivedSnapshots.length = 0;
    server.roomManager.stepRoomSimulation(roomCode, 300, 50_000);
    await new Promise((r) => setTimeout(r, 50));

    const finalSnap = receivedSnapshots[receivedSnapshots.length - 1];
    expect(finalSnap.superKeeperRemaining).toEqual({ A: 0, B: 0 });
  });

  it('supports v0.9.6 solo training waiting lobby via room:start_training then match:start_training over Socket.IO', async () => {
    server = createBreakballServer({ port: 0, corsOrigin: true, enableGameLoop: false });
    const port = await server.start(0);

    const soloClient = await connectClient(port);
    const otherClient = await connectClient(port);
    const lobbyHost = await connectClient(port);
    clients.push(soloClient, otherClient, lobbyHost);

    // 1. Solo training from home screen opens a private waiting lobby first (status: 'waiting', isTraining: true)
    const trainRes = await new Promise<AckResponse<{ room: RoomState; playerId: string }>>(
      (resolve) => {
        soloClient.emit(
          'room:start_training',
          { nickname: 'AntrenmanPro', format: '1v1', fieldType: 'ice' },
          resolve
        );
      }
    );
    expect(trainRes.ok).toBe(true);
    if (!trainRes.ok) return;

    const trainCode = trainRes.data.room.code;
    expect(trainRes.data.room.isTraining).toBe(true);
    expect(trainRes.data.room.status).toBe('waiting');
    expect(trainRes.data.room.name).toBe('Antrenman');
    expect(trainRes.data.room.settings).toEqual({
      format: '1v1',
      durationSeconds: 300,
      scoreLimit: 0,
      fieldType: 'ice',
      superPowersEnabled: true,
    });
    expect(trainRes.data.room.field.format).toBe('1v1');
    expect(trainRes.data.room.players).toHaveLength(1);
    expect(
      trainRes.data.room.chatHistory.some(
        (m) => m.senderRole === 'system' && m.text === 'AntrenmanPro antrenman lobisini oluşturdu.'
      )
    ).toBe(true);
    expect(server.roomManager.getRoomEngine(trainCode)).toBeNull();

    // Private training lobby is hidden from REST /api/rooms, rooms:list, and skipped by room:quick_match
    const apiRoomsRes = await fetch(`http://127.0.0.1:${port}/api/rooms`);
    const apiRoomsJson = (await apiRoomsRes.json()) as { rooms: RoomSummary[] };
    expect(apiRoomsJson.rooms.some((r) => r.code === trainCode)).toBe(false);

    const listAck = await new Promise<AckResponse<{ rooms: RoomSummary[] }>>((resolve) => {
      otherClient.emit('rooms:list', resolve);
    });
    expect(listAck.ok).toBe(true);
    if (listAck.ok) {
      expect(listAck.data.rooms.some((r) => r.code === trainCode)).toBe(false);
    }

    const qmSkipTraining = await new Promise<
      AckResponse<{ room: RoomState; playerId: string; matchedExisting: boolean }>
    >((resolve) => {
      otherClient.emit('room:quick_match', { nickname: 'Arayan', format: '1v1' }, resolve);
    });
    expect(qmSkipTraining.ok).toBe(false);
    if (!qmSkipTraining.ok) expect(qmSkipTraining.error.code).toBe('NO_AVAILABLE_ROOM');

    // Player can customize cosmetic in training lobby, then launch match via match:start_training
    const cosmeticAck = await new Promise<AckResponse<{ cosmetic: CosmeticId }>>((resolve) => {
      soloClient.emit('player:set_cosmetic', { cosmetic: 'short_hair' }, resolve);
    });
    expect(cosmeticAck.ok).toBe(true);

    const soloStartedPromise = new Promise<{ field: FieldConfig; snapshot: MatchSnapshot }>(
      (resolve) => {
        soloClient.once('match:started', resolve);
      }
    );
    const startTrainAck = await new Promise<AckResponse<{ ok: true }>>((resolve) => {
      soloClient.emit('match:start_training', resolve);
    });
    expect(startTrainAck.ok).toBe(true);

    const soloStarted = await soloStartedPromise;
    expect(soloStarted.field.format).toBe('1v1');
    expect(soloStarted.snapshot.players).toHaveLength(1);
    expect(soloStarted.snapshot.players[0].cosmetic).toBe('short_hair');

    // Stream snapshots, score a goal in solo training, verify no kickoff lock, then finish & solo rematch
    const soloSnapshots: MatchSnapshot[] = [];
    soloClient.on('match:snapshot', (s) => soloSnapshots.push(s));

    server.roomManager.stepRoomSimulation(
      trainCode,
      Math.ceil(KICKOFF_COUNTDOWN_SECONDS * TICK_RATE) + 2,
      10_000
    );
    const engine = server.roomManager.getRoomEngine(trainCode)!;
    const debug = engine.getDebugState();
    debug.ball.x = engine.field.width + PHYSICS.ballRadius + 2;
    debug.ball.y = engine.field.height / 2;
    debug.ball.vx = 120;
    debug.ball.vy = 0;
    debug.ball.lastTouchedBy = soloClient.id!;
    debug.ball.lastTouchedTeam = 'A';
    server.roomManager.stepRoomSimulation(trainCode, 1, 20_000);
    server.roomManager.stepRoomSimulation(
      trainCode,
      Math.ceil(GOAL_CELEBRATION_SECONDS * TICK_RATE) + 2,
      21_000
    );
    server.roomManager.stepRoomSimulation(
      trainCode,
      Math.ceil(KICKOFF_COUNTDOWN_SECONDS * TICK_RATE) + 2,
      25_000
    );
    await new Promise((r) => setTimeout(r, 50));

    const postGoalSnap = soloSnapshots[soloSnapshots.length - 1];
    expect(postGoalSnap.phase).toBe('playing');
    expect(postGoalSnap.kickoffTeam).toBeNull();
    expect(postGoalSnap.kickoffLockRemaining).toBe(0);

    // Finish solo training and test 1-player rematch over Socket.IO
    const rematchStartedPromise = new Promise<{ snapshot: MatchSnapshot }>((resolve) => {
      soloClient.once('match:started', resolve);
    });
    server.roomManager.stepRoomSimulation(trainCode, 300 * TICK_RATE + 5, 30_000);
    await new Promise((r) => setTimeout(r, 50));

    const rematchAck = await new Promise<AckResponse<{ rematch: RematchVoteState }>>((resolve) => {
      soloClient.emit('match:vote_rematch', resolve);
    });
    expect(rematchAck.ok).toBe(true);
    if (rematchAck.ok) {
      expect(rematchAck.data.rematch.starting).toBe(true);
    }
    const restarted = await rematchStartedPromise;
    expect(restarted.snapshot.score).toEqual({ A: 0, B: 0 });

    // Returning from solo training match returns to the same private training waiting lobby (isTraining: true)
    const soloReturnAck = await new Promise<AckResponse<{ ok: true }>>((resolve) => {
      soloClient.emit('match:return_to_lobby', resolve);
    });
    expect(soloReturnAck.ok).toBe(true);
    const afterSoloReturn = server.roomManager.getRoomState(trainCode)!;
    expect(afterSoloReturn.status).toBe('waiting');
    expect(afterSoloReturn.isTraining).toBe(true);

    // 2. Waiting lobby solo training via match:start_training while normal match:start stays blocked
    const createLobbyRes = await new Promise<AckResponse<{ room: RoomState; playerId: string }>>(
      (resolve) => {
        lobbyHost.emit(
          'room:create',
          { nickname: 'LobiTek', name: 'Lobi Antrenman', format: '1v1' },
          resolve
        );
      }
    );
    expect(createLobbyRes.ok).toBe(true);
    if (!createLobbyRes.ok) return;
    expect(createLobbyRes.data.room.isTraining).toBe(false);

    const normalStartFail = await new Promise<AckResponse<{ ok: true }>>((resolve) => {
      lobbyHost.emit('match:start', resolve);
    });
    expect(normalStartFail.ok).toBe(false);
    if (!normalStartFail.ok) expect(normalStartFail.error.code).toBe('TEAMS_NOT_READY');

    const lobbyStartedPromise = new Promise<{ snapshot: MatchSnapshot }>((resolve) => {
      lobbyHost.once('match:started', resolve);
    });
    const trainingStatePromise = new Promise<RoomState>((resolve) => {
      lobbyHost.on('room:state', (st) => {
        if (st.status === 'playing') resolve(st);
      });
    });

    const lobbyTrainStart = await new Promise<AckResponse<{ ok: true }>>((resolve) => {
      lobbyHost.emit('match:start_training', resolve);
    });
    expect(lobbyTrainStart.ok).toBe(true);

    const [lobbyMatchStarted, lobbyPlayingState] = await Promise.all([
      lobbyStartedPromise,
      trainingStatePromise,
    ]);
    expect(lobbyMatchStarted.snapshot.players).toHaveLength(1);
    expect(lobbyPlayingState.isTraining).toBe(true);

    const returnRes = await new Promise<AckResponse<{ ok: true }>>((resolve) => {
      lobbyHost.emit('match:return_to_lobby', resolve);
    });
    expect(returnRes.ok).toBe(true);
    expect(server.roomManager.getRoomState(createLobbyRes.data.room.code)?.isTraining).toBe(false);
  });

  it('supports v0.9.1 desert/parquet field types and player:set_nickname in lobby with host room-list sync', async () => {
    server = createBreakballServer({ port: 0, corsOrigin: true, enableGameLoop: false });
    const port = await server.start(0);

    const browserClient = await connectClient(port);
    const hostClient = await connectClient(port);
    const guestClient = await connectClient(port);
    const trainClient = await connectClient(port);
    clients.push(browserClient, hostClient, guestClient, trainClient);

    // 1. Outside room: player:set_nickname validates and stores nickname
    const badOutside = await new Promise<AckResponse<{ nickname: string }>>((resolve) => {
      hostClient.emit('player:set_nickname', { nickname: 'A' }, resolve);
    });
    expect(badOutside.ok).toBe(false);
    if (!badOutside.ok) expect(badOutside.error.code).toBe('INVALID_NICKNAME');

    const goodOutside = await new Promise<AckResponse<{ nickname: string }>>((resolve) => {
      hostClient.emit('player:set_nickname', { nickname: 'IlkKaptan' }, resolve);
    });
    expect(goodOutside.ok).toBe(true);
    if (goodOutside.ok) expect(goodOutside.data.nickname).toBe('IlkKaptan');

    // 2. Create room with 'desert' fieldType using previously set socket nickname
    const createRes = await new Promise<AckResponse<{ room: RoomState; playerId: string }>>(
      (resolve) => {
        hostClient.emit(
          'room:create',
          { name: 'Çöl Derbisi', format: '1v1', fieldType: 'desert' },
          resolve
        );
      }
    );
    expect(createRes.ok).toBe(true);
    if (!createRes.ok) return;
    const roomCode = createRes.data.room.code;
    expect(createRes.data.room.settings.fieldType).toBe('desert');
    expect(createRes.data.room.players[0].nickname).toBe('IlkKaptan');

    // Update fieldType to 'parquet' in lobby -> emits system message 'Parke Saha'
    const parquetUpdate = await new Promise<AckResponse<{ ok: true }>>((resolve) => {
      hostClient.emit('room:update_settings', { fieldType: 'parquet' }, resolve);
    });
    expect(parquetUpdate.ok).toBe(true);
    const stateAfterParquet = server.roomManager.getRoomState(roomCode)!;
    expect(stateAfterParquet.settings.fieldType).toBe('parquet');
    expect(
      stateAfterParquet.chatHistory.some(
        (m) => m.senderRole === 'system' && m.text.includes('Parke Saha')
      )
    ).toBe(true);

    // Solo training lobby also supports 'desert' and 'parquet'
    const parquetTrain = await new Promise<AckResponse<{ room: RoomState; playerId: string }>>(
      (resolve) => {
        trainClient.emit(
          'room:start_training',
          { nickname: 'ParkeTek', format: '1v1', fieldType: 'parquet' },
          resolve
        );
      }
    );
    expect(parquetTrain.ok).toBe(true);
    if (parquetTrain.ok) {
      expect(parquetTrain.data.room.status).toBe('waiting');
      expect(parquetTrain.data.room.isTraining).toBe(true);
      expect(parquetTrain.data.room.settings.fieldType).toBe('parquet');
    }

    // 3. Guest joins room, then renames via player:set_nickname in waiting lobby
    const joinRes = await new Promise<AckResponse<{ room: RoomState; playerId: string }>>(
      (resolve) => {
        guestClient.emit('room:join', { nickname: 'MisafirBir', code: roomCode }, resolve);
      }
    );
    expect(joinRes.ok).toBe(true);

    await new Promise((r) => setTimeout(r, 40));

    const hostSeesGuestRename = new Promise<RoomState>((resolve) => {
      hostClient.once('room:state', resolve);
    });
    const guestChatPromise = new Promise<{ text: string; senderRole: string }>((resolve) => {
      hostClient.once('chat:message', resolve);
    });

    const guestRenameRes = await new Promise<AckResponse<{ nickname: string }>>((resolve) => {
      guestClient.emit('player:set_nickname', { nickname: 'MisafirYeni' }, resolve);
    });
    expect(guestRenameRes.ok).toBe(true);
    if (guestRenameRes.ok) expect(guestRenameRes.data.nickname).toBe('MisafirYeni');

    const [stateAfterGuestRename, guestRenameChat] = await Promise.all([
      hostSeesGuestRename,
      guestChatPromise,
    ]);
    expect(stateAfterGuestRename.players.find((p) => p.id === guestClient.id)?.nickname).toBe(
      'MisafirYeni'
    );
    expect(guestRenameChat.senderRole).toBe('system');
    expect(guestRenameChat.text).toBe('MisafirBir adını MisafirYeni olarak değiştirdi.');

    // 4. Host renames in waiting lobby -> room:state, chat:message, AND rooms:updated with new hostNickname
    const guestSeesHostRename = new Promise<RoomState>((resolve) => {
      guestClient.once('room:state', resolve);
    });
    const hostRenameChatPromise = new Promise<{ text: string; senderRole: string }>((resolve) => {
      guestClient.once('chat:message', resolve);
    });
    const browserRoomsPromise = new Promise<RoomSummary[]>((resolve) => {
      browserClient.on('rooms:updated', (rooms) => {
        const target = rooms.find((r) => r.code === roomCode);
        if (target?.hostNickname === 'YeniKaptan') {
          resolve(rooms);
        }
      });
    });

    const hostRenameRes = await new Promise<AckResponse<{ nickname: string }>>((resolve) => {
      hostClient.emit('player:set_nickname', { nickname: 'YeniKaptan' }, resolve);
    });
    expect(hostRenameRes.ok).toBe(true);
    if (hostRenameRes.ok) expect(hostRenameRes.data.nickname).toBe('YeniKaptan');

    const [stateAfterHostRename, hostRenameChat, updatedRooms] = await Promise.all([
      guestSeesHostRename,
      hostRenameChatPromise,
      browserRoomsPromise,
    ]);
    expect(stateAfterHostRename.players.find((p) => p.id === hostClient.id)?.nickname).toBe(
      'YeniKaptan'
    );
    expect(hostRenameChat.senderRole).toBe('system');
    expect(hostRenameChat.text).toBe('IlkKaptan adını YeniKaptan olarak değiştirdi.');
    expect(updatedRooms.find((r) => r.code === roomCode)?.hostNickname).toBe('YeniKaptan');

    // 5. Invalid nickname while in lobby -> rejected
    const badLobbyRename = await new Promise<AckResponse<{ nickname: string }>>((resolve) => {
      hostClient.emit('player:set_nickname', { nickname: 'bad<tag>' }, resolve);
    });
    expect(badLobbyRename.ok).toBe(false);
    if (!badLobbyRename.ok) expect(badLobbyRename.error.code).toBe('INVALID_NICKNAME');

    // 6. Active match -> player:set_nickname returns MATCH_IN_PROGRESS
    const startRes = await new Promise<AckResponse<{ ok: true }>>((resolve) => {
      hostClient.emit('match:start', resolve);
    });
    expect(startRes.ok).toBe(true);

    const inMatchRename = await new Promise<AckResponse<{ nickname: string }>>((resolve) => {
      hostClient.emit('player:set_nickname', { nickname: 'MacIciKaptan' }, resolve);
    });
    expect(inMatchRename.ok).toBe(false);
    if (!inMatchRename.ok) expect(inMatchRename.error.code).toBe('MATCH_IN_PROGRESS');
  });

  it('supports v0.9.2 light_grass (Açık Çim) field type on room create, lobby update, and solo training over Socket.IO', async () => {
    server = createBreakballServer({ port: 0, corsOrigin: true, enableGameLoop: false });
    const port = await server.start(0);

    const hostClient = await connectClient(port);
    const updaterClient = await connectClient(port);
    const trainClient = await connectClient(port);
    clients.push(hostClient, updaterClient, trainClient);

    // 1. Create room directly with 'light_grass'
    const createRes = await new Promise<AckResponse<{ room: RoomState; playerId: string }>>(
      (resolve) => {
        hostClient.emit(
          'room:create',
          { nickname: 'AcikCimHost', name: 'Açık Çim Kupası', format: '1v1', fieldType: 'light_grass' },
          resolve
        );
      }
    );
    expect(createRes.ok).toBe(true);
    if (!createRes.ok) return;
    expect(createRes.data.room.settings.fieldType).toBe('light_grass');

    // 2. Create classic room, then switch to 'light_grass' in lobby -> emits system message 'Açık Çim'
    const classicRes = await new Promise<AckResponse<{ room: RoomState; playerId: string }>>(
      (resolve) => {
        updaterClient.emit(
          'room:create',
          { nickname: 'SahaSecen', name: 'Saha Testi', format: '1v1', fieldType: 'classic' },
          resolve
        );
      }
    );
    expect(classicRes.ok).toBe(true);
    if (!classicRes.ok) return;

    const systemChatPromise = new Promise<{ senderRole: string; text: string }>((resolve) => {
      updaterClient.once('chat:message', resolve);
    });

    const updateRes = await new Promise<AckResponse<{ ok: true }>>((resolve) => {
      updaterClient.emit('room:update_settings', { fieldType: 'light_grass' }, resolve);
    });
    expect(updateRes.ok).toBe(true);

    const systemMsg = await systemChatPromise;
    expect(systemMsg.senderRole).toBe('system');
    expect(systemMsg.text).toBe('Saha tipi Açık Çim olarak değiştirildi.');
    expect(server.roomManager.getRoomState(classicRes.data.room.code)?.settings.fieldType).toBe(
      'light_grass'
    );

    // 3. Create solo training lobby with 'light_grass'
    const trainRes = await new Promise<AckResponse<{ room: RoomState; playerId: string }>>(
      (resolve) => {
        trainClient.emit(
          'room:start_training',
          { nickname: 'AcikCimTek', format: '1v1', fieldType: 'light_grass' },
          resolve
        );
      }
    );
    expect(trainRes.ok).toBe(true);
    if (trainRes.ok) {
      expect(trainRes.data.room.status).toBe('waiting');
      expect(trainRes.data.room.isTraining).toBe(true);
      expect(trainRes.data.room.settings.fieldType).toBe('light_grass');
    }
  });

  it('supports v0.9.4 single superPowersEnabled toggle and player:set_cosmetic synchronization over Socket.IO', async () => {
    server = createBreakballServer({ port: 0, corsOrigin: true, enableGameLoop: false });
    const port = await server.start(0);

    const hostClient = await connectClient(port);
    const guestClient = await connectClient(port);
    const trainClient = await connectClient(port);
    clients.push(hostClient, guestClient, trainClient);

    // 1. Set cosmetic outside room (reject invalid & legacy 'headphones', accept valid)
    const badCosmetic = await new Promise<AckResponse<{ cosmetic: CosmeticId }>>((resolve) => {
      hostClient.emit('player:set_cosmetic', { cosmetic: 'helmet' as CosmeticId }, resolve);
    });
    expect(badCosmetic.ok).toBe(false);
    if (!badCosmetic.ok) expect(badCosmetic.error.code).toBe('INVALID_COSMETIC');

    const legacyCosmetic = await new Promise<AckResponse<{ cosmetic: CosmeticId }>>((resolve) => {
      hostClient.emit('player:set_cosmetic', { cosmetic: 'headphones' as CosmeticId }, resolve);
    });
    expect(legacyCosmetic.ok).toBe(false);
    if (!legacyCosmetic.ok) expect(legacyCosmetic.error.code).toBe('INVALID_COSMETIC');

    const hostCosmetic = await new Promise<AckResponse<{ cosmetic: CosmeticId }>>((resolve) => {
      hostClient.emit('player:set_cosmetic', { cosmetic: 'crown' }, resolve);
    });
    expect(hostCosmetic.ok).toBe(true);
    if (hostCosmetic.ok) expect(hostCosmetic.data.cosmetic).toBe('crown');

    // 2. Create room without payload.cosmetic -> inherits socket.data.cosmetic ('crown')
    const createRes = await new Promise<AckResponse<{ room: RoomState; playerId: string }>>(
      (resolve) => {
        hostClient.emit(
          'room:create',
          {
            nickname: 'KralHost',
            name: 'V94 Arena',
            format: '1v1',
            superPowersEnabled: true,
          },
          resolve
        );
      }
    );
    expect(createRes.ok).toBe(true);
    if (!createRes.ok) return;
    const roomCode = createRes.data.room.code;
    expect(createRes.data.room.players[0].cosmetic).toBe('crown');
    expect(createRes.data.room.settings.superPowersEnabled).toBe(true);

    // 3. Guest joins via room:quick_match with explicit cosmetic 'bandana'
    const qmRes = await new Promise<
      AckResponse<{ room: RoomState; playerId: string; matchedExisting: boolean }>
    >((resolve) => {
      guestClient.emit(
        'room:quick_match',
        { nickname: 'BandanaMisafir', format: '1v1', cosmetic: 'bandana' },
        resolve
      );
    });
    expect(qmRes.ok).toBe(true);
    if (!qmRes.ok) return;
    expect(qmRes.data.room.players.find((p) => p.id === guestClient.id)?.cosmetic).toBe('bandana');

    await new Promise((r) => setTimeout(r, 40));

    // 4. Guest updates cosmetic in lobby via player:set_cosmetic -> host receives updated room:state
    const hostSeesCosmetic = new Promise<RoomState>((resolve) => {
      hostClient.once('room:state', resolve);
    });
    const guestCosmeticUpdate = await new Promise<AckResponse<{ cosmetic: CosmeticId }>>(
      (resolve) => {
        guestClient.emit('player:set_cosmetic', { cosmetic: 'glasses' }, resolve);
      }
    );
    expect(guestCosmeticUpdate.ok).toBe(true);
    const updatedLobby = await hostSeesCosmetic;
    expect(updatedLobby.players.find((p) => p.id === guestClient.id)?.cosmetic).toBe('glasses');

    // 5. Host toggles superPowersEnabled off then on then off in lobby -> single system chat message broadcast
    const chatMessages: Array<{ senderRole: string; text: string }> = [];
    guestClient.on('chat:message', (m) => chatMessages.push(m));
    const toggleOffRes = await new Promise<AckResponse<{ ok: true }>>((resolve) => {
      hostClient.emit('room:update_settings', { superPowersEnabled: false }, resolve);
    });
    expect(toggleOffRes.ok).toBe(true);
    await new Promise((r) => setTimeout(r, 40));
    expect(
      chatMessages.some((m) => m.senderRole === 'system' && m.text === 'Süper Güçler: Pasif')
    ).toBe(true);

    const toggleOnRes = await new Promise<AckResponse<{ ok: true }>>((resolve) => {
      hostClient.emit('room:update_settings', { superPowersEnabled: true }, resolve);
    });
    expect(toggleOnRes.ok).toBe(true);
    await new Promise((r) => setTimeout(r, 40));
    expect(
      chatMessages.some((m) => m.senderRole === 'system' && m.text === 'Süper Güçler: Aktif')
    ).toBe(true);

    const toggleOffAgain = await new Promise<AckResponse<{ ok: true }>>((resolve) => {
      hostClient.emit('room:update_settings', { superPowersEnabled: false }, resolve);
    });
    expect(toggleOffAgain.ok).toBe(true);

    // 6. Start match -> snapshot carries cosmetics, cosmetic change blocked mid-match, disabled powers never spawn
    const startedPromise = new Promise<{ snapshot: MatchSnapshot }>((resolve) => {
      guestClient.once('match:started', resolve);
    });
    const startRes = await new Promise<AckResponse<{ ok: true }>>((resolve) => {
      hostClient.emit('match:start', resolve);
    });
    expect(startRes.ok).toBe(true);

    const started = await startedPromise;
    expect(started.snapshot.players.find((p) => p.id === hostClient.id)?.cosmetic).toBe('crown');
    expect(started.snapshot.players.find((p) => p.id === guestClient.id)?.cosmetic).toBe('glasses');

    const midMatchCosmetic = await new Promise<AckResponse<{ cosmetic: CosmeticId }>>((resolve) => {
      hostClient.emit('player:set_cosmetic', { cosmetic: 'cap' }, resolve);
    });
    expect(midMatchCosmetic.ok).toBe(false);
    if (!midMatchCosmetic.ok) expect(midMatchCosmetic.error.code).toBe('MATCH_IN_PROGRESS');

    const snapshots: MatchSnapshot[] = [];
    guestClient.on('match:snapshot', (s) => snapshots.push(s));
    server.roomManager.stepRoomSimulation(
      roomCode,
      Math.ceil((KICKOFF_COUNTDOWN_SECONDS + 25) * TICK_RATE),
      10_000
    );
    await new Promise((r) => setTimeout(r, 50));
    expect(snapshots.length).toBeGreaterThan(0);
    expect(
      snapshots.every(
        (s) =>
          s.powerShotPickup === null &&
          s.superKeeperPickup === null &&
          s.superSpeedPickup === null &&
          s.superKeeperRemaining.A === 0 &&
          s.superKeeperRemaining.B === 0 &&
          s.players.every((p) => p.powerShotRemaining === 0 && p.superSpeedRemaining === 0)
      )
    ).toBe(true);

    // 7. Solo training lobby carries new hair cosmetic ('curly_hair') and single superPowersEnabled toggle into active match
    const trainRes = await new Promise<AckResponse<{ room: RoomState; playerId: string }>>(
      (resolve) => {
        trainClient.emit(
          'room:start_training',
          {
            nickname: 'KivircikTek',
            format: '1v1',
            cosmetic: 'curly_hair',
            superPowersEnabled: false,
          },
          resolve
        );
      }
    );
    expect(trainRes.ok).toBe(true);
    if (trainRes.ok) {
      expect(trainRes.data.room.status).toBe('waiting');
      expect(trainRes.data.room.isTraining).toBe(true);
      expect(trainRes.data.room.settings.superPowersEnabled).toBe(false);
      expect(trainRes.data.room.players[0].cosmetic).toBe('curly_hair');
      const trainCode = trainRes.data.room.code;

      const trainStartAck = await new Promise<AckResponse<{ ok: true }>>((resolve) => {
        trainClient.emit('match:start_training', resolve);
      });
      expect(trainStartAck.ok).toBe(true);

      server.roomManager.stepRoomSimulation(
        trainCode,
        Math.ceil((KICKOFF_COUNTDOWN_SECONDS + 25) * TICK_RATE),
        50_000
      );
      const trainSnap = server.roomManager.getRoomEngine(trainCode)!.getSnapshot();
      expect(trainSnap.players[0].cosmetic).toBe('curly_hair');
      expect(trainSnap.powerShotPickup).toBeNull();
      expect(trainSnap.superKeeperPickup).toBeNull();
      expect(trainSnap.superSpeedPickup).toBeNull();
      expect(trainSnap.superKeeperRemaining).toEqual({ A: 0, B: 0 });
    }
  });

  it('broadcasts live presence:updated onlineCount on connect/disconnect and includes onlineCount in ping:measure ack', async () => {
    server = createBreakballServer({ port: 0, corsOrigin: true, enableGameLoop: false });
    const port = await server.start(0);

    const waitForPresence = (client: TestClient, expectedCount: number): Promise<number> =>
      new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          client.off('presence:updated', onPresence);
          reject(new Error(`Timed out waiting for presence:updated onlineCount=${expectedCount}`));
        }, 2000);
        const onPresence = (payload: { onlineCount: number }) => {
          if (payload.onlineCount === expectedCount) {
            clearTimeout(timer);
            client.off('presence:updated', onPresence);
            resolve(payload.onlineCount);
          }
        };
        client.on('presence:updated', onPresence);
      });

    const measurePing = (client: TestClient) =>
      new Promise<{ clientTime: number; serverTime: number; onlineCount?: number }>((resolve) => {
        client.emit('ping:measure', { clientTime: 4242 }, resolve);
      });

    // 1. First client connects -> onlineCount = 1
    const c1 = await connectClient(port);
    clients.push(c1);
    const ping1 = await measurePing(c1);
    expect(ping1.clientTime).toBe(4242);
    expect(ping1.serverTime).toBeGreaterThan(0);
    expect(ping1.onlineCount).toBe(1);

    // 2. Second client connects -> c1 receives presence:updated(2), ping confirms 2
    const p2Promise = waitForPresence(c1, 2);
    const c2 = await connectClient(port);
    clients.push(c2);
    expect(await p2Promise).toBe(2);
    expect((await measurePing(c2)).onlineCount).toBe(2);

    // 3. Third client connects -> c1 & c2 receive presence:updated(3)
    const p3C1 = waitForPresence(c1, 3);
    const p3C2 = waitForPresence(c2, 3);
    const c3 = await connectClient(port);
    clients.push(c3);
    expect(await Promise.all([p3C1, p3C2])).toEqual([3, 3]);
    expect((await measurePing(c1)).onlineCount).toBe(3);

    // 4. Third client disconnects -> c1 & c2 receive presence:updated(2)
    const pDown2C1 = waitForPresence(c1, 2);
    const pDown2C2 = waitForPresence(c2, 2);
    c3.disconnect();
    expect(await Promise.all([pDown2C1, pDown2C2])).toEqual([2, 2]);
    expect((await measurePing(c1)).onlineCount).toBe(2);

    // 5. Second client disconnects -> c1 receives presence:updated(1)
    const pDown1C1 = waitForPresence(c1, 1);
    c2.disconnect();
    expect(await pDown1C1).toBe(1);
    expect((await measurePing(c1)).onlineCount).toBe(1);
  });

  it('streams SuperSpeed pickup spawn, superspeed_pickup event, superSpeedRemaining, and expiry over Socket.IO', async () => {
    server = createBreakballServer({ port: 0, corsOrigin: true, enableGameLoop: false });
    const port = await server.start(0);

    const hostClient = await connectClient(port);
    const guestClient = await connectClient(port);
    clients.push(hostClient, guestClient);

    const createRes = await new Promise<AckResponse<{ room: RoomState; playerId: string }>>(
      (resolve) => {
        hostClient.emit(
          'room:create',
          { nickname: 'HizliA', name: 'SuperSpeed Arena', format: '1v1' },
          resolve
        );
      }
    );
    expect(createRes.ok).toBe(true);
    if (!createRes.ok) return;
    const roomCode = createRes.data.room.code;

    const joinRes = await new Promise<AckResponse<{ room: RoomState; playerId: string }>>(
      (resolve) => {
        guestClient.emit('room:join', { nickname: 'RakipB', code: roomCode }, resolve);
      }
    );
    expect(joinRes.ok).toBe(true);

    const receivedSnapshots: MatchSnapshot[] = [];
    guestClient.on('match:snapshot', (snap) => receivedSnapshots.push(snap));

    const startRes = await new Promise<AckResponse<{ ok: true }>>((resolve) => {
      hostClient.emit('match:start', resolve);
    });
    expect(startRes.ok).toBe(true);

    // Advance past 3s countdown + 15.1s of open play so SuperSpeed is guaranteed to spawn
    server.roomManager.stepRoomSimulation(
      roomCode,
      Math.ceil(KICKOFF_COUNTDOWN_SECONDS * TICK_RATE) + 2,
      10_000
    );
    server.roomManager.stepRoomSimulation(roomCode, Math.ceil(15.1 * TICK_RATE), 20_000);
    await new Promise((r) => setTimeout(r, 60));

    const spawnSnap = receivedSnapshots.find((s) => s.superSpeedPickup !== null);
    expect(spawnSnap).toBeDefined();
    expect(spawnSnap?.superSpeedPickup?.radius).toBe(PHYSICS.superSpeedRadius);

    const engine = server.roomManager.getRoomEngine(roomCode)!;
    const debug = engine.getDebugState();
    const ssPickup = debug.superSpeedPickup!;
    expect(ssPickup).not.toBeNull();
    const hostPlayer = debug.players.get(hostClient.id!)!;
    hostPlayer.x = ssPickup.x;
    hostPlayer.y = ssPickup.y;
    hostPlayer.vx = 0;
    hostPlayer.vy = 0;

    receivedSnapshots.length = 0;
    server.roomManager.stepRoomSimulation(roomCode, 1, 45_000);
    await new Promise((r) => setTimeout(r, 50));

    const collectSnap = receivedSnapshots.find((s) =>
      s.events.some((e) => e.type === 'superspeed_pickup')
    );
    expect(collectSnap).toBeDefined();
    expect(collectSnap?.superSpeedPickup).toBeNull();
    expect(collectSnap?.players.find((p) => p.id === hostClient.id)?.superSpeedRemaining).toBe(5);

    // Advance 300 ticks (5s) -> SuperSpeed buff expires cleanly over WebSocket
    receivedSnapshots.length = 0;
    server.roomManager.stepRoomSimulation(roomCode, 305, 50_000);
    await new Promise((r) => setTimeout(r, 50));

    const finalSnap = receivedSnapshots[receivedSnapshots.length - 1];
    expect(finalSnap.players.find((p) => p.id === hostClient.id)?.superSpeedRemaining).toBe(0);
  });
});
