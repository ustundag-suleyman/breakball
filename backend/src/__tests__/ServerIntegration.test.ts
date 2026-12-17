import { afterEach, describe, expect, it } from 'vitest';
import { io as ioClient, type Socket } from 'socket.io-client';
import {
  RATE_LIMITS,
  type AckResponse,
  type ClientToServerEvents,
  type MatchSnapshot,
  type RoomState,
  type RoomSummary,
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
    const healthJson = (await healthRes.json()) as { service: string; status: string };
    expect(healthJson.service).toBe('breakball');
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
});
