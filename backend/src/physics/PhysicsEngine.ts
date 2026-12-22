import {
  DEFAULT_COSMETIC_ID,
  EMOTE_DURATION_MS,
  FIXED_DT,
  GOAL_CELEBRATION_SECONDS,
  KICKOFF_COUNTDOWN_SECONDS,
  KICKOFF_LOCK_TIMEOUT_SECONDS,
  PHYSICS,
  TICK_RATE,
  getFieldConfig,
  getFormatPhysics,
  type BallState,
  type CosmeticId,
  type EmoteType,
  type FieldConfig,
  type FormatPhysicsProfile,
  type GameSoundEvent,
  type GoalRecord,
  type MatchEndReason,
  type MatchEndSummary,
  type MatchPhase,
  type MatchSettings,
  type MatchSnapshot,
  type PlayerInput,
  type PlayerMatchStats,
  type PlayerPhysicsState,
  type PowerShotPickupState,
  type SuperKeeperPickupState,
  type SuperSpeedPickupState,
  type TeamId,
} from '@breakball/shared';

export interface MatchParticipant {
  id: string;
  nickname: string;
  team: TeamId;
  cosmetic?: CosmeticId;
}

interface InternalPlayer {
  id: string;
  nickname: string;
  team: TeamId;
  cosmetic: CosmeticId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facingX: number;
  facingY: number;
  kickActive: boolean;
  kickTriggered: boolean;
  kickCooldownMs: number;
  dashCharges: number;
  dashRechargeMs: number;
  dashTimerMs: number;
  dashCooldownMs: number;
  dashTriggered: boolean;
  prevDashPressed: boolean;
  powerShotRemainingMs: number;
  superSpeedRemainingMs: number;
  activeEmote: EmoteType | null;
  emoteRemainingMs: number;
  input: NormalizedInput;
}

interface NormalizedInput {
  moveX: number;
  moveY: number;
  kick: boolean;
  dash: boolean;
}

interface BallTouch {
  playerId: string;
  nickname: string;
  team: TeamId;
  matchTime: number;
}

const DEFAULT_INPUT: NormalizedInput = {
  moveX: 0,
  moveY: 0,
  kick: false,
  dash: false,
};

const TIMER_EPSILON_MS = 1e-4;
const ASSIST_WINDOW_SECONDS = 8;
const ASSIST_EPSILON_SECONDS = 1e-6;

/**
 * Deterministic 60 Hz server-authoritative 2D arena football physics engine.
 */
export class PhysicsEngine {
  public readonly field: FieldConfig;
  public readonly settings: MatchSettings;
  public readonly physics: FormatPhysicsProfile;

  private tick = 0;
  private phase: MatchPhase = 'countdown';
  private timeRemaining: number;
  private overtimeElapsed = 0;
  private countdownRemaining = KICKOFF_COUNTDOWN_SECONDS;
  private celebrationRemaining = 0;
  private lastCountdownSecond = Math.ceil(KICKOFF_COUNTDOWN_SECONDS);
  private durationPlayedSeconds = 0;

  private score: { A: number; B: number } = { A: 0, B: 0 };
  private goals: GoalRecord[] = [];
  private lastGoal: GoalRecord | null = null;
  private winner: TeamId | null = null;
  private endReason: MatchEndReason | null = null;
  private pendingEndReason: MatchEndReason | null = null;
  private kickoffTeam: TeamId | null = null;
  private kickoffLockRemaining = 0;
  private pendingKickoffTeam: TeamId | null = null;
  private finishedEmitted = false;

  private readonly rng: () => number;
  private powerShotPickup: PowerShotPickupState | null = null;
  private nextPowerShotId = 1;
  private powerShotSpawnTimerMs: number;
  private powerShotCollectedThisTick = false;

  private superKeeperPickup: SuperKeeperPickupState | null = null;
  private nextSuperKeeperId = 1;
  private superKeeperSpawnTimerMs: number;
  private superKeeperCollectedThisTick = false;
  private superKeeperRemainingMs: { A: number; B: number } = { A: 0, B: 0 };

  private superSpeedPickup: SuperSpeedPickupState | null = null;
  private nextSuperSpeedId = 1;
  private superSpeedSpawnTimerMs: number;
  private superSpeedCollectedThisTick = false;

  private ball: BallState;
  private readonly participantRoster: MatchParticipant[];
  private players: Map<string, InternalPlayer> = new Map();
  private lastTouch: BallTouch | null = null;
  private prevTouch: BallTouch | null = null;
  private tickEvents: GameSoundEvent[] = [];

  constructor(
    settings: MatchSettings,
    participants: MatchParticipant[],
    rng: () => number = Math.random
  ) {
    this.settings = { ...settings };
    this.field = getFieldConfig(settings.format);
    this.physics = getFormatPhysics(settings.format);
    this.timeRemaining = settings.durationSeconds;
    this.rng = rng;
    this.powerShotSpawnTimerMs = this.randomRange(
      PHYSICS.powerShotFirstSpawnMinMs,
      PHYSICS.powerShotFirstSpawnMaxMs
    );
    this.superKeeperSpawnTimerMs = this.randomRange(
      PHYSICS.superKeeperFirstSpawnMinMs,
      PHYSICS.superKeeperFirstSpawnMaxMs
    );
    this.superSpeedSpawnTimerMs = this.randomRange(
      PHYSICS.superSpeedFirstSpawnMinMs,
      PHYSICS.superSpeedFirstSpawnMaxMs
    );
    this.ball = this.createCenterBall();
    this.participantRoster = participants.map((p) => ({ ...p }));

    for (const participant of participants) {
      this.players.set(participant.id, {
        id: participant.id,
        nickname: participant.nickname,
        team: participant.team,
        cosmetic: participant.cosmetic ?? DEFAULT_COSMETIC_ID,
        x: this.field.width / 2,
        y: this.field.height / 2,
        vx: 0,
        vy: 0,
        facingX: participant.team === 'A' ? 1 : -1,
        facingY: 0,
        kickActive: false,
        kickTriggered: false,
        kickCooldownMs: 0,
        dashCharges: PHYSICS.dashMaxCharges,
        dashRechargeMs: 0,
        dashTimerMs: 0,
        dashCooldownMs: 0,
        dashTriggered: false,
        prevDashPressed: false,
        powerShotRemainingMs: 0,
        superSpeedRemainingMs: 0,
        activeEmote: null,
        emoteRemainingMs: 0,
        input: { ...DEFAULT_INPUT },
      });
    }

    this.resetKickoffPositions();
  }

  private createCenterBall(): BallState {
    return {
      x: this.field.width / 2,
      y: this.field.height / 2,
      vx: 0,
      vy: 0,
      lastTouchedBy: null,
      lastTouchedTeam: null,
    };
  }

  /**
   * Resets ball and active players into balanced kickoff formations for 1v1 / 2v2 / 3v3.
   */
  public resetKickoffPositions(): void {
    this.ball = this.createCenterBall();
    this.lastTouch = null;
    this.prevTouch = null;

    const teamA = this.getPlayersByTeam('A');
    const teamB = this.getPlayersByTeam('B');

    this.placeTeamForKickoff(teamA, 'A');
    this.placeTeamForKickoff(teamB, 'B');
  }

  private placeTeamForKickoff(teamPlayers: InternalPlayer[], team: TeamId): void {
    const w = this.field.width;
    const h = this.field.height;
    const count = teamPlayers.length;

    const relativePositions: Array<{ rx: number; ry: number }> =
      count <= 1
        ? [{ rx: 0.28, ry: 0.5 }]
        : count === 2
          ? [
              { rx: 0.28, ry: 0.35 },
              { rx: 0.28, ry: 0.65 },
            ]
          : [
              { rx: 0.34, ry: 0.5 },
              { rx: 0.22, ry: 0.3 },
              { rx: 0.22, ry: 0.7 },
            ];

    teamPlayers.forEach((player, index) => {
      const slot = relativePositions[index] ?? {
        rx: 0.2,
        ry: ((index + 1) / (count + 1)),
      };
      player.x = team === 'A' ? w * slot.rx : w * (1 - slot.rx);
      player.y = h * slot.ry;
      player.vx = 0;
      player.vy = 0;
      player.facingX = team === 'A' ? 1 : -1;
      player.facingY = 0;
      player.dashTimerMs = 0;
      player.kickActive = false;
      player.kickTriggered = false;
      player.dashTriggered = false;
    });
  }

