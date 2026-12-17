import { describe, expect, it, vi } from 'vitest';
import {
  SNAPSHOT_INTERVAL_TICKS,
  SNAPSHOT_RATE,
  TICK_RATE,
  type MatchSnapshot,
} from '@breakball/shared';
import {
  RoomManager,
  compactSnapshotForNetwork,
  type MatchSnapshotEmitOptions,
} from '../rooms/RoomManager.js';

describe('RoomManager (lobby, passwords, capacity, host transfer, cleanup)', () => {
  it('creates rooms with 6-char code, validates nicknames/names, and never exposes passwords', () => {
    const manager = new RoomManager({ enableGameLoop: false });

    // Reject invalid nickname (too short or unsafe characters)
    const badNick = manager.createRoom('u1', 'a', { name: 'Gece Ligi', format: '2v2' });
    expect(badNick.ok).toBe(false);
    if (!badNick.ok) expect(badNick.error.code).toBe('INVALID_NICKNAME');

    const xssNick = manager.createRoom('u1', '<script>x</script>', {
      name: 'Gece Ligi',
      format: '2v2',
    });
    expect(xssNick.ok).toBe(false);

    // Valid Turkish nickname + password-protected room
    const created = manager.createRoom('u1', 'Şahin_07', {
      name: 'Gece Stadyumu',
      format: '2v2',
      password: 'gizli-sifre-42',
      durationSeconds: 180,
      scoreLimit: 3,
    });

    expect(created.ok).toBe(true);
    if (!created.ok) return;

    expect(created.data.room.code).toHaveLength(6);
    expect(created.data.room.hasPassword).toBe(true);
    expect(created.data.room.hostId).toBe('u1');
    expect(created.data.room.players[0].role).toBe('A');
    expect(created.data.room.players[0].isHost).toBe(true);

    // Ensure plaintext password never appears in serialized room state or room summaries
    const serializedState = JSON.stringify(created.data.room);
    const serializedSummary = JSON.stringify(manager.listRooms());
    expect(serializedState).not.toContain('gizli-sifre-42');
    expect(serializedSummary).not.toContain('gizli-sifre-42');
    expect(serializedState).not.toContain('passwordHash');
    expect(serializedSummary).not.toContain('passwordHash');
  });

  it('verifies room passwords on server and blocks wrong or missing passwords', () => {
    const manager = new RoomManager({ enableGameLoop: false });
    const created = manager.createRoom('host', 'Kaptan', {
      name: 'Özel Maç',
      format: '1v1',
      password: 'sifre123',
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    const code = created.data.room.code;

    // Missing password
    const noPass = manager.joinRoom('p2', 'Rakip', { code });
    expect(noPass.ok).toBe(false);
    if (!noPass.ok) expect(noPass.error.code).toBe('INVALID_PASSWORD');

    // Wrong password
    const wrongPass = manager.joinRoom('p2', 'Rakip', { code, password: 'yanlis' });
    expect(wrongPass.ok).toBe(false);
    if (!wrongPass.ok) expect(wrongPass.error.code).toBe('INVALID_PASSWORD');

    // Correct password (case-insensitive room code)
    const okJoin = manager.joinRoom('p2', 'Rakip', {
      code: code.toLowerCase(),
      password: 'sifre123',
    });
    expect(okJoin.ok).toBe(true);
    if (okJoin.ok) {
      expect(okJoin.data.room.players).toHaveLength(2);
      expect(okJoin.data.room.players.find((p) => p.id === 'p2')?.role).toBe('B');
    }
  });

  it('strictly enforces 1v1, 2v2, and 3v3 team capacity limits and overflows extras to spectators', () => {
    const manager = new RoomManager({ enableGameLoop: false });

    // 1v1: max 1 per team
    const r1 = manager.createRoom('p1', 'Bir', { name: 'Tekli', format: '1v1' });
    if (!r1.ok) throw new Error('failed');
    const code1 = r1.data.room.code;

    const j2 = manager.joinRoom('p2', 'Iki', { code: code1 });
    expect(j2.ok).toBe(true);
    // 3rd player joins as spectator since 1v1 teams are full (1/1 and 1/1)
    const j3 = manager.joinRoom('p3', 'Uc', { code: code1 });
    expect(j3.ok).toBe(true);
    if (j3.ok) {
      expect(j3.data.room.players.find((p) => p.id === 'p3')?.role).toBe('spectator');
    }

    // Spectator cannot switch into full Team A or Team B
    const swA = manager.switchRole('p3', 'A');
    expect(swA.ok).toBe(false);
    if (!swA.ok) expect(swA.error.code).toBe('TEAM_FULL');

    // 3v3: max 3 per team (6 total active players), then 7th is spectator
    const r3 = manager.createRoom('t1', 'Oyuncu1', { name: 'Genis', format: '3v3' });
    if (!r3.ok) throw new Error('failed');
    const code3 = r3.data.room.code;

    for (let i = 2; i <= 6; i++) {
      const res = manager.joinRoom(`t${i}`, `Oyuncu${i}`, { code: code3 });
      expect(res.ok).toBe(true);
    }
    const summary3 = manager.getRoomSummary(code3)!;
    expect(summary3.playerCount).toBe(6);
    expect(summary3.maxPlayers).toBe(6);

    const j7 = manager.joinRoom('t7', 'Izleyici7', { code: code3 });
    expect(j7.ok).toBe(true);
    if (j7.ok) {
      expect(j7.data.room.players.find((p) => p.id === 't7')?.role).toBe('spectator');
    }

    // Host shrinks 3v3 -> 1v1: excess players are automatically moved to spectator
    const shrink = manager.updateSettings('t1', { format: '1v1' });
    expect(shrink.ok).toBe(true);
    const updatedState = manager.getRoomState(code3)!;
    const countA = updatedState.players.filter((p) => p.role === 'A').length;
    const countB = updatedState.players.filter((p) => p.role === 'B').length;
    expect(countA).toBe(1);
    expect(countB).toBe(1);
    expect(updatedState.players.find((p) => p.id === 't1')?.role).toBe('A');
  });

  it('enforces host-only controls (settings, assign role, kick, start match)', () => {
    const onPlayerKicked = vi.fn();
    const manager = new RoomManager({ enableGameLoop: false, hooks: { onPlayerKicked } });

    const created = manager.createRoom('host', 'Kaptan', { name: 'Arena', format: '2v2' });
    if (!created.ok) throw new Error('failed');
    const code = created.data.room.code;

    // Cannot start match when Team B has 0 players
    const prematureStart = manager.startMatch('host');
    expect(prematureStart.ok).toBe(false);
    if (!prematureStart.ok) expect(prematureStart.error.code).toBe('TEAMS_NOT_READY');

    manager.joinRoom('guest', 'Misafir', { code });

    // Non-host blocked from host controls
    expect(manager.updateSettings('guest', { durationSeconds: 300 }).ok).toBe(false);
    expect(manager.assignRole('guest', 'host', 'spectator').ok).toBe(false);
    expect(manager.kickPlayer('guest', 'host').ok).toBe(false);
    expect(manager.startMatch('guest').ok).toBe(false);

    // Host cannot kick themselves
    const selfKick = manager.kickPlayer('host', 'host');
    expect(selfKick.ok).toBe(false);
    if (!selfKick.ok) expect(selfKick.error.code).toBe('CANNOT_KICK_SELF');

    // Host can assign guest to spectator and back to Team B
    expect(manager.assignRole('host', 'guest', 'spectator').ok).toBe(true);
    expect(manager.assignRole('host', 'guest', 'B').ok).toBe(true);

    // Host kicks guest
    const kickRes = manager.kickPlayer('host', 'guest');
    expect(kickRes.ok).toBe(true);
    expect(onPlayerKicked).toHaveBeenCalledWith('guest', code, expect.any(String));
    expect(manager.getPlayerRoomCode('guest')).toBeNull();
  });

  it('transfers host automatically to next earliest player and deletes empty rooms', () => {
    const manager = new RoomManager({ enableGameLoop: false });
    const created = manager.createRoom('u1', 'IlkHost', { name: 'Devir Odası', format: '2v2' });
    if (!created.ok) throw new Error('failed');
    const code = created.data.room.code;

    manager.joinRoom('u2', 'IkinciOyuncu', { code });
    manager.joinRoom('u3', 'UcuncuOyuncu', { code });

    // Host u1 leaves -> u2 becomes host
    const leave1 = manager.leaveRoom('u1');
    expect(leave1.roomDeleted).toBe(false);
    const stateAfter1 = manager.getRoomState(code)!;
    expect(stateAfter1.hostId).toBe('u2');
    expect(stateAfter1.players.find((p) => p.id === 'u2')?.isHost).toBe(true);

    // Host u2 leaves -> u3 becomes host
    manager.leaveRoom('u2');
    const stateAfter2 = manager.getRoomState(code)!;
    expect(stateAfter2.hostId).toBe('u3');

    // Last player u3 leaves -> room is automatically deleted
    const leave3 = manager.leaveRoom('u3');
    expect(leave3.roomDeleted).toBe(true);
    expect(manager.getRoomState(code)).toBeNull();
    expect(manager.getRoomCount()).toBe(0);
  });

  it('sanitizes XSS payloads in chat messages and rejects empty payloads', () => {
    const manager = new RoomManager({ enableGameLoop: false });
    const created = manager.createRoom('u1', 'Kaptan', { name: 'Sohbet', format: '1v1' });
    if (!created.ok) throw new Error('failed');

    const pureXss = manager.sendChatMessage('u1', '<script>alert("xss")</script>');
    expect(pureXss.ok).toBe(false);
    if (!pureXss.ok) expect(pureXss.error.code).toBe('INVALID_MESSAGE');

    const mixedXss = manager.sendChatMessage('u1', '<img src=x onerror=alert(1)>Güzel gol!');
    expect(mixedXss.ok).toBe(true);
    if (mixedXss.ok) {
      expect(mixedXss.data.message.text).toBe('Güzel gol!');
    }
  });

  it('concludes an active match via forfeit if one team empties out', () => {
    const onMatchEnded = vi.fn();
    const manager = new RoomManager({ enableGameLoop: false, hooks: { onMatchEnded } });

    const created = manager.createRoom('pA', 'TakimA', { name: 'Forfeit', format: '1v1' });
    if (!created.ok) throw new Error('failed');
    const code = created.data.room.code;

    manager.joinRoom('pB', 'TakimB', { code });
    expect(manager.startMatch('pA').ok).toBe(true);

    // Team B leaves mid-match -> Team A wins by forfeit
    manager.leaveRoom('pB');
    expect(onMatchEnded).toHaveBeenCalledTimes(1);
    const [, summary] = onMatchEnded.mock.calls[0];
    expect(summary.reason).toBe('forfeit');
    expect(summary.winner).toBe('A');
  });

  it('runs 60Hz physics while broadcasting quiet snapshots at 30Hz as volatile and critical events immediately as reliable', () => {
    expect(TICK_RATE).toBe(60);
    expect(SNAPSHOT_RATE).toBe(30);
    expect(SNAPSHOT_INTERVAL_TICKS).toBe(2);

    const emitted: Array<{ snapshot: MatchSnapshot; options?: MatchSnapshotEmitOptions }> = [];
    const manager = new RoomManager({
      enableGameLoop: false,
      hooks: {
        onMatchSnapshot: (_code, snapshot, options) => {
          emitted.push({ snapshot, options });
        },
      },
    });

    const created = manager.createRoom('pA', 'TakimA', { name: 'Optimizasyon', format: '1v1' });
    if (!created.ok) throw new Error('failed');
    const code = created.data.room.code;
    manager.joinRoom('pB', 'TakimB', { code });
    expect(manager.startMatch('pA').ok).toBe(true);

    // 1. 10 quiet countdown ticks (no whole-second change yet) -> 5 volatile broadcasts (30Hz)
    manager.stepRoomSimulation(code, 10, 10_000);
    const engine = manager.getRoomEngine(code)!;
    expect(engine.getSnapshot().tick).toBe(10);
    expect(emitted).toHaveLength(5);
    expect(emitted.map((e) => e.snapshot.tick)).toEqual([2, 4, 6, 8, 10]);
    expect(emitted.every((e) => e.options?.volatile === true)).toBe(true);

    // 2. Step through remaining 170 ticks of 3s countdown -> countdown_tick & whistle_start must be reliable
    emitted.length = 0;
    manager.stepRoomSimulation(code, 175, 11_000);
    const countdownEvents = emitted.filter((e) =>
      e.snapshot.events.some((ev) => ev.type === 'countdown_tick')
    );
    const whistleStart = emitted.filter((e) =>
      e.snapshot.events.some((ev) => ev.type === 'whistle_start')
    );
    expect(countdownEvents.length).toBeGreaterThanOrEqual(2);
    expect(countdownEvents.every((e) => e.options?.volatile === false)).toBe(true);
    expect(whistleStart).toHaveLength(1);
    expect(whistleStart[0].options?.volatile).toBe(false);
    expect(whistleStart[0].snapshot.phase).toBe('playing');

    // Align to a fresh broadcast boundary so the very next tick would normally be skipped
    const alignStartCount = emitted.length;
    while (emitted.length === alignStartCount) {
      manager.stepRoomSimulation(code, 1, 20_000);
    }

    // 3. Trigger dash on a normally-skipped odd tick -> flushed immediately & reliably with dashTriggered=true
    emitted.length = 0;
    manager.handlePlayerInput('pA', { seq: 1, moveX: 1, moveY: 0, kick: false, dash: true });
    manager.stepRoomSimulation(code, 1, 21_000);
    expect(emitted).toHaveLength(1);
    expect(emitted[0].options?.volatile).toBe(false);
    expect(emitted[0].snapshot.events.some((ev) => ev.type === 'dash')).toBe(true);
    expect(emitted[0].snapshot.players.find((p) => p.id === 'pA')?.dashTriggered).toBe(true);

    // 4. Trigger kick on the very next (normally-skipped) tick -> flushed immediately & reliably with kickTriggered=true
    emitted.length = 0;
    const debug = engine.getDebugState();
    const playerA = debug.players.get('pA')!;
    debug.ball.x = playerA.x + 25;
    debug.ball.y = playerA.y;
    debug.ball.vx = 0;
    debug.ball.vy = 0;
    manager.handlePlayerInput('pA', { seq: 2, moveX: 0, moveY: 0, kick: true, dash: false });
    manager.stepRoomSimulation(code, 1, 22_000);
    expect(emitted).toHaveLength(1);
    expect(emitted[0].options?.volatile).toBe(false);
    expect(emitted[0].snapshot.events.some((ev) => ev.type === 'kick')).toBe(true);
    expect(emitted[0].snapshot.players.find((p) => p.id === 'pA')?.kickTriggered).toBe(true);

    // 5. Score a goal on the very next (normally-skipped) tick -> immediate reliable broadcast with score & phase change
    emitted.length = 0;
    debug.ball.x = engine.field.width + 20;
    debug.ball.y = engine.field.height / 2;
    debug.ball.vx = 100;
    debug.ball.vy = 0;
    manager.handlePlayerInput('pA', { seq: 3, moveX: 0, moveY: 0, kick: false, dash: false });
    manager.stepRoomSimulation(code, 1, 23_000);
    expect(emitted).toHaveLength(1);
    expect(emitted[0].options?.volatile).toBe(false);
    expect(emitted[0].snapshot.phase).toBe('goal_scored');
    expect(emitted[0].snapshot.score.A).toBe(1);
    expect(emitted[0].snapshot.events.some((ev) => ev.type === 'goal')).toBe(true);
  });

  it('quantizes network snapshot decimals without mutating original snapshot or breaking schema', () => {
    const raw: MatchSnapshot = {
      tick: 42,
      serverTime: 1_700_000_000_000,
      phase: 'playing',
      timeRemaining: 179.98333,
      overtimeElapsed: 12.346,
      countdownRemaining: 2.984,
      score: { A: 1, B: 2 },
      lastGoal: null,
      winner: null,
      ball: {
        x: 480.46,
        y: -0.004,
        vx: 312.74,
        vy: -98.76,
        lastTouchedBy: 'pA',
        lastTouchedTeam: 'A',
      },
      players: [
        {
          id: 'pA',
          nickname: 'Kaptan',
          team: 'A',
          x: 215.67,
          y: 330.14,
          vx: -145.56,
          vy: 77.84,
          facingX: 0.7071,
          facingY: -0.7071,
          kickActive: true,
          kickTriggered: false,
          dashCharges: 2,
          dashRechargeProgress: 0.6667,
          isDashing: false,
          dashTriggered: false,
        },
      ],
      events: [{ type: 'kick', x: 480.46, y: 270.14, intensity: 0.8765, team: 'A' }],
    };

    const compacted = compactSnapshotForNetwork(raw);

    // Quantized values
    expect(compacted.timeRemaining).toBe(179.98);
    expect(compacted.overtimeElapsed).toBe(12.35);
    expect(compacted.countdownRemaining).toBe(2.98);
    expect(compacted.ball.x).toBe(480.5);
    expect(Object.is(compacted.ball.y, 0)).toBe(true);
    expect(compacted.ball.vx).toBe(312.7);
    expect(compacted.ball.vy).toBe(-98.8);
    expect(compacted.players[0].x).toBe(215.7);
    expect(compacted.players[0].y).toBe(330.1);
    expect(compacted.players[0].vx).toBe(-145.6);
    expect(compacted.players[0].vy).toBe(77.8);
    expect(compacted.players[0].facingX).toBe(0.71);
    expect(compacted.players[0].facingY).toBe(-0.71);
    expect(compacted.players[0].dashRechargeProgress).toBe(0.67);
    expect(compacted.events[0]).toEqual({
      type: 'kick',
      x: 480.5,
      y: 270.1,
      intensity: 0.88,
      team: 'A',
    });

    // Original object remains unmutated
    expect(raw.ball.x).toBe(480.46);
    expect(raw.players[0].facingX).toBe(0.7071);
    expect(raw.timeRemaining).toBe(179.98333);
    expect(Object.keys(compacted).sort()).toEqual(Object.keys(raw).sort());
  });
});
