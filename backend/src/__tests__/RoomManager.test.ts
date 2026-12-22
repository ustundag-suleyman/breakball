import { describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_COSMETIC_ID,
  DEFAULT_FIELD_TYPE,
  DEFAULT_TEAM_COLOR_IDS,
  DEFAULT_TEAM_NAMES,
  GOAL_CELEBRATION_SECONDS,
  KICKOFF_COUNTDOWN_SECONDS,
  PHYSICS,
  RATE_LIMITS,
  SNAPSHOT_INTERVAL_TICKS,
  SNAPSHOT_RATE,
  TEAM_COLOR_PRESETS,
  TICK_RATE,
  getTeamColorPreset,
  type CosmeticId,
  type FieldType,
  type MatchFormat,
  type MatchSnapshot,
  type RematchVoteState,
  type TeamColorId,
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
      kickoffTeam: 'B',
      kickoffLockRemaining: 7.456,
      powerShotPickup: { id: 3, x: 512.46, y: 269.84, radius: 11.73 },
      superKeeperPickup: { id: 2, x: 318.74, y: 190.26, radius: 11.73 },
      superSpeedPickup: { id: 4, x: 640.16, y: 310.84, radius: 11.73 },
      superKeeperRemaining: { A: 4.986, B: 0.004 },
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
          cosmetic: 'crown',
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
          powerShotRemaining: 14.346,
          superSpeedRemaining: 6.784,
          activeEmote: 'laugh',
          emoteRemaining: 2.456,
        },
      ],
      events: [{ type: 'kick', x: 480.46, y: 270.14, intensity: 0.8765, team: 'A' }],
    };

    const compacted = compactSnapshotForNetwork(raw);

    // Quantized values
    expect(compacted.timeRemaining).toBe(179.98);
    expect(compacted.overtimeElapsed).toBe(12.35);
    expect(compacted.countdownRemaining).toBe(2.98);
    expect(compacted.kickoffTeam).toBe('B');
    expect(compacted.kickoffLockRemaining).toBe(7.46);
    expect(compacted.powerShotPickup).toEqual({ id: 3, x: 512.5, y: 269.8, radius: 11.73 });
    expect(compacted.superKeeperPickup).toEqual({ id: 2, x: 318.7, y: 190.3, radius: 11.73 });
    expect(compacted.superSpeedPickup).toEqual({ id: 4, x: 640.2, y: 310.8, radius: 11.73 });
    expect(compacted.superKeeperRemaining).toEqual({ A: 4.99, B: 0 });
    expect(compacted.ball.x).toBe(480.5);
    expect(Object.is(compacted.ball.y, 0)).toBe(true);
    expect(compacted.ball.vx).toBe(312.7);
    expect(compacted.ball.vy).toBe(-98.8);
    expect(compacted.players[0].cosmetic).toBe('crown');
    expect(compacted.players[0].x).toBe(215.7);
    expect(compacted.players[0].y).toBe(330.1);
    expect(compacted.players[0].vx).toBe(-145.6);
    expect(compacted.players[0].vy).toBe(77.8);
    expect(compacted.players[0].facingX).toBe(0.71);
    expect(compacted.players[0].facingY).toBe(-0.71);
    expect(compacted.players[0].dashRechargeProgress).toBe(0.67);
    expect(compacted.players[0].powerShotRemaining).toBe(14.35);
    expect(compacted.players[0].superSpeedRemaining).toBe(6.78);
    expect(compacted.players[0].activeEmote).toBe('laugh');
    expect(compacted.players[0].emoteRemaining).toBe(2.46);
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

  it('customizes team names and colors (15 presets incl. v0.5 dual-color clubs) with role permissions, conflict guard, and validation', () => {
    expect(TEAM_COLOR_PRESETS).toHaveLength(15);
    expect(getTeamColorPreset('invalid' as TeamColorId).id).toBe('violet');
    expect(getTeamColorPreset('white')).toMatchObject({ name: 'Beyaz', primary: '#e2e8f0' });
    expect(getTeamColorPreset('teal')).toMatchObject({ name: 'Deniz Yeşili', primary: '#2dd4bf' });
    expect(getTeamColorPreset('indigo')).toMatchObject({ name: 'İndigo', primary: '#818cf8' });
    expect(getTeamColorPreset('amber')).toMatchObject({ name: 'Kehribar', primary: '#f59e0b' });
    expect(getTeamColorPreset('galatasaray')).toMatchObject({
      name: 'Galatasaray',
      primary: '#C8102E',
      secondary: '#FDB912',
    });
    expect(getTeamColorPreset('fenerbahce')).toMatchObject({
      name: 'Fenerbahçe',
      primary: '#153E90',
      secondary: '#FFD100',
    });
    expect(getTeamColorPreset('besiktas')).toMatchObject({
      name: 'Beşiktaş',
      primary: '#14181F',
      secondary: '#F8FAFC',
    });

    const onRoomStateChanged = vi.fn();
    const manager = new RoomManager({
      enableGameLoop: false,
      hooks: { onRoomStateChanged },
    });

    const created = manager.createRoom('host', 'Kaptan', { name: 'Derbi', format: '1v1' });
    if (!created.ok) throw new Error('failed');
    const code = created.data.room.code;

    // Default team names & colors
    expect(created.data.room.teams).toEqual({
      A: { name: DEFAULT_TEAM_NAMES.A, colorId: DEFAULT_TEAM_COLOR_IDS.A },
      B: { name: DEFAULT_TEAM_NAMES.B, colorId: DEFAULT_TEAM_COLOR_IDS.B },
    });

    manager.joinRoom('pB', 'Rakip', { code });
    manager.joinRoom('spec', 'Izleyici', { code });

    // Host can update both Team A and Team B
    const hostEditA = manager.updateTeam('host', {
      team: 'A',
      name: '  <b>Şimşekler</b>  ',
      colorId: 'cyan',
    });
    expect(hostEditA.ok).toBe(true);
    if (hostEditA.ok) {
      expect(hostEditA.data.teams.A).toEqual({ name: 'Şimşekler', colorId: 'cyan' });
    }

    const hostEditB = manager.updateTeam('host', {
      team: 'B',
      name: 'Kartallar',
      colorId: 'crimson',
    });
    expect(hostEditB.ok).toBe(true);
    if (hostEditB.ok) {
      expect(hostEditB.data.teams.B).toEqual({ name: 'Kartallar', colorId: 'crimson' });
    }

    // Team B non-host can edit Team B, but cannot edit Team A
    const playerEditOwn = manager.updateTeam('pB', { team: 'B', colorId: 'gold' });
    expect(playerEditOwn.ok).toBe(true);
    if (playerEditOwn.ok) {
      expect(playerEditOwn.data.teams.B.colorId).toBe('gold');
    }

    const playerEditOther = manager.updateTeam('pB', { team: 'A', name: 'Yasak' });
    expect(playerEditOther.ok).toBe(false);
    if (!playerEditOther.ok) expect(playerEditOther.error.code).toBe('UNAUTHORIZED_TEAM_EDIT');

    // Spectator cannot edit either team
    const specEdit = manager.updateTeam('spec', { team: 'B', name: 'Izleyici' });
    expect(specEdit.ok).toBe(false);
    if (!specEdit.ok) expect(specEdit.error.code).toBe('UNAUTHORIZED_TEAM_EDIT');

    // Color conflict is rejected atomically (name must not change either)
    const conflict = manager.updateTeam('host', {
      team: 'A',
      name: 'Degismemeli',
      colorId: 'gold',
    });
    expect(conflict.ok).toBe(false);
    if (!conflict.ok) expect(conflict.error.code).toBe('TEAM_COLOR_CONFLICT');
    expect(manager.getRoomState(code)!.teams.A).toEqual({ name: 'Şimşekler', colorId: 'cyan' });

    // Validation errors
    const badName = manager.updateTeam('host', { team: 'A', name: 'X' });
    expect(badName.ok).toBe(false);
    if (!badName.ok) expect(badName.error.code).toBe('INVALID_TEAM_NAME');

    const badColor = manager.updateTeam('host', {
      team: 'A',
      colorId: 'neon-green' as TeamColorId,
    });
    expect(badColor.ok).toBe(false);
    if (!badColor.ok) expect(badColor.error.code).toBe('INVALID_TEAM_COLOR');

    // New v0.3 colors: white, teal, indigo, amber + conflict guard on them
    expect(manager.updateTeam('host', { team: 'A', colorId: 'white' }).ok).toBe(true);
    expect(manager.updateTeam('pB', { team: 'B', colorId: 'teal' }).ok).toBe(true);
    const v03Conflict = manager.updateTeam('pB', { team: 'B', colorId: 'white' });
    expect(v03Conflict.ok).toBe(false);
    if (!v03Conflict.ok) expect(v03Conflict.error.code).toBe('TEAM_COLOR_CONFLICT');
    expect(manager.updateTeam('host', { team: 'A', colorId: 'indigo' }).ok).toBe(true);
    expect(manager.updateTeam('pB', { team: 'B', colorId: 'amber' }).ok).toBe(true);

    // New v0.5 dual-color club presets: galatasaray, fenerbahce, besiktas + conflict guard
    expect(manager.updateTeam('host', { team: 'A', colorId: 'galatasaray' }).ok).toBe(true);
    const gsConflict = manager.updateTeam('pB', { team: 'B', colorId: 'galatasaray' });
    expect(gsConflict.ok).toBe(false);
    if (!gsConflict.ok) expect(gsConflict.error.code).toBe('TEAM_COLOR_CONFLICT');
    expect(manager.updateTeam('pB', { team: 'B', colorId: 'fenerbahce' }).ok).toBe(true);
    expect(manager.updateTeam('host', { team: 'A', colorId: 'besiktas' }).ok).toBe(true);
    const bjkConflict = manager.updateTeam('pB', { team: 'B', colorId: 'besiktas' });
    expect(bjkConflict.ok).toBe(false);
    if (!bjkConflict.ok) expect(bjkConflict.error.code).toBe('TEAM_COLOR_CONFLICT');

    // System chat logged team changes
    const state = manager.getRoomState(code)!;
    expect(state.chatHistory.some((m) => m.senderRole === 'system' && m.text.includes('Şimşekler'))).toBe(true);

    // Blocked while match is in progress
    expect(manager.startMatch('host').ok).toBe(true);
    const inMatchEdit = manager.updateTeam('host', { team: 'A', name: 'MacIci' });
    expect(inMatchEdit.ok).toBe(false);
    if (!inMatchEdit.ok) expect(inMatchEdit.error.code).toBe('MATCH_IN_PROGRESS');
  });

  it('flushes bounce_net events during goal_scored celebration reliably (volatile: false)', () => {
    const emitted: Array<{ snapshot: MatchSnapshot; options?: MatchSnapshotEmitOptions }> = [];
    const manager = new RoomManager({
      enableGameLoop: false,
      hooks: {
        onMatchSnapshot: (_code, snapshot, options) => {
          emitted.push({ snapshot, options });
        },
      },
    });

    const created = manager.createRoom('pA', 'TakimA', { name: 'File Test', format: '1v1' });
    if (!created.ok) throw new Error('failed');
    const code = created.data.room.code;
    manager.joinRoom('pB', 'TakimB', { code });
    manager.startMatch('pA');

    // Advance past kickoff countdown
    manager.stepRoomSimulation(code, Math.ceil(KICKOFF_COUNTDOWN_SECONDS * TICK_RATE) + 2, 10_000);
    const engine = manager.getRoomEngine(code)!;
    const debug = engine.getDebugState();

    // Score a goal into right net so phase becomes goal_scored
    debug.ball.x = engine.field.width + PHYSICS.ballRadius + 2;
    debug.ball.y = engine.field.height / 2;
    debug.ball.vx = 100;
    debug.ball.vy = 0;
    manager.stepRoomSimulation(code, 1, 20_000);
    expect(engine.getSnapshot().phase).toBe('goal_scored');

    // On the very next tick (normally skipped by 30Hz interval), hit the back net
    emitted.length = 0;
    debug.ball.x = engine.field.width + engine.field.goalDepth - PHYSICS.ballRadius - 1;
    debug.ball.y = engine.field.height / 2;
    debug.ball.vx = 300;
    debug.ball.vy = 0;
    manager.stepRoomSimulation(code, 1, 21_000);

    expect(emitted).toHaveLength(1);
    expect(emitted[0].options?.volatile).toBe(false);
    const netEvent = emitted[0].snapshot.events.find((e) => e.type === 'bounce_net');
    expect(netEvent).toBeDefined();
    expect(netEvent?.team).toBe('B');
  });

  it('handles quick rematch voting, instant restart preserving teams/settings, and player-leave edge cases', () => {
    const rematchUpdates: RematchVoteState[] = [];
    const matchStarts: number[] = [];
    const manager = new RoomManager({
      enableGameLoop: false,
      hooks: {
        onRematchUpdated: (_code, state) => rematchUpdates.push(state),
        onMatchStarted: () => matchStarts.push(Date.now()),
      },
    });

    // 2v2 room with custom team names & colors
    const created = manager.createRoom('a1', 'Alpha1', {
      name: 'Rovans Odasi',
      format: '2v2',
      durationSeconds: 120,
      scoreLimit: 3,
    });
    if (!created.ok) throw new Error('failed');
    const code = created.data.room.code;

    manager.joinRoom('b1', 'Beta1', { code });
    manager.joinRoom('a2', 'Alpha2', { code });
    manager.joinRoom('b2', 'Beta2', { code });
    manager.joinRoom('spec', 'Izleyici', { code });

    expect(manager.updateTeam('a1', { team: 'A', name: 'Şimşekler', colorId: 'cyan' }).ok).toBe(true);
    expect(manager.updateTeam('b1', { team: 'B', name: 'Kartallar', colorId: 'pink' }).ok).toBe(true);

    // Cannot vote before match starts
    const preVote = manager.voteRematch('a1');
    expect(preVote.ok).toBe(false);
    if (!preVote.ok) expect(preVote.error.code).toBe('REMATCH_NOT_AVAILABLE');

    expect(manager.startMatch('a1').ok).toBe(true);
    expect(matchStarts).toHaveLength(1);

    // Cannot vote while match is still active
    const midVote = manager.voteRematch('a1');
    expect(midVote.ok).toBe(false);
    if (!midVote.ok) expect(midVote.error.code).toBe('REMATCH_NOT_AVAILABLE');

    // Finish match naturally (3 goals by Team A)
    const engine = manager.getRoomEngine(code)!;
    manager.stepRoomSimulation(code, Math.ceil(KICKOFF_COUNTDOWN_SECONDS * TICK_RATE) + 2, 10_000);
    for (let g = 0; g < 3; g++) {
      const debug = engine.getDebugState();
      debug.ball.x = engine.field.width + PHYSICS.ballRadius + 2;
      debug.ball.y = engine.field.height / 2;
      debug.ball.vx = 100;
      debug.ball.vy = 0;
      debug.ball.lastTouchedBy = 'a1';
      debug.ball.lastTouchedTeam = 'A';
      manager.stepRoomSimulation(code, 1, 20_000 + g * 5000);
      manager.stepRoomSimulation(
        code,
        Math.ceil(GOAL_CELEBRATION_SECONDS * TICK_RATE) + 2,
        21_000 + g * 5000
      );
      if (g < 2) {
        manager.stepRoomSimulation(
          code,
          Math.ceil(KICKOFF_COUNTDOWN_SECONDS * TICK_RATE) + 2,
          23_000 + g * 5000
        );
      }
    }

    expect(engine.isFinished()).toBe(true);
    // Natural match end emits initial rematch state
    expect(rematchUpdates.length).toBeGreaterThanOrEqual(1);
    const initialRematch = rematchUpdates[rematchUpdates.length - 1];
    expect(initialRematch).toEqual({
      votedPlayerIds: [],
      eligiblePlayerIds: ['a1', 'b1', 'a2', 'b2'],
      canRematch: true,
      starting: false,
    });

    // Spectator cannot vote
    const specVote = manager.voteRematch('spec');
    expect(specVote.ok).toBe(false);
    if (!specVote.ok) expect(specVote.error.code).toBe('REMATCH_NOT_AVAILABLE');

    // Idempotent vote by a1
    const v1 = manager.voteRematch('a1');
    expect(v1.ok).toBe(true);
    const v1Dup = manager.voteRematch('a1');
    expect(v1Dup.ok).toBe(true);
    if (v1Dup.ok) {
      expect(v1Dup.data.rematch.votedPlayerIds).toEqual(['a1']);
      expect(v1Dup.data.rematch.starting).toBe(false);
    }

    // a2 and b1 vote (3/4)
    expect(manager.voteRematch('a2').ok).toBe(true);
    expect(manager.voteRematch('b1').ok).toBe(true);
    expect(matchStarts).toHaveLength(1);

    // Edge case: 4th unvoted player b2 leaves -> remaining 3/3 already voted & both teams non-empty => instant rematch!
    manager.leaveRoom('b2');
    expect(matchStarts).toHaveLength(2);
    const startingUpdate = rematchUpdates[rematchUpdates.length - 1];
    expect(startingUpdate.starting).toBe(true);
    expect(startingUpdate.votedPlayerIds).toEqual(['a1', 'b1', 'a2']);
    expect(startingUpdate.eligiblePlayerIds).toEqual(['a1', 'b1', 'a2']);

    // New match preserved custom team names, colors, and settings without returning to waiting
    const roomAfterRematch = manager.getRoomState(code)!;
    expect(roomAfterRematch.status).toBe('playing');
    expect(roomAfterRematch.teams).toEqual({
      A: { name: 'Şimşekler', colorId: 'cyan' },
      B: { name: 'Kartallar', colorId: 'pink' },
    });
    expect(roomAfterRematch.settings).toEqual({
      format: '2v2',
      durationSeconds: 120,
      scoreLimit: 3,
      fieldType: DEFAULT_FIELD_TYPE,
      superPowersEnabled: true,
    });

    // Edge case 2: Finish second match via forfeit (b1 leaves -> Team B empty) -> canRematch becomes false
    manager.leaveRoom('b1');
    const afterForfeitRematch = rematchUpdates[rematchUpdates.length - 1];
    expect(afterForfeitRematch.canRematch).toBe(false);
    const blockedVote = manager.voteRematch('a1');
    expect(blockedVote.ok).toBe(false);
    if (!blockedVote.ok) expect(blockedVote.error.code).toBe('REMATCH_NOT_AVAILABLE');
  });

  it('supports 6 field types (classic, light_grass, futsal, ice, desert, parquet) on create, host update, and training, rejecting invalid fieldType', () => {
    const onRoomStateChanged = vi.fn();
    const onRoomsChanged = vi.fn();
    const manager = new RoomManager({
      enableGameLoop: false,
      hooks: { onRoomStateChanged, onRoomsChanged },
    });

    // 1. Omitted fieldType defaults to 'classic'
    const defaultRoom = manager.createRoom('u1', 'Kaptan1', { name: 'Klasik Oda', format: '1v1' });
    expect(defaultRoom.ok).toBe(true);
    if (!defaultRoom.ok) return;
    expect(defaultRoom.data.room.settings.fieldType).toBe('classic');
    expect(manager.getRoomSummary(defaultRoom.data.room.code)?.settings.fieldType).toBe('classic');

    // 2. Explicit 'light_grass', 'futsal', 'desert', and 'parquet' field types on create
    const lightGrassRoom = manager.createRoom('u6', 'Kaptan6', {
      name: 'Açık Çim Arenası',
      format: '1v1',
      fieldType: 'light_grass',
    });
    expect(lightGrassRoom.ok).toBe(true);
    if (!lightGrassRoom.ok) return;
    expect(lightGrassRoom.data.room.settings.fieldType).toBe('light_grass');
    expect(manager.getRoomSummary(lightGrassRoom.data.room.code)?.settings.fieldType).toBe(
      'light_grass'
    );

    const futsalRoom = manager.createRoom('u2', 'Kaptan2', {
      name: 'Futsal Salonu',
      format: '2v2',
      fieldType: 'futsal',
    });
    expect(futsalRoom.ok).toBe(true);
    if (!futsalRoom.ok) return;
    expect(futsalRoom.data.room.settings.fieldType).toBe('futsal');
    expect(manager.getRoomSummary(futsalRoom.data.room.code)?.settings.fieldType).toBe('futsal');

    const desertRoom = manager.createRoom('u4', 'Kaptan4', {
      name: 'Çöl Kupası',
      format: '1v1',
      fieldType: 'desert',
    });
    expect(desertRoom.ok).toBe(true);
    if (!desertRoom.ok) return;
    expect(desertRoom.data.room.settings.fieldType).toBe('desert');
    expect(manager.getRoomSummary(desertRoom.data.room.code)?.settings.fieldType).toBe('desert');

    const parquetRoom = manager.createRoom('u5', 'Kaptan5', {
      name: 'Parke Ligi',
      format: '2v2',
      fieldType: 'parquet',
    });
    expect(parquetRoom.ok).toBe(true);
    if (!parquetRoom.ok) return;
    expect(parquetRoom.data.room.settings.fieldType).toBe('parquet');
    expect(manager.getRoomSummary(parquetRoom.data.room.code)?.settings.fieldType).toBe('parquet');

    // 3. Invalid fieldType rejected on create
    const invalidCreate = manager.createRoom('u3', 'Kaptan3', {
      name: 'Hatali Saha',
      format: '1v1',
      fieldType: 'sand' as FieldType,
    });
    expect(invalidCreate.ok).toBe(false);
    if (!invalidCreate.ok) expect(invalidCreate.error.code).toBe('INVALID_SETTINGS');

    // 4. Host updates fieldType while waiting -> emits room:state, rooms:updated, and system message
    onRoomStateChanged.mockClear();
    onRoomsChanged.mockClear();
    const updateIce = manager.updateSettings('u2', { fieldType: 'ice' });
    expect(updateIce.ok).toBe(true);
    const updatedState = manager.getRoomState(futsalRoom.data.room.code)!;
    expect(updatedState.settings.fieldType).toBe('ice');
    expect(manager.getRoomSummary(futsalRoom.data.room.code)?.settings.fieldType).toBe('ice');
    expect(onRoomStateChanged).toHaveBeenCalledTimes(1);
    expect(onRoomsChanged).toHaveBeenCalledTimes(1);
    expect(
      updatedState.chatHistory.some(
        (m) => m.senderRole === 'system' && m.text.includes('Buz Arenası')
      )
    ).toBe(true);

    const updateDesert = manager.updateSettings('u2', { fieldType: 'desert' });
    expect(updateDesert.ok).toBe(true);
    expect(manager.getRoomState(futsalRoom.data.room.code)?.settings.fieldType).toBe('desert');
    expect(
      manager
        .getRoomState(futsalRoom.data.room.code)
        ?.chatHistory.some((m) => m.senderRole === 'system' && m.text.includes('Çöl Arenası'))
    ).toBe(true);

    const updateParquet = manager.updateSettings('u2', { fieldType: 'parquet' });
    expect(updateParquet.ok).toBe(true);
    expect(manager.getRoomState(futsalRoom.data.room.code)?.settings.fieldType).toBe('parquet');
    expect(
      manager
        .getRoomState(futsalRoom.data.room.code)
        ?.chatHistory.some((m) => m.senderRole === 'system' && m.text.includes('Parke Saha'))
    ).toBe(true);

    const updateLightGrass = manager.updateSettings('u2', { fieldType: 'light_grass' });
    expect(updateLightGrass.ok).toBe(true);
    expect(manager.getRoomState(futsalRoom.data.room.code)?.settings.fieldType).toBe('light_grass');
    expect(
      manager
        .getRoomState(futsalRoom.data.room.code)
        ?.chatHistory.some((m) => m.senderRole === 'system' && m.text.includes('Açık Çim'))
    ).toBe(true);

    // 5. Invalid fieldType rejected on updateSettings
    const invalidUpdate = manager.updateSettings('u2', { fieldType: 'mud' as FieldType });
    expect(invalidUpdate.ok).toBe(false);
    if (!invalidUpdate.ok) expect(invalidUpdate.error.code).toBe('INVALID_SETTINGS');
    expect(manager.getRoomState(futsalRoom.data.room.code)?.settings.fieldType).toBe('light_grass');

    // 6. Solo training lobby supports 'light_grass', 'desert', and 'parquet'
    const lightGrassTraining = manager.startTraining('tr_light_grass', 'AcikCimAntrenor', {
      format: '1v1',
      fieldType: 'light_grass',
    });
    expect(lightGrassTraining.ok).toBe(true);
    if (lightGrassTraining.ok) {
      expect(lightGrassTraining.data.room.status).toBe('waiting');
      expect(lightGrassTraining.data.room.isTraining).toBe(true);
      expect(lightGrassTraining.data.room.settings.fieldType).toBe('light_grass');
    }

    const desertTraining = manager.startTraining('tr_desert', 'ColAntrenor', {
      format: '1v1',
      fieldType: 'desert',
    });
    expect(desertTraining.ok).toBe(true);
    if (desertTraining.ok) {
      expect(desertTraining.data.room.status).toBe('waiting');
      expect(desertTraining.data.room.isTraining).toBe(true);
      expect(desertTraining.data.room.settings.fieldType).toBe('desert');
    }

    const parquetTraining = manager.startTraining('tr_parquet', 'ParkeAntrenor', {
      format: '1v1',
      fieldType: 'parquet',
    });
    expect(parquetTraining.ok).toBe(true);
    if (parquetTraining.ok) {
      expect(parquetTraining.data.room.status).toBe('waiting');
      expect(parquetTraining.data.room.isTraining).toBe(true);
      expect(parquetTraining.data.room.settings.fieldType).toBe('parquet');
    }
  });

  it('updates player nickname outside rooms and in waiting lobbies, rejecting invalid names and active matches', () => {
    const onRoomStateChanged = vi.fn();
    const onRoomsChanged = vi.fn();
    const onChatMessage = vi.fn();
    const manager = new RoomManager({
      enableGameLoop: false,
      hooks: { onRoomStateChanged, onRoomsChanged, onChatMessage },
    });

    // 1. Outside room: valid & invalid nicknames
    const outsideBad = manager.updatePlayerNickname('free1', 'x');
    expect(outsideBad.ok).toBe(false);
    if (!outsideBad.ok) expect(outsideBad.error.code).toBe('INVALID_NICKNAME');

    const outsideOk = manager.updatePlayerNickname('free1', '  SerbestOyuncu  ');
    expect(outsideOk.ok).toBe(true);
    if (outsideOk.ok) expect(outsideOk.data.nickname).toBe('SerbestOyuncu');
    expect(onRoomStateChanged).not.toHaveBeenCalled();
    expect(onRoomsChanged).not.toHaveBeenCalled();
    expect(onChatMessage).not.toHaveBeenCalled();

    // 2. Create room and add a guest
    const created = manager.createRoom('host', 'EskiHost', { name: 'Isim Odasi', format: '1v1' });
    if (!created.ok) throw new Error('failed');
    const code = created.data.room.code;
    manager.joinRoom('guest', 'EskiMisafir', { code });

    onRoomStateChanged.mockClear();
    onRoomsChanged.mockClear();
    onChatMessage.mockClear();

    // 3. Unchanged nickname in waiting lobby -> no extra broadcasts or system messages
    const noopGuest = manager.updatePlayerNickname('guest', '  EskiMisafir  ');
    expect(noopGuest.ok).toBe(true);
    if (noopGuest.ok) expect(noopGuest.data.nickname).toBe('EskiMisafir');
    expect(onRoomStateChanged).not.toHaveBeenCalled();
    expect(onRoomsChanged).not.toHaveBeenCalled();
    expect(onChatMessage).not.toHaveBeenCalled();

    // 4. Guest changes nickname in waiting lobby -> room:state + system chat, no rooms:updated
    const guestRename = manager.updatePlayerNickname('guest', 'YeniMisafir');
    expect(guestRename.ok).toBe(true);
    if (guestRename.ok) expect(guestRename.data.nickname).toBe('YeniMisafir');
    expect(onRoomStateChanged).toHaveBeenCalledTimes(1);
    expect(onRoomsChanged).not.toHaveBeenCalled();
    expect(onChatMessage).toHaveBeenCalledTimes(1);
    expect(onChatMessage.mock.calls[0][1]).toMatchObject({
      senderRole: 'system',
      text: 'EskiMisafir adını YeniMisafir olarak değiştirdi.',
    });
    expect(manager.getRoomState(code)?.players.find((p) => p.id === 'guest')?.nickname).toBe(
      'YeniMisafir'
    );

    // 5. Host changes nickname in waiting lobby -> room:state + system chat + rooms:updated (hostNickname updated)
    onRoomStateChanged.mockClear();
    onRoomsChanged.mockClear();
    onChatMessage.mockClear();

    const hostRename = manager.updatePlayerNickname('host', 'YeniHost');
    expect(hostRename.ok).toBe(true);
    if (hostRename.ok) expect(hostRename.data.nickname).toBe('YeniHost');
    expect(onRoomStateChanged).toHaveBeenCalledTimes(1);
    expect(onRoomsChanged).toHaveBeenCalledTimes(1);
    expect(onChatMessage).toHaveBeenCalledTimes(1);
    expect(onChatMessage.mock.calls[0][1]).toMatchObject({
      senderRole: 'system',
      text: 'EskiHost adını YeniHost olarak değiştirdi.',
    });
    expect(manager.getRoomSummary(code)?.hostNickname).toBe('YeniHost');
    expect(onRoomsChanged.mock.calls[0][0][0]?.hostNickname).toBe('YeniHost');

    // 6. Invalid nickname in waiting lobby -> INVALID_NICKNAME, state unchanged
    onRoomStateChanged.mockClear();
    const badLobbyNick = manager.updatePlayerNickname('host', '<script>bad</script>');
    expect(badLobbyNick.ok).toBe(false);
    if (!badLobbyNick.ok) expect(badLobbyNick.error.code).toBe('INVALID_NICKNAME');
    expect(manager.getRoomState(code)?.players.find((p) => p.id === 'host')?.nickname).toBe(
      'YeniHost'
    );
    expect(onRoomStateChanged).not.toHaveBeenCalled();

    // 7. Match active -> MATCH_IN_PROGRESS
    expect(manager.startMatch('host').ok).toBe(true);
    onRoomStateChanged.mockClear();
    const inMatchRename = manager.updatePlayerNickname('host', 'MacIciIsim');
    expect(inMatchRename.ok).toBe(false);
    if (!inMatchRename.ok) expect(inMatchRename.error.code).toBe('MATCH_IN_PROGRESS');
    expect(manager.getRoomState(code)?.players.find((p) => p.id === 'host')?.nickname).toBe(
      'YeniHost'
    );
    expect(onRoomStateChanged).not.toHaveBeenCalled();
  });

  it('matches players atomically via quickMatch (returns NO_AVAILABLE_ROOM when empty, skips ineligible/training rooms, picks fullest then oldest, blocks ALREADY_IN_ROOM)', () => {
    const manager = new RoomManager({ enableGameLoop: false });

    // Validation errors
    const badNick = manager.quickMatch('u0', 'x', { format: '2v2' });
    expect(badNick.ok).toBe(false);
    if (!badNick.ok) expect(badNick.error.code).toBe('INVALID_NICKNAME');

    const badFormat = manager.quickMatch('u0', 'Gecerli', { format: '5v5' as MatchFormat });
    expect(badFormat.ok).toBe(false);
    if (!badFormat.ok) expect(badFormat.error.code).toBe('INVALID_SETTINGS');

    // (a) No open rooms -> returns NO_AVAILABLE_ROOM and NEVER creates a room
    const noRoom = manager.quickMatch('q1', 'HizliOyuncu', { format: '1v1' });
    expect(noRoom.ok).toBe(false);
    if (!noRoom.ok) expect(noRoom.error.code).toBe('NO_AVAILABLE_ROOM');
    expect(manager.getRoomCount()).toBe(0);
    expect(manager.getPlayerRoomCode('q1')).toBeNull();

    // Create a temporary 1v1 room to verify ALREADY_IN_ROOM guard
    const existing1v1 = manager.createRoom('q1', 'HizliOyuncu', {
      name: 'Acik 1v1',
      format: '1v1',
    });
    expect(existing1v1.ok).toBe(true);
    if (!existing1v1.ok) return;

    // (c) Player already in a room -> ALREADY_IN_ROOM
    const alreadyIn = manager.quickMatch('q1', 'HizliOyuncu', { format: '2v2' });
    expect(alreadyIn.ok).toBe(false);
    if (!alreadyIn.ok) expect(alreadyIn.error.code).toBe('ALREADY_IN_ROOM');

    // Clean up q1's 1v1 room and prepare a rich candidate pool for 2v2 matching
    manager.leaveRoom('q1');

    // Ineligible 1: password-protected 2v2 with 3 players
    const locked = manager.createRoom('l1', 'Kilit1', {
      name: 'Kilitli',
      format: '2v2',
      password: 'secret',
    });
    if (!locked.ok) throw new Error('failed');
    manager.joinRoom('l2', 'Kilit2', { code: locked.data.room.code, password: 'secret' });
    manager.joinRoom('l3', 'Kilit3', { code: locked.data.room.code, password: 'secret' });

    // Ineligible 2: wrong format (3v3) with 5 players
    const wrongFmt = manager.createRoom('w1', 'Farkli1', { name: 'UcUc', format: '3v3' });
    if (!wrongFmt.ok) throw new Error('failed');
    for (let i = 2; i <= 5; i++) {
      manager.joinRoom(`w${i}`, `Farkli${i}`, { code: wrongFmt.data.room.code });
    }

    // Ineligible 3: 2v2 currently playing (2 players)
    const playingRoom = manager.createRoom('p1', 'Oynayan1', { name: 'MacVar', format: '2v2' });
    if (!playingRoom.ok) throw new Error('failed');
    manager.joinRoom('p2', 'Oynayan2', { code: playingRoom.data.room.code });
    expect(manager.startMatch('p1').ok).toBe(true);

    // Ineligible 4: full 2v2 waiting room (4/4 active players)
    const fullRoom = manager.createRoom('f1', 'Dolu1', { name: 'DoluOda', format: '2v2' });
    if (!fullRoom.ok) throw new Error('failed');
    manager.joinRoom('f2', 'Dolu2', { code: fullRoom.data.room.code });
    manager.joinRoom('f3', 'Dolu3', { code: fullRoom.data.room.code });
    manager.joinRoom('f4', 'Dolu4', { code: fullRoom.data.room.code });

    // Ineligible 5: private training room waiting lobby
    const trainingRes = manager.startTraining('tr1', 'Antrenor', { format: '2v2' });
    expect(trainingRes.ok).toBe(true);
    if (trainingRes.ok) {
      expect(trainingRes.data.room.status).toBe('waiting');
      expect(trainingRes.data.room.isTraining).toBe(true);
    }

    // With only ineligible rooms present, quickMatch returns NO_AVAILABLE_ROOM without creating a room
    const roomCountBeforeFail = manager.getRoomCount();
    const stillNone = manager.quickMatch('qm0', 'Arayan0', { format: '2v2' });
    expect(stillNone.ok).toBe(false);
    if (!stillNone.ok) expect(stillNone.error.code).toBe('NO_AVAILABLE_ROOM');
    expect(manager.getRoomCount()).toBe(roomCountBeforeFail);

    // Eligible A: 2v2 waiting, 1 player (created earlier)
    const sparseRoom = manager.createRoom('s1', 'AzOyuncu', { name: 'BosSayilir', format: '2v2' });
    if (!sparseRoom.ok) throw new Error('failed');

    // Eligible B: 2v2 waiting, 2 players (older of the 2-player rooms)
    const olderFullest = manager.createRoom('o1', 'Eski1', { name: 'EskiIki', format: '2v2' });
    if (!olderFullest.ok) throw new Error('failed');
    manager.joinRoom('o2', 'Eski2', { code: olderFullest.data.room.code });

    // Eligible C: 2v2 waiting, 2 players (newer of the 2-player rooms)
    const newerFullest = manager.createRoom('n1', 'Yeni1', { name: 'YeniIki', format: '2v2' });
    if (!newerFullest.ok) throw new Error('failed');
    manager.joinRoom('n2', 'Yeni2', { code: newerFullest.data.room.code });

    // (b) Quick match for 2v2 picks olderFullest (2 players, oldest) -> becomes 3/4!
    const match1 = manager.quickMatch('qm1', 'Arayan1', { format: '2v2' });
    expect(match1.ok).toBe(true);
    if (!match1.ok) return;
    expect(match1.data.matchedExisting).toBe(true);
    expect(match1.data.room.code).toBe(olderFullest.data.room.code);
    expect(match1.data.room.players.find((p) => p.id === 'qm1')?.role).toBe('A');

    // Next quick match for 2v2 sees olderFullest now has 3 players (fullest!) -> joins Team B (4/4)
    const match2 = manager.quickMatch('qm2', 'Arayan2', { format: '2v2' });
    expect(match2.ok).toBe(true);
    if (!match2.ok) return;
    expect(match2.data.matchedExisting).toBe(true);
    expect(match2.data.room.code).toBe(olderFullest.data.room.code);
    expect(match2.data.room.players.find((p) => p.id === 'qm2')?.role).toBe('B');

    // Now olderFullest is 4/4 full; next quick match picks newerFullest (2 players > sparseRoom's 1 player)
    const match3 = manager.quickMatch('qm3', 'Arayan3', { format: '2v2' });
    expect(match3.ok).toBe(true);
    if (!match3.ok) return;
    expect(match3.data.matchedExisting).toBe(true);
    expect(match3.data.room.code).toBe(newerFullest.data.room.code);
  });

  it('supports solo training (startTraining & startTrainingMatch) without public listing, kickoff lock, spectator forfeit, or two-team rematch block', () => {
    const onMatchEnded = vi.fn();
    const rematchUpdates: RematchVoteState[] = [];
    const matchStarts: number[] = [];
    const manager = new RoomManager({
      enableGameLoop: false,
      hooks: {
        onMatchEnded,
        onRematchUpdated: (_code, state) => rematchUpdates.push(state),
        onMatchStarted: () => matchStarts.push(Date.now()),
      },
    });

    // Validation errors on startTraining
    const badNick = manager.startTraining('u0', 'x', {});
    expect(badNick.ok).toBe(false);
    if (!badNick.ok) expect(badNick.error.code).toBe('INVALID_NICKNAME');

    const badFormat = manager.startTraining('u0', 'Antrenor', { format: '4v4' as MatchFormat });
    expect(badFormat.ok).toBe(false);
    if (!badFormat.ok) expect(badFormat.error.code).toBe('INVALID_SETTINGS');

    const badField = manager.startTraining('u0', 'Antrenor', { fieldType: 'lava' as FieldType });
    expect(badField.ok).toBe(false);
    if (!badField.ok) expect(badField.error.code).toBe('INVALID_SETTINGS');

    // 1. Solo training opens in private waiting lobby first, then launches via startTrainingMatch
    const solo = manager.startTraining('solo1', 'TekBasina', {
      format: '2v2',
      fieldType: 'futsal',
    });
    expect(solo.ok).toBe(true);
    if (!solo.ok) return;

    const code = solo.data.room.code;
    expect(solo.data.room.name).toBe('Antrenman');
    expect(solo.data.room.isTraining).toBe(true);
    expect(solo.data.room.status).toBe('waiting');
    expect(solo.data.room.settings).toEqual({
      format: '2v2',
      durationSeconds: 300,
      scoreLimit: 0,
      fieldType: 'futsal',
      superPowersEnabled: true,
    });
    expect(solo.data.room.players).toHaveLength(1);
    expect(solo.data.room.players[0]).toMatchObject({ id: 'solo1', role: 'A', isHost: true });
    expect(solo.data.room.field.format).toBe('2v2');
    expect(
      solo.data.room.chatHistory.some(
        (m) => m.senderRole === 'system' && m.text === 'TekBasina antrenman lobisini oluşturdu.'
      )
    ).toBe(true);
    expect(manager.getRoomEngine(code)).toBeNull();
    expect(matchStarts).toHaveLength(0);

    // Hidden from public room list & skipped by quickMatch while in waiting lobby
    expect(manager.listRooms()).toHaveLength(0);
    const qmBlocked = manager.quickMatch('other', 'Rakip', { format: '2v2' });
    expect(qmBlocked.ok).toBe(false);
    if (!qmBlocked.ok) expect(qmBlocked.error.code).toBe('NO_AVAILABLE_ROOM');

    // Player can customize cosmetic/settings in training waiting lobby before starting
    expect(manager.updatePlayerCosmetic('solo1', 'short_hair').ok).toBe(true);
    expect(manager.getRoomState(code)?.players[0].cosmetic).toBe('short_hair');

    // Start the training match from the training lobby via startTrainingMatch
    const startSoloMatch = manager.startTrainingMatch('solo1');
    expect(startSoloMatch.ok).toBe(true);
    expect(matchStarts).toHaveLength(1);
    expect(manager.getRoomState(code)?.status).toBe('playing');
    expect(manager.getRoomState(code)?.isTraining).toBe(true);

    // Spectator joining & leaving during solo training does NOT trigger forfeit
    const specJoin = manager.joinRoom('spec1', 'Izleyici', { code });
    expect(specJoin.ok).toBe(true);
    manager.leaveRoom('spec1');
    expect(onMatchEnded).not.toHaveBeenCalled();

    // Advance past countdown, score a goal into right net -> after celebration, NO kickoff lock on empty Team B
    const engine = manager.getRoomEngine(code)!;
    expect(engine.getSnapshot().players).toHaveLength(1);
    expect(engine.getSnapshot().players[0].cosmetic).toBe('short_hair');
    expect(engine.getSnapshot().kickoffTeam).toBeNull();
    manager.stepRoomSimulation(code, Math.ceil(KICKOFF_COUNTDOWN_SECONDS * TICK_RATE) + 2, 10_000);
    expect(engine.getSnapshot().phase).toBe('playing');

    const debug = engine.getDebugState();
    debug.ball.x = engine.field.width + PHYSICS.ballRadius + 2;
    debug.ball.y = engine.field.height / 2;
    debug.ball.vx = 120;
    debug.ball.vy = 0;
    debug.ball.lastTouchedBy = 'solo1';
    debug.ball.lastTouchedTeam = 'A';
    manager.stepRoomSimulation(code, 1, 20_000);
    expect(engine.getSnapshot().phase).toBe('goal_scored');
    expect(engine.getSnapshot().score).toEqual({ A: 1, B: 0 });

    manager.stepRoomSimulation(
      code,
      Math.ceil(GOAL_CELEBRATION_SECONDS * TICK_RATE) + 2,
      21_000
    );
    expect(engine.getSnapshot().phase).toBe('countdown');
    expect(engine.getSnapshot().kickoffTeam).toBeNull();
    expect(engine.getSnapshot().kickoffLockRemaining).toBe(0);

    manager.stepRoomSimulation(
      code,
      Math.ceil(KICKOFF_COUNTDOWN_SECONDS * TICK_RATE) + 2,
      25_000
    );
    expect(engine.getSnapshot().phase).toBe('playing');
    expect(engine.getSnapshot().kickoffTeam).toBeNull();
    expect(engine.getSnapshot().kickoffLockRemaining).toBe(0);

    // Finish solo training by stepping remaining regulation time -> solo rematch works!
    manager.stepRoomSimulation(code, 300 * TICK_RATE + 5, 30_000);
    expect(engine.isFinished()).toBe(true);
    const afterEndRematch = rematchUpdates[rematchUpdates.length - 1];
    expect(afterEndRematch).toEqual({
      votedPlayerIds: [],
      eligiblePlayerIds: ['solo1'],
      canRematch: true,
      starting: false,
    });

    const soloRematch = manager.voteRematch('solo1');
    expect(soloRematch.ok).toBe(true);
    if (soloRematch.ok) {
      expect(soloRematch.data.rematch.starting).toBe(true);
    }
    expect(matchStarts).toHaveLength(2);
    expect(manager.getRoomState(code)?.isTraining).toBe(true);

    // Returning a private training room to lobby keeps isTraining: true and keeps it hidden from public listing
    expect(manager.returnToLobby('solo1').ok).toBe(true);
    expect(manager.getRoomState(code)?.isTraining).toBe(true);
    expect(manager.listRooms()).toHaveLength(0);

    // 2. Waiting lobby solo training via startTrainingMatch (normal startMatch still requires both teams)
    const normalRoom = manager.createRoom('host2', 'LobiHost', {
      name: 'Normal Oda',
      format: '1v1',
    });
    expect(normalRoom.ok).toBe(true);
    if (!normalRoom.ok) return;
    const normalCode = normalRoom.data.room.code;
    expect(normalRoom.data.room.isTraining).toBe(false);

    // Normal match:start still requires both Team A and Team B
    const normalStartFail = manager.startMatch('host2');
    expect(normalStartFail.ok).toBe(false);
    if (!normalStartFail.ok) expect(normalStartFail.error.code).toBe('TEAMS_NOT_READY');

    // If host moves to spectator (0 active players), startTrainingMatch returns TEAMS_NOT_READY
    expect(manager.switchRole('host2', 'spectator').ok).toBe(true);
    const noActivePlayerFail = manager.startTrainingMatch('host2');
    expect(noActivePlayerFail.ok).toBe(false);
    if (!noActivePlayerFail.ok) expect(noActivePlayerFail.error.code).toBe('TEAMS_NOT_READY');

    // Move back to Team B (solo on B) -> startTrainingMatch succeeds
    expect(manager.switchRole('host2', 'B').ok).toBe(true);
    const lobbyTraining = manager.startTrainingMatch('host2');
    expect(lobbyTraining.ok).toBe(true);
    expect(manager.getRoomState(normalCode)?.status).toBe('playing');
    expect(manager.getRoomState(normalCode)?.isTraining).toBe(true);

    // Non-host / in-progress guards
    const inProgressFail = manager.startTrainingMatch('host2');
    expect(inProgressFail.ok).toBe(false);
    if (!inProgressFail.ok) expect(inProgressFail.error.code).toBe('MATCH_IN_PROGRESS');

    // Returning regular room from training match resets isTraining back to false and restores quickMatch eligibility
    expect(manager.returnToLobby('host2').ok).toBe(true);
    expect(manager.getRoomState(normalCode)?.isTraining).toBe(false);
    const qmJoinNormal = manager.quickMatch('joiner', 'Katilan', { format: '1v1' });
    expect(qmJoinNormal.ok).toBe(true);
    if (qmJoinNormal.ok) {
      expect(qmJoinNormal.data.room.code).toBe(normalCode);
      expect(qmJoinNormal.data.matchedExisting).toBe(true);
    }
  });

  it('handles in-match emotes with role/payload guards, rate limiting, and immediate reliable broadcasts', () => {
    const emitted: Array<{ snapshot: MatchSnapshot; options?: MatchSnapshotEmitOptions }> = [];
    const manager = new RoomManager({
      enableGameLoop: false,
      hooks: {
        onMatchSnapshot: (_code, snapshot, options) => {
          emitted.push({ snapshot, options });
        },
      },
    });

    const created = manager.createRoom('pA', 'OyuncuA', { name: 'Emoji Test', format: '1v1' });
    if (!created.ok) throw new Error('failed');
    const code = created.data.room.code;
    manager.joinRoom('pB', 'OyuncuB', { code });
    manager.joinRoom('spec', 'Izleyici', { code });

    // Waiting lobby -> rejected
    expect(manager.handleEmote('pA', 'laugh', 1_000)).toBe(false);

    expect(manager.startMatch('pA').ok).toBe(true);

    // Spectator, unknown player, and invalid payload -> rejected
    expect(manager.handleEmote('spec', 'laugh', 1_000)).toBe(false);
    expect(manager.handleEmote('unknown', 'laugh', 1_000)).toBe(false);
    expect(manager.handleEmote('pA', 'invalid-emote', 1_000)).toBe(false);
    expect(manager.handleEmote('pA', null, 1_000)).toBe(false);

    // Align to a fresh broadcast boundary so the very next tick would normally be skipped by 30Hz cadence
    manager.stepRoomSimulation(code, 2, 10_000);
    emitted.length = 0;

    // Active player triggers 'laugh' -> flushes reliably on the very next odd tick
    expect(manager.handleEmote('pA', 'laugh', 20_000)).toBe(true);
    manager.stepRoomSimulation(code, 1, 20_000);
    expect(emitted).toHaveLength(1);
    expect(emitted[0].options?.volatile).toBe(false);
    expect(emitted[0].snapshot.players.find((p) => p.id === 'pA')?.activeEmote).toBe('laugh');
    expect(emitted[0].snapshot.players.find((p) => p.id === 'pA')?.emoteRemaining).toBeGreaterThan(2.9);

    // Rate limit within emoteMinIntervalMs -> rejected
    expect(manager.handleEmote('pA', 'angry', 20_100)).toBe(false);

    // Re-trigger same emote after min interval -> refreshes timer and flushes reliably again
    emitted.length = 0;
    expect(manager.handleEmote('pA', 'laugh', 20_000 + RATE_LIMITS.emoteMinIntervalMs + 10)).toBe(
      true
    );
    manager.stepRoomSimulation(code, 1, 21_000);
    expect(emitted).toHaveLength(1);
    expect(emitted[0].options?.volatile).toBe(false);
    expect(emitted[0].snapshot.players.find((p) => p.id === 'pA')?.activeEmote).toBe('laugh');

    // Step 179 more ticks (180 total since refresh) -> emote expires and flushes reliably
    emitted.length = 0;
    manager.stepRoomSimulation(code, 179, 22_000);
    const expiryBroadcast = emitted.find(
      (e) => e.snapshot.players.find((p) => p.id === 'pA')?.activeEmote === null
    );
    expect(expiryBroadcast).toBeDefined();
    expect(expiryBroadcast?.options?.volatile).toBe(false);
    expect(expiryBroadcast?.snapshot.players.find((p) => p.id === 'pA')?.emoteRemaining).toBe(0);

    // Finish match -> further emotes rejected
    manager.getRoomEngine(code)!.forceFinish('A', 'host_ended');
    expect(manager.handleEmote('pB', 'surprised', 50_000)).toBe(false);
  });

  it('broadcasts SuperKeeper pickup spawn, collection, shot block, and shield expiry reliably (volatile: false)', () => {
    const emitted: Array<{ snapshot: MatchSnapshot; options?: MatchSnapshotEmitOptions }> = [];
    const manager = new RoomManager({
      enableGameLoop: false,
      hooks: {
        onMatchSnapshot: (_code, snapshot, options) => {
          emitted.push({ snapshot, options });
        },
      },
    });

    const created = manager.createRoom('pA', 'OyuncuA', { name: 'SuperKeeper Oda', format: '1v1' });
    if (!created.ok) throw new Error('failed');
    const code = created.data.room.code;
    manager.joinRoom('pB', 'OyuncuB', { code });
    expect(manager.startMatch('pA').ok).toBe(true);

    // Advance past 3s countdown + up to 18.1s of open play so SuperKeeper spawns
    manager.stepRoomSimulation(code, Math.ceil(KICKOFF_COUNTDOWN_SECONDS * TICK_RATE) + 2, 10_000);
    emitted.length = 0;
    manager.stepRoomSimulation(code, Math.ceil(18.1 * TICK_RATE), 20_000);

    const spawnBroadcast = emitted.find((e) => e.snapshot.superKeeperPickup !== null);
    expect(spawnBroadcast).toBeDefined();
    expect(spawnBroadcast?.options?.volatile).toBe(false);
    expect(spawnBroadcast?.snapshot.superKeeperPickup?.radius).toBe(PHYSICS.superKeeperRadius);

    // Align to a fresh broadcast boundary, then collect SuperKeeper on the very next odd tick
    const engine = manager.getRoomEngine(code)!;
    const debug = engine.getDebugState();
    const sk = debug.superKeeperPickup!;
    expect(sk).not.toBeNull();

    const pA = debug.players.get('pA')!;
    pA.x = sk.x;
    pA.y = sk.y;
    pA.vx = 0;
    pA.vy = 0;

    emitted.length = 0;
    manager.stepRoomSimulation(code, 1, 45_000);
    expect(emitted).toHaveLength(1);
    expect(emitted[0].options?.volatile).toBe(false);
    expect(emitted[0].snapshot.superKeeperPickup).toBeNull();
    expect(emitted[0].snapshot.superKeeperRemaining).toEqual({ A: 5, B: 0 });
    expect(emitted[0].snapshot.events.some((ev) => ev.type === 'superkeeper_pickup')).toBe(true);

    // Shoot ball into protected Team A goal on the very next odd tick -> reliable superkeeper_block broadcast
    emitted.length = 0;
    pA.x = 400;
    pA.y = 100;
    debug.ball.x = 6;
    debug.ball.y = engine.field.height / 2;
    debug.ball.vx = -650;
    debug.ball.vy = 0;
    manager.stepRoomSimulation(code, 1, 46_000);
    expect(emitted).toHaveLength(1);
    expect(emitted[0].options?.volatile).toBe(false);
    expect(emitted[0].snapshot.events.some((ev) => ev.type === 'superkeeper_block' && ev.team === 'A')).toBe(
      true
    );

    // Expire shield -> exact tick when superKeeperRemaining.A transitions >0 -> 0 flushes reliably
    emitted.length = 0;
    debug.ball.x = engine.field.width / 2;
    debug.ball.y = engine.field.height / 2;
    debug.ball.vx = 0;
    debug.ball.vy = 0;
    manager.stepRoomSimulation(code, 300, 50_000);
    const expiryBroadcast = emitted.find((e) => e.snapshot.superKeeperRemaining.A === 0);
    expect(expiryBroadcast).toBeDefined();
    expect(expiryBroadcast?.options?.volatile).toBe(false);
  });

  it('broadcasts goal events reliably (volatile: false) with accurate x, y, team for normal and own goals', () => {
    const emitted: Array<{ snapshot: MatchSnapshot; options?: MatchSnapshotEmitOptions }> = [];
    const manager = new RoomManager({
      enableGameLoop: false,
      hooks: {
        onMatchSnapshot: (_code, snapshot, options) => {
          emitted.push({ snapshot, options });
        },
      },
    });

    const created = manager.createRoom('pA', 'OyuncuA', {
      name: 'Gol Yayin Testi',
      format: '1v1',
      scoreLimit: 5,
    });
    if (!created.ok) throw new Error('failed');
    const code = created.data.room.code;
    manager.joinRoom('pB', 'OyuncuB', { code });
    expect(manager.startMatch('pA').ok).toBe(true);

    const engine = manager.getRoomEngine(code)!;

    const advanceToOpenPlay = (baseTime: number): void => {
      // Advance through countdown into playing and align to an even broadcast boundary
      manager.stepRoomSimulation(code, Math.ceil(KICKOFF_COUNTDOWN_SECONDS * TICK_RATE) + 2, baseTime);
    };

    const scoreAndAssert = (params: {
      ballX: number;
      ballY: number;
      ballVx: number;
      lastTouchedBy: string;
      lastTouchedTeam: 'A' | 'B';
      expectedTeam: 'A' | 'B';
      expectedOwnGoal: boolean;
      expectRightGoal: boolean;
      baseTime: number;
    }): void => {
      const debug = engine.getDebugState();
      debug.ball.x = params.ballX;
      debug.ball.y = params.ballY;
      debug.ball.vx = params.ballVx;
      debug.ball.vy = 0;
      debug.ball.lastTouchedBy = params.lastTouchedBy;
      debug.ball.lastTouchedTeam = params.lastTouchedTeam;

      emitted.length = 0;
      manager.stepRoomSimulation(code, 1, params.baseTime);

      expect(emitted).toHaveLength(1);
      expect(emitted[0].options?.volatile).toBe(false);
      expect(emitted[0].snapshot.phase).toBe('goal_scored');
      expect(emitted[0].snapshot.lastGoal?.scoringTeam).toBe(params.expectedTeam);
      expect(emitted[0].snapshot.lastGoal?.isOwnGoal).toBe(params.expectedOwnGoal);

      const goalEvent = emitted[0].snapshot.events.find((ev) => ev.type === 'goal');
      expect(goalEvent).toBeDefined();
      expect(goalEvent?.team).toBe(params.expectedTeam);
      expect(goalEvent?.x).toBeTypeOf('number');
      expect(goalEvent?.y).toBeTypeOf('number');
      if (params.expectRightGoal) {
        expect(goalEvent!.x!).toBeGreaterThanOrEqual(engine.field.width);
      } else {
        expect(goalEvent!.x!).toBeLessThanOrEqual(0);
      }
      const goalTop = (engine.field.height - engine.field.goalWidth) / 2;
      const goalBottom = (engine.field.height + engine.field.goalWidth) / 2;
      expect(goalEvent!.y!).toBeGreaterThan(goalTop);
      expect(goalEvent!.y!).toBeLessThan(goalBottom);

      // Finish celebration so next scenario can run cleanly
      manager.stepRoomSimulation(
        code,
        Math.ceil(GOAL_CELEBRATION_SECONDS * TICK_RATE) + 1,
        params.baseTime + 1_000
      );
      advanceToOpenPlay(params.baseTime + 3_000);
    };

    advanceToOpenPlay(10_000);

    // 1. Normal goal by Team A into right goal (Team B's net)
    scoreAndAssert({
      ballX: engine.field.width + PHYSICS.ballRadius + 2,
      ballY: engine.field.height / 2 + 12,
      ballVx: 120,
      lastTouchedBy: 'pA',
      lastTouchedTeam: 'A',
      expectedTeam: 'A',
      expectedOwnGoal: false,
      expectRightGoal: true,
      baseTime: 20_000,
    });

    // 2. Own goal by Team A into left goal (Team A's net) -> credited to Team B at x < 0
    scoreAndAssert({
      ballX: -PHYSICS.ballRadius - 2,
      ballY: engine.field.height / 2 - 15,
      ballVx: -120,
      lastTouchedBy: 'pA',
      lastTouchedTeam: 'A',
      expectedTeam: 'B',
      expectedOwnGoal: true,
      expectRightGoal: false,
      baseTime: 30_000,
    });

    // 3. Own goal by Team B into right goal (Team B's net) -> credited to Team A at x > width
    scoreAndAssert({
      ballX: engine.field.width + PHYSICS.ballRadius + 3,
      ballY: engine.field.height / 2,
      ballVx: 140,
      lastTouchedBy: 'pB',
      lastTouchedTeam: 'B',
      expectedTeam: 'A',
      expectedOwnGoal: true,
      expectRightGoal: true,
      baseTime: 40_000,
    });

    // 4. Normal goal by Team B into left goal (Team A's net)
    scoreAndAssert({
      ballX: -PHYSICS.ballRadius - 3,
      ballY: engine.field.height / 2 + 20,
      ballVx: -140,
      lastTouchedBy: 'pB',
      lastTouchedTeam: 'B',
      expectedTeam: 'B',
      expectedOwnGoal: false,
      expectRightGoal: false,
      baseTime: 50_000,
    });
  });

  it('supports single superPowersEnabled toggle with system chat messages and synchronizes player cosmetics across lobby, match, rematch, and solo training', () => {
    const onRoomStateChanged = vi.fn();
    const onChatMessage = vi.fn();
    const manager = new RoomManager({
      enableGameLoop: false,
      hooks: { onRoomStateChanged, onChatMessage },
    });

    // 1. Outside room cosmetic validation (including removed legacy 'headphones')
    const invalidOutside = manager.updatePlayerCosmetic('free1', 'wizard_hat');
    expect(invalidOutside.ok).toBe(false);
    if (!invalidOutside.ok) expect(invalidOutside.error.code).toBe('INVALID_COSMETIC');

    const legacyHeadphones = manager.updatePlayerCosmetic('free1', 'headphones');
    expect(legacyHeadphones.ok).toBe(false);
    if (!legacyHeadphones.ok) expect(legacyHeadphones.error.code).toBe('INVALID_COSMETIC');

    const validOutside = manager.updatePlayerCosmetic('free1', 'glasses');
    expect(validOutside.ok).toBe(true);
    if (validOutside.ok) expect(validOutside.data.cosmetic).toBe('glasses');
    expect(manager.updatePlayerCosmetic('free1', 'short_hair').ok).toBe(true);
    expect(manager.updatePlayerCosmetic('free1', 'curly_hair').ok).toBe(true);
    expect(onRoomStateChanged).not.toHaveBeenCalled();

    // Omitted format defaults to '1v1' via DEFAULT_MATCH_SETTINGS
    const defaultFmtRoom = manager.createRoom('defFmt', 'Varsayilan', {
      name: 'Varsayilan Format',
    } as { name: string; format: MatchFormat });
    expect(defaultFmtRoom.ok).toBe(true);
    if (defaultFmtRoom.ok) {
      expect(defaultFmtRoom.data.room.settings.format).toBe('1v1');
      manager.leaveRoom('defFmt');
    }

    // 2. Create room with disabled super powers and custom cosmetic
    const created = manager.createRoom('host', 'Kaptan', {
      name: 'Kozmetik Arena',
      format: '1v1',
      scoreLimit: 3,
      superPowersEnabled: false,
      cosmetic: 'crown',
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    const code = created.data.room.code;
    expect(created.data.room.settings.superPowersEnabled).toBe(false);
    expect(created.data.room.players[0].cosmetic).toBe('crown');

    // Invalid boolean on createRoom rejected
    const badCreatePower = manager.createRoom('other', 'Diger', {
      name: 'Hatali',
      format: '1v1',
      superPowersEnabled: 'no' as unknown as boolean,
    });
    expect(badCreatePower.ok).toBe(false);
    if (!badCreatePower.ok) expect(badCreatePower.error.code).toBe('INVALID_SETTINGS');

    // Guest joins via quickMatch with cosmetic 'bandana'
    const qmJoin = manager.quickMatch('guest', 'Rakip', { format: '1v1', cosmetic: 'bandana' });
    expect(qmJoin.ok).toBe(true);
    if (!qmJoin.ok) return;
    expect(qmJoin.data.room.code).toBe(code);
    expect(qmJoin.data.room.players.find((p) => p.id === 'guest')?.cosmetic).toBe('bandana');

    // Spectator joins with legacy removed cosmetic 'headphones' -> safely falls back to DEFAULT_COSMETIC_ID ('none')
    const specJoin = manager.joinRoom('spec', 'Izleyici', {
      code,
      cosmetic: 'headphones' as CosmeticId,
    });
    expect(specJoin.ok).toBe(true);
    if (specJoin.ok) {
      expect(specJoin.data.room.players.find((p) => p.id === 'spec')?.cosmetic).toBe(
        DEFAULT_COSMETIC_ID
      );
    }

    // 3. Host updates superPowersEnabled toggle in lobby -> emits single system message
    onChatMessage.mockClear();
    const enablePowers = manager.updateSettings('host', {
      superPowersEnabled: true,
    });
    expect(enablePowers.ok).toBe(true);
    const messagesAfterEnable = onChatMessage.mock.calls.map((c) => c[1].text);
    expect(messagesAfterEnable).toEqual(['Süper Güçler: Aktif']);

    onChatMessage.mockClear();
    const disablePowers = manager.updateSettings('host', { superPowersEnabled: false });
    expect(disablePowers.ok).toBe(true);
    const messagesAfterDisable = onChatMessage.mock.calls.map((c) => c[1].text);
    expect(messagesAfterDisable).toEqual(['Süper Güçler: Pasif']);
    expect(manager.getRoomState(code)?.settings.superPowersEnabled).toBe(false);

    // Invalid boolean on updateSettings rejected
    const badUpdatePower = manager.updateSettings('host', {
      superPowersEnabled: 0 as unknown as boolean,
    });
    expect(badUpdatePower.ok).toBe(false);
    if (!badUpdatePower.ok) expect(badUpdatePower.error.code).toBe('INVALID_SETTINGS');

    // 4. Waiting lobby cosmetic change broadcasts room:state; unchanged is no-op
    onRoomStateChanged.mockClear();
    const noopCosmetic = manager.updatePlayerCosmetic('guest', 'bandana');
    expect(noopCosmetic.ok).toBe(true);
    expect(onRoomStateChanged).not.toHaveBeenCalled();

    const guestUpdate = manager.updatePlayerCosmetic('guest', 'angry_brows');
    expect(guestUpdate.ok).toBe(true);
    expect(onRoomStateChanged).toHaveBeenCalledTimes(1);
    expect(manager.getRoomState(code)?.players.find((p) => p.id === 'guest')?.cosmetic).toBe(
      'angry_brows'
    );

    // 5. Start match -> cosmetics carried into MatchSnapshot, cosmetic edit blocked during match, no powers spawn when disabled
    expect(manager.startMatch('host').ok).toBe(true);
    const engine = manager.getRoomEngine(code)!;
    const matchSnap = engine.getSnapshot();
    expect(matchSnap.players.find((p) => p.id === 'host')?.cosmetic).toBe('crown');
    expect(matchSnap.players.find((p) => p.id === 'guest')?.cosmetic).toBe('angry_brows');

    const inMatchCosmetic = manager.updatePlayerCosmetic('host', 'cap');
    expect(inMatchCosmetic.ok).toBe(false);
    if (!inMatchCosmetic.ok) expect(inMatchCosmetic.error.code).toBe('MATCH_IN_PROGRESS');

    manager.stepRoomSimulation(code, Math.ceil((KICKOFF_COUNTDOWN_SECONDS + 25) * TICK_RATE), 10_000);
    const afterPlaySnap = engine.getSnapshot();
    expect(afterPlaySnap.powerShotPickup).toBeNull();
    expect(afterPlaySnap.superKeeperPickup).toBeNull();
    expect(afterPlaySnap.superSpeedPickup).toBeNull();
    expect(afterPlaySnap.superKeeperRemaining).toEqual({ A: 0, B: 0 });

    // 6. Finish match and vote rematch -> cosmetics & superPowersEnabled preserved in rematch snapshot
    engine.forceFinish('A', 'host_ended');
    expect(manager.voteRematch('host').ok).toBe(true);
    const rematchRes = manager.voteRematch('guest');
    expect(rematchRes.ok).toBe(true);
    if (rematchRes.ok) expect(rematchRes.data.rematch.starting).toBe(true);

    const rematchEngine = manager.getRoomEngine(code)!;
    expect(rematchEngine.settings.superPowersEnabled).toBe(false);
    const rematchSnap = rematchEngine.getSnapshot();
    expect(rematchSnap.players.find((p) => p.id === 'host')?.cosmetic).toBe('crown');
    expect(rematchSnap.players.find((p) => p.id === 'guest')?.cosmetic).toBe('angry_brows');
    manager.stepRoomSimulation(code, Math.ceil((KICKOFF_COUNTDOWN_SECONDS + 25) * TICK_RATE), 50_000);
    expect(rematchEngine.getSnapshot().powerShotPickup).toBeNull();
    expect(rematchEngine.getSnapshot().superKeeperPickup).toBeNull();
    expect(rematchEngine.getSnapshot().superSpeedPickup).toBeNull();

    // 7. Solo training lobby supports superPowersEnabled (false and true) and new hair cosmetics
    const trainRes = manager.startTraining('solo', 'Antrenor', {
      format: '1v1',
      superPowersEnabled: false,
      cosmetic: 'curly_hair',
    });
    expect(trainRes.ok).toBe(true);
    if (trainRes.ok) {
      expect(trainRes.data.room.status).toBe('waiting');
      expect(trainRes.data.room.isTraining).toBe(true);
      expect(trainRes.data.room.settings.superPowersEnabled).toBe(false);
      expect(trainRes.data.room.players[0].cosmetic).toBe('curly_hair');
      const trainCode = trainRes.data.room.code;
      expect(manager.startTrainingMatch('solo').ok).toBe(true);
      manager.stepRoomSimulation(
        trainCode,
        Math.ceil((KICKOFF_COUNTDOWN_SECONDS + 25) * TICK_RATE),
        90_000
      );
      const trainSnap = manager.getRoomEngine(trainCode)!.getSnapshot();
      expect(trainSnap.players[0].cosmetic).toBe('curly_hair');
      expect(trainSnap.powerShotPickup).toBeNull();
      expect(trainSnap.superKeeperPickup).toBeNull();
      expect(trainSnap.superSpeedPickup).toBeNull();
      expect(trainSnap.superKeeperRemaining).toEqual({ A: 0, B: 0 });
    }
  });
});