  private getPlayersByTeam(team: TeamId): InternalPlayer[] {
    const list: InternalPlayer[] = [];
    for (const player of this.players.values()) {
      if (player.team === team) list.push(player);
    }
    return list;
  }

  public setPlayerInput(playerId: string, rawInput: PlayerInput): void {
    const player = this.players.get(playerId);
    if (!player) return;

    let moveX = Number.isFinite(rawInput.moveX) ? Math.max(-1, Math.min(1, rawInput.moveX)) : 0;
    let moveY = Number.isFinite(rawInput.moveY) ? Math.max(-1, Math.min(1, rawInput.moveY)) : 0;

    const mag = Math.hypot(moveX, moveY);
    if (mag > 1) {
      moveX /= mag;
      moveY /= mag;
    }

    const combo = Boolean(rawInput.combo);
    player.input = {
      moveX,
      moveY,
      kick: Boolean(rawInput.kick) || combo,
      dash: Boolean(rawInput.dash) || combo,
    };
  }

  private clearKickoffLock(): void {
    this.kickoffTeam = null;
    this.kickoffLockRemaining = 0;
  }

  public triggerPlayerEmote(playerId: string, emote: EmoteType): boolean {
    if (this.phase === 'finished') return false;
    const player = this.players.get(playerId);
    if (!player) return false;
    player.activeEmote = emote;
    player.emoteRemainingMs = EMOTE_DURATION_MS;
    return true;
  }

  public removePlayer(playerId: string): void {
    this.players.delete(playerId);
    if (this.kickoffTeam !== null && this.getTeamCount(this.kickoffTeam) === 0) {
      this.clearKickoffLock();
    }
  }

  public getTeamCount(team: TeamId): number {
    let count = 0;
    for (const player of this.players.values()) {
      if (player.team === team) count++;
    }
    return count;
  }

  public forceFinish(winner: TeamId | null, reason: MatchEndReason): MatchEndSummary {
    this.phase = 'finished';
    this.winner = winner;
    this.endReason = reason;
    this.clearKickoffLock();
    this.pendingKickoffTeam = null;
    this.powerShotPickup = null;
    this.superKeeperPickup = null;
    this.superSpeedPickup = null;
    this.superKeeperRemainingMs = { A: 0, B: 0 };
    this.finishedEmitted = true;
    this.tickEvents.push({ type: 'whistle_end' });
    return this.getEndSummary();
  }

  public isFinished(): boolean {
    return this.phase === 'finished';
  }

  public consumeEndSummaryIfFinished(): MatchEndSummary | null {
    if (this.phase !== 'finished' || this.finishedEmitted) {
      return null;
    }
    this.finishedEmitted = true;
    return this.getEndSummary();
  }

  public getEndSummary(): MatchEndSummary {
    const { playerStats, mvpPlayerId } = this.computePlayerMatchStats();
    return {
      winner: this.winner,
      score: { ...this.score },
      wasOvertime: this.overtimeElapsed > 0 || this.endReason === 'golden_goal',
      durationPlayedSeconds: Math.round(this.durationPlayedSeconds * 10) / 10,
      goals: this.goals.map((g) => ({ ...g })),
      reason: this.endReason ?? 'time_up',
      playerStats,
      mvpPlayerId,
    };
  }

  private computePlayerMatchStats(): {
    playerStats: PlayerMatchStats[];
    mvpPlayerId: string | null;
  } {
    interface RankedStat extends PlayerMatchStats {
      rosterIndex: number;
    }

    const statsById = new Map<string, RankedStat>();
    this.participantRoster.forEach((participant, index) => {
      statsById.set(participant.id, {
        playerId: participant.id,
        nickname: participant.nickname,
        team: participant.team,
        goals: 0,
        assists: 0,
        ownGoals: 0,
        isMvp: false,
        rosterIndex: index,
      });
    });

    for (const goal of this.goals) {
      if (goal.scorerId) {
        const scorerStat = statsById.get(goal.scorerId);
        if (scorerStat) {
          if (goal.isOwnGoal) {
            scorerStat.ownGoals += 1;
          } else {
            scorerStat.goals += 1;
          }
        }
      }
      if (goal.assisterId) {
        const assisterStat = statsById.get(goal.assisterId);
        if (assisterStat) {
          assisterStat.assists += 1;
        }
      }
    }

    const ranked = Array.from(statsById.values());
    const getPoints = (stat: RankedStat): number => stat.goals * 3 + stat.assists * 2;

    ranked.sort((a, b) => {
      const pointsDiff = getPoints(b) - getPoints(a);
      if (pointsDiff !== 0) return pointsDiff;

      const aOnWinner = this.winner !== null && a.team === this.winner ? 1 : 0;
      const bOnWinner = this.winner !== null && b.team === this.winner ? 1 : 0;
      if (bOnWinner !== aOnWinner) return bOnWinner - aOnWinner;

      if (b.goals !== a.goals) return b.goals - a.goals;
      if (b.assists !== a.assists) return b.assists - a.assists;
      if (a.ownGoals !== b.ownGoals) return a.ownGoals - b.ownGoals;
      return a.rosterIndex - b.rosterIndex;
    });

    let mvpPlayerId: string | null = null;
    if (ranked.length > 0 && getPoints(ranked[0]) > 0) {
      ranked[0].isMvp = true;
      mvpPlayerId = ranked[0].playerId;
    }

    const playerStats: PlayerMatchStats[] = ranked.map(
      ({ rosterIndex: _rosterIndex, ...stat }) => stat
    );

    return { playerStats, mvpPlayerId };
  }

  private recordBallTouch(player: InternalPlayer): void {
    this.ball.lastTouchedBy = player.id;
    this.ball.lastTouchedTeam = player.team;

    if (this.lastTouch && this.lastTouch.playerId === player.id) {
      this.lastTouch.matchTime = this.durationPlayedSeconds;
      return;
    }

    if (this.lastTouch) {
      this.prevTouch = { ...this.lastTouch };
    }

    this.lastTouch = {
      playerId: player.id,
      nickname: player.nickname,
      team: player.team,
      matchTime: this.durationPlayedSeconds,
    };
  }

  /**
   * Testing / debug helper to inspect or place entities deterministically in unit tests.
   */
  public getDebugState(): {
    ball: BallState;
    players: Map<string, InternalPlayer>;
    phase: MatchPhase;
    powerShotPickup: PowerShotPickupState | null;
    superKeeperPickup: SuperKeeperPickupState | null;
    superKeeperRemainingMs: { A: number; B: number };
    superSpeedPickup: SuperSpeedPickupState | null;
    superSpeedSpawnTimerMs: number;
  } {
    return {
      ball: this.ball,
      players: this.players,
      phase: this.phase,
      powerShotPickup: this.powerShotPickup,
      superKeeperPickup: this.superKeeperPickup,
      superKeeperRemainingMs: this.superKeeperRemainingMs,
      superSpeedPickup: this.superSpeedPickup,
      superSpeedSpawnTimerMs: this.superSpeedSpawnTimerMs,
    };
  }

