import { describe, expect, it } from 'vitest';
import {
  EMOTE_DURATION_MS,
  EMOTE_TYPES,
  FIELD_PRESETS,
  FIXED_DT,
  FORMAT_PHYSICS_OVERRIDES,
  GOAL_CELEBRATION_SECONDS,
  KICKOFF_COUNTDOWN_SECONDS,
  KICKOFF_LOCK_TIMEOUT_SECONDS,
  PHYSICS,
  TICK_RATE,
  getFormatPhysics,
  type MatchFormat,
  type MatchSettings,
  type PlayerInput,
} from '@breakball/shared';
import { PhysicsEngine, type MatchParticipant } from '../physics/PhysicsEngine.js';

function createBaseInput(overrides: Partial<PlayerInput> = {}): PlayerInput {
  return {
    seq: 1,
    moveX: 0,
    moveY: 0,
    kick: false,
    dash: false,
    combo: false,
    ...overrides,
  };
}

function advanceTicks(engine: PhysicsEngine, ticks: number) {
  let snap = engine.getSnapshot();
  for (let i = 0; i < ticks; i++) {
    snap = engine.step(FIXED_DT, 1000 + i * 16);
  }
  return snap;
}

function advancePastCountdown(engine: PhysicsEngine) {
  return advanceTicks(engine, Math.ceil(KICKOFF_COUNTDOWN_SECONDS * TICK_RATE) + 1);
}

