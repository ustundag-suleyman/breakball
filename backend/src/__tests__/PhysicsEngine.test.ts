import { describe, expect, it } from 'vitest';
import {
  FIELD_PRESETS,
  FIXED_DT,
  GOAL_CELEBRATION_SECONDS,
  KICKOFF_COUNTDOWN_SECONDS,
  PHYSICS,
  TICK_RATE,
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

    expect(speed).toBeGreaterThan(250);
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

  it('executes kick strongly away from player when ball is within kick range', () => {
    const engine = new PhysicsEngine(defaultSettings, twoPlayers);
    advancePastCountdown(engine);

    const debug = engine.getDebugState();
    const pA = debug.players.get('pA')!;

    // Place ball within kick range directly to the right of pA
    pA.x = 300;
    pA.y = 270;
    pA.vx = 0;
    pA.vy = 0;
    debug.ball.x = 300 + PHYSICS.kickRange - 4;
    debug.ball.y = 270;
    debug.ball.vx = 0;
    debug.ball.vy = 0;

    engine.setPlayerInput('pA', createBaseInput({ kick: true }));
    const kickSnap = engine.step(FIXED_DT);

    expect(kickSnap.ball.vx).toBeGreaterThanOrEqual(PHYSICS.kickImpulse * 0.9);
    expect(kickSnap.ball.lastTouchedBy).toBe('pA');
    expect(kickSnap.players.find((p) => p.id === 'pA')!.kickTriggered).toBe(true);
    expect(kickSnap.events.some((e) => e.type === 'kick')).toBe(true);

    // Ball out of kick range should not be kicked
    debug.ball.x = 600;
    debug.ball.y = 270;
    debug.ball.vx = 0;
    debug.ball.vy = 0;
    advanceTicks(engine, 25); // clear kick cooldown
    const farSnap = engine.step(FIXED_DT);
    expect(farSnap.ball.vx).toBe(0);
    expect(farSnap.players.find((p) => p.id === 'pA')!.kickTriggered).toBe(false);
  });

  it('enforces dash 3-charge pool, rising-edge trigger, and exact 5-second recharge per charge', () => {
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
    expect(p1.vx).toBeGreaterThan(450);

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

    // Fresh engine to test exact 5-second (300 ticks @ 60Hz) recharge timing
    const rechargeEngine = new PhysicsEngine(defaultSettings, twoPlayers);
    advancePastCountdown(rechargeEngine);

    rechargeEngine.setPlayerInput('pA', createBaseInput({ moveX: 1, dash: true }));
    rechargeEngine.step(FIXED_DT); // consumes 1 charge -> 2 left
    rechargeEngine.setPlayerInput('pA', createBaseInput({ moveX: 0, dash: false }));
    expect(rechargeEngine.getSnapshot().players.find((p) => p.id === 'pA')!.dashCharges).toBe(2);

    // After 299 ticks (4.983s), still 2 charges
    advanceTicks(rechargeEngine, 299);
    expect(rechargeEngine.getSnapshot().players.find((p) => p.id === 'pA')!.dashCharges).toBe(2);

    // On tick 300 (5.000s), 3rd charge is restored!
    advanceTicks(rechargeEngine, 1);
    expect(rechargeEngine.getSnapshot().players.find((p) => p.id === 'pA')!.dashCharges).toBe(3);
  });

  it('detects goals, runs celebration and post-goal countdown, and finishes at score limit', () => {
    const engine = new PhysicsEngine(
      { format: '1v1', durationSeconds: 180, scoreLimit: 2 },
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
      { format: '1v1', durationSeconds: 120, scoreLimit: 3 },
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
});