  /**
   * Advances simulation by one fixed step (default 1/60s).
   */
  public step(dt: number = FIXED_DT, serverTime: number = Date.now()): MatchSnapshot {
    this.tick += 1;
    this.tickEvents = [];
    this.powerShotCollectedThisTick = false;
    this.superKeeperCollectedThisTick = false;
    this.superSpeedCollectedThisTick = false;

    const dtMs = dt * 1000;

    // Reset per-tick edge triggers
    for (const player of this.players.values()) {
      player.kickTriggered = false;
      player.dashTriggered = false;
    }

    if (this.phase === 'finished') {
      return this.buildSnapshot(serverTime);
    }

    // Dash recharge & cooldowns progress during active match phases
    this.updatePlayerTimers(dtMs);

    if (this.phase === 'countdown') {
      this.stepCountdown(dt);
      return this.buildSnapshot(serverTime);
    }

    if (this.phase === 'goal_scored') {
      this.stepGoalCelebration(dt);
      return this.buildSnapshot(serverTime);
    }

    // Active play: 'playing' or 'overtime'
    if (this.kickoffTeam !== null) {
      if (this.getTeamCount(this.kickoffTeam) === 0) {
        this.clearKickoffLock();
      } else {
        this.kickoffLockRemaining = Math.max(0, this.kickoffLockRemaining - dt);
        if (this.kickoffLockRemaining <= 1e-6) {
          this.clearKickoffLock();
        }
      }
    }

    const clockActiveBeforePhysics = this.kickoffTeam === null;
    if (clockActiveBeforePhysics) {
      this.durationPlayedSeconds += dt;
      this.tickActivePowerShotDurations(dtMs);
      this.tickActiveSuperKeeperDurations(dtMs);
      this.tickActiveSuperSpeedDurations(dtMs);
    }

    this.stepActivePhysics(dt);

    if (!clockActiveBeforePhysics && this.kickoffTeam === null) {
      this.durationPlayedSeconds += dt;
    }

    this.checkGoalScored();

    if (this.phase === 'playing') {
      if (this.kickoffTeam === null) {
        this.timeRemaining = Math.max(0, this.timeRemaining - dt);
        if (this.timeRemaining <= 1e-6) {
          this.timeRemaining = 0;
          if (this.score.A !== this.score.B) {
            this.phase = 'finished';
            this.winner = this.score.A > this.score.B ? 'A' : 'B';
            this.endReason = 'time_up';
            this.powerShotPickup = null;
            this.superKeeperPickup = null;
            this.superSpeedPickup = null;
            this.superKeeperRemainingMs = { A: 0, B: 0 };
            this.tickEvents.push({ type: 'whistle_end' });
          } else {
            this.phase = 'overtime';
            this.tickEvents.push({ type: 'overtime_start' });
          }
        }
      }
    } else if (this.phase === 'overtime') {
      if (this.kickoffTeam === null) {
        this.overtimeElapsed += dt;
      }
    }

    if (
      (this.phase === 'playing' || this.phase === 'overtime') &&
      this.kickoffTeam === null &&
      !this.powerShotCollectedThisTick
    ) {
      this.tickPowerShotSpawn(dtMs);
    }

    if (
      (this.phase === 'playing' || this.phase === 'overtime') &&
      this.kickoffTeam === null &&
      !this.superKeeperCollectedThisTick
    ) {
      this.tickSuperKeeperSpawn(dtMs);
    }

    if (
      (this.phase === 'playing' || this.phase === 'overtime') &&
      this.kickoffTeam === null &&
      !this.superSpeedCollectedThisTick
    ) {
      this.tickSuperSpeedSpawn(dtMs);
    }

    return this.buildSnapshot(serverTime);
  }

  private updatePlayerTimers(dtMs: number): void {
    for (const player of this.players.values()) {
      if (player.kickCooldownMs > 0) {
        player.kickCooldownMs = Math.max(0, player.kickCooldownMs - dtMs);
      }
      if (player.dashCooldownMs > 0) {
        player.dashCooldownMs = Math.max(0, player.dashCooldownMs - dtMs);
      }
      if (player.dashTimerMs > 0) {
        player.dashTimerMs = Math.max(0, player.dashTimerMs - dtMs);
      }
      if (player.emoteRemainingMs > 0) {
        const nextEmoteMs = player.emoteRemainingMs - dtMs;
        if (nextEmoteMs <= TIMER_EPSILON_MS) {
          player.emoteRemainingMs = 0;
          player.activeEmote = null;
        } else {
          player.emoteRemainingMs = nextEmoteMs;
        }
      }

      if (player.dashCharges < PHYSICS.dashMaxCharges) {
        player.dashRechargeMs += dtMs;
        while (
          player.dashRechargeMs + TIMER_EPSILON_MS >= PHYSICS.dashRechargeMs &&
          player.dashCharges < PHYSICS.dashMaxCharges
        ) {
          player.dashCharges += 1;
          player.dashRechargeMs = Math.max(0, player.dashRechargeMs - PHYSICS.dashRechargeMs);
        }
        if (player.dashCharges >= PHYSICS.dashMaxCharges) {
          player.dashRechargeMs = 0;
        }
      } else {
        player.dashRechargeMs = 0;
      }
    }
  }

  private stepCountdown(dt: number): void {
    const currentWhole = Math.ceil(this.countdownRemaining);
    if (currentWhole !== this.lastCountdownSecond && currentWhole > 0) {
      this.lastCountdownSecond = currentWhole;
      this.tickEvents.push({ type: 'countdown_tick' });
    }

    this.countdownRemaining = Math.max(0, this.countdownRemaining - dt);

    // Sync prevDashPressed so holding dash during countdown does not misfire on kickoff
    for (const player of this.players.values()) {
      player.kickActive = false;
      player.prevDashPressed = player.input.dash;
    }

    if (this.countdownRemaining <= 1e-6) {
      this.countdownRemaining = 0;
      this.phase = 'playing';
      this.tickEvents.push({ type: 'whistle_start' });
    }
  }

  private stepGoalCelebration(dt: number): void {
    // Allow players and ball to coast naturally during short celebration
    this.stepActivePhysics(dt, false);

    this.celebrationRemaining = Math.max(0, this.celebrationRemaining - dt);
    if (this.celebrationRemaining <= 1e-6) {
      this.celebrationRemaining = 0;

      if (this.pendingEndReason) {
        this.phase = 'finished';
        this.endReason = this.pendingEndReason;
        this.pendingEndReason = null;
        this.pendingKickoffTeam = null;
        this.clearKickoffLock();
        this.powerShotPickup = null;
        this.superKeeperPickup = null;
        this.superSpeedPickup = null;
        this.superKeeperRemainingMs = { A: 0, B: 0 };
        this.tickEvents.push({ type: 'whistle_end' });
        return;
      }

      this.resetKickoffPositions();
      const nextKickoff = this.pendingKickoffTeam;
      this.pendingKickoffTeam = null;
      if (nextKickoff !== null && this.getTeamCount(nextKickoff) > 0) {
        this.kickoffTeam = nextKickoff;
        this.kickoffLockRemaining = KICKOFF_LOCK_TIMEOUT_SECONDS;
      } else {
        this.clearKickoffLock();
      }
      this.countdownRemaining = KICKOFF_COUNTDOWN_SECONDS;
      this.lastCountdownSecond = Math.ceil(KICKOFF_COUNTDOWN_SECONDS);
      this.phase = 'countdown';
    }
  }