describe('PhysicsEngine (60 Hz server-authoritative)', () => {
  const defaultSettings: MatchSettings = {
    format: '1v1',
    durationSeconds: 180,
    scoreLimit: 3,
    fieldType: 'classic',
    superPowersEnabled: true,
  };

  const twoPlayers: MatchParticipant[] = [
    { id: 'pA', nickname: 'OyuncuA', team: 'A' },
    { id: 'pB', nickname: 'OyuncuB', team: 'B' },
  ];

  it('scales pitch dimensions accurately for 1v1, 2v2, and 3v3 formats', () => {
    const e1 = new PhysicsEngine({ ...defaultSettings, format: '1v1' }, twoPlayers);
    const e2 = new PhysicsEngine({ ...defaultSettings, format: '2v2' }, twoPlayers);
    const e3 = new PhysicsEngine({ ...defaultSettings, format: '3v3' }, twoPlayers);

    expect(e1.field).toEqual(FIELD_PRESETS['1v1']);
    expect(e2.field).toEqual(FIELD_PRESETS['2v2']);
    expect(e3.field).toEqual(FIELD_PRESETS['3v3']);
    expect(e1.field.width).toBeLessThan(e2.field.width);
    expect(e2.field.width).toBeLessThan(e3.field.width);
  });

  it('starts in kickoff countdown, locks movement, and transitions to playing after countdown', () => {
    const engine = new PhysicsEngine(defaultSettings, twoPlayers);
    const initialSnap = engine.getSnapshot();
    expect(initialSnap.phase).toBe('countdown');
    const startX = initialSnap.players.find((p) => p.id === 'pA')!.x;

    // Input during countdown should not move players
    engine.setPlayerInput('pA', createBaseInput({ moveX: 1, dash: true }));
    const midCountdown = advanceTicks(engine, 60); // 1 second
    expect(midCountdown.phase).toBe('countdown');
    expect(midCountdown.players.find((p) => p.id === 'pA')!.x).toBe(startX);
    expect(midCountdown.players.find((p) => p.id === 'pA')!.dashCharges).toBe(3);

    // Finish remaining 2 seconds of countdown
    const playingSnap = advanceTicks(engine, 121);
    expect(playingSnap.phase).toBe('playing');
  });

  it('accelerates, normalizes diagonal input, and applies damping smoothly', () => {
    const engine = new PhysicsEngine(defaultSettings, twoPlayers);
    advancePastCountdown(engine);

    // Diagonal input (1, 1) must be normalized so speed doesn't exceed straight movement
    engine.setPlayerInput('pA', createBaseInput({ moveX: 1, moveY: 1 }));
    const movingSnap = advanceTicks(engine, 45);
    const pA = movingSnap.players.find((p) => p.id === 'pA')!;
    const speed = Math.hypot(pA.vx, pA.vy);

    expect(speed).toBeGreaterThan(170);
    expect(speed).toBeLessThanOrEqual(PHYSICS.playerMaxSpeed + 2);

    // Releasing input slows player down via friction/damping
    engine.setPlayerInput('pA', createBaseInput({ moveX: 0, moveY: 0 }));
    const coastSnap = advanceTicks(engine, 30);
    const pASlowed = coastSnap.players.find((p) => p.id === 'pA')!;
    expect(Math.hypot(pASlowed.vx, pASlowed.vy)).toBeLessThan(speed * 0.2);
  });

  it('resolves player-player and player-ball collisions without overlap', () => {
    const engine = new PhysicsEngine(defaultSettings, twoPlayers);
    advancePastCountdown(engine);

    const debug = engine.getDebugState();
    const pA = debug.players.get('pA')!;
    const pB = debug.players.get('pB')!;

    // Place two players overlapping and moving toward each other
    pA.x = 400;
    pA.y = 270;
    pA.vx = 200;
    pB.x = 420;
    pB.y = 270;
    pB.vx = -200;

    // Place ball right in front of pA with pA moving toward it
    pA.vy = 150;
    debug.ball.x = 400;
    debug.ball.y = 270 + PHYSICS.playerRadius + PHYSICS.ballRadius - 5;
    debug.ball.vx = 0;
    debug.ball.vy = 0;

    const snap = engine.step(FIXED_DT);
    const sA = snap.players.find((p) => p.id === 'pA')!;
    const sB = snap.players.find((p) => p.id === 'pB')!;

    const playerDist = Math.hypot(sB.x - sA.x, sB.y - sA.y);
    expect(playerDist).toBeGreaterThanOrEqual(PHYSICS.playerRadius * 2 - 0.5);
    expect(sA.vx).toBeLessThan(0);
    expect(sB.vx).toBeGreaterThan(0);

    // Ball should be pushed away and record last touch
    expect(snap.ball.vy).toBeGreaterThan(0);
    expect(snap.ball.lastTouchedBy).toBe('pA');
    expect(snap.ball.lastTouchedTeam).toBe('A');
  });

  it('bounces ball off walls, rounded corners, and goal posts', () => {
    const engine = new PhysicsEngine(defaultSettings, twoPlayers);
    advancePastCountdown(engine);

    const debug = engine.getDebugState();
    const { width, height, goalWidth, cornerRadius } = engine.field;
    const goalTop = (height - goalWidth) / 2;

    // 1. Top wall bounce
    debug.ball.x = width / 2;
    debug.ball.y = PHYSICS.ballRadius + 1;
    debug.ball.vx = 0;
    debug.ball.vy = -400;
    const wallSnap = engine.step(FIXED_DT);
    expect(wallSnap.ball.vy).toBeGreaterThan(0);
    expect(wallSnap.events.some((e) => e.type === 'bounce_wall')).toBe(true);

    // 2. Rounded top-left corner keeps ball inside curved arc
    debug.ball.x = 5;
    debug.ball.y = 5;
    debug.ball.vx = -300;
    debug.ball.vy = -300;
    const cornerSnap = engine.step(FIXED_DT);
    const distFromCornerCenter = Math.hypot(
      cornerSnap.ball.x - cornerRadius,
      cornerSnap.ball.y - cornerRadius
    );
    expect(distFromCornerCenter).toBeLessThanOrEqual(cornerRadius - PHYSICS.ballRadius + 0.5);

    // 3. Goalpost ricochet at (0, goalTop)
    debug.ball.x = engine.field.postRadius + PHYSICS.ballRadius + 2;
    debug.ball.y = goalTop;
    debug.ball.vx = -400;
    debug.ball.vy = 0;
    const postSnap = engine.step(FIXED_DT);
    expect(postSnap.ball.vx).toBeGreaterThan(0);
    expect(postSnap.events.some((e) => e.type === 'bounce_post')).toBe(true);
  });

  it('executes kick when within range (<= 45px) and rejects kicks outside range', () => {
    const engine = new PhysicsEngine(defaultSettings, twoPlayers);
    advancePastCountdown(engine);

    const debug = engine.getDebugState();
    const pA = debug.players.get('pA')!;

    // 1. Classic close-gap shot (34px <= 45px kickRange) connects strongly
    pA.x = 300;
    pA.y = 270;
    pA.vx = 0;
    pA.vy = 0;
    debug.ball.x = 334;
    debug.ball.y = 270;
    debug.ball.vx = 0;
    debug.ball.vy = 0;

    engine.setPlayerInput('pA', createBaseInput({ kick: true }));
    const closeSnap = engine.step(FIXED_DT);
    expect(closeSnap.ball.vx).toBeGreaterThanOrEqual(PHYSICS.kickImpulse * 0.9);
    expect(closeSnap.ball.lastTouchedBy).toBe('pA');
    expect(closeSnap.players.find((p) => p.id === 'pA')!.kickTriggered).toBe(true);
    expect(closeSnap.events.some((e) => e.type === 'kick')).toBe(true);

    // 2. Near-max range (44px <= 45px) connects once cooldown clears
    advanceTicks(engine, 25); // clear kick cooldown
    pA.x = 300;
    pA.y = 270;
    pA.vx = 0;
    pA.vy = 0;
    debug.ball.x = 344;
    debug.ball.y = 270;
    debug.ball.vx = 0;
    debug.ball.vy = 0;

    const nearEdgeSnap = engine.step(FIXED_DT);
    expect(nearEdgeSnap.ball.vx).toBeGreaterThanOrEqual(PHYSICS.kickImpulse * 0.9);
    expect(nearEdgeSnap.players.find((p) => p.id === 'pA')!.kickTriggered).toBe(true);
    expect(nearEdgeSnap.events.some((e) => e.type === 'kick')).toBe(true);

    // 3. Exact kickRange boundary (45px) also connects once cooldown clears
    advanceTicks(engine, 25); // clear kick cooldown
    pA.x = 300;
    pA.y = 270;
    pA.vx = 0;
    pA.vy = 0;
    debug.ball.x = 300 + PHYSICS.kickRange;
    debug.ball.y = 270;
    debug.ball.vx = 0;
    debug.ball.vy = 0;
    const edgeSnap = engine.step(FIXED_DT);
    expect(edgeSnap.ball.vx).toBeGreaterThanOrEqual(PHYSICS.kickImpulse * 0.9);
    expect(edgeSnap.players.find((p) => p.id === 'pA')!.kickTriggered).toBe(true);

    // 4. Just outside kickRange (47px > 45px) must NOT connect
    advanceTicks(engine, 25); // clear kick cooldown
    pA.x = 300;
    pA.y = 270;
    pA.vx = 0;
    pA.vy = 0;
    debug.ball.x = 347;
    debug.ball.y = 270;
    debug.ball.vx = 0;
    debug.ball.vy = 0;
    const outsideSnap = engine.step(FIXED_DT);
    expect(outsideSnap.ball.vx).toBe(0);
    expect(outsideSnap.players.find((p) => p.id === 'pA')!.kickTriggered).toBe(false);
    expect(outsideSnap.events.some((e) => e.type === 'kick')).toBe(false);

    // 5. Ball far out of kick range should not be kicked
    debug.ball.x = 600;
    debug.ball.y = 270;
    debug.ball.vx = 0;
    debug.ball.vy = 0;
    advanceTicks(engine, 25); // clear kick cooldown
    const farSnap = engine.step(FIXED_DT);
    expect(farSnap.ball.vx).toBe(0);
    expect(farSnap.players.find((p) => p.id === 'pA')!.kickTriggered).toBe(false);
  });

  it('enforces dash 3-charge pool, rising-edge trigger, and exact 6-second recharge per charge', () => {
    const engine = new PhysicsEngine(defaultSettings, twoPlayers);
    advancePastCountdown(engine);

    const getPA = () => engine.getSnapshot().players.find((p) => p.id === 'pA')!;
    expect(getPA().dashCharges).toBe(3);

    // 1st dash (rising edge)
    engine.setPlayerInput('pA', createBaseInput({ moveX: 1, dash: true }));
    const dash1 = engine.step(FIXED_DT);
    const p1 = dash1.players.find((p) => p.id === 'pA')!;
    expect(p1.dashTriggered).toBe(true);
    expect(p1.dashCharges).toBe(2);
    expect(p1.vx).toBeGreaterThan(335);

    // Holding dash continuously must NOT consume charges 2 & 3
    advanceTicks(engine, 30);
    expect(getPA().dashCharges).toBe(2);

    // Release and trigger 2nd dash
    engine.setPlayerInput('pA', createBaseInput({ moveX: 1, dash: false }));
    engine.step(FIXED_DT);
    engine.setPlayerInput('pA', createBaseInput({ moveX: 1, dash: true }));
    engine.step(FIXED_DT);
    expect(getPA().dashCharges).toBe(1);

    // Wait cooldown, release, and trigger 3rd dash
    engine.setPlayerInput('pA', createBaseInput({ moveX: 1, dash: false }));
    advanceTicks(engine, 20);
    engine.setPlayerInput('pA', createBaseInput({ moveX: 1, dash: true }));
    engine.step(FIXED_DT);
    expect(getPA().dashCharges).toBe(0);

    // Attempting 4th dash with 0 charges does not trigger
    engine.setPlayerInput('pA', createBaseInput({ moveX: 1, dash: false }));
    advanceTicks(engine, 20);
    engine.setPlayerInput('pA', createBaseInput({ moveX: 1, dash: true }));
    const noChargeSnap = engine.step(FIXED_DT);
    expect(noChargeSnap.players.find((p) => p.id === 'pA')!.dashTriggered).toBe(false);
    expect(noChargeSnap.players.find((p) => p.id === 'pA')!.dashCharges).toBe(0);

    // Fresh engine to test exact 6-second (360 ticks @ 60Hz) recharge timing
    const rechargeEngine = new PhysicsEngine(defaultSettings, twoPlayers);
    advancePastCountdown(rechargeEngine);

    rechargeEngine.setPlayerInput('pA', createBaseInput({ moveX: 1, dash: true }));
    rechargeEngine.step(FIXED_DT); // consumes 1 charge -> 2 left
    rechargeEngine.setPlayerInput('pA', createBaseInput({ moveX: 0, dash: false }));
    expect(rechargeEngine.getSnapshot().players.find((p) => p.id === 'pA')!.dashCharges).toBe(2);

    // After 359 ticks (5.983s), still 2 charges
    advanceTicks(rechargeEngine, 359);
    expect(rechargeEngine.getSnapshot().players.find((p) => p.id === 'pA')!.dashCharges).toBe(2);

    // On tick 360 (6.000s), 3rd charge is restored!
    advanceTicks(rechargeEngine, 1);
    expect(rechargeEngine.getSnapshot().players.find((p) => p.id === 'pA')!.dashCharges).toBe(3);
  });

  it('detects goals, runs celebration and post-goal countdown, and finishes at score limit', () => {
    const engine = new PhysicsEngine(
      {
        ...defaultSettings,
        format: '1v1',
        durationSeconds: 180,
        scoreLimit: 2 as unknown as 3,
        fieldType: 'classic',
      },
      twoPlayers
    );
    advancePastCountdown(engine);

    const scoreGoalForTeamA = () => {
      const debug = engine.getDebugState();
      debug.ball.x = engine.field.width + PHYSICS.ballRadius + 2;
      debug.ball.y = engine.field.height / 2;
      debug.ball.vx = 100;
      debug.ball.vy = 0;
      debug.ball.lastTouchedBy = 'pA';
      debug.ball.lastTouchedTeam = 'A';
      return engine.step(FIXED_DT);
    };

    // Goal 1 (1-0)
    const g1 = scoreGoalForTeamA();
    expect(g1.score).toEqual({ A: 1, B: 0 });
    expect(g1.phase).toBe('goal_scored');
    expect(g1.lastGoal?.scoringTeam).toBe('A');
    expect(g1.lastGoal?.isOwnGoal).toBe(false);
    expect(g1.events.some((e) => e.type === 'goal')).toBe(true);

    // After celebration, resets to center and enters kickoff countdown
    const afterCelebration = advanceTicks(
      engine,
      Math.ceil(GOAL_CELEBRATION_SECONDS * TICK_RATE) + 1
    );
    expect(afterCelebration.phase).toBe('countdown');
    expect(afterCelebration.ball.x).toBe(engine.field.width / 2);
    expect(afterCelebration.ball.y).toBe(engine.field.height / 2);

    // Finish post-goal countdown
    advancePastCountdown(engine);
    expect(engine.getSnapshot().phase).toBe('playing');

    // Goal 2 reaches score limit (2-0) -> celebration -> finished
    const g2 = scoreGoalForTeamA();
    expect(g2.score).toEqual({ A: 2, B: 0 });
    expect(g2.winner).toBe('A');

    const finished = advanceTicks(engine, Math.ceil(GOAL_CELEBRATION_SECONDS * TICK_RATE) + 1);
    expect(finished.phase).toBe('finished');
    expect(finished.winner).toBe('A');

    const summary = engine.consumeEndSummaryIfFinished();
    expect(summary).not.toBeNull();
    expect(summary?.reason).toBe('score_limit');
    expect(summary?.winner).toBe('A');
    expect(summary?.goals).toHaveLength(2);
  });

  it('enters Golden Goal overtime on tie at regulation end and finishes on next goal', () => {
    const engine = new PhysicsEngine(
      { ...defaultSettings, format: '1v1', durationSeconds: 120, scoreLimit: 3, fieldType: 'classic' },
      twoPlayers
    );
    advancePastCountdown(engine);

    // Advance full 120s with 0-0 score and capture events on transition tick
    let sawOvertimeStart = false;
    let otSnap = engine.getSnapshot();
    for (let i = 0; i < 120 * TICK_RATE; i++) {
      otSnap = engine.step(FIXED_DT, 5000 + i * 16);
      if (otSnap.events.some((e) => e.type === 'overtime_start')) {
        sawOvertimeStart = true;
      }
    }
    expect(otSnap.timeRemaining).toBe(0);
    expect(otSnap.phase).toBe('overtime');
    expect(sawOvertimeStart).toBe(true);

    // Score Golden Goal for Team B (into left goal x < -ballRadius)
    const debug = engine.getDebugState();
    debug.ball.x = -PHYSICS.ballRadius - 2;
    debug.ball.y = engine.field.height / 2;
    debug.ball.vx = -100;
    debug.ball.lastTouchedBy = 'pB';
    debug.ball.lastTouchedTeam = 'B';

    const goldenGoalSnap = engine.step(FIXED_DT);
    expect(goldenGoalSnap.score).toEqual({ A: 0, B: 1 });
    expect(goldenGoalSnap.winner).toBe('B');

    const endSnap = advanceTicks(engine, Math.ceil(GOAL_CELEBRATION_SECONDS * TICK_RATE) + 1);
    expect(endSnap.phase).toBe('finished');

    const summary = engine.consumeEndSummaryIfFinished();
    expect(summary?.reason).toBe('golden_goal');
    expect(summary?.wasOvertime).toBe(true);
    expect(summary?.winner).toBe('B');
  });

  it('uses exact v0.9.8 tuned physics, enlarged goal dimensions, kickoff timeout, emote, PowerShot, and SuperKeeper constants', () => {
    expect(PHYSICS.playerRadius).toBe(19.95);
    expect(PHYSICS.ballRadius).toBe(11.73);
    expect(PHYSICS.kickRange).toBe(45);
    expect(PHYSICS.playerAcceleration).toBe(1256.85);
    expect(PHYSICS.playerMaxSpeed).toBe(188.53);
    expect(PHYSICS.dashRechargeMs).toBe(6000);
    expect(PHYSICS.dashImpulse).toBe(347.13);
    expect(PHYSICS.dashMaxSpeed).toBe(406.98);
    expect(PHYSICS.ballMaxSpeed).toBe(744.8);
    expect(PHYSICS.kickImpulse).toBe(471.2);
    expect(PHYSICS.playerDamping).toBe(0.9);
    expect(PHYSICS.ballDamping).toBe(0.986);
    expect(FIELD_PRESETS['1v1'].goalWidth).toBe(176.4);
    expect(FIELD_PRESETS['1v1'].goalDepth).toBe(50.4);
    expect(FIELD_PRESETS['2v2'].goalWidth).toBe(205.8);
    expect(FIELD_PRESETS['2v2'].goalDepth).toBe(54.6);
    expect(FIELD_PRESETS['3v3'].goalWidth).toBe(235.2);
    expect(FIELD_PRESETS['3v3'].goalDepth).toBe(58.8);
    expect(PHYSICS.powerShotRadius).toBe(11.73);
    expect(PHYSICS.powerShotDurationMs).toBe(10_000);
    expect(PHYSICS.powerShotKickMultiplier).toBe(1.25);
    expect(PHYSICS.powerShotFirstSpawnMinMs).toBe(8_000);
    expect(PHYSICS.powerShotFirstSpawnMaxMs).toBe(12_000);
    expect(PHYSICS.powerShotRespawnMinMs).toBe(18_000);
    expect(PHYSICS.powerShotRespawnMaxMs).toBe(24_000);
    expect(PHYSICS.superKeeperRadius).toBe(11.73);
    expect(PHYSICS.superKeeperDurationMs).toBe(5_000);
    expect(PHYSICS.superKeeperRestitution).toBe(0.88);
    expect(PHYSICS.superKeeperFirstSpawnMinMs).toBe(12_000);
    expect(PHYSICS.superKeeperFirstSpawnMaxMs).toBe(18_000);
    expect(PHYSICS.superKeeperRespawnMinMs).toBe(22_000);
    expect(PHYSICS.superKeeperRespawnMaxMs).toBe(30_000);
    expect(PHYSICS.superSpeedRadius).toBe(11.73);
    expect(PHYSICS.superSpeedDurationMs).toBe(5_000);
    expect(PHYSICS.superSpeedMultiplier).toBe(1.15);
    expect(PHYSICS.superSpeedFirstSpawnMinMs).toBe(10_000);
    expect(PHYSICS.superSpeedFirstSpawnMaxMs).toBe(15_000);
    expect(PHYSICS.superSpeedRespawnMinMs).toBe(20_000);
    expect(PHYSICS.superSpeedRespawnMaxMs).toBe(26_000);
    expect(KICKOFF_LOCK_TIMEOUT_SECONDS).toBe(10);
    expect(EMOTE_TYPES).toEqual(['laugh', 'angry', 'surprised']);
    expect(EMOTE_DURATION_MS).toBe(3_000);
  });

  it('handles goal detection, goalpost ricochets, and SuperKeeper shield accurately with +5% enlarged goal dimensions', () => {
    const engine = new PhysicsEngine(defaultSettings, twoPlayers);
    advancePastCountdown(engine);

    const { width, height, goalWidth, postRadius } = engine.field;
    expect(goalWidth).toBe(176.4);
    const goalTop = (height - goalWidth) / 2;
    const goalBottom = (height + goalWidth) / 2;
    // y = height/2 + 86 is inside enlarged 176.4px goal (half = 88.2), outside old 168px goal (half = 84)
    const expandedBandY = height / 2 + 86;

    // 1. Goalpost collision at new enlarged goalBottom
    const debug = engine.getDebugState();
    debug.ball.x = width - postRadius - PHYSICS.ballRadius - 1;
    debug.ball.y = goalBottom;
    debug.ball.vx = 400;
    debug.ball.vy = 0;
    const postSnap = engine.step(FIXED_DT);
    expect(postSnap.ball.vx).toBeLessThan(0);
    expect(postSnap.events.some((e) => e.type === 'bounce_post')).toBe(true);

    // 2. SuperKeeper shield blocks high-speed shot inside the newly expanded goal mouth band
    debug.superKeeperRemainingMs.B = PHYSICS.superKeeperDurationMs;
    debug.ball.x = width - 8;
    debug.ball.y = expandedBandY;
    debug.ball.vx = 700;
    debug.ball.vy = 0;
    const shieldSnap = engine.step(FIXED_DT);
    expect(shieldSnap.phase).toBe('playing');
    expect(shieldSnap.score).toEqual({ A: 0, B: 0 });
    expect(shieldSnap.ball.vx).toBeLessThan(-500);
    expect(shieldSnap.events.some((e) => e.type === 'superkeeper_block' && e.team === 'B')).toBe(
      true
    );

    // 3. Without SuperKeeper shield, ball crossing line in the newly expanded band (goalTop + 2.2) scores a goal
    debug.superKeeperRemainingMs.B = 0;
    debug.ball.x = width + PHYSICS.ballRadius + 2;
    debug.ball.y = goalTop + 2.2;
    debug.ball.vx = 120;
    debug.ball.vy = 0;
    debug.ball.lastTouchedBy = 'pA';
    debug.ball.lastTouchedTeam = 'A';
    const goalSnap = engine.step(FIXED_DT);
    expect(goalSnap.phase).toBe('goal_scored');
    expect(goalSnap.score).toEqual({ A: 1, B: 0 });
  });

  it('emits bounce_net events with team ownership on back and side goal net impacts (including celebration)', () => {
    const engine = new PhysicsEngine(defaultSettings, twoPlayers);
    advancePastCountdown(engine);

    const debug = engine.getDebugState();
    const { width, height, goalWidth, goalDepth } = engine.field;
    const goalTop = (height - goalWidth) / 2;
    const goalBottom = (height + goalWidth) / 2;

    // 1. Left goal back net (Team A's net)
    debug.ball.x = -goalDepth + PHYSICS.ballRadius + 1;
    debug.ball.y = height / 2;
    debug.ball.vx = -225;
    debug.ball.vy = 0;
    const leftBackSnap = engine.step(FIXED_DT);
    const leftNetEvent = leftBackSnap.events.find((e) => e.type === 'bounce_net');
    expect(leftNetEvent).toBeDefined();
    expect(leftNetEvent?.team).toBe('A');
    expect(leftNetEvent?.intensity).toBeGreaterThan(0.4);
    expect(leftNetEvent?.intensity).toBeLessThanOrEqual(1);

    // 2. Right goal back net during goal_scored celebration (Team B's net)
    // Note: step above already entered goal_scored since x < -ballRadius
    expect(leftBackSnap.phase).toBe('goal_scored');
    debug.ball.x = width + goalDepth - PHYSICS.ballRadius - 1;
    debug.ball.y = height / 2;
    debug.ball.vx = 300;
    debug.ball.vy = 0;
    const rightBackSnap = engine.step(FIXED_DT);
    expect(rightBackSnap.phase).toBe('goal_scored');
    const rightNetEvent = rightBackSnap.events.find((e) => e.type === 'bounce_net');
    expect(rightNetEvent).toBeDefined();
    expect(rightNetEvent?.team).toBe('B');

    // 3. Side net (top and bottom inside right goal pocket)
    debug.ball.x = width + 20;
    debug.ball.y = goalTop + PHYSICS.ballRadius + 0.5;
    debug.ball.vx = 0;
    debug.ball.vy = -180;
    const topSideSnap = engine.step(FIXED_DT);
    const topSideEvent = topSideSnap.events.find((e) => e.type === 'bounce_net');
    expect(topSideEvent).toBeDefined();
    expect(topSideEvent?.team).toBe('B');

    debug.ball.x = -20;
    debug.ball.y = goalBottom - PHYSICS.ballRadius - 0.5;
    debug.ball.vx = 0;
    debug.ball.vy = 180;
    const bottomSideSnap = engine.step(FIXED_DT);
    const bottomSideEvent = bottomSideSnap.events.find((e) => e.type === 'bounce_net');
    expect(bottomSideEvent).toBeDefined();
    expect(bottomSideEvent?.team).toBe('A');

    // 4. Soft touch <= 25 impact does NOT emit bounce_net
    debug.ball.x = -goalDepth + PHYSICS.ballRadius + 0.1;
    debug.ball.y = height / 2;
    debug.ball.vx = -20;
    debug.ball.vy = 0;
    const softSnap = engine.step(FIXED_DT);
    expect(softSnap.events.some((e) => e.type === 'bounce_net')).toBe(false);
  });

  it('tracks assists across dribbles, enforces 8s window, ignores opponent touches/own goals, and retains disconnected players in stats', () => {
    const fourPlayers: MatchParticipant[] = [
      { id: 'a1', nickname: 'AsistciA', team: 'A' },
      { id: 'a2', nickname: 'GolcuA', team: 'A' },
      { id: 'b1', nickname: 'DefansB', team: 'B' },
      { id: 'b2', nickname: 'ForvetB', team: 'B' },
    ];
    const engine = new PhysicsEngine(
      { ...defaultSettings, format: '2v2', durationSeconds: 180, scoreLimit: 5, fieldType: 'classic' },
      fourPlayers
    );
    advancePastCountdown(engine);

    const kickBallWith = (playerId: string) => {
      const debug = engine.getDebugState();
      // Park other players away from the ball so only the intended kicker contacts it
      let parkIndex = 0;
      for (const [id, p] of debug.players.entries()) {
        if (id !== playerId) {
          p.x = 120 + parkIndex * 80;
          p.y = 80;
          p.vx = 0;
          p.vy = 0;
          parkIndex += 1;
        }
      }
      const player = debug.players.get(playerId)!;
      player.x = 500;
      player.y = engine.field.height / 2;
      player.vx = 0;
      player.vy = 0;
      player.kickCooldownMs = 0;
      debug.ball.x = 500 + 31.8;
      debug.ball.y = engine.field.height / 2;
      debug.ball.vx = 0;
      debug.ball.vy = 0;
      engine.setPlayerInput(playerId, createBaseInput({ kick: true }));
      engine.step(FIXED_DT);
      engine.setPlayerInput(playerId, createBaseInput({ kick: false }));
    };

    const pushBallIntoGoal = (scoringTeam: 'A' | 'B') => {
      const debug = engine.getDebugState();
      debug.ball.x =
        scoringTeam === 'A'
          ? engine.field.width + PHYSICS.ballRadius + 2
          : -PHYSICS.ballRadius - 2;
      debug.ball.y = engine.field.height / 2;
      debug.ball.vx = scoringTeam === 'A' ? 100 : -100;
      debug.ball.vy = 0;
      return engine.step(FIXED_DT);
    };

    const resumeAfterGoal = () => {
      advanceTicks(engine, Math.ceil(GOAL_CELEBRATION_SECONDS * TICK_RATE) + 1);
      advancePastCountdown(engine);
    };

    // Goal 1: a1 passes -> a2 dribbles (3 consecutive kicks) -> scores within 8s => assist credited to a1!
    kickBallWith('a1');
    advanceTicks(engine, 60); // 1s
    kickBallWith('a2');
    advanceTicks(engine, 30); // 1.5s
    kickBallWith('a2');
    advanceTicks(engine, 30); // 2.0s
    kickBallWith('a2');
    const goal1 = pushBallIntoGoal('A');
    expect(goal1.lastGoal?.scorerId).toBe('a2');
    expect(goal1.lastGoal?.assisterId).toBe('a1');
    expect(goal1.lastGoal?.assisterNickname).toBe('AsistciA');
    expect(goal1.lastGoal?.isOwnGoal).toBe(false);

    // a1 leaves mid-match -> stats must still be preserved at match end
    engine.removePlayer('a1');
    resumeAfterGoal();

    // Goal 2: kickoff reset cleared touch history; b1 touches -> a2 scores (opponent touch) => no assist
    kickBallWith('b1');
    advanceTicks(engine, 10);
    kickBallWith('a2');
    const goal2 = pushBallIntoGoal('A');
    expect(goal2.lastGoal?.scorerId).toBe('a2');
    expect(goal2.lastGoal?.assisterId).toBeNull();
    resumeAfterGoal();

    // Goal 3: unlock Team B kickoff first, then own goal (a2 -> b1 into B's own net, scoringTeam = A) => isOwnGoal = true, assister = null
    kickBallWith('b2');
    advanceTicks(engine, 10);
    kickBallWith('a2');
    advanceTicks(engine, 10);
    kickBallWith('b1');
    const goal3 = pushBallIntoGoal('A');
    expect(goal3.lastGoal?.scoringTeam).toBe('A');
    expect(goal3.lastGoal?.scorerId).toBe('b1');
    expect(goal3.lastGoal?.isOwnGoal).toBe(true);
    expect(goal3.lastGoal?.assisterId).toBeNull();
    resumeAfterGoal();

    // Goal 4: b1 passes to b2, >8 seconds elapse (490 ticks) before b2 scores => expired assist window => null
    kickBallWith('b1');
    advanceTicks(engine, 490);
    kickBallWith('b2');
    const goal4 = pushBallIntoGoal('B');
    expect(goal4.lastGoal?.scorerId).toBe('b2');
    expect(goal4.lastGoal?.assisterId).toBeNull();

    const summary = engine.forceFinish('A', 'host_ended');
    expect(summary.playerStats).toHaveLength(4);
    const statA1 = summary.playerStats.find((s) => s.playerId === 'a1')!;
    const statA2 = summary.playerStats.find((s) => s.playerId === 'a2')!;
    const statB1 = summary.playerStats.find((s) => s.playerId === 'b1')!;
    const statB2 = summary.playerStats.find((s) => s.playerId === 'b2')!;

    expect(statA1).toMatchObject({ goals: 0, assists: 1, ownGoals: 0, isMvp: false });
    expect(statA2).toMatchObject({ goals: 2, assists: 0, ownGoals: 0, isMvp: true });
    expect(statB1).toMatchObject({ goals: 0, assists: 0, ownGoals: 1, isMvp: false });
    expect(statB2).toMatchObject({ goals: 1, assists: 0, ownGoals: 0, isMvp: false });
    expect(summary.mvpPlayerId).toBe('a2');
    expect(summary.playerStats[0].playerId).toBe('a2');
  });

  it('computes deterministic MVP with tie-breakers and returns null MVP on 0-0 / zero-point matches', () => {
    const fourPlayers: MatchParticipant[] = [
      { id: 'a1', nickname: 'Alpha1', team: 'A' },
      { id: 'a2', nickname: 'Alpha2', team: 'A' },
      { id: 'b1', nickname: 'Beta1', team: 'B' },
      { id: 'b2', nickname: 'Beta2', team: 'B' },
    ];

    // Case 1: 0-0 match -> mvpPlayerId is null
    const zeroEngine = new PhysicsEngine(
      { ...defaultSettings, format: '2v2', durationSeconds: 180, scoreLimit: 3, fieldType: 'classic' },
      fourPlayers
    );
    const zeroSummary = zeroEngine.forceFinish(null, 'host_ended');
    expect(zeroSummary.mvpPlayerId).toBeNull();
    expect(zeroSummary.playerStats.every((s) => s.isMvp === false)).toBe(true);

    // Case 2: Equal points (3 pts each) -> winning team tie-breaker picks winner's player
    const tieWinnerEngine = new PhysicsEngine(
      { ...defaultSettings, format: '2v2', durationSeconds: 180, scoreLimit: 3, fieldType: 'classic' },
      fourPlayers
    );
    advancePastCountdown(tieWinnerEngine);

    const scoreDirectly = (
      engine: PhysicsEngine,
      scoringTeam: 'A' | 'B',
      scorerId: string,
      scorerTeam: 'A' | 'B'
    ) => {
      const debug = engine.getDebugState();
      debug.ball.x =
        scoringTeam === 'A'
          ? engine.field.width + PHYSICS.ballRadius + 2
          : -PHYSICS.ballRadius - 2;
      debug.ball.y = engine.field.height / 2;
      debug.ball.vx = scoringTeam === 'A' ? 100 : -100;
      debug.ball.vy = 0;
      debug.ball.lastTouchedBy = scorerId;
      debug.ball.lastTouchedTeam = scorerTeam;
      engine.step(FIXED_DT);
      advanceTicks(engine, Math.ceil(GOAL_CELEBRATION_SECONDS * TICK_RATE) + 1);
      advancePastCountdown(engine);
    };

    // b1 scores 1 goal (3 pts), a2 scores 1 goal (3 pts), a1 scores 1 own goal? No, let's make A win 2-1:
    // b1 (1G = 3 pts), a2 (1G = 3 pts), a1 (1G = 3 pts). Winner = A.
    // Tie between a1 and a2 (both team A, 1G 0A 0OG): roster order picks a1 first!
    // Give a1 an own goal so a2 beats a1 via fewer ownGoals!
    scoreDirectly(tieWinnerEngine, 'B', 'b1', 'B'); // 0-1 (b1: 1G)
    scoreDirectly(tieWinnerEngine, 'A', 'a1', 'A'); // 1-1 (a1: 1G)
    scoreDirectly(tieWinnerEngine, 'A', 'a2', 'A'); // 2-1 (a2: 1G)
    scoreDirectly(tieWinnerEngine, 'B', 'a1', 'A'); // 2-2 (a1: 1OG)
    scoreDirectly(tieWinnerEngine, 'A', 'b2', 'B'); // 3-2 (b2: 1OG, Team A wins!)

    const tieSummary = tieWinnerEngine.consumeEndSummaryIfFinished() ?? tieWinnerEngine.getEndSummary();
    expect(tieSummary.winner).toBe('A');
    // a2 (3 pts, winner A, 1G, 0OG) > a1 (3 pts, winner A, 1G, 1OG) > b1 (3 pts, loser B, 1G, 0OG) > b2 (0 pts, 1OG)
    expect(tieSummary.mvpPlayerId).toBe('a2');
    expect(tieSummary.playerStats.map((s) => s.playerId)).toEqual(['a2', 'a1', 'b1', 'b2']);
    expect(tieSummary.playerStats[0].isMvp).toBe(true);
    expect(tieSummary.playerStats.slice(1).every((s) => !s.isMvp)).toBe(true);
  });

  it('enforces post-goal kickoff rules: conceding team owns kickoff, barriers hold under dash, scoring team cannot touch/kick ball, clock pauses until touch', () => {
    const engine = new PhysicsEngine(
      { ...defaultSettings, format: '1v1', durationSeconds: 180, scoreLimit: 5, fieldType: 'classic' },
      twoPlayers
    );
    const midX = engine.field.width / 2;
    const midY = engine.field.height / 2;
    const minCircleDist = engine.field.centerCircleRadius + PHYSICS.playerRadius;

    // 1. Initial 0-0 start has no kickoff lock
    expect(engine.getSnapshot().kickoffTeam).toBeNull();
    advancePastCountdown(engine);
    expect(engine.getSnapshot().kickoffTeam).toBeNull();

    // 2. Team A scores -> after celebration, Team B gets kickoff during countdown & playing
    {
      const debug = engine.getDebugState();
      debug.ball.x = engine.field.width + PHYSICS.ballRadius + 2;
      debug.ball.y = midY;
      debug.ball.vx = 100;
      debug.ball.vy = 0;
      debug.ball.lastTouchedBy = 'pA';
      debug.ball.lastTouchedTeam = 'A';
      const goalSnap = engine.step(FIXED_DT);
      expect(goalSnap.phase).toBe('goal_scored');
      expect(goalSnap.kickoffTeam).toBeNull();
    }

    const countdownSnap = advanceTicks(engine, Math.ceil(GOAL_CELEBRATION_SECONDS * TICK_RATE) + 1);
    expect(countdownSnap.phase).toBe('countdown');
    expect(countdownSnap.kickoffTeam).toBe('B');

    const playingSnap = advancePastCountdown(engine);
    expect(playingSnap.phase).toBe('playing');
    expect(playingSnap.kickoffTeam).toBe('B');
    const pausedTime = playingSnap.timeRemaining;

    // 3. Both teams try to dash across the halfway line (away from the ball vertically for B)
    {
      const debug = engine.getDebugState();
      const pA = debug.players.get('pA')!;
      const pB = debug.players.get('pB')!;
      pA.x = midX - PHYSICS.playerRadius - 10;
      pA.y = 80;
      pB.x = midX + PHYSICS.playerRadius + 10;
      pB.y = 80;
    }
    engine.setPlayerInput('pA', createBaseInput({ moveX: 1, dash: true }));
    engine.setPlayerInput('pB', createBaseInput({ moveX: -1, dash: true }));
    const afterDash = advanceTicks(engine, 45);
    const pAAfterHalf = afterDash.players.find((p) => p.id === 'pA')!;
    const pBAfterHalf = afterDash.players.find((p) => p.id === 'pB')!;

    expect(afterDash.kickoffTeam).toBe('B');
    expect(pAAfterHalf.x).toBeLessThanOrEqual(midX - PHYSICS.playerRadius + 0.05);
    expect(pBAfterHalf.x).toBeGreaterThanOrEqual(midX + PHYSICS.playerRadius - 0.05);

    // Match clock must remain frozen while awaiting kickoff touch
    expect(afterDash.timeRemaining).toBe(pausedTime);

    // 4. Scoring team (A) dashes straight into the center circle -> blocked outside circle & own half
    {
      const debug = engine.getDebugState();
      const pA = debug.players.get('pA')!;
      pA.x = midX - minCircleDist - 10;
      pA.y = midY;
      pA.vx = 0;
      pA.vy = 0;
      pA.dashCooldownMs = 0;
    }
    engine.setPlayerInput('pA', createBaseInput({ moveX: 1, dash: false }));
    engine.step(FIXED_DT);
    engine.setPlayerInput('pA', createBaseInput({ moveX: 1, dash: true, kick: true }));
    engine.setPlayerInput('pB', createBaseInput({ moveX: 0, dash: false }));
    const circleSnap = advanceTicks(engine, 30);
    const pACircle = circleSnap.players.find((p) => p.id === 'pA')!;
    const distFromCenter = Math.hypot(pACircle.x - midX, pACircle.y - midY);
    expect(distFromCenter).toBeGreaterThanOrEqual(minCircleDist - 0.05);
    expect(pACircle.x).toBeLessThanOrEqual(midX - PHYSICS.playerRadius + 0.05);
    expect(circleSnap.ball.x).toBe(midX);
    expect(circleSnap.ball.y).toBe(midY);
    expect(circleSnap.ball.vx).toBe(0);
    expect(circleSnap.kickoffTeam).toBe('B');
    expect(circleSnap.timeRemaining).toBe(pausedTime);

    // Double-layer guard: even if placed directly beside the ball, scoring team (A) cannot kick or collide with ball
    {
      const debug = engine.getDebugState();
      const pA = debug.players.get('pA')!;
      pA.x = midX - 25;
      pA.y = midY;
      pA.vx = 250;
      pA.vy = 0;
      pA.kickCooldownMs = 0;
    }
    engine.setPlayerInput('pA', createBaseInput({ moveX: 1, kick: true }));
    const blockedKickSnap = engine.step(FIXED_DT);
    const pABlocked = blockedKickSnap.players.find((p) => p.id === 'pA')!;
    expect(pABlocked.kickTriggered).toBe(false);
    expect(blockedKickSnap.ball.vx).toBe(0);
    expect(blockedKickSnap.ball.vy).toBe(0);
    expect(blockedKickSnap.ball.lastTouchedBy).toBeNull();
    expect(blockedKickSnap.kickoffTeam).toBe('B');
    expect(Math.hypot(pABlocked.x - midX, pABlocked.y - midY)).toBeGreaterThanOrEqual(
      minCircleDist - 0.05
    );

    // 5. Kickoff team (B) kicks the ball from own half -> kickoff unlocks, clock resumes, A can cross midline
    {
      const debug = engine.getDebugState();
      const pB = debug.players.get('pB')!;
      pB.x = midX + PHYSICS.kickRange - 5;
      pB.y = midY;
      pB.vx = 0;
      pB.vy = 0;
      pB.kickCooldownMs = 0;
    }
    engine.setPlayerInput('pA', createBaseInput({ moveX: 0, kick: false }));
    engine.setPlayerInput('pB', createBaseInput({ moveX: -1, kick: true }));
    const kickUnlockSnap = engine.step(FIXED_DT);
    expect(kickUnlockSnap.kickoffTeam).toBeNull();
    expect(kickUnlockSnap.ball.vx).toBeLessThan(-300);
    expect(kickUnlockSnap.players.find((p) => p.id === 'pB')!.kickTriggered).toBe(true);

    // Advance after unlock: clock counts down and Team A can cross into B's half freely
    {
      const debug = engine.getDebugState();
      const pA = debug.players.get('pA')!;
      pA.x = midX - PHYSICS.playerRadius;
      pA.y = 100;
    }
    engine.setPlayerInput('pA', createBaseInput({ moveX: 1, kick: false }));
    engine.setPlayerInput('pB', createBaseInput({ moveX: 0, kick: false }));
    const openPlaySnap = advanceTicks(engine, 40);
    expect(openPlaySnap.kickoffTeam).toBeNull();
    expect(openPlaySnap.timeRemaining).toBeLessThan(pausedTime);
    expect(openPlaySnap.players.find((p) => p.id === 'pA')!.x).toBeGreaterThan(midX + 10);

    // 6. Team B scores -> Team A gets kickoff, and unlocks via physical body touch (no kick)
    {
      const debug = engine.getDebugState();
      debug.ball.x = -PHYSICS.ballRadius - 2;
      debug.ball.y = midY;
      debug.ball.vx = -100;
      debug.ball.vy = 0;
      debug.ball.lastTouchedBy = 'pB';
      debug.ball.lastTouchedTeam = 'B';
      engine.step(FIXED_DT);
    }
    const cdA = advanceTicks(engine, Math.ceil(GOAL_CELEBRATION_SECONDS * TICK_RATE) + 1);
    expect(cdA.phase).toBe('countdown');
    expect(cdA.kickoffTeam).toBe('A');

    const playA = advancePastCountdown(engine);
    expect(playA.phase).toBe('playing');
    expect(playA.kickoffTeam).toBe('A');
    const pausedTimeA = playA.timeRemaining;

    // Team A approaches ball from own half without kicking -> physical collision unlocks kickoff
    {
      const debug = engine.getDebugState();
      const pA = debug.players.get('pA')!;
      pA.x = midX - PHYSICS.playerRadius - PHYSICS.ballRadius - 2;
      pA.y = midY;
      pA.vx = 180;
      pA.vy = 0;
    }
    engine.setPlayerInput('pA', createBaseInput({ moveX: 1, kick: false }));
    engine.setPlayerInput('pB', createBaseInput({ moveX: -1, kick: false }));
    const touchUnlockSnap = advanceTicks(engine, 5);
    expect(touchUnlockSnap.kickoffTeam).toBeNull();
    expect(touchUnlockSnap.ball.vx).toBeGreaterThan(0);
    expect(touchUnlockSnap.ball.lastTouchedBy).toBe('pA');
    expect(touchUnlockSnap.timeRemaining).toBeLessThan(pausedTimeA);

    // 7. Defensive unlock: if kickoff team has no remaining players, kickoffTeam clears to null
    {
      const debug = engine.getDebugState();
      debug.ball.x = engine.field.width + PHYSICS.ballRadius + 2;
      debug.ball.y = midY;
      debug.ball.vx = 100;
      debug.ball.vy = 0;
      engine.step(FIXED_DT);
    }
    advanceTicks(engine, Math.ceil(GOAL_CELEBRATION_SECONDS * TICK_RATE) + 1);
    advancePastCountdown(engine);
    expect(engine.getSnapshot().kickoffTeam).toBe('B');
    expect(engine.getSnapshot().kickoffLockRemaining).toBeGreaterThan(0);
    engine.removePlayer('pB');
    expect(engine.getSnapshot().kickoffTeam).toBeNull();
    expect(engine.getSnapshot().kickoffLockRemaining).toBe(0);
  });

  it('auto-unlocks post-goal kickoff after 10s timeout (frozen during countdown, resumes clock & PowerShot, clears on early touch)', () => {
    const engine = new PhysicsEngine(
      { ...defaultSettings, format: '1v1', durationSeconds: 180, scoreLimit: 5, fieldType: 'classic' },
      twoPlayers,
      () => 0
    );
    const midX = engine.field.width / 2;
    const midY = engine.field.height / 2;

    // Initial 0-0 kickoff has no lock
    expect(engine.getSnapshot().kickoffTeam).toBeNull();
    expect(engine.getSnapshot().kickoffLockRemaining).toBe(0);

    advanceTicks(engine, Math.ceil(KICKOFF_COUNTDOWN_SECONDS * TICK_RATE));
    expect(engine.getSnapshot().phase).toBe('playing');

    // Give pA an active PowerShot so we can verify it stays frozen during 10s lock and resumes on timeout
    engine.getDebugState().players.get('pA')!.powerShotRemainingMs = 10_000;

    // Team A scores -> celebration -> post-goal countdown with Team B kickoff lock = 10s
    {
      const debug = engine.getDebugState();
      debug.ball.x = engine.field.width + PHYSICS.ballRadius + 2;
      debug.ball.y = midY;
      debug.ball.vx = 100;
      debug.ball.vy = 0;
      debug.ball.lastTouchedBy = 'pA';
      debug.ball.lastTouchedTeam = 'A';
      engine.step(FIXED_DT);
    }

    const enterCountdown = advanceTicks(
      engine,
      Math.ceil(GOAL_CELEBRATION_SECONDS * TICK_RATE)
    );
    expect(enterCountdown.phase).toBe('countdown');
    expect(enterCountdown.kickoffTeam).toBe('B');
    expect(enterCountdown.kickoffLockRemaining).toBe(KICKOFF_LOCK_TIMEOUT_SECONDS);

    // Must NOT decrement during the entire 3s countdown
    const midCountdown = advanceTicks(engine, 90);
    expect(midCountdown.phase).toBe('countdown');
    expect(midCountdown.kickoffLockRemaining).toBe(KICKOFF_LOCK_TIMEOUT_SECONDS);

    const startPlay = advanceTicks(engine, 90);
    expect(startPlay.phase).toBe('playing');
    expect(startPlay.kickoffTeam).toBe('B');
    expect(startPlay.kickoffLockRemaining).toBe(KICKOFF_LOCK_TIMEOUT_SECONDS);

    const pausedTime = startPlay.timeRemaining;
    const pausedPowerShot = startPlay.players.find((p) => p.id === 'pA')!.powerShotRemaining;
    expect(pausedPowerShot).toBeGreaterThan(9.9);
    expect(enterCountdown.players.find((p) => p.id === 'pA')!.powerShotRemaining).toBe(
      pausedPowerShot
    );

    // Push Team A continuously against the center circle for 9.983s (599 ticks) -> still locked
    engine.setPlayerInput('pA', createBaseInput({ moveX: 1, kick: true }));
    engine.setPlayerInput('pB', createBaseInput({ moveX: 0, kick: false }));
    const justBeforeTimeout = advanceTicks(engine, KICKOFF_LOCK_TIMEOUT_SECONDS * TICK_RATE - 1);
    const pABefore = justBeforeTimeout.players.find((p) => p.id === 'pA')!;
    expect(justBeforeTimeout.kickoffTeam).toBe('B');
    expect(justBeforeTimeout.kickoffLockRemaining).toBeGreaterThan(0);
    expect(justBeforeTimeout.kickoffLockRemaining).toBeLessThanOrEqual(0.05);
    expect(justBeforeTimeout.timeRemaining).toBe(pausedTime);
    expect(pABefore.powerShotRemaining).toBe(pausedPowerShot);
    expect(Math.hypot(pABefore.x - midX, pABefore.y - midY)).toBeGreaterThanOrEqual(
      engine.field.centerCircleRadius + PHYSICS.playerRadius - 0.1
    );
    expect(justBeforeTimeout.ball.vx).toBe(0);

    // Tick 600 (exact 10.0s) -> lock auto-expires; clock & PowerShot resume and A can enter circle & kick ball
    const onTimeout = engine.step(FIXED_DT);
    expect(onTimeout.kickoffTeam).toBeNull();
    expect(onTimeout.kickoffLockRemaining).toBe(0);
    expect(onTimeout.timeRemaining).toBeLessThan(pausedTime);
    expect(onTimeout.players.find((p) => p.id === 'pA')!.powerShotRemaining).toBeLessThan(
      pausedPowerShot
    );

    // Scoring team A can now cross midline, enter center circle, and kick the center ball
    {
      const debug = engine.getDebugState();
      const pA = debug.players.get('pA')!;
      pA.x = midX - PHYSICS.kickRange + 6;
      pA.y = midY;
      pA.vx = 0;
      pA.vy = 0;
      pA.kickCooldownMs = 0;
    }
    engine.setPlayerInput('pA', createBaseInput({ moveX: 1, kick: true }));
    const aKickAfterTimeout = engine.step(FIXED_DT);
    expect(aKickAfterTimeout.ball.vx).toBeGreaterThan(400);
    expect(aKickAfterTimeout.ball.lastTouchedBy).toBe('pA');

    // Early touch/kick before 10s immediately zeroes kickoffLockRemaining
    {
      const debug = engine.getDebugState();
      debug.ball.x = engine.field.width + PHYSICS.ballRadius + 2;
      debug.ball.y = midY;
      debug.ball.vx = 100;
      debug.ball.vy = 0;
      engine.step(FIXED_DT);
    }
    advanceTicks(engine, Math.ceil(GOAL_CELEBRATION_SECONDS * TICK_RATE) + 1);
    advanceTicks(engine, Math.ceil(KICKOFF_COUNTDOWN_SECONDS * TICK_RATE));
    const after2s = advanceTicks(engine, 120);
    expect(after2s.kickoffTeam).toBe('B');
    expect(after2s.kickoffLockRemaining).toBeCloseTo(8, 1);

    {
      const debug = engine.getDebugState();
      const pB = debug.players.get('pB')!;
      pB.x = midX + PHYSICS.kickRange - 6;
      pB.y = midY;
      pB.vx = 0;
      pB.vy = 0;
      pB.kickCooldownMs = 0;
    }
    engine.setPlayerInput('pA', createBaseInput({ moveX: 0, kick: false }));
    engine.setPlayerInput('pB', createBaseInput({ moveX: -1, kick: true }));
    const earlyUnlock = engine.step(FIXED_DT);
    expect(earlyUnlock.kickoffTeam).toBeNull();
    expect(earlyUnlock.kickoffLockRemaining).toBe(0);
  });

  it('manages in-match player emotes across phases (3s lifetime, re-trigger refresh, auto-clear, rejects invalid/finished)', () => {
    const engine = new PhysicsEngine(defaultSettings, twoPlayers);

    // Default state: no active emote
    expect(engine.getSnapshot().players.every((p) => p.activeEmote === null && p.emoteRemaining === 0)).toBe(true);

    // Unknown player rejected
    expect(engine.triggerPlayerEmote('ghost', 'laugh')).toBe(false);

    // Trigger during countdown -> lasts exact 3.0s (180 ticks) across countdown -> playing
    expect(engine.triggerPlayerEmote('pA', 'laugh')).toBe(true);
    let snap = engine.getSnapshot();
    expect(snap.players.find((p) => p.id === 'pA')).toMatchObject({
      activeEmote: 'laugh',
      emoteRemaining: 3,
    });

    // At 179 ticks (2.983s), still active
    snap = advanceTicks(engine, 179);
    expect(snap.players.find((p) => p.id === 'pA')!.activeEmote).toBe('laugh');
    expect(snap.players.find((p) => p.id === 'pA')!.emoteRemaining).toBeGreaterThan(0);

    // At tick 180 (3.000s), cleared cleanly
    snap = engine.step(FIXED_DT);
    expect(snap.phase).toBe('playing');
    expect(snap.players.find((p) => p.id === 'pA')).toMatchObject({
      activeEmote: null,
      emoteRemaining: 0,
    });

    // Re-trigger mid-duration switches emote and resets timer to full 3s
    expect(engine.triggerPlayerEmote('pB', 'angry')).toBe(true);
    snap = advanceTicks(engine, 90); // 1.5s elapsed
    expect(snap.players.find((p) => p.id === 'pB')!.activeEmote).toBe('angry');
    expect(snap.players.find((p) => p.id === 'pB')!.emoteRemaining).toBeCloseTo(1.5, 1);

    expect(engine.triggerPlayerEmote('pB', 'surprised')).toBe(true);
    snap = engine.getSnapshot();
    expect(snap.players.find((p) => p.id === 'pB')).toMatchObject({
      activeEmote: 'surprised',
      emoteRemaining: 3,
    });

    // Continues counting down during goal_scored celebration
    {
      const debug = engine.getDebugState();
      debug.ball.x = engine.field.width + PHYSICS.ballRadius + 2;
      debug.ball.y = engine.field.height / 2;
      debug.ball.vx = 100;
      debug.ball.vy = 0;
    }
    snap = engine.step(FIXED_DT);
    expect(snap.phase).toBe('goal_scored');
    expect(snap.players.find((p) => p.id === 'pB')!.activeEmote).toBe('surprised');
    const afterCel = advanceTicks(engine, 60); // 1s into celebration
    expect(afterCel.players.find((p) => p.id === 'pB')!.emoteRemaining).toBeLessThan(2.05);

    // Triggering after match finishes is rejected
    engine.forceFinish('A', 'host_ended');
    expect(engine.triggerPlayerEmote('pA', 'laugh')).toBe(false);
  });

  it('spawns PowerShot in safe bounds, grants 10s +25% kick buff, freezes timer across goal/countdown/kickoff, expires cleanly, and respawns', () => {
    // Deterministic rng returning 0 => first spawn = 8s (480 ticks), respawn = 18s (1080 ticks), safe coords at (minX, minY)
    let rngCalls = 0;
    const deterministicRng = () => {
      rngCalls += 1;
      return 0;
    };
    const engine = new PhysicsEngine(
      { ...defaultSettings, format: '1v1', durationSeconds: 180, scoreLimit: 5, fieldType: 'classic' },
      twoPlayers,
      deterministicRng
    );
    expect(rngCalls).toBe(3);

    // 1. No pickup during countdown
    expect(engine.getSnapshot().powerShotPickup).toBeNull();
    advanceTicks(engine, Math.ceil(KICKOFF_COUNTDOWN_SECONDS * TICK_RATE));
    expect(engine.getSnapshot().phase).toBe('playing');
    expect(engine.getSnapshot().powerShotPickup).toBeNull();

    // 2. Spawns right at 8.0s (480 ticks) of open play within safe bounds
    advanceTicks(engine, 479);
    expect(engine.getSnapshot().powerShotPickup).toBeNull();

    const spawnSnap = engine.step(FIXED_DT);
    const pickup = spawnSnap.powerShotPickup;
    expect(pickup).not.toBeNull();
    if (!pickup) return;

    const minX = engine.field.penaltyAreaWidth * 0.85;
    const maxX = engine.field.width - minX;
    expect(pickup.id).toBe(1);
    expect(pickup.radius).toBe(PHYSICS.powerShotRadius);
    expect(pickup.x).toBeGreaterThanOrEqual(minX);
    expect(pickup.x).toBeLessThanOrEqual(maxX);
    expect(pickup.y).toBeGreaterThanOrEqual(70);
    expect(pickup.y).toBeLessThanOrEqual(engine.field.height - 70);

    // Check clearance from players and ball
    const minPlayerClearance = PHYSICS.playerRadius + PHYSICS.powerShotRadius + 40;
    const minBallClearance = PHYSICS.ballRadius + PHYSICS.powerShotRadius + 30;
    for (const p of spawnSnap.players) {
      expect(Math.hypot(pickup.x - p.x, pickup.y - p.y)).toBeGreaterThanOrEqual(
        minPlayerClearance - 0.05
      );
    }
    expect(Math.hypot(pickup.x - spawnSnap.ball.x, pickup.y - spawnSnap.ball.y)).toBeGreaterThanOrEqual(
      minBallClearance - 0.05
    );

    // 3. Measure baseline stationary normal kick speed for pB before PowerShot
    const measureStationaryKick = (playerId: string) => {
      const debug = engine.getDebugState();
      const player = debug.players.get(playerId)!;
      player.x = 300;
      player.y = 270;
      player.vx = 0;
      player.vy = 0;
      player.kickCooldownMs = 0;
      debug.ball.x = 300 + 31.8; // outside collision overlap (31.8 > 31.68), inside kickRange (45)
      debug.ball.y = 270;
      debug.ball.vx = 0;
      debug.ball.vy = 0;
      engine.setPlayerInput(playerId, createBaseInput({ kick: true }));
      const snap = engine.step(FIXED_DT);
      engine.setPlayerInput(playerId, createBaseInput({ kick: false }));
      return snap;
    };

    const normalKickSnap = measureStationaryKick('pB');
    expect(normalKickSnap.ball.vx).toBeCloseTo(PHYSICS.kickImpulse, 2);
    expect(normalKickSnap.events.some((e) => e.type === 'kick')).toBe(true);
    expect(normalKickSnap.events.some((e) => e.type === 'powershot_kick')).toBe(false);

    // 4. Closest player picks up PowerShot when both are in range -> pA is closer
    {
      const debug = engine.getDebugState();
      const pA = debug.players.get('pA')!;
      const pB = debug.players.get('pB')!;
      pA.x = pickup.x + 2;
      pA.y = pickup.y;
      pA.vx = 0;
      pA.vy = 0;
      pB.x = pickup.x + 25;
      pB.y = pickup.y;
      pB.vx = 0;
      pB.vy = 0;
    }
    const pickupSnap = engine.step(FIXED_DT);
    expect(pickupSnap.powerShotPickup).toBeNull();
    expect(pickupSnap.players.find((p) => p.id === 'pA')!.powerShotRemaining).toBe(10);
    expect(pickupSnap.players.find((p) => p.id === 'pB')!.powerShotRemaining).toBe(0);
    const pickupEvent = pickupSnap.events.find((e) => e.type === 'powershot_pickup');
    expect(pickupEvent).toMatchObject({
      type: 'powershot_pickup',
      x: pickup.x,
      y: pickup.y,
      team: 'A',
    });

    // 5. PowerShot kick is exact +25% faster and emits powershot_kick (not kick)
    const powerKickSnap = measureStationaryKick('pA');
    expect(powerKickSnap.ball.vx).toBeCloseTo(
      PHYSICS.kickImpulse * PHYSICS.powerShotKickMultiplier,
      2
    );
    expect(powerKickSnap.ball.vx / normalKickSnap.ball.vx).toBeCloseTo(1.25, 4);
    expect(powerKickSnap.events.some((e) => e.type === 'powershot_kick')).toBe(true);
    expect(powerKickSnap.events.some((e) => e.type === 'kick')).toBe(false);

    // 6. Score a goal while pA has PowerShot -> duration freezes during celebration, countdown, and kickoff wait
    {
      const debug = engine.getDebugState();
      debug.ball.x = engine.field.width + PHYSICS.ballRadius + 2;
      debug.ball.y = engine.field.height / 2;
      debug.ball.vx = 100;
      debug.ball.vy = 0;
      debug.ball.lastTouchedBy = 'pA';
      debug.ball.lastTouchedTeam = 'A';
    }
    const goalSnap = engine.step(FIXED_DT);
    expect(goalSnap.phase).toBe('goal_scored');
    const frozenRemaining = goalSnap.players.find((p) => p.id === 'pA')!.powerShotRemaining;
    expect(frozenRemaining).toBeGreaterThan(9);

    // Through goal celebration
    const afterCel = advanceTicks(engine, Math.ceil(GOAL_CELEBRATION_SECONDS * TICK_RATE) + 1);
    expect(afterCel.phase).toBe('countdown');
    expect(afterCel.players.find((p) => p.id === 'pA')!.powerShotRemaining).toBe(frozenRemaining);

    // Through post-goal countdown
    const afterCd = advancePastCountdown(engine);
    expect(afterCd.phase).toBe('playing');
    expect(afterCd.kickoffTeam).toBe('B');
    expect(afterCd.players.find((p) => p.id === 'pA')!.powerShotRemaining).toBe(frozenRemaining);

    // Through 120 ticks (2 seconds) of kickoff lock (Team B has not touched ball yet)
    const duringLock = advanceTicks(engine, 120);
    expect(duringLock.kickoffTeam).toBe('B');
    expect(duringLock.players.find((p) => p.id === 'pA')!.powerShotRemaining).toBe(frozenRemaining);

    // Unlock kickoff by having Team B kick the ball
    {
      const debug = engine.getDebugState();
      const pB = debug.players.get('pB')!;
      pB.x = engine.field.width / 2 + PHYSICS.kickRange - 6;
      pB.y = engine.field.height / 2;
      pB.vx = 0;
      pB.vy = 0;
      pB.kickCooldownMs = 0;
    }
    engine.setPlayerInput('pB', createBaseInput({ kick: true }));
    const unlockSnap = engine.step(FIXED_DT);
    engine.setPlayerInput('pB', createBaseInput({ kick: false }));
    expect(unlockSnap.kickoffTeam).toBeNull();

    // 7. Advance remaining open play ticks past 10s total -> PowerShot expires and returns to normal kick
    const justBeforeExpire = advanceTicks(engine, 595);
    expect(justBeforeExpire.players.find((p) => p.id === 'pA')!.powerShotRemaining).toBeGreaterThan(0);

    const afterExpire = advanceTicks(engine, 10);
    expect(afterExpire.players.find((p) => p.id === 'pA')!.powerShotRemaining).toBe(0);

    const postExpireKick = measureStationaryKick('pA');
    expect(postExpireKick.ball.vx).toBeCloseTo(PHYSICS.kickImpulse, 2);
    expect(postExpireKick.events.some((e) => e.type === 'kick')).toBe(true);
    expect(postExpireKick.events.some((e) => e.type === 'powershot_kick')).toBe(false);

    // 8. Advance further open play so 18s respawn completes -> second pickup spawns with id=2
    const respawnSnap = advanceTicks(engine, 500);
    expect(respawnSnap.powerShotPickup).not.toBeNull();
    expect(respawnSnap.powerShotPickup?.id).toBe(2);

    // 9. Uncollected pickup is cleared on goal and rescheduled in 8–12s of next open play
    {
      const debug = engine.getDebugState();
      debug.ball.x = engine.field.width + PHYSICS.ballRadius + 2;
      debug.ball.y = engine.field.height / 2;
      debug.ball.vx = 100;
      debug.ball.vy = 0;
    }
    const goalClearsPickup = engine.step(FIXED_DT);
    expect(goalClearsPickup.phase).toBe('goal_scored');
    expect(goalClearsPickup.powerShotPickup).toBeNull();

    advanceTicks(engine, Math.ceil(GOAL_CELEBRATION_SECONDS * TICK_RATE) + 1);
    advancePastCountdown(engine);
    // Unlock kickoff (Team B kicks)
    {
      const debug = engine.getDebugState();
      const pB = debug.players.get('pB')!;
      pB.x = engine.field.width / 2 + PHYSICS.kickRange - 6;
      pB.y = engine.field.height / 2;
      pB.vx = 0;
      pB.vy = 0;
      pB.kickCooldownMs = 0;
    }
    engine.setPlayerInput('pB', createBaseInput({ kick: true }));
    engine.step(FIXED_DT);
    engine.setPlayerInput('pB', createBaseInput({ kick: false }));

    // Should spawn a fresh pickup (id=3) after 8s (480 ticks) of open play
    advanceTicks(engine, 478);
    expect(engine.getSnapshot().powerShotPickup).toBeNull();
    const freshSpawn = advanceTicks(engine, 2);
    expect(freshSpawn.powerShotPickup).not.toBeNull();
    expect(freshSpawn.powerShotPickup?.id).toBe(3);
  });

  it('spawns SuperKeeper safely with mutual PowerShot clearance, shields goals against fast PowerShots & line crossing, pauses on goal/kickoff, and reopens goal after 5s', () => {
    // Sequence RNG: first 2 calls (initial timers) = 0 -> PowerShot @ 8s, SuperKeeper @ 12s;
    // then PowerShot spawn attempts return (0, 0) -> (minX, minY);
    // SuperKeeper spawn attempts first try (0, 0) which collides with active PowerShot, then (1, 1) -> (maxX, maxY) which is clear!
    const rngSequence = [
      0, // PowerShot initial timer = 8s
      0, // SuperKeeper initial timer = 12s
      1, // SuperSpeed initial timer = 15s (after PowerShot & SuperKeeper spawn checks)
      0, 0, // PowerShot spawn @ (minX, minY)
      0, 0, // SuperKeeper attempt 0 @ (minX, minY) -> rejected because PowerShot is there!
      1, 1, // SuperKeeper attempt 1 @ (maxX, maxY) -> accepted!
    ];
    let rngIdx = 0;
    const seqRng = () => {
      if (rngIdx < rngSequence.length) {
        return rngSequence[rngIdx++];
      }
      return 0;
    };

    const engine = new PhysicsEngine(
      { ...defaultSettings, format: '1v1', durationSeconds: 180, scoreLimit: 5, fieldType: 'classic' },
      twoPlayers,
      seqRng
    );

    // 1. No SuperKeeper during countdown
    expect(engine.getSnapshot().superKeeperPickup).toBeNull();
    expect(engine.getSnapshot().superKeeperRemaining).toEqual({ A: 0, B: 0 });
    advanceTicks(engine, Math.ceil(KICKOFF_COUNTDOWN_SECONDS * TICK_RATE));
    expect(engine.getSnapshot().phase).toBe('playing');

    // 2. PowerShot spawns at 8s (480 ticks); leave it uncollected to test mutual clearance when SuperKeeper spawns at 12s (720 ticks)
    advanceTicks(engine, 480);
    const psPickup = engine.getSnapshot().powerShotPickup;
    expect(psPickup).not.toBeNull();
    expect(engine.getSnapshot().superKeeperPickup).toBeNull();

    // Advance 239 more ticks (11.983s total open play) -> still not spawned
    advanceTicks(engine, 239);
    expect(engine.getSnapshot().superKeeperPickup).toBeNull();

    // Tick 720 (exact 12.0s) -> SuperKeeper spawns inside safe bounds & clears active PowerShot by >= r1 + r2 + 60
    const skSpawnSnap = engine.step(FIXED_DT);
    const skPickup = skSpawnSnap.superKeeperPickup;
    expect(skPickup).not.toBeNull();
    if (!skPickup || !psPickup) return;

    const minX = engine.field.penaltyAreaWidth * 0.85;
    const maxX = engine.field.width - minX;
    expect(skPickup.id).toBe(1);
    expect(skPickup.radius).toBe(PHYSICS.superKeeperRadius);
    expect(skPickup.x).toBeGreaterThanOrEqual(minX);
    expect(skPickup.x).toBeLessThanOrEqual(maxX);
    expect(skPickup.y).toBeGreaterThanOrEqual(70);
    expect(skPickup.y).toBeLessThanOrEqual(engine.field.height - 70);
    expect(Math.hypot(skPickup.x - psPickup.x, skPickup.y - psPickup.y)).toBeGreaterThanOrEqual(
      PHYSICS.powerShotRadius + PHYSICS.superKeeperRadius + 60 - 0.05
    );

    // 3. Team A player collects SuperKeeper -> grants 5s shield for Team A goal only + superkeeper_pickup event
    {
      const debug = engine.getDebugState();
      const pA = debug.players.get('pA')!;
      const pB = debug.players.get('pB')!;
      pA.x = skPickup.x + 2;
      pA.y = skPickup.y;
      pA.vx = 0;
      pA.vy = 0;
      pB.x = skPickup.x - 25;
      pB.y = skPickup.y;
      pB.vx = 0;
      pB.vy = 0;
    }
    const collectSnap = engine.step(FIXED_DT);
    expect(collectSnap.superKeeperPickup).toBeNull();
    expect(collectSnap.superKeeperRemaining).toEqual({ A: 5, B: 0 });
    expect(collectSnap.events.find((e) => e.type === 'superkeeper_pickup')).toMatchObject({
      type: 'superkeeper_pickup',
      x: skPickup.x,
      y: skPickup.y,
      team: 'A',
    });

    // 4. High-speed PowerShot into Team A goal (crossing past x=0 in one tick) is blocked & reflected without goal
    {
      const debug = engine.getDebugState();
      const pB = debug.players.get('pB')!;
      pB.x = 500;
      pB.y = 100;
      const pA = debug.players.get('pA')!;
      pA.x = 500;
      pA.y = 400;
      debug.ball.x = 8; // at vx = -720, ball travels -12px to x = -4 (past goal line!) in a single tick
      debug.ball.y = engine.field.height / 2;
      debug.ball.vx = -720;
      debug.ball.vy = 0;
    }
    const blockASnap = engine.step(FIXED_DT);
    expect(blockASnap.phase).toBe('playing');
    expect(blockASnap.score).toEqual({ A: 0, B: 0 });
    expect(blockASnap.ball.x).toBeGreaterThanOrEqual(PHYSICS.ballRadius - 0.05);
    expect(blockASnap.ball.vx).toBeGreaterThan(500);
    const blockAEvent = blockASnap.events.find((e) => e.type === 'superkeeper_block');
    expect(blockAEvent).toMatchObject({ type: 'superkeeper_block', x: 0, team: 'A' });
    expect(blockAEvent?.intensity).toBeGreaterThan(0.9);

    // 5. Even if ball is already past x=0 with slow velocity, shield ejects it back onto pitch at >= 180 px/s
    {
      const debug = engine.getDebugState();
      debug.ball.x = -15;
      debug.ball.y = engine.field.height / 2;
      debug.ball.vx = -20;
      debug.ball.vy = 0;
    }
    const ejectASnap = engine.step(FIXED_DT);
    expect(ejectASnap.score).toEqual({ A: 0, B: 0 });
    expect(ejectASnap.ball.x).toBeGreaterThanOrEqual(PHYSICS.ballRadius - 0.05);
    expect(ejectASnap.ball.vx).toBeGreaterThanOrEqual(180);
    expect(ejectASnap.events.some((e) => e.type === 'superkeeper_block' && e.team === 'A')).toBe(true);

    // 6. Players are NOT blocked by the SuperKeeper shield (only the ball is blocked)
    {
      const debug = engine.getDebugState();
      const pA = debug.players.get('pA')!;
      pA.x = 5;
      pA.y = engine.field.height / 2;
      pA.vx = -150;
      pA.vy = 0;
    }
    engine.setPlayerInput('pA', createBaseInput({ moveX: -1 }));
    const playerPassSnap = advanceTicks(engine, 10);
    expect(playerPassSnap.players.find((p) => p.id === 'pA')!.x).toBeLessThan(0);
    engine.setPlayerInput('pA', createBaseInput({ moveX: 0 }));

    // 7. Team A scores into Team B's unprotected goal -> Team A's remaining SuperKeeper timer freezes across celebration, countdown & kickoff lock
    const remainingBeforeGoal = engine.getSnapshot().superKeeperRemaining.A;
    expect(remainingBeforeGoal).toBeGreaterThan(4.5);
    {
      const debug = engine.getDebugState();
      debug.ball.x = engine.field.width + PHYSICS.ballRadius + 2;
      debug.ball.y = engine.field.height / 2;
      debug.ball.vx = 100;
      debug.ball.vy = 0;
      debug.ball.lastTouchedBy = 'pA';
      debug.ball.lastTouchedTeam = 'A';
    }
    const goalSnap = engine.step(FIXED_DT);
    expect(goalSnap.phase).toBe('goal_scored');
    expect(goalSnap.score).toEqual({ A: 1, B: 0 });
    const frozenSk = goalSnap.superKeeperRemaining.A;

    const afterCel = advanceTicks(engine, Math.ceil(GOAL_CELEBRATION_SECONDS * TICK_RATE) + 1);
    expect(afterCel.phase).toBe('countdown');
    expect(afterCel.superKeeperRemaining.A).toBe(frozenSk);

    const afterCd = advancePastCountdown(engine);
    expect(afterCd.phase).toBe('playing');
    expect(afterCd.kickoffTeam).toBe('B');
    expect(afterCd.superKeeperRemaining.A).toBe(frozenSk);

    const duringLock = advanceTicks(engine, 120);
    expect(duringLock.kickoffTeam).toBe('B');
    expect(duringLock.superKeeperRemaining.A).toBe(frozenSk);

    // Unlock kickoff by having Team B kick
    {
      const debug = engine.getDebugState();
      const pB = debug.players.get('pB')!;
      pB.x = engine.field.width / 2 + PHYSICS.kickRange - 6;
      pB.y = engine.field.height / 2;
      pB.vx = 0;
      pB.vy = 0;
      pB.kickCooldownMs = 0;
    }
    engine.setPlayerInput('pB', createBaseInput({ kick: true }));
    engine.step(FIXED_DT);
    engine.setPlayerInput('pB', createBaseInput({ kick: false }));

    // 8. Advance past remaining 5s duration -> Team A shield expires and Team B can now score in Team A's goal
    const afterExpire = advanceTicks(engine, 300);
    expect(afterExpire.superKeeperRemaining.A).toBe(0);

    // Verify respawn occurs after 22s (1320 ticks) and re-collecting refreshes active shield to 5s, while goal clears uncollected pickup
    {
      const debug = engine.getDebugState();
      // Park players away from spawn corner so pickup stays uncollected
      debug.players.get('pA')!.x = engine.field.width / 2 - 120;
      debug.players.get('pA')!.y = engine.field.height / 2;
      debug.players.get('pB')!.x = engine.field.width / 2 + 120;
      debug.players.get('pB')!.y = engine.field.height / 2;
    }
    const respawnedSnap = advanceTicks(engine, 1100);
    expect(respawnedSnap.superKeeperPickup).not.toBeNull();
    expect(respawnedSnap.superKeeperPickup?.id).toBe(2);

    // Give Team A an active partial shield (2s) then collect respawned pickup -> refreshes to full 5s
    {
      const debug = engine.getDebugState();
      debug.superKeeperRemainingMs.A = 2_000;
      const pA = debug.players.get('pA')!;
      pA.x = respawnedSnap.superKeeperPickup!.x;
      pA.y = respawnedSnap.superKeeperPickup!.y;
      pA.vx = 0;
      pA.vy = 0;
    }
    const refreshSnap = engine.step(FIXED_DT);
    expect(refreshSnap.superKeeperPickup).toBeNull();
    expect(refreshSnap.superKeeperRemaining.A).toBe(5);

    // Expire refreshed 5s shield so Team B can score into Team A's goal
    const afterRefreshExpire = advanceTicks(engine, 300);
    expect(afterRefreshExpire.superKeeperRemaining.A).toBe(0);

    // Wait for pickup id=3 (22s respawn -> 1020 more ticks after 300), then score to verify goal clears uncollected pickup
    {
      const debug = engine.getDebugState();
      debug.players.get('pA')!.x = engine.field.width / 2 - 120;
      debug.players.get('pA')!.y = engine.field.height / 2;
      debug.players.get('pB')!.x = engine.field.width / 2 + 120;
      debug.players.get('pB')!.y = engine.field.height / 2;
    }
    const thirdSpawn = advanceTicks(engine, 1025);
    expect(thirdSpawn.superKeeperPickup).not.toBeNull();
    expect(thirdSpawn.superKeeperPickup?.id).toBe(3);

    {
      const debug = engine.getDebugState();
      debug.ball.x = -PHYSICS.ballRadius - 2;
      debug.ball.y = engine.field.height / 2;
      debug.ball.vx = -150;
      debug.ball.vy = 0;
      debug.ball.lastTouchedBy = 'pB';
      debug.ball.lastTouchedTeam = 'B';
    }
    const goalAfterExpire = engine.step(FIXED_DT);
    expect(goalAfterExpire.phase).toBe('goal_scored');
    expect(goalAfterExpire.score).toEqual({ A: 1, B: 1 });
    expect(goalAfterExpire.superKeeperPickup).toBeNull();

    // Resume play and test symmetric Team B SuperKeeper shield blocking high-speed shot into right goal
    advanceTicks(engine, Math.ceil(GOAL_CELEBRATION_SECONDS * TICK_RATE) + 1);
    advancePastCountdown(engine);
    {
      const debug = engine.getDebugState();
      const pA = debug.players.get('pA')!;
      pA.x = engine.field.width / 2 - PHYSICS.kickRange + 6;
      pA.y = engine.field.height / 2;
      pA.kickCooldownMs = 0;
    }
    engine.setPlayerInput('pA', createBaseInput({ kick: true }));
    engine.step(FIXED_DT);
    engine.setPlayerInput('pA', createBaseInput({ kick: false }));

    {
      const debug = engine.getDebugState();
      debug.superKeeperRemainingMs.B = PHYSICS.superKeeperDurationMs;
      debug.ball.x = engine.field.width - 8;
      debug.ball.y = engine.field.height / 2;
      debug.ball.vx = 720;
      debug.ball.vy = 0;
    }
    const blockBSnap = engine.step(FIXED_DT);
    expect(blockBSnap.phase).toBe('playing');
    expect(blockBSnap.score).toEqual({ A: 1, B: 1 });
    expect(blockBSnap.ball.x).toBeLessThanOrEqual(engine.field.width - PHYSICS.ballRadius + 0.05);
    expect(blockBSnap.ball.vx).toBeLessThan(-500);
    expect(blockBSnap.events.find((e) => e.type === 'superkeeper_block')).toMatchObject({
      type: 'superkeeper_block',
      x: engine.field.width,
      team: 'B',
    });

    // 9. forceFinish resets SuperKeeper pickup & remaining shield timers
    engine.forceFinish('A', 'host_ended');
    const finishedSnap = engine.getSnapshot();
    expect(finishedSnap.superKeeperPickup).toBeNull();
    expect(finishedSnap.superKeeperRemaining).toEqual({ A: 0, B: 0 });
  });

  it('controls PowerShot, SuperKeeper, and SuperSpeed via single superPowersEnabled flag (incl. solo training) and carries cosmetics in snapshots', () => {
    const cosmeticPlayers: MatchParticipant[] = [
      { id: 'pA', nickname: 'OyuncuA', team: 'A', cosmetic: 'crown' },
      { id: 'pB', nickname: 'OyuncuB', team: 'B' },
    ];

    // 1. superPowersEnabled: false -> none spawn over 35s of open play, buffs/shields stay inactive, cosmetics present
    const powersOff = new PhysicsEngine(
      { ...defaultSettings, superPowersEnabled: false },
      cosmeticPlayers,
      () => 0
    );
    const initialSnap = powersOff.getSnapshot();
    expect(initialSnap.players.find((p) => p.id === 'pA')?.cosmetic).toBe('crown');
    expect(initialSnap.players.find((p) => p.id === 'pB')?.cosmetic).toBe('none');

    advancePastCountdown(powersOff);
    for (let i = 0; i < 35 * TICK_RATE; i++) {
      const snap = powersOff.step(FIXED_DT, 10_000 + i * 16);
      expect(snap.powerShotPickup).toBeNull();
      expect(snap.superKeeperPickup).toBeNull();
      expect(snap.superSpeedPickup).toBeNull();
      expect(snap.superKeeperRemaining).toEqual({ A: 0, B: 0 });
      expect(snap.players.every((p) => p.powerShotRemaining === 0 && p.superSpeedRemaining === 0)).toBe(
        true
      );
    }

    // Even if debug timers are injected while superPowersEnabled is false, PowerShot, SuperKeeper & SuperSpeed do not activate
    const debugOff = powersOff.getDebugState();
    const pAOff = debugOff.players.get('pA')!;
    pAOff.powerShotRemainingMs = 5_000;
    pAOff.superSpeedRemainingMs = 5_000;
    pAOff.x = 300;
    pAOff.y = 270;
    pAOff.vx = 0;
    pAOff.vy = 0;
    pAOff.kickCooldownMs = 0;
    debugOff.ball.x = 300 + 31.8;
    debugOff.ball.y = 270;
    debugOff.ball.vx = 0;
    debugOff.ball.vy = 0;
    debugOff.superKeeperRemainingMs.A = 5_000;
    powersOff.setPlayerInput('pA', createBaseInput({ kick: true }));
    const offKickSnap = powersOff.step(FIXED_DT);
    powersOff.setPlayerInput('pA', createBaseInput({ kick: false }));
    expect(offKickSnap.ball.vx).toBeCloseTo(PHYSICS.kickImpulse, 2);
    expect(offKickSnap.events.some((e) => e.type === 'kick')).toBe(true);
    expect(offKickSnap.events.some((e) => e.type === 'powershot_kick')).toBe(false);
    expect(offKickSnap.players.find((p) => p.id === 'pA')?.powerShotRemaining).toBe(0);
    expect(offKickSnap.players.find((p) => p.id === 'pA')?.superSpeedRemaining).toBe(0);
    expect(offKickSnap.superKeeperRemaining).toEqual({ A: 0, B: 0 });

    // Moving with injected superSpeedRemainingMs while superPowersEnabled is false stays at normal speed
    pAOff.superSpeedRemainingMs = 5_000;
    pAOff.x = 120;
    pAOff.y = 120;
    pAOff.vx = 0;
    pAOff.vy = 0;
    powersOff.setPlayerInput('pA', createBaseInput({ moveX: 1 }));
    const offWalkSnap = advanceTicks(powersOff, 60);
    expect(offWalkSnap.players.find((p) => p.id === 'pA')!.vx).toBeLessThanOrEqual(
      PHYSICS.playerMaxSpeed + 0.5
    );
    expect(offWalkSnap.players.find((p) => p.id === 'pA')!.superSpeedRemaining).toBe(0);

    // 2. superPowersEnabled: true -> PowerShot, SuperKeeper, and SuperSpeed spawn during open play
    const powersOn = new PhysicsEngine(
      { ...defaultSettings, superPowersEnabled: true },
      cosmeticPlayers,
      () => 0
    );
    advancePastCountdown(powersOn);
    advanceTicks(powersOn, 25 * TICK_RATE);
    const onSnap = powersOn.getSnapshot();
    expect(onSnap.powerShotPickup).not.toBeNull();
    expect(onSnap.superKeeperPickup).not.toBeNull();
    expect(onSnap.superSpeedPickup).not.toBeNull();

    // 3. Solo training (1 player) with superPowersEnabled: false -> none spawn
    const soloOff = new PhysicsEngine(
      { ...defaultSettings, scoreLimit: 0, durationSeconds: 300, superPowersEnabled: false },
      [{ id: 'solo', nickname: 'Antrenor', team: 'A', cosmetic: 'cap' }],
      () => 0
    );
    advancePastCountdown(soloOff);
    advanceTicks(soloOff, 25 * TICK_RATE);
    const soloOffSnap = soloOff.getSnapshot();
    expect(soloOffSnap.powerShotPickup).toBeNull();
    expect(soloOffSnap.superKeeperPickup).toBeNull();
    expect(soloOffSnap.superSpeedPickup).toBeNull();
    expect(soloOffSnap.superKeeperRemaining).toEqual({ A: 0, B: 0 });
    expect(soloOffSnap.players[0].powerShotRemaining).toBe(0);
    expect(soloOffSnap.players[0].superSpeedRemaining).toBe(0);
    expect(soloOffSnap.players[0].cosmetic).toBe('cap');
  });

  it('scales character, dash, kick, PowerShot, ball max speeds and super power durations by format (1v1 base, 2v2 +5% & 12s/6s/7s, 3v3 +10% & 15s/7s/10s)', () => {
    const p1 = getFormatPhysics('1v1');
    const p2 = getFormatPhysics('2v2');
    const p3 = getFormatPhysics('3v3');

    expect(FORMAT_PHYSICS_OVERRIDES['1v1']).toEqual({
      speedMultiplier: 1,
      powerShotDurationMs: 10_000,
      superKeeperDurationMs: 5_000,
      superSpeedDurationMs: 5_000,
      superSpeedMultiplier: 1.15,
    });
    expect(FORMAT_PHYSICS_OVERRIDES['2v2']).toEqual({
      speedMultiplier: 1.05,
      powerShotDurationMs: 12_000,
      superKeeperDurationMs: 6_000,
      superSpeedDurationMs: 7_000,
      superSpeedMultiplier: 1.2,
    });
    expect(FORMAT_PHYSICS_OVERRIDES['3v3']).toEqual({
      speedMultiplier: 1.1,
      powerShotDurationMs: 15_000,
      superKeeperDurationMs: 7_000,
      superSpeedDurationMs: 10_000,
      superSpeedMultiplier: 1.25,
    });

    // 1v1 stays completely unchanged from base PHYSICS
    expect(p1.speedMultiplier).toBe(1);
    expect(p1.playerAcceleration).toBe(PHYSICS.playerAcceleration);
    expect(p1.playerMaxSpeed).toBe(PHYSICS.playerMaxSpeed);
    expect(p1.dashImpulse).toBe(PHYSICS.dashImpulse);
    expect(p1.dashMaxSpeed).toBe(PHYSICS.dashMaxSpeed);
    expect(p1.kickImpulse).toBe(PHYSICS.kickImpulse);
    expect(p1.ballMaxSpeed).toBe(PHYSICS.ballMaxSpeed);
    expect(p1.powerShotDurationMs).toBe(10_000);
    expect(p1.superKeeperDurationMs).toBe(5_000);
    expect(p1.superSpeedDurationMs).toBe(5_000);
    expect(p1.superSpeedMultiplier).toBe(1.15);

    // 2v2 (+5%) and 3v3 (+10%) profile checks
    for (const [profile, mult, psMs, skMs, ssMs, ssMult] of [
      [p2, 1.05, 12_000, 6_000, 7_000, 1.2],
      [p3, 1.1, 15_000, 7_000, 10_000, 1.25],
    ] as const) {
      expect(profile.speedMultiplier).toBe(mult);
      expect(profile.playerAcceleration).toBeCloseTo(PHYSICS.playerAcceleration * mult, 6);
      expect(profile.playerMaxSpeed).toBeCloseTo(PHYSICS.playerMaxSpeed * mult, 6);
      expect(profile.dashImpulse).toBeCloseTo(PHYSICS.dashImpulse * mult, 6);
      expect(profile.dashMaxSpeed).toBeCloseTo(PHYSICS.dashMaxSpeed * mult, 6);
      expect(profile.kickImpulse).toBeCloseTo(PHYSICS.kickImpulse * mult, 6);
      expect(profile.ballMaxSpeed).toBeCloseTo(PHYSICS.ballMaxSpeed * mult, 6);
      expect(profile.powerShotDurationMs).toBe(psMs);
      expect(profile.superKeeperDurationMs).toBe(skMs);
      expect(profile.superSpeedDurationMs).toBe(ssMs);
      expect(profile.superSpeedMultiplier).toBe(ssMult);
    }

    const measureFormatBehavior = (format: MatchFormat) => {
      // 1. Steady-state walk speed
      const walkEngine = new PhysicsEngine(
        { ...defaultSettings, format, superPowersEnabled: false },
        twoPlayers
      );
      advancePastCountdown(walkEngine);
      {
        const debug = walkEngine.getDebugState();
        const player = debug.players.get('pA')!;
        player.x = 120;
        player.y = 120;
        player.vx = 0;
        player.vy = 0;
      }
      walkEngine.setPlayerInput('pA', createBaseInput({ moveX: 1 }));
      const walkSnap = advanceTicks(walkEngine, 60);
      const walkSpeed = walkSnap.players.find((p) => p.id === 'pA')!.vx;

      // 2. Single-tick dash burst speed
      const dashEngine = new PhysicsEngine(
        { ...defaultSettings, format, superPowersEnabled: false },
        twoPlayers
      );
      advancePastCountdown(dashEngine);
      {
        const debug = dashEngine.getDebugState();
        const player = debug.players.get('pA')!;
        player.x = 200;
        player.y = 200;
        player.vx = 0;
        player.vy = 0;
      }
      dashEngine.setPlayerInput('pA', createBaseInput({ moveX: 1, dash: true }));
      const dashSnap = dashEngine.step(FIXED_DT);
      const dashSpeed = dashSnap.players.find((p) => p.id === 'pA')!.vx;

      // 3. Normal kick, PowerShot pickup duration, PowerShot kick, ball max speed clamp, and SuperKeeper pickup duration
      const powerEngine = new PhysicsEngine(
        { ...defaultSettings, format, superPowersEnabled: true },
        twoPlayers,
        () => 0
      );
      advancePastCountdown(powerEngine);

      // Stationary normal kick
      {
        const debug = powerEngine.getDebugState();
        const player = debug.players.get('pA')!;
        player.x = 300;
        player.y = 270;
        player.vx = 0;
        player.vy = 0;
        player.kickCooldownMs = 0;
        debug.ball.x = 335;
        debug.ball.y = 270;
        debug.ball.vx = 0;
        debug.ball.vy = 0;
      }
      powerEngine.setPlayerInput('pA', createBaseInput({ kick: true }));
      const normalKickSnap = powerEngine.step(FIXED_DT);
      const normalKickSpeed = normalKickSnap.ball.vx;
      powerEngine.setPlayerInput('pA', createBaseInput({ kick: false }));

      // Wait until PowerShot spawns (8s = 480 ticks with rng() => 0)
      let psSnap = powerEngine.getSnapshot();
      for (let i = 0; i < 600 && !psSnap.powerShotPickup; i++) {
        psSnap = powerEngine.step(FIXED_DT);
      }
      expect(psSnap.powerShotPickup).not.toBeNull();
      const psPickup = psSnap.powerShotPickup!;

      // Collect PowerShot with pA
      {
        const debug = powerEngine.getDebugState();
        const player = debug.players.get('pA')!;
        const pB = debug.players.get('pB')!;
        player.x = psPickup.x;
        player.y = psPickup.y;
        player.vx = 0;
        player.vy = 0;
        pB.x = powerEngine.field.width - 100;
        pB.y = 100;
      }
      const collectedPsSnap = powerEngine.step(FIXED_DT);
      const powerShotDurationSec = collectedPsSnap.players.find((p) => p.id === 'pA')!.powerShotRemaining;

      // Stationary PowerShot kick
      {
        const debug = powerEngine.getDebugState();
        const player = debug.players.get('pA')!;
        player.x = 300;
        player.y = 270;
        player.vx = 0;
        player.vy = 0;
        player.kickCooldownMs = 0;
        debug.ball.x = 335;
        debug.ball.y = 270;
        debug.ball.vx = 0;
        debug.ball.vy = 0;
      }
      powerEngine.setPlayerInput('pA', createBaseInput({ kick: true }));
      const powerShotKickSnap = powerEngine.step(FIXED_DT);
      const powerShotKickSpeed = powerShotKickSnap.ball.vx;
      powerEngine.setPlayerInput('pA', createBaseInput({ kick: false }));

      // Ball max speed clamp verification (set excessive ball velocity and step 1 tick)
      {
        const debug = powerEngine.getDebugState();
        debug.ball.x = 300;
        debug.ball.y = 270;
        debug.ball.vx = 2_000;
        debug.ball.vy = 0;
      }
      const clampedBallSnap = powerEngine.step(FIXED_DT);
      const clampedBallSpeed = clampedBallSnap.ball.vx;

      // Stop ball safely in center so it does not roll into goal while waiting for SuperKeeper spawn
      {
        const debug = powerEngine.getDebugState();
        debug.ball.x = powerEngine.field.width / 2;
        debug.ball.y = powerEngine.field.height / 2;
        debug.ball.vx = 0;
        debug.ball.vy = 0;
      }

      // Wait until SuperKeeper spawns (12s total with rng() => 0)
      let skSnap = powerEngine.getSnapshot();
      for (let i = 0; i < 900 && !skSnap.superKeeperPickup; i++) {
        skSnap = powerEngine.step(FIXED_DT);
      }
      expect(skSnap.superKeeperPickup).not.toBeNull();
      const skPickup = skSnap.superKeeperPickup!;

      // Collect SuperKeeper with pA
      {
        const debug = powerEngine.getDebugState();
        const player = debug.players.get('pA')!;
        const pB = debug.players.get('pB')!;
        player.x = skPickup.x;
        player.y = skPickup.y;
        player.vx = 0;
        player.vy = 0;
        pB.x = powerEngine.field.width - 100;
        pB.y = 100;
      }
      const collectedSkSnap = powerEngine.step(FIXED_DT);
      const superKeeperDurationSec = collectedSkSnap.superKeeperRemaining.A;

      return {
        walkSpeed,
        dashSpeed,
        normalKickSpeed,
        powerShotKickSpeed,
        clampedBallSpeed,
        powerShotDurationSec,
        superKeeperDurationSec,
      };
    };

    const m1 = measureFormatBehavior('1v1');
    const m2 = measureFormatBehavior('2v2');
    const m3 = measureFormatBehavior('3v3');

    // Speed ratios relative to 1v1
    expect(m2.walkSpeed / m1.walkSpeed).toBeCloseTo(1.05, 3);
    expect(m3.walkSpeed / m1.walkSpeed).toBeCloseTo(1.1, 3);

    expect(m2.dashSpeed / m1.dashSpeed).toBeCloseTo(1.05, 3);
    expect(m3.dashSpeed / m1.dashSpeed).toBeCloseTo(1.1, 3);

    expect(m1.normalKickSpeed).toBeCloseTo(PHYSICS.kickImpulse, 2);
    expect(m2.normalKickSpeed / m1.normalKickSpeed).toBeCloseTo(1.05, 4);
    expect(m3.normalKickSpeed / m1.normalKickSpeed).toBeCloseTo(1.1, 4);

    expect(m1.powerShotKickSpeed).toBeCloseTo(
      PHYSICS.kickImpulse * PHYSICS.powerShotKickMultiplier,
      2
    );
    expect(m2.powerShotKickSpeed / m1.powerShotKickSpeed).toBeCloseTo(1.05, 4);
    expect(m3.powerShotKickSpeed / m1.powerShotKickSpeed).toBeCloseTo(1.1, 4);

    expect(m1.clampedBallSpeed).toBeCloseTo(PHYSICS.ballMaxSpeed, 2);
    expect(m2.clampedBallSpeed).toBeCloseTo(PHYSICS.ballMaxSpeed * 1.05, 2);
    expect(m3.clampedBallSpeed).toBeCloseTo(PHYSICS.ballMaxSpeed * 1.1, 2);

    // Super power durations
    expect(m1.powerShotDurationSec).toBeCloseTo(10, 2);
    expect(m2.powerShotDurationSec).toBeCloseTo(12, 2);
    expect(m3.powerShotDurationSec).toBeCloseTo(15, 2);

    expect(m1.superKeeperDurationSec).toBeCloseTo(5, 2);
    expect(m2.superKeeperDurationSec).toBeCloseTo(6, 2);
    expect(m3.superKeeperDurationSec).toBeCloseTo(7, 2);
  });

  it('spawns SuperSpeed safely with mutual pickup clearance, boosts speed per format (1v1 5s/+15%, 2v2 7s/+20%, 3v3 10s/+25%), freezes across goal/countdown/kickoff, and reverts on expiry', () => {
    // 1. Safe spawn clearance against PowerShot and SuperKeeper
    // Initial timers: PowerShot=8s (0), SuperKeeper=12s (0), SuperSpeed=15s (1)
    // PowerShot spawns @ (0, 0) -> (minX, minY)
    // SuperKeeper attempt 0 @ (0, 0) rejected -> attempt 1 @ (1, 0) -> (maxX, minY)
    // SuperSpeed attempt 0 @ (0, 0) rejected (PowerShot), attempt 1 @ (1, 0) rejected (SuperKeeper), attempt 2 @ (1, 1) -> (maxX, maxY) accepted!
    const rngSequence = [
      0, // PowerShot initial timer = 8s
      0, // SuperKeeper initial timer = 12s
      1, // SuperSpeed initial timer = 15s
      0, 0, // PowerShot spawn @ (minX, minY)
      0, 0, // SuperKeeper attempt 0 @ (minX, minY) -> rejected
      1, 0, // SuperKeeper attempt 1 @ (maxX, minY) -> accepted
      0, 0, // SuperSpeed attempt 0 @ (minX, minY) -> rejected (PowerShot)
      1, 0, // SuperSpeed attempt 1 @ (maxX, minY) -> rejected (SuperKeeper)
      1, 1, // SuperSpeed attempt 2 @ (maxX, maxY) -> accepted
    ];
    let rngIdx = 0;
    const seqRng = () => (rngIdx < rngSequence.length ? rngSequence[rngIdx++] : 0);

    const engine = new PhysicsEngine(
      { ...defaultSettings, format: '1v1', durationSeconds: 180, scoreLimit: 5, fieldType: 'classic' },
      twoPlayers,
      seqRng
    );

    expect(engine.getSnapshot().superSpeedPickup).toBeNull();
    expect(engine.getDebugState().superSpeedSpawnTimerMs).toBe(PHYSICS.superSpeedFirstSpawnMaxMs);

    advanceTicks(engine, Math.ceil(KICKOFF_COUNTDOWN_SECONDS * TICK_RATE));
    expect(engine.getSnapshot().phase).toBe('playing');

    // Advance 14.983s (899 ticks) -> PowerShot & SuperKeeper are active, SuperSpeed not yet spawned
    advanceTicks(engine, 899);
    const beforeSpawn = engine.getSnapshot();
    expect(beforeSpawn.powerShotPickup).not.toBeNull();
    expect(beforeSpawn.superKeeperPickup).not.toBeNull();
    expect(beforeSpawn.superSpeedPickup).toBeNull();

    // Tick 900 (exact 15.0s) -> SuperSpeed spawns inside safe bounds with >= r1 + r2 + 60 clearance from both pickups
    const spawnSnap = engine.step(FIXED_DT);
    const ssPickup = spawnSnap.superSpeedPickup;
    const psPickup = spawnSnap.powerShotPickup;
    const skPickup = spawnSnap.superKeeperPickup;
    expect(ssPickup).not.toBeNull();
    if (!ssPickup || !psPickup || !skPickup) return;

    const minX = engine.field.penaltyAreaWidth * 0.85;
    const maxX = engine.field.width - minX;
    expect(ssPickup.id).toBe(1);
    expect(ssPickup.radius).toBe(PHYSICS.superSpeedRadius);
    expect(ssPickup.x).toBeGreaterThanOrEqual(minX);
    expect(ssPickup.x).toBeLessThanOrEqual(maxX);
    expect(ssPickup.y).toBeGreaterThanOrEqual(70);
    expect(ssPickup.y).toBeLessThanOrEqual(engine.field.height - 70);
    expect(Math.hypot(ssPickup.x - psPickup.x, ssPickup.y - psPickup.y)).toBeGreaterThanOrEqual(
      PHYSICS.powerShotRadius + PHYSICS.superSpeedRadius + 60 - 0.05
    );
    expect(Math.hypot(ssPickup.x - skPickup.x, ssPickup.y - skPickup.y)).toBeGreaterThanOrEqual(
      PHYSICS.superKeeperRadius + PHYSICS.superSpeedRadius + 60 - 0.05
    );

    // 2. Closest player collects SuperSpeed -> grants 5s in 1v1 and emits superspeed_pickup event
    {
      const debug = engine.getDebugState();
      const pA = debug.players.get('pA')!;
      const pB = debug.players.get('pB')!;
      pA.x = ssPickup.x - 2;
      pA.y = ssPickup.y;
      pA.vx = 0;
      pA.vy = 0;
      pB.x = ssPickup.x - 25;
      pB.y = ssPickup.y;
      pB.vx = 0;
      pB.vy = 0;
    }
    const collectSnap = engine.step(FIXED_DT);
    expect(collectSnap.superSpeedPickup).toBeNull();
    expect(collectSnap.players.find((p) => p.id === 'pA')!.superSpeedRemaining).toBe(5);
    expect(collectSnap.players.find((p) => p.id === 'pB')!.superSpeedRemaining).toBe(0);
    expect(collectSnap.events.find((e) => e.type === 'superspeed_pickup')).toMatchObject({
      type: 'superspeed_pickup',
      x: ssPickup.x,
      y: ssPickup.y,
      team: 'A',
    });
    expect(engine.getDebugState().superSpeedSpawnTimerMs).toBe(PHYSICS.superSpeedRespawnMinMs);

    // 3. Score a goal while pA has SuperSpeed -> freezes across celebration, countdown, and kickoff lock
    {
      const debug = engine.getDebugState();
      debug.ball.x = engine.field.width + PHYSICS.ballRadius + 2;
      debug.ball.y = engine.field.height / 2;
      debug.ball.vx = 100;
      debug.ball.vy = 0;
      debug.ball.lastTouchedBy = 'pA';
      debug.ball.lastTouchedTeam = 'A';
    }
    const goalSnap = engine.step(FIXED_DT);
    expect(goalSnap.phase).toBe('goal_scored');
    const frozenRemaining = goalSnap.players.find((p) => p.id === 'pA')!.superSpeedRemaining;
    expect(frozenRemaining).toBeGreaterThan(4.9);

    const afterCel = advanceTicks(engine, Math.ceil(GOAL_CELEBRATION_SECONDS * TICK_RATE) + 1);
    expect(afterCel.phase).toBe('countdown');
    expect(afterCel.players.find((p) => p.id === 'pA')!.superSpeedRemaining).toBe(frozenRemaining);

    const afterCd = advancePastCountdown(engine);
    expect(afterCd.phase).toBe('playing');
    expect(afterCd.kickoffTeam).toBe('B');
    expect(afterCd.players.find((p) => p.id === 'pA')!.superSpeedRemaining).toBe(frozenRemaining);

    const duringLock = advanceTicks(engine, 120);
    expect(duringLock.kickoffTeam).toBe('B');
    expect(duringLock.players.find((p) => p.id === 'pA')!.superSpeedRemaining).toBe(frozenRemaining);

    // Unlock kickoff by having Team B kick
    {
      const debug = engine.getDebugState();
      const pB = debug.players.get('pB')!;
      pB.x = engine.field.width / 2 + PHYSICS.kickRange - 6;
      pB.y = engine.field.height / 2;
      pB.vx = 0;
      pB.vy = 0;
      pB.kickCooldownMs = 0;
    }
    engine.setPlayerInput('pB', createBaseInput({ kick: true }));
    engine.step(FIXED_DT);
    engine.setPlayerInput('pB', createBaseInput({ kick: false }));

    // 4. Advance past 5s -> SuperSpeed expires cleanly and speed reverts to normal
    const afterExpire = advanceTicks(engine, 305);
    expect(afterExpire.players.find((p) => p.id === 'pA')!.superSpeedRemaining).toBe(0);

    {
      const debug = engine.getDebugState();
      const pA = debug.players.get('pA')!;
      pA.x = 120;
      pA.y = 120;
      pA.vx = 0;
      pA.vy = 0;
      debug.ball.x = engine.field.width / 2;
      debug.ball.y = engine.field.height / 2;
      debug.ball.vx = 0;
      debug.ball.vy = 0;
    }
    engine.setPlayerInput('pA', createBaseInput({ moveX: 1 }));
    const revertedWalkSnap = advanceTicks(engine, 60);
    expect(revertedWalkSnap.players.find((p) => p.id === 'pA')!.vx).toBeCloseTo(
      PHYSICS.playerMaxSpeed,
      0
    );
    engine.setPlayerInput('pA', createBaseInput({ moveX: 0 }));

    // 5. Respawn after 20s -> goal clears uncollected SuperSpeed pickup and resets spawn timer
    {
      const debug = engine.getDebugState();
      debug.players.get('pA')!.x = engine.field.width / 2 - 120;
      debug.players.get('pA')!.y = engine.field.height / 2;
      debug.players.get('pB')!.x = engine.field.width / 2 + 120;
      debug.players.get('pB')!.y = engine.field.height / 2;
    }
    const respawned = advanceTicks(engine, 900);
    expect(respawned.superSpeedPickup).not.toBeNull();
    expect(respawned.superSpeedPickup?.id).toBe(2);

    {
      const debug = engine.getDebugState();
      debug.ball.x = engine.field.width + PHYSICS.ballRadius + 2;
      debug.ball.y = engine.field.height / 2;
      debug.ball.vx = 100;
      debug.ball.vy = 0;
    }
    const goalCleared = engine.step(FIXED_DT);
    expect(goalCleared.phase).toBe('goal_scored');
    expect(goalCleared.superSpeedPickup).toBeNull();
    expect(engine.getDebugState().superSpeedSpawnTimerMs).toBe(PHYSICS.superSpeedFirstSpawnMinMs);

    // 6. Format-specific SuperSpeed durations & movement speed multipliers:
    // 1v1: 5s / +15%, 2v2: 7s / +20%, 3v3: 10s / +25%
    const cases: Array<{ format: MatchFormat; durationSec: number; mult: number }> = [
      { format: '1v1', durationSec: 5, mult: 1.15 },
      { format: '2v2', durationSec: 7, mult: 1.2 },
      { format: '3v3', durationSec: 10, mult: 1.25 },
    ];

    for (const { format, durationSec, mult } of cases) {
      const fmtEngine = new PhysicsEngine(
        { ...defaultSettings, format, superPowersEnabled: true },
        twoPlayers,
        () => 0
      );
      advancePastCountdown(fmtEngine);

      // Baseline steady-state movement speed without SuperSpeed
      {
        const debug = fmtEngine.getDebugState();
        const pA = debug.players.get('pA')!;
        const pB = debug.players.get('pB')!;
        pA.x = 120;
        pA.y = 120;
        pA.vx = 0;
        pA.vy = 0;
        pB.x = fmtEngine.field.width - 120;
        pB.y = fmtEngine.field.height - 120;
      }
      fmtEngine.setPlayerInput('pA', createBaseInput({ moveX: 1 }));
      const baseWalkSnap = advanceTicks(fmtEngine, 60);
      const baseSpeed = baseWalkSnap.players.find((p) => p.id === 'pA')!.vx;
      fmtEngine.setPlayerInput('pA', createBaseInput({ moveX: 0 }));

      // Wait until SuperSpeed spawns (10s = 600 ticks with rng() => 0)
      let ssSnap = fmtEngine.getSnapshot();
      for (let i = 0; i < 600 && !ssSnap.superSpeedPickup; i++) {
        ssSnap = fmtEngine.step(FIXED_DT);
      }
      expect(ssSnap.superSpeedPickup).not.toBeNull();
      const fmtPickup = ssSnap.superSpeedPickup!;

      // Collect with pA -> check format duration
      {
        const debug = fmtEngine.getDebugState();
        const pA = debug.players.get('pA')!;
        pA.x = fmtPickup.x;
        pA.y = fmtPickup.y;
        pA.vx = 0;
        pA.vy = 0;
      }
      const pickedSnap = fmtEngine.step(FIXED_DT);
      expect(pickedSnap.players.find((p) => p.id === 'pA')!.superSpeedRemaining).toBe(durationSec);

      // Measure steady-state movement speed with active SuperSpeed
      {
        const debug = fmtEngine.getDebugState();
        const pA = debug.players.get('pA')!;
        pA.x = 120;
        pA.y = 120;
        pA.vx = 0;
        pA.vy = 0;
      }
      fmtEngine.setPlayerInput('pA', createBaseInput({ moveX: 1 }));
      const boostedWalkSnap = advanceTicks(fmtEngine, 60);
      const boostedSpeed = boostedWalkSnap.players.find((p) => p.id === 'pA')!.vx;
      expect(boostedSpeed / baseSpeed).toBeCloseTo(mult, 3);

      // Advance past duration -> expires and returns to baseline speed
      fmtEngine.setPlayerInput('pA', createBaseInput({ moveX: 0 }));
      const expiredSnap = advanceTicks(fmtEngine, durationSec * TICK_RATE);
      expect(expiredSnap.players.find((p) => p.id === 'pA')!.superSpeedRemaining).toBe(0);

      {
        const debug = fmtEngine.getDebugState();
        const pA = debug.players.get('pA')!;
        pA.x = 120;
        pA.y = 120;
        pA.vx = 0;
        pA.vy = 0;
      }
      fmtEngine.setPlayerInput('pA', createBaseInput({ moveX: 1 }));
      const postExpireWalkSnap = advanceTicks(fmtEngine, 60);
      expect(postExpireWalkSnap.players.find((p) => p.id === 'pA')!.vx).toBeCloseTo(baseSpeed, 1);
    }
  });
});