  private stepActivePhysics(dt: number, allowActions: boolean = true): void {
    const playerList = Array.from(this.players.values());
    const playerDamping = Math.pow(PHYSICS.playerDamping, dt * TICK_RATE);
    const dashDamping = Math.pow(0.955, dt * TICK_RATE);
    const ballDamping = Math.pow(PHYSICS.ballDamping, dt * TICK_RATE);

    // 1. Apply player input, dash burst, acceleration, and damping
    for (const player of playerList) {
      const { moveX, moveY, kick, dash } = player.input;
      const isMoving = Math.hypot(moveX, moveY) > 0.01;

      if (isMoving) {
        const len = Math.hypot(moveX, moveY);
        player.facingX = moveX / len;
        player.facingY = moveY / len;
      }

      player.kickActive = allowActions && kick;

      // Dash rising-edge trigger (3 charges, 6s recharge)
      if (
        allowActions &&
        dash &&
        !player.prevDashPressed &&
        player.dashCharges > 0 &&
        player.dashCooldownMs <= 0
      ) {
        player.dashCharges -= 1;
        player.dashTimerMs = PHYSICS.dashDurationMs;
        player.dashCooldownMs = PHYSICS.dashCooldownMs;
        player.dashTriggered = true;

        const dirX = isMoving ? moveX / Math.hypot(moveX, moveY) : player.facingX;
        const dirY = isMoving ? moveY / Math.hypot(moveX, moveY) : player.facingY;

        player.vx = dirX * this.physics.dashImpulse;
        player.vy = dirY * this.physics.dashImpulse;

        this.tickEvents.push({
          type: 'dash',
          x: player.x,
          y: player.y,
          team: player.team,
        });
      }
      player.prevDashPressed = dash;

      const superSpeedMult =
        this.settings.superPowersEnabled && player.superSpeedRemainingMs > 0
          ? this.physics.superSpeedMultiplier
          : 1;

      // Acceleration
      if (isMoving) {
        const speedFactor = player.kickActive ? PHYSICS.kickHoldSpeedFactor : 1;
        player.vx += moveX * this.physics.playerAcceleration * speedFactor * superSpeedMult * dt;
        player.vy += moveY * this.physics.playerAcceleration * speedFactor * superSpeedMult * dt;
      }

      // Damping
      const damp = player.dashTimerMs > 0 ? dashDamping : playerDamping;
      player.vx *= damp;
      player.vy *= damp;

      // Speed cap (soft during normal play, hard cap at dashMaxSpeed)
      const speed = Math.hypot(player.vx, player.vy);
      const effectivePlayerMaxSpeed = this.physics.playerMaxSpeed * superSpeedMult;
      const maxSpeed =
        player.dashTimerMs > 0
          ? this.physics.dashMaxSpeed
          : Math.max(effectivePlayerMaxSpeed, speed);
      const hardCap = Math.min(maxSpeed, this.physics.dashMaxSpeed);
      if (speed > hardCap && speed > 0) {
        const scale = hardCap / speed;
        player.vx *= scale;
        player.vy *= scale;
      }

      if (Math.abs(player.vx) < 0.05) player.vx = 0;
      if (Math.abs(player.vy) < 0.05) player.vy = 0;

      player.x += player.vx * dt;
      player.y += player.vy * dt;
    }

    // 2. Integrate ball position & damping
    this.ball.vx *= ballDamping;
    this.ball.vy *= ballDamping;

    const ballSpeed = Math.hypot(this.ball.vx, this.ball.vy);
    if (ballSpeed > this.physics.ballMaxSpeed) {
      const scale = this.physics.ballMaxSpeed / ballSpeed;
      this.ball.vx *= scale;
      this.ball.vy *= scale;
    }
    if (Math.abs(this.ball.vx) < 0.05) this.ball.vx = 0;
    if (Math.abs(this.ball.vy) < 0.05) this.ball.vy = 0;

    this.ball.x += this.ball.vx * dt;
    this.ball.y += this.ball.vy * dt;

    // 3. Process kicks (before final separation so close dribbles connect crisply)
    if (allowActions) {
      for (const player of playerList) {
        if (!player.kickActive || player.kickCooldownMs > 0) continue;
        if (this.kickoffTeam !== null && player.team !== this.kickoffTeam) continue;

        const dx = this.ball.x - player.x;
        const dy = this.ball.y - player.y;
        const dist = Math.hypot(dx, dy);

        if (dist <= PHYSICS.kickRange) {
          const nx = dist > 1e-6 ? dx / dist : player.facingX;
          const ny = dist > 1e-6 ? dy / dist : player.facingY;
          const isPowerShot = this.settings.superPowersEnabled && player.powerShotRemainingMs > 0;
          const kickMult = isPowerShot ? PHYSICS.powerShotKickMultiplier : 1;

          this.ball.vx =
            (nx * this.physics.kickImpulse + player.vx * PHYSICS.kickPlayerVelocityFactor) * kickMult;
          this.ball.vy =
            (ny * this.physics.kickImpulse + player.vy * PHYSICS.kickPlayerVelocityFactor) * kickMult;

          const rawKickedSpeed = Math.hypot(this.ball.vx, this.ball.vy);
          if (rawKickedSpeed > this.physics.ballMaxSpeed) {
            const scale = this.physics.ballMaxSpeed / rawKickedSpeed;
            this.ball.vx *= scale;
            this.ball.vy *= scale;
          }
          const kickedSpeed = Math.min(rawKickedSpeed, this.physics.ballMaxSpeed);

          this.recordBallTouch(player);
          if (this.kickoffTeam !== null && player.team === this.kickoffTeam) {
            this.clearKickoffLock();
          }
          player.kickCooldownMs = PHYSICS.kickCooldownMs;
          player.kickTriggered = true;

          this.tickEvents.push({
            type: isPowerShot ? 'powershot_kick' : 'kick',
            x: this.ball.x,
            y: this.ball.y,
            intensity: Math.min(1, kickedSpeed / this.physics.ballMaxSpeed),
            team: player.team,
          });
        }
      }
    }

    // 4. Resolve collisions with multiple iterations for stability
    for (let iter = 0; iter < PHYSICS.collisionIterations; iter++) {
      const emitSounds = iter === 0;

      // Player-Player collisions
      for (let i = 0; i < playerList.length; i++) {
        for (let j = i + 1; j < playerList.length; j++) {
          this.resolveCircleCircle(
            playerList[i],
            PHYSICS.playerRadius,
            PHYSICS.playerMass,
            playerList[j],
            PHYSICS.playerRadius,
            PHYSICS.playerMass,
            PHYSICS.playerPlayerRestitution
          );
        }
      }

      // Player-Ball collisions
      for (const player of playerList) {
        if (allowActions && this.kickoffTeam !== null && player.team !== this.kickoffTeam) {
          continue;
        }

        const collided = this.resolveCircleCircle(
          player,
          PHYSICS.playerRadius,
          PHYSICS.playerMass,
          this.ball,
          PHYSICS.ballRadius,
          PHYSICS.ballMass,
          PHYSICS.playerBallRestitution
        );

        if (collided) {
          this.recordBallTouch(player);
          if (allowActions && this.kickoffTeam !== null && player.team === this.kickoffTeam) {
            this.clearKickoffLock();
          }
          if (emitSounds) {
            const impactSpeed = Math.hypot(this.ball.vx - player.vx, this.ball.vy - player.vy);
            if (impactSpeed > 90) {
              this.tickEvents.push({
                type: 'bounce_player',
                x: this.ball.x,
                y: this.ball.y,
                intensity: Math.min(1, impactSpeed / 500),
              });
            }
          }
        }
      }

      // World boundaries (walls, rounded corners, goal posts, goal nets) & kickoff barriers
      for (const player of playerList) {
        this.resolveWorldBounds(player, PHYSICS.playerRadius, false, false);
        if (allowActions && this.kickoffTeam !== null) {
          this.resolveKickoffConstraints(player);
        }
      }
      this.resolveWorldBounds(this.ball, PHYSICS.ballRadius, true, emitSounds);
    }

    // 5. PowerShot pickup collection during open play
    if (
      this.settings.superPowersEnabled &&
      allowActions &&
      this.kickoffTeam === null &&
      this.powerShotPickup !== null
    ) {
      const collectRadius = PHYSICS.playerRadius + PHYSICS.powerShotRadius;
      const collectRadiusSq = collectRadius * collectRadius;
      let closestPlayer: InternalPlayer | null = null;
      let closestDistSq = Infinity;

      for (const player of playerList) {
        const dx = player.x - this.powerShotPickup.x;
        const dy = player.y - this.powerShotPickup.y;
        const distSq = dx * dx + dy * dy;
        if (distSq <= collectRadiusSq && distSq < closestDistSq) {
          closestDistSq = distSq;
          closestPlayer = player;
        }
      }

      if (closestPlayer) {
        const pickupX = this.powerShotPickup.x;
        const pickupY = this.powerShotPickup.y;
        closestPlayer.powerShotRemainingMs = this.physics.powerShotDurationMs;
        this.powerShotPickup = null;
        this.powerShotCollectedThisTick = true;
        this.powerShotSpawnTimerMs = this.randomRange(
          PHYSICS.powerShotRespawnMinMs,
          PHYSICS.powerShotRespawnMaxMs
        );
        this.tickEvents.push({
          type: 'powershot_pickup',
          x: pickupX,
          y: pickupY,
          team: closestPlayer.team,
        });
      }
    }

    // 6. SuperKeeper pickup collection during open play
    if (
      this.settings.superPowersEnabled &&
      allowActions &&
      this.kickoffTeam === null &&
      this.superKeeperPickup !== null
    ) {
      const collectRadius = PHYSICS.playerRadius + PHYSICS.superKeeperRadius;
      const collectRadiusSq = collectRadius * collectRadius;
      let closestPlayer: InternalPlayer | null = null;
      let closestDistSq = Infinity;

      for (const player of playerList) {
        const dx = player.x - this.superKeeperPickup.x;
        const dy = player.y - this.superKeeperPickup.y;
        const distSq = dx * dx + dy * dy;
        if (distSq <= collectRadiusSq && distSq < closestDistSq) {
          closestDistSq = distSq;
          closestPlayer = player;
        }
      }

      if (closestPlayer) {
        const pickupX = this.superKeeperPickup.x;
        const pickupY = this.superKeeperPickup.y;
        this.superKeeperRemainingMs[closestPlayer.team] = this.physics.superKeeperDurationMs;
        this.superKeeperPickup = null;
        this.superKeeperCollectedThisTick = true;
        this.superKeeperSpawnTimerMs = this.randomRange(
          PHYSICS.superKeeperRespawnMinMs,
          PHYSICS.superKeeperRespawnMaxMs
        );
        this.tickEvents.push({
          type: 'superkeeper_pickup',
          x: pickupX,
          y: pickupY,
          team: closestPlayer.team,
        });
      }
    }

    // 7. SuperSpeed pickup collection during open play
    if (
      this.settings.superPowersEnabled &&
      allowActions &&
      this.kickoffTeam === null &&
      this.superSpeedPickup !== null
    ) {
      const collectRadius = PHYSICS.playerRadius + PHYSICS.superSpeedRadius;
      const collectRadiusSq = collectRadius * collectRadius;
      let closestPlayer: InternalPlayer | null = null;
      let closestDistSq = Infinity;

      for (const player of playerList) {
        const dx = player.x - this.superSpeedPickup.x;
        const dy = player.y - this.superSpeedPickup.y;
        const distSq = dx * dx + dy * dy;
        if (distSq <= collectRadiusSq && distSq < closestDistSq) {
          closestDistSq = distSq;
          closestPlayer = player;
        }
      }

      if (closestPlayer) {
        const pickupX = this.superSpeedPickup.x;
        const pickupY = this.superSpeedPickup.y;
        closestPlayer.superSpeedRemainingMs = this.physics.superSpeedDurationMs;
        this.superSpeedPickup = null;
        this.superSpeedCollectedThisTick = true;
        this.superSpeedSpawnTimerMs = this.randomRange(
          PHYSICS.superSpeedRespawnMinMs,
          PHYSICS.superSpeedRespawnMaxMs
        );
        this.tickEvents.push({
          type: 'superspeed_pickup',
          x: pickupX,
          y: pickupY,
          team: closestPlayer.team,
        });
      }
    }
  }

  private randomRange(min: number, max: number): number {
    const raw = this.rng();
    const u = Number.isFinite(raw) ? Math.max(0, Math.min(1, raw)) : 0.5;
    return min + u * (max - min);
  }

  private tickActivePowerShotDurations(dtMs: number): void {
    if (!this.settings.superPowersEnabled) {
      for (const player of this.players.values()) {
        player.powerShotRemainingMs = 0;
      }
      return;
    }
    for (const player of this.players.values()) {
      if (player.powerShotRemainingMs > 0) {
        const next = player.powerShotRemainingMs - dtMs;
        player.powerShotRemainingMs = next <= TIMER_EPSILON_MS ? 0 : next;
      }
    }
  }

  private tickPowerShotSpawn(dtMs: number): void {
    if (!this.settings.superPowersEnabled) {
      this.powerShotPickup = null;
      return;
    }
    if (this.powerShotPickup !== null) return;
    this.powerShotSpawnTimerMs -= dtMs;
    if (this.powerShotSpawnTimerMs <= TIMER_EPSILON_MS) {
      this.powerShotSpawnTimerMs = 0;
      this.spawnPowerShotPickup();
    }
  }

  private spawnPowerShotPickup(): void {
    if (!this.settings.superPowersEnabled) {
      this.powerShotPickup = null;
      return;
    }
    const minX = this.field.penaltyAreaWidth * 0.85;
    const maxX = this.field.width - minX;
    const minY = 70;
    const maxY = this.field.height - 70;

    const minPlayerDist = PHYSICS.playerRadius + PHYSICS.powerShotRadius + 40;
    const minBallDist = PHYSICS.ballRadius + PHYSICS.powerShotRadius + 30;
    const minSuperKeeperDist = PHYSICS.powerShotRadius + PHYSICS.superKeeperRadius + 60;
    const minSuperSpeedDist = PHYSICS.powerShotRadius + PHYSICS.superSpeedRadius + 60;
    const playerList = Array.from(this.players.values());

    let bestCandidate: { x: number; y: number } = {
      x: this.field.width / 2,
      y: this.field.height / 2,
    };
    let bestClearance = -Infinity;

    for (let attempt = 0; attempt < 16; attempt++) {
      const x = this.randomRange(minX, maxX);
      const y = this.randomRange(minY, maxY);

      const ballDist = Math.hypot(x - this.ball.x, y - this.ball.y);
      let minDistToEntities = ballDist;
      let isSafe = ballDist >= minBallDist;

      if (this.superKeeperPickup !== null) {
        const superKeeperDist = Math.hypot(
          x - this.superKeeperPickup.x,
          y - this.superKeeperPickup.y
        );
        if (superKeeperDist < minDistToEntities) {
          minDistToEntities = superKeeperDist;
        }
        if (superKeeperDist < minSuperKeeperDist) {
          isSafe = false;
        }
      }

      if (this.superSpeedPickup !== null) {
        const superSpeedDist = Math.hypot(
          x - this.superSpeedPickup.x,
          y - this.superSpeedPickup.y
        );
        if (superSpeedDist < minDistToEntities) {
          minDistToEntities = superSpeedDist;
        }
        if (superSpeedDist < minSuperSpeedDist) {
          isSafe = false;
        }
      }

      for (const player of playerList) {
        const playerDist = Math.hypot(x - player.x, y - player.y);
        if (playerDist < minDistToEntities) {
          minDistToEntities = playerDist;
        }
        if (playerDist < minPlayerDist) {
          isSafe = false;
        }
      }

      if (isSafe) {
        bestCandidate = { x, y };
        break;
      }

      if (minDistToEntities > bestClearance) {
        bestClearance = minDistToEntities;
        bestCandidate = { x, y };
      }
    }

    const clampedX = Math.max(minX, Math.min(maxX, Math.round(bestCandidate.x * 100) / 100));
    const clampedY = Math.max(minY, Math.min(maxY, Math.round(bestCandidate.y * 100) / 100));

    this.powerShotPickup = {
      id: this.nextPowerShotId++,
      x: clampedX,
      y: clampedY,
      radius: PHYSICS.powerShotRadius,
    };
  }

  private tickActiveSuperKeeperDurations(dtMs: number): void {
    if (!this.settings.superPowersEnabled) {
      this.superKeeperRemainingMs.A = 0;
      this.superKeeperRemainingMs.B = 0;
      return;
    }
    for (const team of ['A', 'B'] as const) {
      if (this.superKeeperRemainingMs[team] > 0) {
        const next = this.superKeeperRemainingMs[team] - dtMs;
        this.superKeeperRemainingMs[team] = next <= TIMER_EPSILON_MS ? 0 : next;
      }
    }
  }

  private tickSuperKeeperSpawn(dtMs: number): void {
    if (!this.settings.superPowersEnabled) {
      this.superKeeperPickup = null;
      return;
    }
    if (this.superKeeperPickup !== null) return;
    this.superKeeperSpawnTimerMs -= dtMs;
    if (this.superKeeperSpawnTimerMs <= TIMER_EPSILON_MS) {
      this.superKeeperSpawnTimerMs = 0;
      this.spawnSuperKeeperPickup();
    }
  }

  private spawnSuperKeeperPickup(): void {
    if (!this.settings.superPowersEnabled) {
      this.superKeeperPickup = null;
      return;
    }
    const minX = this.field.penaltyAreaWidth * 0.85;
    const maxX = this.field.width - minX;
    const minY = 70;
    const maxY = this.field.height - 70;

    const minPlayerDist = PHYSICS.playerRadius + PHYSICS.superKeeperRadius + 40;
    const minBallDist = PHYSICS.ballRadius + PHYSICS.superKeeperRadius + 30;
    const minPowerShotDist = PHYSICS.powerShotRadius + PHYSICS.superKeeperRadius + 60;
    const minSuperSpeedDist = PHYSICS.superKeeperRadius + PHYSICS.superSpeedRadius + 60;
    const playerList = Array.from(this.players.values());

    let bestCandidate: { x: number; y: number } = {
      x: this.field.width / 2,
      y: this.field.height / 2,
    };
    let bestClearance = -Infinity;

    for (let attempt = 0; attempt < 16; attempt++) {
      const x = this.randomRange(minX, maxX);
      const y = this.randomRange(minY, maxY);

      const ballDist = Math.hypot(x - this.ball.x, y - this.ball.y);
      let minDistToEntities = ballDist;
      let isSafe = ballDist >= minBallDist;

      if (this.powerShotPickup !== null) {
        const powerShotDist = Math.hypot(
          x - this.powerShotPickup.x,
          y - this.powerShotPickup.y
        );
        if (powerShotDist < minDistToEntities) {
          minDistToEntities = powerShotDist;
        }
        if (powerShotDist < minPowerShotDist) {
          isSafe = false;
        }
      }

      if (this.superSpeedPickup !== null) {
        const superSpeedDist = Math.hypot(
          x - this.superSpeedPickup.x,
          y - this.superSpeedPickup.y
        );
        if (superSpeedDist < minDistToEntities) {
          minDistToEntities = superSpeedDist;
        }
        if (superSpeedDist < minSuperSpeedDist) {
          isSafe = false;
        }
      }

      for (const player of playerList) {
        const playerDist = Math.hypot(x - player.x, y - player.y);
        if (playerDist < minDistToEntities) {
          minDistToEntities = playerDist;
        }
        if (playerDist < minPlayerDist) {
          isSafe = false;
        }
      }

      if (isSafe) {
        bestCandidate = { x, y };
        break;
      }

      if (minDistToEntities > bestClearance) {
        bestClearance = minDistToEntities;
        bestCandidate = { x, y };
      }
    }

    const clampedX = Math.max(minX, Math.min(maxX, Math.round(bestCandidate.x * 100) / 100));
    const clampedY = Math.max(minY, Math.min(maxY, Math.round(bestCandidate.y * 100) / 100));

    this.superKeeperPickup = {
      id: this.nextSuperKeeperId++,
      x: clampedX,
      y: clampedY,
      radius: PHYSICS.superKeeperRadius,
    };
  }

  private tickActiveSuperSpeedDurations(dtMs: number): void {
    if (!this.settings.superPowersEnabled) {
      for (const player of this.players.values()) {
        player.superSpeedRemainingMs = 0;
      }
      return;
    }
    for (const player of this.players.values()) {
      if (player.superSpeedRemainingMs > 0) {
        const next = player.superSpeedRemainingMs - dtMs;
        player.superSpeedRemainingMs = next <= TIMER_EPSILON_MS ? 0 : next;
      }
    }
  }

  private tickSuperSpeedSpawn(dtMs: number): void {
    if (!this.settings.superPowersEnabled) {
      this.superSpeedPickup = null;
      return;
    }
    if (this.superSpeedPickup !== null) return;
    this.superSpeedSpawnTimerMs -= dtMs;
    if (this.superSpeedSpawnTimerMs <= TIMER_EPSILON_MS) {
      this.superSpeedSpawnTimerMs = 0;
      this.spawnSuperSpeedPickup();
    }
  }

  private spawnSuperSpeedPickup(): void {
    if (!this.settings.superPowersEnabled) {
      this.superSpeedPickup = null;
      return;
    }
    const minX = this.field.penaltyAreaWidth * 0.85;
    const maxX = this.field.width - minX;
    const minY = 70;
    const maxY = this.field.height - 70;

    const minPlayerDist = PHYSICS.playerRadius + PHYSICS.superSpeedRadius + 40;
    const minBallDist = PHYSICS.ballRadius + PHYSICS.superSpeedRadius + 30;
    const minPowerShotDist = PHYSICS.powerShotRadius + PHYSICS.superSpeedRadius + 60;
    const minSuperKeeperDist = PHYSICS.superKeeperRadius + PHYSICS.superSpeedRadius + 60;
    const playerList = Array.from(this.players.values());

    let bestCandidate: { x: number; y: number } = {
      x: this.field.width / 2,
      y: this.field.height / 2,
    };
    let bestClearance = -Infinity;

    for (let attempt = 0; attempt < 16; attempt++) {
      const x = this.randomRange(minX, maxX);
      const y = this.randomRange(minY, maxY);

      const ballDist = Math.hypot(x - this.ball.x, y - this.ball.y);
      let minDistToEntities = ballDist;
      let isSafe = ballDist >= minBallDist;

      if (this.powerShotPickup !== null) {
        const powerShotDist = Math.hypot(
          x - this.powerShotPickup.x,
          y - this.powerShotPickup.y
        );
        if (powerShotDist < minDistToEntities) {
          minDistToEntities = powerShotDist;
        }
        if (powerShotDist < minPowerShotDist) {
          isSafe = false;
        }
      }

      if (this.superKeeperPickup !== null) {
        const superKeeperDist = Math.hypot(
          x - this.superKeeperPickup.x,
          y - this.superKeeperPickup.y
        );
        if (superKeeperDist < minDistToEntities) {
          minDistToEntities = superKeeperDist;
        }
        if (superKeeperDist < minSuperKeeperDist) {
          isSafe = false;
        }
      }

      for (const player of playerList) {
        const playerDist = Math.hypot(x - player.x, y - player.y);
        if (playerDist < minDistToEntities) {
          minDistToEntities = playerDist;
        }
        if (playerDist < minPlayerDist) {
          isSafe = false;
        }
      }

      if (isSafe) {
        bestCandidate = { x, y };
        break;
      }

      if (minDistToEntities > bestClearance) {
        bestClearance = minDistToEntities;
        bestCandidate = { x, y };
      }
    }

    const clampedX = Math.max(minX, Math.min(maxX, Math.round(bestCandidate.x * 100) / 100));
    const clampedY = Math.max(minY, Math.min(maxY, Math.round(bestCandidate.y * 100) / 100));

    this.superSpeedPickup = {
      id: this.nextSuperSpeedId++,
      x: clampedX,
      y: clampedY,
      radius: PHYSICS.superSpeedRadius,
    };
  }

  private resolveKickoffConstraints(player: InternalPlayer): void {
    if (this.kickoffTeam === null) return;

    const midX = this.field.width / 2;
    const midY = this.field.height / 2;
    const r = PHYSICS.playerRadius;

    const clampHalfwayLine = (): void => {
      if (player.team === 'A') {
        const maxX = midX - r;
        if (player.x > maxX) {
          player.x = maxX;
          if (player.vx > 0) player.vx = 0;
        }
      } else {
        const minX = midX + r;
        if (player.x < minX) {
          player.x = minX;
          if (player.vx < 0) player.vx = 0;
        }
      }
    };

    // 1. Halfway line barrier for both teams
    clampHalfwayLine();

    // 2. Center circle barrier for the scoring team (non-kickoff team)
    if (player.team !== this.kickoffTeam) {
      const minCircleDist = this.field.centerCircleRadius + r;
      const dx = player.x - midX;
      const dy = player.y - midY;
      const dist = Math.hypot(dx, dy);

      if (dist < minCircleDist) {
        const nx = dist > 1e-6 ? dx / dist : player.team === 'A' ? -1 : 1;
        const ny = dist > 1e-6 ? dy / dist : 0;

        player.x = midX + nx * minCircleDist;
        player.y = midY + ny * minCircleDist;

        const velAlongNormal = player.vx * nx + player.vy * ny;
        if (velAlongNormal < 0) {
          player.vx -= velAlongNormal * nx;
          player.vy -= velAlongNormal * ny;
        }

        // Re-apply halfway line barrier to prevent jitter or leakage at the intersection
        clampHalfwayLine();
      }
    }
  }

  private resolveCircleCircle(
    a: { x: number; y: number; vx: number; vy: number },
    radiusA: number,
    massA: number,
    b: { x: number; y: number; vx: number; vy: number },
    radiusB: number,
    massB: number,
    restitution: number
  ): boolean {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const minDist = radiusA + radiusB;
    const distSq = dx * dx + dy * dy;

    if (distSq >= minDist * minDist) {
      return false;
    }

    const dist = Math.sqrt(distSq);
    const nx = dist > 1e-6 ? dx / dist : 1;
    const ny = dist > 1e-6 ? dy / dist : 0;
    const overlap = minDist - dist;

    const invMassA = 1 / massA;
    const invMassB = 1 / massB;
    const invMassSum = invMassA + invMassB;

    // Positional separation
    a.x -= nx * overlap * (invMassA / invMassSum);
    a.y -= ny * overlap * (invMassA / invMassSum);
    b.x += nx * overlap * (invMassB / invMassSum);
    b.y += ny * overlap * (invMassB / invMassSum);

    // Relative velocity along collision normal
    const rvx = b.vx - a.vx;
    const rvy = b.vy - a.vy;
    const velAlongNormal = rvx * nx + rvy * ny;

    if (velAlongNormal < 0) {
      const impulse = (-(1 + restitution) * velAlongNormal) / invMassSum;
      a.vx -= impulse * invMassA * nx;
      a.vy -= impulse * invMassA * ny;
      b.vx += impulse * invMassB * nx;
      b.vy += impulse * invMassB * ny;
    }

    return true;
  }

  private resolveWorldBounds(
    body: { x: number; y: number; vx: number; vy: number },
    radius: number,
    isBall: boolean,
    emitSounds: boolean
  ): void {
    const { width, height, goalWidth, goalDepth, cornerRadius, postRadius } = this.field;
    const goalTop = (height - goalWidth) / 2;
    const goalBottom = (height + goalWidth) / 2;

    const wallRestitution = isBall ? PHYSICS.ballWallRestitution : PHYSICS.playerWallRestitution;
    const postRestitution = isBall ? PHYSICS.ballPostRestitution : PHYSICS.playerWallRestitution;
    const netRestitution = isBall ? PHYSICS.ballNetRestitution : 0.1;

    // 0. SuperKeeper goal shield (before goal pocket branch so fast shots cannot tunnel past the goal line)
    if (
      this.settings.superPowersEnabled &&
      isBall &&
      (this.phase === 'playing' || this.phase === 'overtime') &&
      body.y >= goalTop &&
      body.y <= goalBottom
    ) {
      if (this.superKeeperRemainingMs.A > 0 && body.x < radius) {
        const wasPastLine = body.x < 0;
        const impact = body.vx < 0 ? Math.abs(body.vx) : 0;
        body.x = radius;
        if (body.vx < 0) {
          body.vx = Math.max(-body.vx * PHYSICS.superKeeperRestitution, wasPastLine ? 180 : 0);
        } else if (wasPastLine) {
          body.vx = Math.max(body.vx, 180);
        }
        if (emitSounds && (impact > 40 || wasPastLine)) {
          this.tickEvents.push({
            type: 'superkeeper_block',
            x: 0,
            y: body.y,
            intensity: Math.min(1, Math.max(impact, 180) / 600),
            team: 'A',
          });
        }
      } else if (this.superKeeperRemainingMs.B > 0 && body.x > width - radius) {
        const wasPastLine = body.x > width;
        const impact = body.vx > 0 ? Math.abs(body.vx) : 0;
        body.x = width - radius;
        if (body.vx > 0) {
          body.vx = -Math.max(body.vx * PHYSICS.superKeeperRestitution, wasPastLine ? 180 : 0);
        } else if (wasPastLine) {
          body.vx = Math.min(body.vx, -180);
        }
        if (emitSounds && (impact > 40 || wasPastLine)) {
          this.tickEvents.push({
            type: 'superkeeper_block',
            x: width,
            y: body.y,
            intensity: Math.min(1, Math.max(impact, 180) / 600),
            team: 'B',
          });
        }
      }
    }

    // 1. Goal pocket nets when past x = 0 or x = width
    if (body.x < 0 || body.x > width) {
      const netTeam: TeamId = body.x < 0 ? 'A' : 'B';

      if (body.x < -goalDepth + radius) {
        const impact = Math.abs(body.vx);
        body.x = -goalDepth + radius;
        if (body.vx < 0) {
          body.vx = -body.vx * netRestitution;
          if (emitSounds && isBall && impact > 25) {
            this.tickEvents.push({
              type: 'bounce_net',
              x: -goalDepth,
              y: body.y,
              intensity: Math.min(1, impact / 450),
              team: netTeam,
            });
          }
        }
      }
      if (body.x > width + goalDepth - radius) {
        const impact = Math.abs(body.vx);
        body.x = width + goalDepth - radius;
        if (body.vx > 0) {
          body.vx = -body.vx * netRestitution;
          if (emitSounds && isBall && impact > 25) {
            this.tickEvents.push({
              type: 'bounce_net',
              x: width + goalDepth,
              y: body.y,
              intensity: Math.min(1, impact / 450),
              team: netTeam,
            });
          }
        }
      }
      if (body.y < goalTop + radius) {
        const impact = Math.abs(body.vy);
        body.y = goalTop + radius;
        if (body.vy < 0) {
          body.vy = -body.vy * netRestitution;
          if (emitSounds && isBall && impact > 25) {
            this.tickEvents.push({
              type: 'bounce_net',
              x: body.x,
              y: goalTop,
              intensity: Math.min(1, impact / 450),
              team: netTeam,
            });
          }
        }
      }
      if (body.y > goalBottom - radius) {
        const impact = Math.abs(body.vy);
        body.y = goalBottom - radius;
        if (body.vy > 0) {
          body.vy = -body.vy * netRestitution;
          if (emitSounds && isBall && impact > 25) {
            this.tickEvents.push({
              type: 'bounce_net',
              x: body.x,
              y: goalBottom,
              intensity: Math.min(1, impact / 450),
              team: netTeam,
            });
          }
        }
      }
    } else {
      // 2. Top & bottom sidelines
      if (body.y < radius) {
        const impact = Math.abs(body.vy);
        body.y = radius;
        if (body.vy < 0) {
          body.vy = -body.vy * wallRestitution;
          if (emitSounds && isBall && impact > 80) {
            this.tickEvents.push({
              type: 'bounce_wall',
              x: body.x,
              y: 0,
              intensity: Math.min(1, impact / 600),
            });
          }
        }
      } else if (body.y > height - radius) {
        const impact = Math.abs(body.vy);
        body.y = height - radius;
        if (body.vy > 0) {
          body.vy = -body.vy * wallRestitution;
          if (emitSounds && isBall && impact > 80) {
            this.tickEvents.push({
              type: 'bounce_wall',
              x: body.x,
              y: height,
              intensity: Math.min(1, impact / 600),
            });
          }
        }
      }

      // 3. Left & right goal-line walls (outside the goal mouth)
      const inGoalOpening = body.y >= goalTop && body.y <= goalBottom;
      if (!inGoalOpening) {
        if (body.x < radius) {
          const impact = Math.abs(body.vx);
          body.x = radius;
          if (body.vx < 0) {
            body.vx = -body.vx * wallRestitution;
            if (emitSounds && isBall && impact > 80) {
              this.tickEvents.push({
                type: 'bounce_wall',
                x: 0,
                y: body.y,
                intensity: Math.min(1, impact / 600),
              });
            }
          }
        } else if (body.x > width - radius) {
          const impact = Math.abs(body.vx);
          body.x = width - radius;
          if (body.vx > 0) {
            body.vx = -body.vx * wallRestitution;
            if (emitSounds && isBall && impact > 80) {
              this.tickEvents.push({
                type: 'bounce_wall',
                x: width,
                y: body.y,
                intensity: Math.min(1, impact / 600),
              });
            }
          }
        }
      }

      // 4. Rounded inner stadium corners
      const rCorner = cornerRadius;
      const maxCornerDist = rCorner - radius;
      if (maxCornerDist > 0) {
        let cx: number | null = null;
        let cy: number | null = null;

        if (body.x < rCorner && body.y < rCorner) {
          cx = rCorner;
          cy = rCorner;
        } else if (body.x > width - rCorner && body.y < rCorner) {
          cx = width - rCorner;
          cy = rCorner;
        } else if (body.x < rCorner && body.y > height - rCorner) {
          cx = rCorner;
          cy = height - rCorner;
        } else if (body.x > width - rCorner && body.y > height - rCorner) {
          cx = width - rCorner;
          cy = height - rCorner;
        }

        if (cx !== null && cy !== null) {
          const dx = body.x - cx;
          const dy = body.y - cy;
          const dist = Math.hypot(dx, dy);

          if (dist > maxCornerDist && dist > 1e-6) {
            // Normal pointing inward toward pitch interior
            const nx = -dx / dist;
            const ny = -dy / dist;

            body.x = cx + (dx / dist) * maxCornerDist;
            body.y = cy + (dy / dist) * maxCornerDist;

            const velDotNormal = body.vx * nx + body.vy * ny;
            if (velDotNormal < 0) {
              const impact = Math.abs(velDotNormal);
              body.vx -= (1 + wallRestitution) * velDotNormal * nx;
              body.vy -= (1 + wallRestitution) * velDotNormal * ny;
              if (emitSounds && isBall && impact > 80) {
                this.tickEvents.push({
                  type: 'bounce_wall',
                  x: body.x,
                  y: body.y,
                  intensity: Math.min(1, impact / 600),
                });
              }
            }
          }
        }
      }
    }

    // 5. Four solid circular goal posts
    const posts: ReadonlyArray<{ x: number; y: number }> = [
      { x: 0, y: goalTop },
      { x: 0, y: goalBottom },
      { x: width, y: goalTop },
      { x: width, y: goalBottom },
    ];

    const minPostDist = radius + postRadius;
    for (const post of posts) {
      const dx = body.x - post.x;
      const dy = body.y - post.y;
      const distSq = dx * dx + dy * dy;

      if (distSq < minPostDist * minPostDist) {
        const dist = Math.sqrt(distSq);
        const nx = dist > 1e-6 ? dx / dist : 1;
        const ny = dist > 1e-6 ? dy / dist : 0;

        body.x = post.x + nx * minPostDist;
        body.y = post.y + ny * minPostDist;

        const velAlongNormal = body.vx * nx + body.vy * ny;
        if (velAlongNormal < 0) {
          const impact = Math.abs(velAlongNormal);
          body.vx -= (1 + postRestitution) * velAlongNormal * nx;
          body.vy -= (1 + postRestitution) * velAlongNormal * ny;
          if (emitSounds && isBall && impact > 70) {
            this.tickEvents.push({
              type: 'bounce_post',
              x: post.x,
              y: post.y,
              intensity: Math.min(1, impact / 600),
            });
          }
        }
      }
    }
  }

  private checkGoalScored(): void {
    if (this.phase !== 'playing' && this.phase !== 'overtime') return;

    const goalTop = (this.field.height - this.field.goalWidth) / 2;
    const goalBottom = (this.field.height + this.field.goalWidth) / 2;

    if (this.ball.y <= goalTop || this.ball.y >= goalBottom) {
      return;
    }

    let scoringTeam: TeamId | null = null;
    if (this.ball.x + PHYSICS.ballRadius <= 0) {
      // Entered left goal (Team A's net) => Team B scores
      scoringTeam = 'B';
    } else if (this.ball.x - PHYSICS.ballRadius >= this.field.width) {
      // Entered right goal (Team B's net) => Team A scores
      scoringTeam = 'A';
    }

    if (!scoringTeam) return;
    if (
      this.settings.superPowersEnabled &&
      ((scoringTeam === 'B' && this.superKeeperRemainingMs.A > 0) ||
        (scoringTeam === 'A' && this.superKeeperRemainingMs.B > 0))
    ) {
      return;
    }

    const wasOvertime = this.phase === 'overtime';
    this.score[scoringTeam] += 1;

    const scorerId = this.ball.lastTouchedBy;
    const scorer = scorerId
      ? (this.players.get(scorerId) ??
        this.participantRoster.find((p) => p.id === scorerId) ??
        null)
      : null;
    const isOwnGoal =
      this.ball.lastTouchedTeam !== null && this.ball.lastTouchedTeam !== scoringTeam;

    let assisterId: string | null = null;
    let assisterNickname: string | null = null;
    if (
      !isOwnGoal &&
      this.prevTouch !== null &&
      this.prevTouch.team === scoringTeam &&
      this.prevTouch.playerId !== scorerId &&
      this.durationPlayedSeconds - this.prevTouch.matchTime <=
        ASSIST_WINDOW_SECONDS + ASSIST_EPSILON_SECONDS
    ) {
      assisterId = this.prevTouch.playerId;
      assisterNickname = this.prevTouch.nickname;
    }

    const record: GoalRecord = {
      scoringTeam,
      scorerId: scorer?.id ?? scorerId,
      scorerNickname: scorer?.nickname ?? null,
      assisterId,
      assisterNickname,
      isOwnGoal,
      matchTimeSeconds: Math.round(this.durationPlayedSeconds * 10) / 10,
      isOvertime: wasOvertime,
    };

    this.goals.push(record);
    this.lastGoal = record;
    this.tickEvents.push({
      type: 'goal',
      x: this.ball.x,
      y: this.ball.y,
      team: scoringTeam,
    });

    this.clearKickoffLock();
    if (this.powerShotPickup !== null) {
      this.powerShotPickup = null;
      this.powerShotSpawnTimerMs = this.randomRange(
        PHYSICS.powerShotFirstSpawnMinMs,
        PHYSICS.powerShotFirstSpawnMaxMs
      );
    }
    if (this.superKeeperPickup !== null) {
      this.superKeeperPickup = null;
      this.superKeeperSpawnTimerMs = this.randomRange(
        PHYSICS.superKeeperFirstSpawnMinMs,
        PHYSICS.superKeeperFirstSpawnMaxMs
      );
    }
    if (this.superSpeedPickup !== null) {
      this.superSpeedPickup = null;
      this.superSpeedSpawnTimerMs = this.randomRange(
        PHYSICS.superSpeedFirstSpawnMinMs,
        PHYSICS.superSpeedFirstSpawnMaxMs
      );
    }
    if (wasOvertime) {
      this.winner = scoringTeam;
      this.pendingEndReason = 'golden_goal';
      this.pendingKickoffTeam = null;
    } else if (this.settings.scoreLimit > 0 && this.score[scoringTeam] >= this.settings.scoreLimit) {
      this.winner = scoringTeam;
      this.pendingEndReason = 'score_limit';
      this.pendingKickoffTeam = null;
    } else {
      this.pendingKickoffTeam = scoringTeam === 'A' ? 'B' : 'A';
    }

    this.phase = 'goal_scored';
    this.celebrationRemaining = GOAL_CELEBRATION_SECONDS;
  }

  public getSnapshot(serverTime: number = Date.now()): MatchSnapshot {
    return this.buildSnapshot(serverTime);
  }

  private buildSnapshot(serverTime: number): MatchSnapshot {
    const players: PlayerPhysicsState[] = [];
    for (const p of this.players.values()) {
      const rechargeProgress =
        p.dashCharges >= PHYSICS.dashMaxCharges
          ? 1
          : Math.min(1, p.dashRechargeMs / PHYSICS.dashRechargeMs);

      players.push({
        id: p.id,
        nickname: p.nickname,
        team: p.team,
        cosmetic: p.cosmetic,
        x: Math.round(p.x * 100) / 100,
        y: Math.round(p.y * 100) / 100,
        vx: Math.round(p.vx * 100) / 100,
        vy: Math.round(p.vy * 100) / 100,
        facingX: Math.round(p.facingX * 1000) / 1000,
        facingY: Math.round(p.facingY * 1000) / 1000,
        kickActive: p.kickActive,
        kickTriggered: p.kickTriggered,
        dashCharges: p.dashCharges,
        dashRechargeProgress: Math.round(rechargeProgress * 1000) / 1000,
        isDashing: p.dashTimerMs > 0,
        dashTriggered: p.dashTriggered,
        powerShotRemaining: this.settings.superPowersEnabled
          ? Math.max(0, Number((p.powerShotRemainingMs / 1000).toFixed(2)))
          : 0,
        superSpeedRemaining: this.settings.superPowersEnabled
          ? Math.max(0, Number((p.superSpeedRemainingMs / 1000).toFixed(2)))
          : 0,
        activeEmote: p.activeEmote,
        emoteRemaining: Math.max(0, Number((p.emoteRemainingMs / 1000).toFixed(2))),
      });
    }

    return {
      tick: this.tick,
      serverTime,
      phase: this.phase,
      timeRemaining: Math.round(this.timeRemaining * 100) / 100,
      overtimeElapsed: Math.round(this.overtimeElapsed * 100) / 100,
      countdownRemaining: Math.round(this.countdownRemaining * 100) / 100,
      kickoffTeam: this.kickoffTeam,
      kickoffLockRemaining: Math.max(0, Math.round(this.kickoffLockRemaining * 100) / 100),
      powerShotPickup:
        this.settings.superPowersEnabled && this.powerShotPickup
          ? { ...this.powerShotPickup }
          : null,
      superKeeperPickup:
        this.settings.superPowersEnabled && this.superKeeperPickup
          ? { ...this.superKeeperPickup }
          : null,
      superSpeedPickup:
        this.settings.superPowersEnabled && this.superSpeedPickup
          ? { ...this.superSpeedPickup }
          : null,
      superKeeperRemaining: this.settings.superPowersEnabled
        ? {
            A: Math.max(0, Number((this.superKeeperRemainingMs.A / 1000).toFixed(2))),
            B: Math.max(0, Number((this.superKeeperRemainingMs.B / 1000).toFixed(2))),
          }
        : { A: 0, B: 0 },
      score: { ...this.score },
      lastGoal: this.lastGoal ? { ...this.lastGoal } : null,
      winner: this.winner,
      ball: {
        x: Math.round(this.ball.x * 100) / 100,
        y: Math.round(this.ball.y * 100) / 100,
        vx: Math.round(this.ball.vx * 100) / 100,
        vy: Math.round(this.ball.vy * 100) / 100,
        lastTouchedBy: this.ball.lastTouchedBy,
        lastTouchedTeam: this.ball.lastTouchedTeam,
      },
      players,
      events: this.tickEvents.slice(),
    };
  }
}
