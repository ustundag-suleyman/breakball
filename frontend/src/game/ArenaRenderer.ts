import {
  DEFAULT_FIELD_TYPE,
  DEFAULT_TEAM_COLOR_IDS,
  EMOTE_DURATION_MS,
  PHYSICS,
  SNAPSHOT_RATE,
  getTeamColorPreset,
  type EmoteType,
  type FieldConfig,
  type FieldType,
  type MatchSnapshot,
  type PlayerPhysicsState,
  type PowerShotPickupState,
  type SuperKeeperPickupState,
  type TeamColorPreset,
  type TeamId,
} from '@breakball/shared';
import { ARENA_AD_BOARDS } from './adBoards.ts';
import { ARENA_PALETTE, getFieldTheme, type FieldTheme } from './arenaPalette.ts';

interface LayoutMetrics {
  viewportW: number;
  viewportH: number;
  dpr: number;
  scale: number;
  pitchOriginX: number;
  pitchOriginY: number;
  wallMargin: number;
}

interface DashGhost {
  x: number;
  y: number;
  team: TeamId;
  createdAt: number;
}

interface KickShockwave {
  x: number;
  y: number;
  createdAt: number;
  isPowerShot: boolean;
}

interface PowerShotBurst {
  x: number;
  y: number;
  createdAt: number;
  kind: 'pickup' | 'kick';
}

interface SuperKeeperEffect {
  x: number;
  y: number;
  createdAt: number;
  kind: 'pickup' | 'block';
  team?: TeamId;
}

interface RocketSpark {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  bornAt: number;
  lifeMs: number;
  size: number;
  heat: number;
}

interface PostFlash {
  x: number;
  y: number;
  createdAt: number;
}

interface BallTrailPoint {
  x: number;
  y: number;
  createdAt: number;
  isPowerShot: boolean;
}

interface GoalFlash {
  team: TeamId;
  createdAt: number;
}

interface GoalBannerState {
  active: boolean;
  side: 'left' | 'right';
  team: TeamId;
  startedAt: number;
}

interface GoalConfettiParticle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vRot: number;
  sizeW: number;
  sizeH: number;
  shape: 0 | 1;
  bornAt: number;
  lifeMs: number;
  colorSlot: 0 | 1 | 2 | 3;
}

interface RenderPlayer {
  id: string;
  nickname: string;
  team: TeamId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facingX: number;
  facingY: number;
  kickActive: boolean;
  dashCharges: number;
  dashRechargeProgress: number;
  isDashing: boolean;
  powerShotRemaining: number;
  activeEmote: EmoteType | null;
  emoteRemaining: number;
}

interface PlayerEyeState {
  gazeX: number;
  gazeY: number;
  leanX: number;
  leanY: number;
  blinkPeriodMs: number;
  blinkPhaseMs: number;
  microPhase: number;
}

interface RenderBall {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

interface NetNode {
  disp: number;
  vel: number;
}

interface ElasticGoalNet {
  side: 'left' | 'right';
  nodes: NetNode[];
  flashAlpha: number;
  sleeping: boolean;
  lastImpulseAt: number;
}

interface CachedSprite {
  canvas: HTMLCanvasElement;
  logicalSize: number;
  halfSize: number;
}

const PAD_TOP = 84;
const PAD_BOTTOM = 28;
const PAD_X = 36;
const WALL_MARGIN = 22;
const TELEPORT_THRESHOLD = 110;
const EXPECTED_SNAPSHOT_INTERVAL_MS = 1000 / SNAPSHOT_RATE;
const MIN_SNAPSHOT_INTERVAL_MS = 16;
const MAX_SNAPSHOT_INTERVAL_MS = 100;
const MAX_EXTRAPOLATION_MS = 20;

const NET_NODE_COUNT = 9;
const NET_SPRING_K = 180;
const NET_DAMPING = 11;
const NET_COUPLING = 65;
const NET_MIN_DISP = -4;
const NET_MAX_DISP = 13;
const NET_FLASH_MAX = 0.28;
const NET_FLASH_DURATION_SEC = 0.42;

const EYE_BLINK_DURATION_MS = 130;
const EYE_BLINK_MIN_PERIOD_MS = 3200;
const EYE_BLINK_PERIOD_RANGE_MS = 1600;
const POWERSHOT_DURATION_SEC = PHYSICS.powerShotDurationMs / 1000;
const SUPERKEEPER_DURATION_SEC = PHYSICS.superKeeperDurationMs / 1000;
const SUPERKEEPER_ENDING_WARN_SEC = 1.2;
const ROCKET_FLAME_DURATION_MS = 1250;
const ROCKET_SPARK_POOL_SIZE = 24;
const GOAL_BANNER_DURATION_MS = 2300;
const GOAL_BANNER_POP_IN_MS = 210;
const GOAL_BANNER_FADE_OUT_MS = 420;
const GOAL_BANNER_PULSE_HZ = 3.7;
const GOAL_BANNER_MIN_PULSE_SCALE = 0.90;
const GOAL_BANNER_MAX_PULSE_SCALE = 1.13;
const GOAL_CONFETTI_POOL_SIZE = 28;
const EMOTE_DURATION_SEC = EMOTE_DURATION_MS / 1000;
const EMOTE_ENTRANCE_SEC = 0.18;
const EMOTE_EXIT_SEC = 0.35;

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function hashPlayerId(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function createElasticNet(side: 'left' | 'right'): ElasticGoalNet {
  const nodes: NetNode[] = [];
  for (let i = 0; i < NET_NODE_COUNT; i++) {
    nodes.push({ disp: 0, vel: 0 });
  }
  return {
    side,
    nodes,
    flashAlpha: 0,
    sleeping: true,
    lastImpulseAt: 0,
  };
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function traceRegularPolygonPath(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  sides: number,
  startAngle: number
): void {
  const step = (Math.PI * 2) / sides;
  ctx.beginPath();
  for (let i = 0; i < sides; i++) {
    const a = startAngle + i * step;
    const vx = cx + Math.cos(a) * radius;
    const vy = cy + Math.sin(a) * radius;
    if (i === 0) ctx.moveTo(vx, vy);
    else ctx.lineTo(vx, vy);
  }
  ctx.closePath();
}

/**
 * High-performance 60-240 Hz HTML5 2D Arena Renderer (v0.8.1):
 * - Zero shadowBlur in hot render loop
 * - Pre-rendered single/dual-color player disc (r=19.95), 2-layer classic soccer ball (r=11.73),
 *   PowerShot & SuperKeeper pickup orbs, and vector emote sprites
 * - Cached offscreen static pitch for 3 themes: classic / futsal / ice + image LED ad boards (Z0-Z4)
 * - Dynamic 1D spring-mass elastic goal nets (Z5), post-goal kickoff barrier & SuperKeeper goal shield barriers
 * - PowerShot 10s countdown aura & multi-layer rocket flame trail with pooled ember sparks
 * - Prominent 3-layer Space kick ring (Z8), expressive animated 2-eye characters (Z9), and emotes (Z12)
 * - Behind-the-goal flashing & pulsing stadium LED "GOOOL" board with light rays, shimmer & pooled confetti (Z12.5)
 * - Reusable buffers for sub-frame interpolation & effect compaction
 */
export class ArenaRenderer {
  private field: FieldConfig;
  private fieldType: FieldType;
  private localPlayerId: string | null;
  private reducedMotion: boolean;
  private teamAColor: TeamColorPreset;
  private teamBColor: TeamColorPreset;

  private metrics: LayoutMetrics | null = null;
  private pitchCacheCanvas: HTMLCanvasElement | null = null;
  private pitchCacheKey = '';

  private spriteCacheKey = '';
  private playerSpriteA: CachedSprite | null = null;
  private playerSpriteB: CachedSprite | null = null;
  private ballPatternSprite: CachedSprite | null = null;
  private ballShadingSprite: CachedSprite | null = null;
  private powerShotSprite: CachedSprite | null = null;
  private superKeeperSprite: CachedSprite | null = null;
  private emoteSpriteLaugh: CachedSprite | null = null;
  private emoteSpriteAngry: CachedSprite | null = null;
  private emoteSpriteSurprised: CachedSprite | null = null;
  private cachedNameFont = '600 11px Inter, system-ui, sans-serif';
  private cachedShieldTimerFont = '700 10.5px "JetBrains Mono", ui-monospace, monospace';
  private cachedGoalBannerFontPx = 0;
  private cachedGoalBannerFont = '800 22px "Space Grotesk", Inter, system-ui, sans-serif';

  private readonly adImageCache = new Map<string, HTMLImageElement>();
  private adImagesVersion = 0;

  private ballRollAngle = 0;
  private prevBallRenderX = 0;
  private prevBallRenderY = 0;
  private hasPrevBallRenderPos = false;

  private prevSnapshot: MatchSnapshot | null = null;
  private currSnapshot: MatchSnapshot | null = null;
  private currSnapshotTime = 0;
  private lastRenderTime = 0;
  private smoothedSnapshotIntervalMs = Math.max(
    MIN_SNAPSHOT_INTERVAL_MS,
    Math.min(MAX_SNAPSHOT_INTERVAL_MS, EXPECTED_SNAPSHOT_INTERVAL_MS)
  );

  private leftNet: ElasticGoalNet = createElasticNet('left');
  private rightNet: ElasticGoalNet = createElasticNet('right');
  private readonly netAccScratch = new Float64Array(NET_NODE_COUNT);

  private readonly dashGhosts: DashGhost[] = [];
  private readonly kickShockwaves: KickShockwave[] = [];
  private readonly powerShotBursts: PowerShotBurst[] = [];
  private readonly superKeeperEffects: SuperKeeperEffect[] = [];
  private readonly postFlashes: PostFlash[] = [];
  private readonly ballTrail: BallTrailPoint[] = [];
  private goalFlash: GoalFlash | null = null;
  private readonly goalBanner: GoalBannerState = {
    active: false,
    side: 'left',
    team: 'A',
    startedAt: 0,
  };
  private readonly goalConfetti: GoalConfettiParticle[] = [];
  private readonly lastDashGhostTime = new Map<string, number>();
  private lastBallTrailTime = 0;
  private rocketFlameStart = 0;
  private rocketFlameUntil = 0;
  private rocketDirX = 1;
  private rocketDirY = 0;
  private lastRocketSparkAt = 0;
  private rocketSparkCursor = 0;
  private readonly rocketSparks: RocketSpark[] = [];

  // Reusable hot-loop buffers to eliminate per-frame GC allocations
  private readonly prevPlayerMap = new Map<string, PlayerPhysicsState>();
  private readonly renderPlayers: RenderPlayer[] = [];
  private readonly renderBall: RenderBall = { x: 0, y: 0, vx: 0, vy: 0 };
  private readonly clampOut = { x: 0, y: 0 };
  private readonly playerEyeStates = new Map<string, PlayerEyeState>();
  private readonly kickoffDashLine: [number, number] = [10, 7];
  private readonly kickoffDashArc: [number, number] = [8, 6];
  private readonly shieldDashLine: [number, number] = [10, 8];
  private readonly emptyDash: number[] = [];

  constructor(
    field: FieldConfig,
    localPlayerId: string | null,
    reducedMotion = false,
    teamAColor?: TeamColorPreset,
    teamBColor?: TeamColorPreset,
    fieldType: FieldType = DEFAULT_FIELD_TYPE
  ) {
    this.field = field;
    this.fieldType = fieldType;
    this.localPlayerId = localPlayerId;
    this.reducedMotion = reducedMotion;
    this.teamAColor = teamAColor ?? getTeamColorPreset(DEFAULT_TEAM_COLOR_IDS.A);
    this.teamBColor = teamBColor ?? getTeamColorPreset(DEFAULT_TEAM_COLOR_IDS.B);
    for (let i = 0; i < ROCKET_SPARK_POOL_SIZE; i++) {
      this.rocketSparks.push({
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        bornAt: 0,
        lifeMs: 300,
        size: 2,
        heat: 0.7,
      });
    }
    for (let i = 0; i < GOAL_CONFETTI_POOL_SIZE; i++) {
      this.goalConfetti.push({
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        rot: 0,
        vRot: 0,
        sizeW: 5,
        sizeH: 2.5,
        shape: 1,
        bornAt: 0,
        lifeMs: 1200,
        colorSlot: 0,
      });
    }
    this.preloadAdImages();
  }

  private preloadAdImages(): void {
    for (let i = 0; i < ARENA_AD_BOARDS.length; i++) {
      this.getAdBoardImage(ARENA_AD_BOARDS[i].imageSrc);
    }
  }

  private getAdBoardImage(src: string): HTMLImageElement | null {
    if (!src || typeof Image === 'undefined') return null;
    let img = this.adImageCache.get(src);
    if (!img) {
      img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        this.adImagesVersion++;
        this.pitchCacheKey = '';
      };
      img.onerror = () => {
        // Keep panel rendered cleanly without breaking pitch cache
      };
      img.src = src;
      this.adImageCache.set(src, img);
    }
    return img.complete && img.naturalWidth > 0 && img.naturalHeight > 0 ? img : null;
  }

  public setFieldType(fieldType: FieldType): void {
    if (this.fieldType !== fieldType) {
      this.fieldType = fieldType;
      this.pitchCacheKey = '';
      this.spriteCacheKey = '';
    }
  }

  public setField(field: FieldConfig): void {
    if (
      this.field.format !== field.format ||
      this.field.width !== field.width ||
      this.field.height !== field.height
    ) {
      this.field = field;
      this.pitchCacheKey = '';
      this.resetNets();
      this.clearGoalBanner();
    }
  }

  public setTeamColors(teamA: TeamColorPreset, teamB: TeamColorPreset): void {
    if (
      this.teamAColor.id !== teamA.id ||
      this.teamAColor.primary !== teamA.primary ||
      this.teamAColor.secondary !== teamA.secondary ||
      this.teamBColor.id !== teamB.id ||
      this.teamBColor.primary !== teamB.primary ||
      this.teamBColor.secondary !== teamB.secondary
    ) {
      this.teamAColor = teamA;
      this.teamBColor = teamB;
      this.pitchCacheKey = '';
      this.spriteCacheKey = '';
    }
  }

  public setLocalPlayerId(id: string | null): void {
    this.localPlayerId = id;
  }

  public setReducedMotion(reduced: boolean): void {
    this.reducedMotion = reduced;
    if (reduced) {
      this.ballRollAngle = 0;
      for (let i = 0; i < this.rocketSparks.length; i++) {
        this.rocketSparks[i].active = false;
      }
      for (let i = 0; i < this.goalConfetti.length; i++) {
        this.goalConfetti[i].active = false;
      }
      this.clearNetDisplacements(this.leftNet);
      this.clearNetDisplacements(this.rightNet);
      for (const eye of this.playerEyeStates.values()) {
        eye.leanX = 0;
        eye.leanY = 0;
      }
    }
  }

  private clearRocketFlame(): void {
    this.rocketFlameStart = 0;
    this.rocketFlameUntil = 0;
    for (let i = 0; i < this.rocketSparks.length; i++) {
      this.rocketSparks[i].active = false;
    }
  }

  private clearGoalBanner(): void {
    this.goalBanner.active = false;
    for (let i = 0; i < this.goalConfetti.length; i++) {
      this.goalConfetti[i].active = false;
    }
  }

  private triggerGoalBanner(side: 'left' | 'right', team: TeamId, nowMs: number): void {
    this.goalBanner.active = true;
    this.goalBanner.side = side;
    this.goalBanner.team = team;
    this.goalBanner.startedAt = nowMs;

    if (this.reducedMotion) {
      for (let i = 0; i < this.goalConfetti.length; i++) {
        this.goalConfetti[i].active = false;
      }
      return;
    }

    const f = this.field;
    const isLeft = side === 'left';
    const outwardDir = isLeft ? -1 : 1;
    const goalTop = (f.height - f.goalWidth) * 0.5;
    const baseWorldX = isLeft ? -f.goalDepth - 16 : f.width + f.goalDepth + 16;

    for (let i = 0; i < this.goalConfetti.length; i++) {
      const p = this.goalConfetti[i];
      const u = (i + 0.5) / this.goalConfetti.length;
      const spreadY = goalTop + 10 + u * Math.max(20, f.goalWidth - 20);
      const jitterY = (Math.random() - 0.5) * 18;
      // Fan particles lively along the behind-goal corridor & gently toward the pitch
      const towardPitch = i % 3 !== 0;
      const baseAngle = towardPitch
        ? (isLeft ? 0 : Math.PI) + (Math.random() - 0.5) * 1.45
        : (isLeft ? Math.PI : 0) + (Math.random() - 0.5) * 1.6;
      const speed = 75 + Math.random() * 145;

      p.active = true;
      p.x = baseWorldX + outwardDir * (Math.random() * 10 - 3);
      p.y = spreadY + jitterY;
      p.vx = Math.cos(baseAngle) * speed;
      p.vy = Math.sin(baseAngle) * speed + (u - 0.5) * 75;
      p.rot = Math.random() * Math.PI * 2;
      p.vRot = (Math.random() - 0.5) * 10.5;
      p.shape = i % 4 === 0 ? 0 : 1;
      p.sizeW = p.shape === 0 ? 2.4 + Math.random() * 2.1 : 4.8 + Math.random() * 4.2;
      p.sizeH = p.shape === 0 ? p.sizeW : 2.1 + Math.random() * 2.0;
      p.bornAt = nowMs + (i % 5) * 16;
      p.lifeMs = 1050 + Math.random() * 880;
      p.colorSlot = (i % 4) as 0 | 1 | 2 | 3;
    }
  }

  private clearNetDisplacements(net: ElasticGoalNet): void {
    for (let i = 0; i < NET_NODE_COUNT; i++) {
      net.nodes[i].disp = 0;
      net.nodes[i].vel = 0;
    }
    net.sleeping = true;
  }

  private resetNets(): void {
    this.clearNetDisplacements(this.leftNet);
    this.clearNetDisplacements(this.rightNet);
    this.leftNet.flashAlpha = 0;
    this.rightNet.flashAlpha = 0;
  }

  public pushSnapshot(snapshot: MatchSnapshot, nowMs = performance.now()): void {
    const prev = this.currSnapshot;
    let isReset = false;

    // Clear behind-the-goal GOOOL banner only on a new match / full score reset
    // (keep it running naturally through post-goal countdown fade-out)
    const isNewMatchReset =
      !prev ||
      (prev.phase === 'finished' && snapshot.phase !== 'finished') ||
      (snapshot.score.A === 0 &&
        snapshot.score.B === 0 &&
        (prev.score.A > 0 || prev.score.B > 0));
    if (isNewMatchReset) {
      this.clearGoalBanner();
    }

    // Detect kickoff/goal reset teleport to clear visual trails cleanly
    if (prev) {
      const ballJump = Math.hypot(snapshot.ball.x - prev.ball.x, snapshot.ball.y - prev.ball.y);
      if (ballJump > TELEPORT_THRESHOLD || (snapshot.phase !== prev.phase && snapshot.phase === 'countdown')) {
        isReset = true;
        this.ballTrail.length = 0;
        this.dashGhosts.length = 0;
        this.clearRocketFlame();
        this.prevSnapshot = snapshot;
      } else {
        this.prevSnapshot = prev;
        const measuredDelta = nowMs - this.currSnapshotTime;
        if (measuredDelta > 0) {
          const clampedDelta = clamp(measuredDelta, MIN_SNAPSHOT_INTERVAL_MS, MAX_SNAPSHOT_INTERVAL_MS);
          this.smoothedSnapshotIntervalMs = clamp(
            this.smoothedSnapshotIntervalMs * 0.8 + clampedDelta * 0.2,
            MIN_SNAPSHOT_INTERVAL_MS,
            MAX_SNAPSHOT_INTERVAL_MS
          );
        }
      }
    } else {
      isReset = true;
      this.prevSnapshot = snapshot;
    }

    if (isReset) {
      this.hasPrevBallRenderPos = false;
      this.smoothedSnapshotIntervalMs = clamp(
        EXPECTED_SNAPSHOT_INTERVAL_MS,
        MIN_SNAPSHOT_INTERVAL_MS,
        MAX_SNAPSHOT_INTERVAL_MS
      );
      if (this.playerEyeStates.size > 16) {
        this.playerEyeStates.clear();
      } else {
        for (const eye of this.playerEyeStates.values()) {
          eye.leanX = 0;
          eye.leanY = 0;
        }
      }
    }

    this.currSnapshot = snapshot;
    this.currSnapshotTime = nowMs;

    // Spawn transient visual effects from snapshot state & sound events
    for (let i = 0; i < snapshot.players.length; i++) {
      const p = snapshot.players[i];
      if (p.kickTriggered) {
        this.kickShockwaves.push({
          x: p.x,
          y: p.y,
          createdAt: nowMs,
          isPowerShot: p.powerShotRemaining > 0,
        });
      }
      if (p.dashTriggered) {
        this.dashGhosts.push({ x: p.x, y: p.y, team: p.team, createdAt: nowMs });
        this.lastDashGhostTime.set(p.id, nowMs);
      } else if (p.isDashing) {
        const lastTime = this.lastDashGhostTime.get(p.id) ?? 0;
        if (nowMs - lastTime >= 24) {
          this.dashGhosts.push({ x: p.x, y: p.y, team: p.team, createdAt: nowMs });
          this.lastDashGhostTime.set(p.id, nowMs);
        }
      }
    }

    let triggeredLeftNet = false;
    let triggeredRightNet = false;

    if (snapshot.phase === 'countdown' || snapshot.phase === 'goal_scored') {
      this.clearRocketFlame();
    }

    if (snapshot.events && snapshot.events.length > 0) {
      let hasPowerShotKickInSnap = false;
      for (let i = 0; i < snapshot.events.length; i++) {
        if (snapshot.events[i].type === 'powershot_kick') {
          hasPowerShotKickInSnap = true;
          break;
        }
      }

      for (let i = 0; i < snapshot.events.length; i++) {
        const evt = snapshot.events[i];
        if (evt.type === 'bounce_post' && evt.x !== undefined && evt.y !== undefined) {
          this.postFlashes.push({ x: evt.x, y: evt.y, createdAt: nowMs });
        } else if (evt.type === 'kick') {
          if (!hasPowerShotKickInSnap) {
            this.clearRocketFlame();
          }
        } else if (evt.type === 'powershot_pickup') {
          this.powerShotBursts.push({
            x: evt.x ?? snapshot.ball.x,
            y: evt.y ?? snapshot.ball.y,
            createdAt: nowMs,
            kind: 'pickup',
          });
        } else if (evt.type === 'powershot_kick') {
          this.powerShotBursts.push({
            x: evt.x ?? snapshot.ball.x,
            y: evt.y ?? snapshot.ball.y,
            createdAt: nowMs,
            kind: 'kick',
          });
          this.rocketFlameStart = nowMs;
          this.rocketFlameUntil = nowMs + ROCKET_FLAME_DURATION_MS;
          const bSpeed = Math.hypot(snapshot.ball.vx, snapshot.ball.vy);
          if (bSpeed > 1) {
            this.rocketDirX = snapshot.ball.vx / bSpeed;
            this.rocketDirY = snapshot.ball.vy / bSpeed;
          }
        } else if (evt.type === 'superkeeper_pickup') {
          this.superKeeperEffects.push({
            x: evt.x ?? snapshot.ball.x,
            y: evt.y ?? snapshot.ball.y,
            createdAt: nowMs,
            kind: 'pickup',
            team: evt.team,
          });
        } else if (evt.type === 'superkeeper_block') {
          this.superKeeperEffects.push({
            x: evt.x ?? snapshot.ball.x,
            y: evt.y ?? snapshot.ball.y,
            createdAt: nowMs,
            kind: 'block',
            team: evt.team,
          });
        } else if (evt.type === 'bounce_net') {
          const refX = evt.x ?? snapshot.ball.x;
          const side: 'left' | 'right' = refX < this.field.width * 0.5 ? 'left' : 'right';
          this.triggerNetImpulse(side, evt.y ?? snapshot.ball.y, evt.intensity ?? 0.65, nowMs);
          if (side === 'left') triggeredLeftNet = true;
          else triggeredRightNet = true;
        } else if (evt.type === 'goal' && evt.team) {
          this.clearRocketFlame();
          this.goalFlash = { team: evt.team, createdAt: nowMs };
          // Team A scores into the RIGHT goal; Team B scores into the LEFT goal
          const side: 'left' | 'right' =
            evt.x !== undefined
              ? evt.x < this.field.width * 0.5
                ? 'left'
                : 'right'
              : evt.team === 'A'
                ? 'right'
                : 'left';
          this.triggerNetImpulse(side, evt.y ?? snapshot.ball.y, 1.0, nowMs);
          this.triggerGoalBanner(side, evt.team, nowMs);
          if (side === 'left') triggeredLeftNet = true;
          else triggeredRightNet = true;
        }
      }
    }

    // Fallback proximity impulse if ball touches back/side net inside goal pocket without explicit event
    const bx = snapshot.ball.x;
    const by = snapshot.ball.y;
    const goalTop = (this.field.height - this.field.goalWidth) * 0.5;
    const goalBottom = goalTop + this.field.goalWidth;
    if (by >= goalTop && by <= goalBottom) {
      const speed = Math.hypot(snapshot.ball.vx, snapshot.ball.vy);
      if (speed > 45) {
        const netMargin = PHYSICS.ballRadius + 6;
        if (!triggeredLeftNet && bx < -this.field.goalDepth + netMargin) {
          if (nowMs - this.leftNet.lastImpulseAt > 90) {
            this.triggerNetImpulse('left', by, clamp(speed / 500, 0.25, 0.9), nowMs);
          }
        } else if (!triggeredRightNet && bx > this.field.width + this.field.goalDepth - netMargin) {
          if (nowMs - this.rightNet.lastImpulseAt > 90) {
            this.triggerNetImpulse('right', by, clamp(speed / 500, 0.25, 0.9), nowMs);
          }
        }
      }
    }
  }

  private triggerNetImpulse(
    side: 'left' | 'right',
    worldY: number,
    intensity: number,
    nowMs: number
  ): void {
    const net = side === 'left' ? this.leftNet : this.rightNet;
    const clampedIntensity = clamp(Number.isFinite(intensity) ? intensity : 0.65, 0.15, 1);
    net.lastImpulseAt = nowMs;
    net.flashAlpha = Math.min(NET_FLASH_MAX, Math.max(net.flashAlpha, 0.14 + 0.14 * clampedIntensity));

    if (this.reducedMotion) {
      return;
    }

    const goalTop = (this.field.height - this.field.goalWidth) * 0.5;
    const relY = clamp((worldY - goalTop) / Math.max(1, this.field.goalWidth), 0, 1);
    const baseImpulse = 140 + 200 * clampedIntensity;

    for (let i = 1; i < NET_NODE_COUNT - 1; i++) {
      const normI = i / (NET_NODE_COUNT - 1);
      const diff = (normI - relY) / 0.28;
      const gauss = Math.exp(-(diff * diff));
      net.nodes[i].vel += baseImpulse * gauss;
    }
    net.sleeping = false;
  }

  private stepNet(net: ElasticGoalNet, dt: number): void {
    if (net.flashAlpha > 0) {
      net.flashAlpha = Math.max(0, net.flashAlpha - (NET_FLASH_MAX / NET_FLASH_DURATION_SEC) * dt);
    }
    if (this.reducedMotion || net.sleeping || dt <= 0) {
      return;
    }

    const subSteps = dt > 0.018 ? 2 : 1;
    const subDt = dt / subSteps;
    const nodes = net.nodes;
    const acc = this.netAccScratch;

    for (let step = 0; step < subSteps; step++) {
      for (let i = 1; i < NET_NODE_COUNT - 1; i++) {
        const curr = nodes[i];
        acc[i] =
          -NET_SPRING_K * curr.disp -
          NET_DAMPING * curr.vel +
          NET_COUPLING * (nodes[i - 1].disp + nodes[i + 1].disp - 2 * curr.disp);
      }

      let totalEnergy = 0;
      for (let i = 1; i < NET_NODE_COUNT - 1; i++) {
        const curr = nodes[i];
        curr.vel += acc[i] * subDt;
        curr.disp = clamp(curr.disp + curr.vel * subDt, NET_MIN_DISP, NET_MAX_DISP);
        totalEnergy += curr.disp * curr.disp + (curr.vel * curr.vel) / NET_SPRING_K;
      }

      if (totalEnergy < 0.01) {
        this.clearNetDisplacements(net);
        break;
      }
    }
  }

  public resize(canvas: HTMLCanvasElement, viewportW: number, viewportH: number): void {
    const safeW = Math.max(1, Math.floor(viewportW));
    const safeH = Math.max(1, Math.floor(viewportH));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.floor(safeW * dpr);
    canvas.height = Math.floor(safeH * dpr);

    const totalWorldW = this.field.width + this.field.goalDepth * 2 + WALL_MARGIN * 2;
    const totalWorldH = this.field.height + WALL_MARGIN * 2;

    const availW = Math.max(120, safeW - PAD_X * 2);
    const availH = Math.max(120, safeH - PAD_TOP - PAD_BOTTOM);
    const scale = Math.min(availW / totalWorldW, availH / totalWorldH);

    const offsetX = (safeW - totalWorldW * scale) / 2;
    const offsetY = PAD_TOP + (availH - totalWorldH * scale) / 2;

    this.metrics = {
      viewportW: safeW,
      viewportH: safeH,
      dpr,
      scale,
      pitchOriginX: offsetX + (WALL_MARGIN + this.field.goalDepth) * scale,
      pitchOriginY: offsetY + WALL_MARGIN * scale,
      wallMargin: WALL_MARGIN,
    };

    const fontPx = Math.max(10, Math.round(11 * Math.min(1.2, Math.max(0.9, scale))));
    this.cachedNameFont = `600 ${fontPx}px Inter, system-ui, sans-serif`;
    const shieldFontPx = Math.max(9.5, Math.round(10.5 * clamp(scale, 0.85, 1.25) * 10) / 10);
    this.cachedShieldTimerFont = `700 ${shieldFontPx}px "JetBrains Mono", ui-monospace, monospace`;

    this.rebuildStaticCacheIfNeeded();
    this.rebuildSpritesIfNeeded();
  }

  public render(ctx: CanvasRenderingContext2D, nowMs = performance.now()): void {
    if (!this.metrics) return;
    this.rebuildStaticCacheIfNeeded();
    this.rebuildSpritesIfNeeded();

    const dt =
      this.lastRenderTime > 0
        ? Math.min(0.033, Math.max(0, (nowMs - this.lastRenderTime) / 1000))
        : 0.016;
    this.lastRenderTime = nowMs;

    this.stepNet(this.leftNet, dt);
    this.stepNet(this.rightNet, dt);
    this.stepGoalConfetti(nowMs, dt);

    const m = this.metrics;
    ctx.setTransform(m.dpr, 0, 0, m.dpr, 0, 0);

    // Z0 - Z4: Blit cached static stadium & pitch
    if (this.pitchCacheCanvas) {
      ctx.drawImage(this.pitchCacheCanvas, 0, 0, m.viewportW, m.viewportH);
    } else {
      ctx.fillStyle = getFieldTheme(this.fieldType).voidBg;
      ctx.fillRect(0, 0, m.viewportW, m.viewportH);
    }

    // Z5: Dynamic Elastic Goal Nets (Left = Team A color, Right = Team B color)
    this.drawElasticGoalNet(ctx, m, this.leftNet, this.teamAColor);
    this.drawElasticGoalNet(ctx, m, this.rightNet, this.teamBColor);

    // Optional lightweight goal floodlight tint (zero per-frame gradient allocation)
    if (this.goalFlash && !this.reducedMotion) {
      const age = nowMs - this.goalFlash.createdAt;
      if (age < 700) {
        const alpha = (1 - age / 700) * 0.14;
        const flashColor =
          this.goalFlash.team === 'A' ? this.teamAColor.primary : this.teamBColor.primary;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = flashColor;
        ctx.fillRect(0, 0, m.viewportW, m.viewportH);
        ctx.restore();
      } else {
        this.goalFlash = null;
      }
    }

    const snap = this.currSnapshot;
    if (!snap) {
      this.drawGoalposts(ctx, m, nowMs);
      return;
    }

    const kickoffTeam = snap.kickoffTeam ?? null;
    const kickoffActive =
      kickoffTeam !== null &&
      (snap.phase === 'countdown' || snap.phase === 'playing' || snap.phase === 'overtime');

    // Z5.5: Post-goal kickoff barrier (halfway line + center circle lock/invite)
    if (kickoffActive && kickoffTeam) {
      this.drawKickoffBarrier(ctx, m, kickoffTeam, nowMs);
    }

    this.computeInterpolatedState(nowMs);
    const ball = this.renderBall;
    const players = this.renderPlayers;

    // Advance classic soccer ball rolling rotation smoothly from frame-to-frame displacement
    if (this.hasPrevBallRenderPos) {
      const bdx = ball.x - this.prevBallRenderX;
      const bdy = ball.y - this.prevBallRenderY;
      const bDist = Math.hypot(bdx, bdy);
      if (!this.reducedMotion && bDist > 0.001 && bDist < TELEPORT_THRESHOLD) {
        const spinSign = Math.abs(bdx) >= 0.001 ? (bdx > 0 ? 1 : -1) : bdy >= 0 ? 1 : -1;
        this.ballRollAngle =
          (this.ballRollAngle + (bDist / PHYSICS.ballRadius) * 0.68 * spinSign) % (Math.PI * 2);
      }
    }
    this.prevBallRenderX = ball.x;
    this.prevBallRenderY = ball.y;
    this.hasPrevBallRenderPos = true;

    // Update rocket flame ember particles & regular high-speed ball trail
    const ballSpeed = Math.hypot(ball.vx, ball.vy);
    const isRocketFlameActive = nowMs < this.rocketFlameUntil;
    this.stepRocketSparks(ball, ballSpeed, nowMs, dt);

    if (!isRocketFlameActive && ballSpeed > 360 && nowMs - this.lastBallTrailTime >= 16) {
      this.ballTrail.push({
        x: ball.x,
        y: ball.y,
        createdAt: nowMs,
        isPowerShot: false,
      });
      while (this.ballTrail.length > 5) {
        this.ballTrail.shift();
      }
      this.lastBallTrailTime = nowMs;
    }

    // In-place compaction (zero array allocations per frame)
    this.compactByAge(this.ballTrail, nowMs, 150);
    this.compactByAge(this.dashGhosts, nowMs, 180);
    this.compactByAge(this.kickShockwaves, nowMs, 165);
    this.compactByAge(this.powerShotBursts, nowMs, 360);
    this.compactByAge(this.superKeeperEffects, nowMs, 400);
    this.compactByAge(this.postFlashes, nowMs, 220);

    // Z6: Ground Effects (dash ghosts, compact kick shockwaves, PowerShot & SuperKeeper bursts, ball trail)
    this.drawGroundEffects(ctx, m, nowMs);

    // Z7: Ground Shadows
    this.drawShadows(ctx, m, players, ball);

    // Z7.5: Active PowerShot Pickup Orb on pitch (ball-sized, golden-amber lightning sphere)
    if (snap.powerShotPickup) {
      this.drawPowerShotPickup(ctx, m, snap.powerShotPickup, nowMs);
    }

    // Z7.6: Active SuperKeeper Pickup Orb on pitch (ball-sized, turquoise-emerald shield sphere)
    if (snap.superKeeperPickup) {
      this.drawSuperKeeperPickup(ctx, m, snap.superKeeperPickup, nowMs);
    }

    // Z8: Prominent Tight 3-Layer Active Kick Rings (no shadowBlur)
    this.drawKickRings(ctx, m, players, nowMs);

    // Z8.2: Active PowerShot Player Aura & 10s Circular Countdown Arc
    this.drawPowerShotAuras(ctx, m, players, nowMs);

    // Z9: Pre-rendered Player Discs & Expressive Animated Eyes
    this.drawPlayers(ctx, m, players, ball, nowMs, dt);

    // Z9.5: Kickoff ball invite ring while waiting for kickoff touch in live play
    if (kickoffTeam && (snap.phase === 'playing' || snap.phase === 'overtime')) {
      this.drawKickoffBallRing(ctx, m, ball, kickoffTeam, nowMs);
    }

    // Z9.8: Multi-layer soft rocket flame plume & ember sparks behind PowerShot ball
    this.drawBallRocketFlame(ctx, m, ball, ballSpeed, nowMs);

    // Z9.9: Active SuperKeeper goal-line energy barriers (capped neatly by goalposts)
    const skA = snap.superKeeperRemaining?.A ?? 0;
    const skB = snap.superKeeperRemaining?.B ?? 0;
    if (skA > 0) {
      this.drawSuperKeeperGoalBarrier(ctx, m, 'A', skA, nowMs);
    }
    if (skB > 0) {
      this.drawSuperKeeperGoalBarrier(ctx, m, 'B', skB, nowMs);
    }

    // Z10: Pre-rendered Classic Rolling Soccer Ball & Goalposts
    this.drawBall(ctx, m, ball, nowMs);
    this.drawGoalposts(ctx, m, nowMs);

    // Z10.3: SuperKeeper shield-block impact ripples & compact on-pitch countdown pills
    this.drawSuperKeeperBlockEffects(ctx, m, nowMs);
    if (skA > 0) {
      this.drawSuperKeeperGoalTimerBadge(ctx, m, 'A', skA, nowMs);
    }
    if (skB > 0) {
      this.drawSuperKeeperGoalTimerBadge(ctx, m, 'B', skB, nowMs);
    }

    // Z11: Player Names & 3-Dot Dash Charge Indicators
    this.drawPlayerOverlays(ctx, m, players);

    // Z12: In-match Character Emote Bubbles (above players, ball, and names)
    this.drawPlayerEmotes(ctx, m, players, nowMs);

    // Z12.5: Behind-the-goal animated stadium LED "GOOOL" board, light beams & pooled confetti
    if (this.goalBanner.active) {
      this.drawGoalBanner(ctx, m, nowMs);
    }
  }

  private compactByAge<T extends { createdAt: number }>(
    list: T[],
    nowMs: number,
    maxAgeMs: number
  ): void {
    let writeIdx = 0;
    for (let i = 0; i < list.length; i++) {
      if (nowMs - list[i].createdAt < maxAgeMs) {
        if (writeIdx !== i) {
          list[writeIdx] = list[i];
        }
        writeIdx++;
      }
    }
    list.length = writeIdx;
  }

  private worldToScreenX(x: number, m: LayoutMetrics): number {
    return m.pitchOriginX + x * m.scale;
  }

  private worldToScreenY(y: number, m: LayoutMetrics): number {
    return m.pitchOriginY + y * m.scale;
  }

  private writeRenderPlayer(
    index: number,
    p: PlayerPhysicsState,
    x: number,
    y: number,
    vx: number,
    vy: number
  ): void {
    let target = this.renderPlayers[index];
    if (!target) {
      target = {
        id: p.id,
        nickname: p.nickname,
        team: p.team,
        x,
        y,
        vx,
        vy,
        facingX: p.facingX,
        facingY: p.facingY,
        kickActive: p.kickActive,
        dashCharges: p.dashCharges,
        dashRechargeProgress: p.dashRechargeProgress,
        isDashing: p.isDashing,
        powerShotRemaining: p.powerShotRemaining ?? 0,
        activeEmote: p.activeEmote ?? null,
        emoteRemaining: p.emoteRemaining ?? 0,
      };
      this.renderPlayers[index] = target;
    } else {
      target.id = p.id;
      target.nickname = p.nickname;
      target.team = p.team;
      target.x = x;
      target.y = y;
      target.vx = vx;
      target.vy = vy;
      target.facingX = p.facingX;
      target.facingY = p.facingY;
      target.kickActive = p.kickActive;
      target.dashCharges = p.dashCharges;
      target.dashRechargeProgress = p.dashRechargeProgress;
      target.isDashing = p.isDashing;
      target.powerShotRemaining = p.powerShotRemaining ?? 0;
      target.activeEmote = p.activeEmote ?? null;
      target.emoteRemaining = p.emoteRemaining ?? 0;
    }
  }

  private computeInterpolatedState(nowMs: number): void {
    const curr = this.currSnapshot!;
    const prev = this.prevSnapshot;
    const count = curr.players.length;
    this.renderPlayers.length = count;

    if (!prev || prev === curr) {
      this.renderBall.x = curr.ball.x;
      this.renderBall.y = curr.ball.y;
      this.renderBall.vx = curr.ball.vx;
      this.renderBall.vy = curr.ball.vy;
      for (let i = 0; i < count; i++) {
        const p = curr.players[i];
        this.writeRenderPlayer(i, p, p.x, p.y, p.vx, p.vy);
      }
      return;
    }

    const interval = clamp(
      this.smoothedSnapshotIntervalMs || EXPECTED_SNAPSHOT_INTERVAL_MS,
      MIN_SNAPSHOT_INTERVAL_MS,
      MAX_SNAPSHOT_INTERVAL_MS
    );
    const elapsed = Math.max(0, nowMs - this.currSnapshotTime);
    const alpha = clamp(elapsed / interval, 0, 1);

    const canExtrapolate =
      elapsed > interval &&
      (curr.phase === 'playing' || curr.phase === 'overtime' || curr.phase === 'goal_scored');
    const extraSec = canExtrapolate
      ? Math.min(MAX_EXTRAPOLATION_MS, elapsed - interval) / 1000
      : 0;

    const ballDist = Math.hypot(curr.ball.x - prev.ball.x, curr.ball.y - prev.ball.y);
    if (ballDist > TELEPORT_THRESHOLD) {
      this.renderBall.x = curr.ball.x;
      this.renderBall.y = curr.ball.y;
    } else if (extraSec > 0) {
      this.extrapolatePositionInto(
        curr.ball.x,
        curr.ball.y,
        curr.ball.vx,
        curr.ball.vy,
        extraSec,
        PHYSICS.ballRadius
      );
      this.renderBall.x = this.clampOut.x;
      this.renderBall.y = this.clampOut.y;
    } else {
      this.renderBall.x = lerp(prev.ball.x, curr.ball.x, alpha);
      this.renderBall.y = lerp(prev.ball.y, curr.ball.y, alpha);
    }
    this.renderBall.vx = curr.ball.vx;
    this.renderBall.vy = curr.ball.vy;

    this.prevPlayerMap.clear();
    for (let i = 0; i < prev.players.length; i++) {
      const pp = prev.players[i];
      this.prevPlayerMap.set(pp.id, pp);
    }

    for (let i = 0; i < count; i++) {
      const cp = curr.players[i];
      const pp = this.prevPlayerMap.get(cp.id);
      if (!pp) {
        this.writeRenderPlayer(i, cp, cp.x, cp.y, cp.vx, cp.vy);
        continue;
      }
      const dist = Math.hypot(cp.x - pp.x, cp.y - pp.y);
      if (dist > TELEPORT_THRESHOLD) {
        this.writeRenderPlayer(i, cp, cp.x, cp.y, cp.vx, cp.vy);
        continue;
      }
      if (extraSec > 0) {
        this.extrapolatePositionInto(
          cp.x,
          cp.y,
          cp.vx,
          cp.vy,
          extraSec,
          PHYSICS.playerRadius
        );
        this.writeRenderPlayer(i, cp, this.clampOut.x, this.clampOut.y, cp.vx, cp.vy);
      } else {
        this.writeRenderPlayer(
          i,
          cp,
          lerp(pp.x, cp.x, alpha),
          lerp(pp.y, cp.y, alpha),
          lerp(pp.vx, cp.vx, alpha),
          lerp(pp.vy, cp.vy, alpha)
        );
      }
    }
  }

  private extrapolatePositionInto(
    baseX: number,
    baseY: number,
    vx: number,
    vy: number,
    extraSec: number,
    radius: number
  ): void {
    if (extraSec <= 0 || (vx === 0 && vy === 0)) {
      this.clampOut.x = baseX;
      this.clampOut.y = baseY;
      return;
    }

    let dx = vx * extraSec;
    let dy = vy * extraSec;
    const stepDist = Math.hypot(dx, dy);
    if (stepDist > TELEPORT_THRESHOLD) {
      const ratio = TELEPORT_THRESHOLD / stepDist;
      dx *= ratio;
      dy *= ratio;
    }

    this.clampToFieldBoundsInto(baseX + dx, baseY + dy, radius);
  }

  private clampToFieldBoundsInto(x: number, y: number, radius: number): void {
    const { width, height, goalWidth, goalDepth, cornerRadius } = this.field;
    const goalTop = (height - goalWidth) * 0.5;
    const goalBottom = (height + goalWidth) * 0.5;

    let cx = x;
    let cy = y;

    if (cx < 0 || cx > width) {
      this.clampOut.x = clamp(cx, -goalDepth + radius, width + goalDepth - radius);
      this.clampOut.y = clamp(cy, goalTop + radius, goalBottom - radius);
      return;
    }

    cy = clamp(cy, radius, height - radius);
    const inGoalOpening = cy >= goalTop && cy <= goalBottom;
    if (!inGoalOpening) {
      cx = clamp(cx, radius, width - radius);
    }

    const maxCornerDist = cornerRadius - radius;
    if (maxCornerDist > 0) {
      let cornerCx = -1;
      let cornerCy = -1;
      if (cx < cornerRadius && cy < cornerRadius) {
        cornerCx = cornerRadius;
        cornerCy = cornerRadius;
      } else if (cx > width - cornerRadius && cy < cornerRadius) {
        cornerCx = width - cornerRadius;
        cornerCy = cornerRadius;
      } else if (cx < cornerRadius && cy > height - cornerRadius) {
        cornerCx = cornerRadius;
        cornerCy = height - cornerRadius;
      } else if (cx > width - cornerRadius && cy > height - cornerRadius) {
        cornerCx = width - cornerRadius;
        cornerCy = height - cornerRadius;
      }

      if (cornerCx >= 0) {
        const cdx = cx - cornerCx;
        const cdy = cy - cornerCy;
        const cdist = Math.hypot(cdx, cdy);
        if (cdist > maxCornerDist && cdist > 1e-6) {
          cx = cornerCx + (cdx / cdist) * maxCornerDist;
          cy = cornerCy + (cdy / cdist) * maxCornerDist;
        }
      }
    }

    this.clampOut.x = cx;
    this.clampOut.y = cy;
  }

  private rebuildStaticCacheIfNeeded(): void {
    const m = this.metrics;
    if (!m || typeof document === 'undefined') return;

    const key = `${m.viewportW}x${m.viewportH}@${m.dpr}:${this.field.format}:${this.field.width}x${this.field.height}:${this.teamAColor.id}:${this.teamBColor.id}:${this.fieldType}:ads${this.adImagesVersion}`;
    if (key === this.pitchCacheKey && this.pitchCacheCanvas) {
      return;
    }

    const offscreen = this.pitchCacheCanvas ?? document.createElement('canvas');
    offscreen.width = Math.floor(m.viewportW * m.dpr);
    offscreen.height = Math.floor(m.viewportH * m.dpr);
    const ctx = offscreen.getContext('2d');
    if (!ctx) return;

    ctx.setTransform(m.dpr, 0, 0, m.dpr, 0, 0);

    const theme = getFieldTheme(this.fieldType);
    const f = this.field;
    const s = m.scale;
    const px = m.pitchOriginX;
    const py = m.pitchOriginY;
    const pw = f.width * s;
    const ph = f.height * s;
    const gd = f.goalDepth * s;
    const gw = f.goalWidth * s;
    const goalY = py + (ph - gw) / 2;
    const wallPad = m.wallMargin * s;

    // Z0: Stadium void + subtle theme-matched vignette
    ctx.fillStyle = theme.voidBg;
    ctx.fillRect(0, 0, m.viewportW, m.viewportH);

    const vig = ctx.createRadialGradient(
      m.viewportW / 2,
      m.viewportH / 2,
      Math.min(pw, ph) * 0.25,
      m.viewportW / 2,
      m.viewportH / 2,
      Math.max(m.viewportW, m.viewportH) * 0.78
    );
    vig.addColorStop(0, theme.vignetteCenter);
    vig.addColorStop(1, theme.vignetteEdge);
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, m.viewportW, m.viewportH);

    // Z1: Outer safety wall around pitch + goals
    const wallX = px - gd - wallPad;
    const wallY = py - wallPad;
    const wallW = pw + gd * 2 + wallPad * 2;
    const wallH = ph + wallPad * 2;
    drawRoundedRectPath(ctx, wallX, wallY, wallW, wallH, 18 * s);
    ctx.fillStyle = theme.wallBg;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = theme.wallBorder;
    ctx.stroke();

    // Z2: Playing surface + 10 alternating vertical stripes clipped by rounded pitch corners
    ctx.save();
    drawRoundedRectPath(ctx, px, py, pw, ph, f.cornerRadius * s);
    ctx.clip();

    const stripes = 10;
    const stripeW = pw / stripes;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? theme.surfaceA : theme.surfaceB;
      ctx.fillRect(px + i * stripeW, py, stripeW + 0.5, ph);
    }

    // Theme-specific static surface textures (zero hot-loop runtime cost)
    if (this.fieldType === 'futsal' && theme.plankSeam) {
      const plankH = Math.max(24, 55 * s);
      ctx.strokeStyle = theme.plankSeam;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 0; i < stripes; i++) {
        const x0 = px + i * stripeW;
        const x1 = x0 + stripeW;
        const yOffset = (i % 2) * (plankH * 0.5);
        for (let y = py + yOffset; y < py + ph; y += plankH) {
          ctx.moveTo(x0, y);
          ctx.lineTo(x1, y);
        }
      }
      ctx.stroke();
    } else if (this.fieldType === 'ice') {
      if (theme.iceSheen) {
        ctx.fillStyle = theme.iceSheen;
        const skew = ph * 0.44;
        const bandW = pw * 0.13;
        const starts = [0.1, 0.44, 0.76];
        for (let i = 0; i < starts.length; i++) {
          const bx0 = px + pw * starts[i];
          ctx.beginPath();
          ctx.moveTo(bx0, py);
          ctx.lineTo(bx0 + bandW, py);
          ctx.lineTo(bx0 + bandW - skew, py + ph);
          ctx.lineTo(bx0 - skew, py + ph);
          ctx.closePath();
          ctx.fill();
        }
      }
      if (theme.iceCreaseTint) {
        const penW = f.penaltyAreaWidth * s;
        const penH = f.penaltyAreaHeight * s;
        const penY = py + (ph - penH) / 2;
        ctx.fillStyle = theme.iceCreaseTint;
        ctx.fillRect(px, penY, penW, penH);
        ctx.fillRect(px + pw - penW, penY, penW, penH);
      }
    }

    // Z3: 4 corner stadium floodlights matched to field theme
    const floodR = pw * 0.44;
    const corners: Array<[number, number]> = [
      [px, py],
      [px + pw, py],
      [px, py + ph],
      [px + pw, py + ph],
    ];
    for (const [cx, cy] of corners) {
      const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, floodR);
      grad.addColorStop(0, theme.floodlightCenter);
      grad.addColorStop(1, theme.floodlightEdge);
      ctx.fillStyle = grad;
      ctx.fillRect(px, py, pw, ph);
    }

    // Z4: Pitch lines inside clipped surface
    const lineW = Math.max(1.5, 2 * s);
    ctx.strokeStyle = theme.line;
    ctx.lineWidth = lineW;

    // Center line
    ctx.beginPath();
    ctx.moveTo(px + pw / 2, py);
    ctx.lineTo(px + pw / 2, py + ph);
    ctx.stroke();

    // Center circle
    ctx.beginPath();
    ctx.arc(px + pw / 2, py + ph / 2, f.centerCircleRadius * s, 0, Math.PI * 2);
    ctx.stroke();

    // Left & right penalty areas
    const penW = f.penaltyAreaWidth * s;
    const penH = f.penaltyAreaHeight * s;
    const penY = py + (ph - penH) / 2;
    ctx.strokeRect(px, penY, penW, penH);
    ctx.strokeRect(px + pw - penW, penY, penW, penH);

    // Center spot
    ctx.fillStyle = theme.lineStrong;
    ctx.beginPath();
    ctx.arc(px + pw / 2, py + ph / 2, Math.max(3, 4 * s), 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    // Outer pitch boundary stroke (skipping goal openings cleanly)
    const cr = f.cornerRadius * s;
    ctx.strokeStyle = theme.line;
    ctx.lineWidth = Math.max(1.5, 2 * s);
    ctx.beginPath();
    ctx.moveTo(px, goalY);
    ctx.lineTo(px, py + cr);
    ctx.quadraticCurveTo(px, py, px + cr, py);
    ctx.lineTo(px + pw - cr, py);
    ctx.quadraticCurveTo(px + pw, py, px + pw, py + cr);
    ctx.lineTo(px + pw, goalY);

    ctx.moveTo(px + pw, goalY + gw);
    ctx.lineTo(px + pw, py + ph - cr);
    ctx.quadraticCurveTo(px + pw, py + ph, px + pw - cr, py + ph);
    ctx.lineTo(px + cr, py + ph);
    ctx.quadraticCurveTo(px, py + ph, px, py + ph - cr);
    ctx.lineTo(px, goalY + gw);
    ctx.stroke();

    // Crisp goal lines
    ctx.strokeStyle = theme.lineStrong;
    ctx.lineWidth = Math.max(1.5, 2 * s);
    ctx.beginPath();
    ctx.moveTo(px, goalY);
    ctx.lineTo(px, goalY + gw);
    ctx.moveTo(px + pw, goalY);
    ctx.lineTo(px + pw, goalY + gw);
    ctx.stroke();

    // Z4.5: Perimeter stadium ad boards behind goal lines beside each goal (cached statically)
    this.drawStaticAdBoards(ctx, m, theme);

    this.pitchCacheCanvas = offscreen;
    this.pitchCacheKey = key;
  }

  private drawStaticAdBoards(
    ctx: CanvasRenderingContext2D,
    m: LayoutMetrics,
    theme: FieldTheme
  ): void {
    const f = this.field;
    const s = m.scale;
    const px = m.pitchOriginX;
    const py = m.pitchOriginY;
    const pw = f.width * s;
    const goalTopWorld = (f.height - f.goalWidth) * 0.5;
    const goalBottomWorld = goalTopWorld + f.goalWidth;

    // Position outside goal lines (x < 0 and x > field.width), clear of goalposts, nets, corners & outer wall
    const gapInnerWorld = 8.5;
    const maxSafeThickWorld = Math.max(30, f.goalDepth + m.wallMargin - gapInnerWorld - 9);
    const boardThickWorld = Math.min(maxSafeThickWorld, clamp(f.goalDepth * 0.98, 47, 54));
    const centerOffsetWorld = gapInnerWorld + boardThickWorld * 0.5;
    const topStartWorld = Math.max(12, f.cornerRadius * 0.2);
    const topEndWorld = goalTopWorld - f.postRadius - 12;
    const boardLenWorld = topEndWorld - topStartWorld;
    if (boardLenWorld < 60) return;

    const bottomStartWorld = goalBottomWorld + f.postRadius + 12;
    const topCenterYWorld = topStartWorld + boardLenWorld * 0.5;
    const bottomCenterYWorld = bottomStartWorld + boardLenWorld * 0.5;

    const boardLenPx = boardLenWorld * s;
    const boardThickPx = boardThickWorld * s;
    const cornerR = Math.max(3.5, 5.5 * s);
    const accentH = Math.max(2.4, 3.2 * s);
    const padX = Math.max(6, 8 * s);
    const padTop = Math.max(3.2, 4.2 * s);
    const padBottom = accentH + Math.max(3.0, 3.8 * s);
    const innerW = Math.max(12, boardLenPx - padX * 2);
    const innerH = Math.max(10, boardThickPx - padTop - padBottom);

    for (let i = 0; i < ARENA_AD_BOARDS.length; i++) {
      const board = ARENA_AD_BOARDS[i];
      const isLeft = board.slot === 'left-top' || board.slot === 'left-bottom';
      const isTop = board.slot === 'left-top' || board.slot === 'right-top';

      const cx = isLeft
        ? px - centerOffsetWorld * s
        : px + pw + centerOffsetWorld * s;
      const cy = py + (isTop ? topCenterYWorld : bottomCenterYWorld) * s;

      ctx.save();
      ctx.translate(cx, cy);
      // Left boards rotate -90 deg, right boards rotate +90 deg so logos face inward toward the pitch
      ctx.rotate(isLeft ? -Math.PI * 0.5 : Math.PI * 0.5);

      const x0 = -boardLenPx * 0.5;
      const y0 = -boardThickPx * 0.5;

      // Subtle dark outer stadium housing rim
      drawRoundedRectPath(ctx, x0 - 1.5 * s, y0 - 1.5 * s, boardLenPx + 3 * s, boardThickPx + 3 * s, cornerR + 1.2 * s);
      ctx.fillStyle = theme.adBoardBorder;
      ctx.fill();

      // Softly illuminated light stadium LED panel surface (ensures crisp contrast for dark logo text)
      drawRoundedRectPath(ctx, x0, y0, boardLenPx, boardThickPx, cornerR);
      const panelGrad = ctx.createLinearGradient(0, y0, 0, y0 + boardThickPx);
      panelGrad.addColorStop(0, '#f8fafc');
      panelGrad.addColorStop(0.55, theme.adBoardBg);
      panelGrad.addColorStop(1, '#e8eef5');
      ctx.fillStyle = panelGrad;
      ctx.fill();

      // Clip inside rounded LED panel for logo image and pitch-facing sponsor LED strip
      ctx.save();
      ctx.clip();

      // Sponsor-colored pitch-facing LED accent bar along bottom edge
      ctx.fillStyle = board.accentColor;
      ctx.fillRect(x0, y0 + boardThickPx - accentH, boardLenPx, accentH);

      // Subtle inner top gloss line for modern backlit LED look
      ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
      ctx.fillRect(x0, y0, boardLenPx, Math.max(1, 1.2 * s));

      // Contain-fit sponsor logo image (preserves natural aspect ratio, zero cropping or stretching)
      const img = this.getAdBoardImage(board.imageSrc);
      if (img) {
        const imgAspect = img.naturalWidth / img.naturalHeight;
        const boxAspect = innerW / innerH;
        let drawW: number;
        let drawH: number;
        if (imgAspect > boxAspect) {
          drawW = innerW;
          drawH = innerW / imgAspect;
        } else {
          drawH = innerH;
          drawW = innerH * imgAspect;
        }
        const drawX = x0 + padX + (innerW - drawW) * 0.5;
        const drawY = y0 + padTop + (innerH - drawH) * 0.5;
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, drawX, drawY, drawW, drawH);
      }

      ctx.restore();

      // Crisp dark frame stroke around LED panel
      drawRoundedRectPath(ctx, x0, y0, boardLenPx, boardThickPx, cornerR);
      ctx.lineWidth = Math.max(1.1, 1.35 * s);
      ctx.strokeStyle = theme.adBoardBorder;
      ctx.stroke();

      ctx.restore();
    }
  }

  private rebuildSpritesIfNeeded(): void {
    const m = this.metrics;
    if (!m || typeof document === 'undefined') return;

    const key = `${m.scale.toFixed(4)}@${m.dpr}:${this.teamAColor.id}:${this.teamAColor.primary}:${this.teamAColor.secondary ?? ''}:${this.teamBColor.id}:${this.teamBColor.primary}:${this.teamBColor.secondary ?? ''}:${this.fieldType}`;
    if (
      key === this.spriteCacheKey &&
      this.playerSpriteA &&
      this.playerSpriteB &&
      this.ballPatternSprite &&
      this.ballShadingSprite &&
      this.powerShotSprite &&
      this.superKeeperSprite &&
      this.emoteSpriteLaugh &&
      this.emoteSpriteAngry &&
      this.emoteSpriteSurprised
    ) {
      return;
    }

    const theme = getFieldTheme(this.fieldType);
    this.playerSpriteA = this.createPlayerDiscSprite(m.scale, m.dpr, this.teamAColor, theme.postStroke);
    this.playerSpriteB = this.createPlayerDiscSprite(m.scale, m.dpr, this.teamBColor, theme.postStroke);
    this.ballPatternSprite = this.createBallPatternSprite(m.scale, m.dpr);
    this.ballShadingSprite = this.createBallShadingSprite(m.scale, m.dpr, theme.ballStroke);
    this.powerShotSprite = this.createPowerShotSprite(m.scale, m.dpr, theme.ballStroke);
    this.superKeeperSprite = this.createSuperKeeperSprite(m.scale, m.dpr, theme.ballStroke);
    this.emoteSpriteLaugh = this.createEmoteSprite(m.scale, m.dpr, 'laugh');
    this.emoteSpriteAngry = this.createEmoteSprite(m.scale, m.dpr, 'angry');
    this.emoteSpriteSurprised = this.createEmoteSprite(m.scale, m.dpr, 'surprised');
    this.spriteCacheKey = key;
  }

  private createPlayerDiscSprite(
    scale: number,
    dpr: number,
    preset: TeamColorPreset,
    outerStroke: string
  ): CachedSprite | null {
    const r = PHYSICS.playerRadius * scale;
    const pad = Math.ceil(4 * scale + 3);
    const halfSize = Math.ceil(r + pad);
    const logicalSize = halfSize * 2;
    const pixelSize = Math.max(2, Math.round(logicalSize * dpr));
    const effectiveScale = pixelSize / logicalSize;

    const canvas = document.createElement('canvas');
    canvas.width = pixelSize;
    canvas.height = pixelSize;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.setTransform(effectiveScale, 0, 0, effectiveScale, 0, 0);
    const cx = halfSize;
    const cy = halfSize;

    if (preset.secondary) {
      // Crisp 50/50 diagonal club jersey split (top-left primary / bottom-right secondary) + soft 3D volume
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.clip();

      ctx.fillStyle = preset.primary;
      ctx.fillRect(cx - r - 2, cy - r - 2, (r + 2) * 2, (r + 2) * 2);

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-Math.PI * 0.25);
      ctx.fillStyle = preset.secondary;
      ctx.fillRect(-r - 2, 0, (r + 2) * 2, r + 2);
      ctx.restore();

      // Subtle 3D spherical lighting overlay so both club colors stay vivid and clean
      const sheen = ctx.createRadialGradient(
        cx - r * 0.32,
        cy - r * 0.32,
        r * 0.08,
        cx,
        cy,
        r * 1.05
      );
      sheen.addColorStop(0, 'rgba(255, 255, 255, 0.28)');
      sheen.addColorStop(0.52, 'rgba(255, 255, 255, 0.0)');
      sheen.addColorStop(1, 'rgba(0, 0, 0, 0.32)');
      ctx.fillStyle = sheen;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Inner bright rim for crisp edge separation even on dark club halves (e.g. Beşiktaş)
      ctx.save();
      ctx.globalAlpha = 0.68;
      ctx.lineWidth = Math.max(1.4, 1.8 * scale);
      ctx.strokeStyle = preset.bright;
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(1, r - 1.4 * scale), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    } else {
      // Radial lighting depth gradient (pre-rendered once, zero hot-loop cost)
      const grad = ctx.createRadialGradient(cx - r * 0.32, cy - r * 0.32, r * 0.1, cx, cy, r);
      grad.addColorStop(0, preset.bright);
      grad.addColorStop(0.55, preset.primary);
      grad.addColorStop(1, preset.deep);

      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();

      // Inner bright rim
      ctx.lineWidth = Math.max(1.5, 2 * scale);
      ctx.strokeStyle = preset.bright;
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(1, r - 1.5 * scale), 0, Math.PI * 2);
      ctx.stroke();
    }

    // Outer dark separation border
    ctx.lineWidth = Math.max(1.2, 1.5 * scale);
    ctx.strokeStyle = outerStroke;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();

    return { canvas, logicalSize, halfSize };
  }

  private createPowerShotSprite(
    scale: number,
    dpr: number,
    outerStroke: string
  ): CachedSprite | null {
    const r = PHYSICS.powerShotRadius * scale;
    const strokeW = Math.max(1.3, 1.65 * scale);
    const pad = Math.ceil(strokeW + 3 * scale + 2);
    const halfSize = Math.ceil(r + pad);
    const logicalSize = halfSize * 2;
    const pixelSize = Math.max(2, Math.round(logicalSize * dpr));
    const effectiveScale = pixelSize / logicalSize;

    const canvas = document.createElement('canvas');
    canvas.width = pixelSize;
    canvas.height = pixelSize;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.setTransform(effectiveScale, 0, 0, effectiveScale, 0, 0);
    const cx = halfSize;
    const cy = halfSize;

    // Golden-amber radial energy sphere
    const grad = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.1, cx, cy, r);
    grad.addColorStop(0, '#fef9c3');
    grad.addColorStop(0.42, '#fbbf24');
    grad.addColorStop(0.84, '#d97706');
    grad.addColorStop(1, '#92400e');

    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();

    // Inner bright rim
    ctx.lineWidth = Math.max(1.1, 1.35 * scale);
    ctx.strokeStyle = ARENA_PALETTE.powerShotCore;
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(1, r - 1.1 * scale), 0, Math.PI * 2);
    ctx.stroke();

    // Outer separation border
    ctx.lineWidth = strokeW;
    ctx.strokeStyle = outerStroke;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();

    // Crisp centered lightning bolt icon
    const bs = r * 0.72;
    ctx.beginPath();
    ctx.moveTo(cx + bs * 0.14, cy - bs * 0.92);
    ctx.lineTo(cx - bs * 0.62, cy + bs * 0.1);
    ctx.lineTo(cx - bs * 0.04, cy + bs * 0.1);
    ctx.lineTo(cx - bs * 0.18, cy + bs * 0.92);
    ctx.lineTo(cx + bs * 0.62, cy - bs * 0.12);
    ctx.lineTo(cx + bs * 0.04, cy - bs * 0.12);
    ctx.closePath();

    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(1.2, 1.5 * scale);
    ctx.strokeStyle = ARENA_PALETTE.powerShotBoltStroke;
    ctx.stroke();
    ctx.fillStyle = ARENA_PALETTE.powerShotBoltFill;
    ctx.fill();

    return { canvas, logicalSize, halfSize };
  }

  private createSuperKeeperSprite(
    scale: number,
    dpr: number,
    outerStroke: string
  ): CachedSprite | null {
    const r = PHYSICS.superKeeperRadius * scale;
    const strokeW = Math.max(1.3, 1.65 * scale);
    const pad = Math.ceil(strokeW + 3 * scale + 2);
    const halfSize = Math.ceil(r + pad);
    const logicalSize = halfSize * 2;
    const pixelSize = Math.max(2, Math.round(logicalSize * dpr));
    const effectiveScale = pixelSize / logicalSize;

    const canvas = document.createElement('canvas');
    canvas.width = pixelSize;
    canvas.height = pixelSize;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.setTransform(effectiveScale, 0, 0, effectiveScale, 0, 0);
    const cx = halfSize;
    const cy = halfSize;

    // Bright turquoise-emerald energy sphere (clearly distinct from golden PowerShot orb)
    const grad = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.1, cx, cy, r);
    grad.addColorStop(0, '#ecfeff');
    grad.addColorStop(0.36, '#22d3ee');
    grad.addColorStop(0.76, '#10b981');
    grad.addColorStop(1, '#047857');

    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();

    // Inner bright mint-cyan rim
    ctx.lineWidth = Math.max(1.1, 1.35 * scale);
    ctx.strokeStyle = ARENA_PALETTE.superKeeperCore;
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(1, r - 1.1 * scale), 0, Math.PI * 2);
    ctx.stroke();

    // Outer separation border
    ctx.lineWidth = strokeW;
    ctx.strokeStyle = outerStroke;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();

    // Crisp centered protective shield emblem
    const ss = r * 0.68;
    ctx.beginPath();
    ctx.moveTo(cx, cy - ss * 0.88);
    ctx.lineTo(cx + ss * 0.72, cy - ss * 0.56);
    ctx.lineTo(cx + ss * 0.66, cy + ss * 0.06);
    ctx.quadraticCurveTo(cx + ss * 0.52, cy + ss * 0.62, cx, cy + ss * 0.94);
    ctx.quadraticCurveTo(cx - ss * 0.52, cy + ss * 0.62, cx - ss * 0.66, cy + ss * 0.06);
    ctx.lineTo(cx - ss * 0.72, cy - ss * 0.56);
    ctx.closePath();

    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(1.25, 1.55 * scale);
    ctx.strokeStyle = ARENA_PALETTE.superKeeperShieldStroke;
    ctx.stroke();
    ctx.fillStyle = ARENA_PALETTE.superKeeperShieldFill;
    ctx.fill();

    // Inner emerald shield accent cross for instant visual readability
    ctx.strokeStyle = ARENA_PALETTE.superKeeperPrimary;
    ctx.lineWidth = Math.max(1.0, 1.25 * scale);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx, cy - ss * 0.42);
    ctx.lineTo(cx, cy + ss * 0.42);
    ctx.moveTo(cx - ss * 0.34, cy - ss * 0.02);
    ctx.lineTo(cx + ss * 0.34, cy - ss * 0.02);
    ctx.stroke();

    return { canvas, logicalSize, halfSize };
  }

  /**
   * Layer A of classic black-and-white soccer ball: rotating pentagon panels & subtle seams.
   */
  private createBallPatternSprite(scale: number, dpr: number): CachedSprite | null {
    const r = PHYSICS.ballRadius * scale;
    const pad = Math.ceil(3 * scale + 2);
    const halfSize = Math.ceil(r + pad);
    const logicalSize = halfSize * 2;
    const pixelSize = Math.max(2, Math.round(logicalSize * dpr));
    const effectiveScale = pixelSize / logicalSize;

    const canvas = document.createElement('canvas');
    canvas.width = pixelSize;
    canvas.height = pixelSize;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.setTransform(effectiveScale, 0, 0, effectiveScale, 0, 0);
    const cx = halfSize;
    const cy = halfSize;

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.clip();

    // Crisp classic off-white leather panel base
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(cx - r - 2, cy - r - 2, (r + 2) * 2, (r + 2) * 2);

    const centerPentR = r * 0.37;
    const outerPentDist = r * 1.03;
    const outerPentR = r * 0.35;
    const baseAngle = -Math.PI * 0.5;
    const step = (Math.PI * 2) / 5;

    // Fine hexagonal seam lines connecting center pentagon vertices to outer rim pentagons
    ctx.strokeStyle = 'rgba(30, 41, 59, 0.42)';
    ctx.lineWidth = Math.max(0.75, 0.9 * scale);
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = baseAngle + i * step;
      const cosA = Math.cos(a);
      const sinA = Math.sin(a);
      ctx.moveTo(cx + cosA * centerPentR, cy + sinA * centerPentR);
      ctx.lineTo(cx + cosA * (outerPentDist - outerPentR * 0.92), cy + sinA * (outerPentDist - outerPentR * 0.92));

      // Lateral seam branches framing the white hexagonal panels near the rim
      const ox = cx + cosA * outerPentDist;
      const oy = cy + sinA * outerPentDist;
      const leftCornerA = a + Math.PI - step;
      const rightCornerA = a + Math.PI + step;
      const lvx = ox + Math.cos(leftCornerA) * outerPentR;
      const lvy = oy + Math.sin(leftCornerA) * outerPentR;
      const rvx = ox + Math.cos(rightCornerA) * outerPentR;
      const rvy = oy + Math.sin(rightCornerA) * outerPentR;

      const midLeftA = a - step * 0.5;
      const midRightA = a + step * 0.5;
      ctx.moveTo(lvx, lvy);
      ctx.lineTo(cx + Math.cos(midLeftA) * (r * 1.08), cy + Math.sin(midLeftA) * (r * 1.08));
      ctx.moveTo(rvx, rvy);
      ctx.lineTo(cx + Math.cos(midRightA) * (r * 1.08), cy + Math.sin(midRightA) * (r * 1.08));
    }
    ctx.stroke();

    // Classic dark charcoal-black center pentagon
    ctx.fillStyle = '#141923';
    traceRegularPolygonPath(ctx, cx, cy, centerPentR, 5, baseAngle);
    ctx.fill();

    // 5 surrounding perimeter black pentagons (clipped smoothly by ball sphere)
    for (let i = 0; i < 5; i++) {
      const a = baseAngle + i * step;
      const ox = cx + Math.cos(a) * outerPentDist;
      const oy = cy + Math.sin(a) * outerPentDist;
      traceRegularPolygonPath(ctx, ox, oy, outerPentR, 5, a + Math.PI);
      ctx.fill();
    }

    ctx.restore();
    return { canvas, logicalSize, halfSize };
  }

  /**
   * Layer B of classic soccer ball: non-rotating 3D spherical lighting, specular glint & outer stroke.
   */
  private createBallShadingSprite(
    scale: number,
    dpr: number,
    ballStroke: string
  ): CachedSprite | null {
    const r = PHYSICS.ballRadius * scale;
    const strokeW = Math.max(1.4, 1.85 * scale);
    const pad = Math.ceil(strokeW + 3 * scale + 2);
    const halfSize = Math.ceil(r + pad);
    const logicalSize = halfSize * 2;
    const pixelSize = Math.max(2, Math.round(logicalSize * dpr));
    const effectiveScale = pixelSize / logicalSize;

    const canvas = document.createElement('canvas');
    canvas.width = pixelSize;
    canvas.height = pixelSize;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.setTransform(effectiveScale, 0, 0, effectiveScale, 0, 0);
    const cx = halfSize;
    const cy = halfSize;

    // 3D spherical lighting overlay (bright top-left key light, grounded bottom-right rim shadow)
    const grad = ctx.createRadialGradient(
      cx - r * 0.34,
      cy - r * 0.34,
      r * 0.08,
      cx,
      cy,
      r * 1.04
    );
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.42)');
    grad.addColorStop(0.42, 'rgba(255, 255, 255, 0.0)');
    grad.addColorStop(0.76, 'rgba(15, 23, 42, 0.14)');
    grad.addColorStop(1, 'rgba(5, 10, 18, 0.40)');

    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();

    // Subtle specular sheen dot
    ctx.fillStyle = 'rgba(255, 255, 255, 0.56)';
    ctx.beginPath();
    ctx.ellipse(
      cx - r * 0.33,
      cy - r * 0.33,
      Math.max(1.3, r * 0.21),
      Math.max(0.95, r * 0.14),
      -Math.PI * 0.25,
      0,
      Math.PI * 2
    );
    ctx.fill();

    // Crisp dark contour border
    ctx.lineWidth = strokeW;
    ctx.strokeStyle = ballStroke;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();

    return { canvas, logicalSize, halfSize };
  }

  /**
   * Pre-rendered platform-independent vector emote badge sprites (zero shadowBlur, crisp at any scale).
   */
  private createEmoteSprite(
    scale: number,
    dpr: number,
    emote: EmoteType
  ): CachedSprite | null {
    const bubbleR = Math.max(10.5, 13.5 * scale);
    const outerStrokeW = Math.max(1.4, 1.75 * scale);
    const pad = Math.ceil(outerStrokeW + 3 * scale + 2);
    const halfSize = Math.ceil(bubbleR + pad);
    const logicalSize = halfSize * 2;
    const pixelSize = Math.max(2, Math.round(logicalSize * dpr));
    const effectiveScale = pixelSize / logicalSize;

    const canvas = document.createElement('canvas');
    canvas.width = pixelSize;
    canvas.height = pixelSize;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.setTransform(effectiveScale, 0, 0, effectiveScale, 0, 0);
    const cx = halfSize;
    const cy = halfSize;

    // High-contrast dark rim + clean white sticker badge ring
    ctx.beginPath();
    ctx.arc(cx, cy, bubbleR, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.lineWidth = outerStrokeW;
    ctx.strokeStyle = 'rgba(7, 16, 11, 0.90)';
    ctx.stroke();

    const faceR = bubbleR - Math.max(1.9, 2.2 * scale);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (emote === 'laugh') {
      const grad = ctx.createRadialGradient(
        cx - faceR * 0.3,
        cy - faceR * 0.32,
        faceR * 0.1,
        cx,
        cy,
        faceR
      );
      grad.addColorStop(0, '#fef08a');
      grad.addColorStop(0.62, '#facc15');
      grad.addColorStop(1, '#eab308');
      ctx.beginPath();
      ctx.arc(cx, cy, faceR, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.lineWidth = Math.max(0.8, 0.95 * scale);
      ctx.strokeStyle = '#a16207';
      ctx.stroke();

      // Joyful squinting eyes (> <)
      const eyeY = cy - faceR * 0.18;
      const eyeW = faceR * 0.22;
      const eyeH = faceR * 0.14;
      ctx.strokeStyle = '#2c1604';
      ctx.lineWidth = Math.max(1.35, faceR * 0.145);
      // Left eye '>'
      ctx.beginPath();
      ctx.moveTo(cx - faceR * 0.48, eyeY - eyeH);
      ctx.lineTo(cx - faceR * 0.48 + eyeW, eyeY);
      ctx.lineTo(cx - faceR * 0.48, eyeY + eyeH);
      ctx.stroke();
      // Right eye '<'
      ctx.beginPath();
      ctx.moveTo(cx + faceR * 0.48, eyeY - eyeH);
      ctx.lineTo(cx + faceR * 0.48 - eyeW, eyeY);
      ctx.lineTo(cx + faceR * 0.48, eyeY + eyeH);
      ctx.stroke();

      // Bright cyan tears of joy on outer eye corners
      const drawTear = (tx: number, ty: number, dir: number) => {
        ctx.save();
        ctx.translate(tx, ty);
        ctx.rotate(dir * 0.55);
        ctx.beginPath();
        ctx.moveTo(0, -faceR * 0.15);
        ctx.quadraticCurveTo(faceR * 0.16, faceR * 0.08, 0, faceR * 0.22);
        ctx.quadraticCurveTo(-faceR * 0.16, faceR * 0.08, 0, -faceR * 0.15);
        ctx.closePath();
        ctx.fillStyle = '#38bdf8';
        ctx.fill();
        ctx.lineWidth = Math.max(0.6, 0.7 * scale);
        ctx.strokeStyle = '#0369a1';
        ctx.stroke();
        ctx.restore();
      };
      drawTear(cx - faceR * 0.68, eyeY + faceR * 0.14, 1);
      drawTear(cx + faceR * 0.68, eyeY + faceR * 0.14, -1);

      // Wide open laughing mouth with teeth & rosy tongue
      const mouthTop = cy + faceR * 0.06;
      const mouthW = faceR * 0.54;
      const mouthH = faceR * 0.52;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(cx - mouthW, mouthTop);
      ctx.lineTo(cx + mouthW, mouthTop);
      ctx.quadraticCurveTo(cx + mouthW * 0.92, mouthTop + mouthH, cx, mouthTop + mouthH);
      ctx.quadraticCurveTo(cx - mouthW * 0.92, mouthTop + mouthH, cx - mouthW, mouthTop);
      ctx.closePath();
      ctx.fillStyle = '#451a03';
      ctx.fill();
      ctx.clip();

      // White upper teeth
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(cx - mouthW, mouthTop, mouthW * 2, mouthH * 0.30);

      // Rosy tongue
      ctx.beginPath();
      ctx.ellipse(cx, mouthTop + mouthH * 0.95, mouthW * 0.56, mouthH * 0.42, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#fb7185';
      ctx.fill();
      ctx.restore();
    } else if (emote === 'angry') {
      const grad = ctx.createRadialGradient(
        cx - faceR * 0.28,
        cy - faceR * 0.3,
        faceR * 0.1,
        cx,
        cy,
        faceR
      );
      grad.addColorStop(0, '#fca5a5');
      grad.addColorStop(0.52, '#ef4444');
      grad.addColorStop(1, '#b91c1c');
      ctx.beginPath();
      ctx.arc(cx, cy, faceR, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.lineWidth = Math.max(0.8, 0.95 * scale);
      ctx.strokeStyle = '#7f1d1d';
      ctx.stroke();

      // Intense dark eyes under furrowed brows
      const eyeY = cy - faceR * 0.04;
      const eyeOffX = faceR * 0.31;
      const eyeR = Math.max(1.2, faceR * 0.13);
      ctx.fillStyle = '#1f0505';
      ctx.beginPath();
      ctx.arc(cx - eyeOffX, eyeY, eyeR, 0, Math.PI * 2);
      ctx.arc(cx + eyeOffX, eyeY, eyeR, 0, Math.PI * 2);
      ctx.fill();

      // Sharp furrowed V-brows
      ctx.strokeStyle = '#2a0707';
      ctx.lineWidth = Math.max(1.5, faceR * 0.165);
      ctx.beginPath();
      ctx.moveTo(cx - faceR * 0.54, cy - faceR * 0.34);
      ctx.lineTo(cx - faceR * 0.12, cy - faceR * 0.14);
      ctx.moveTo(cx + faceR * 0.54, cy - faceR * 0.34);
      ctx.lineTo(cx + faceR * 0.12, cy - faceR * 0.14);
      ctx.stroke();

      // Tense angry scowl
      ctx.strokeStyle = '#2a0707';
      ctx.lineWidth = Math.max(1.4, faceR * 0.155);
      ctx.beginPath();
      ctx.moveTo(cx - faceR * 0.36, cy + faceR * 0.44);
      ctx.quadraticCurveTo(cx, cy + faceR * 0.16, cx + faceR * 0.36, cy + faceR * 0.44);
      ctx.stroke();
    } else {
      // 'surprised'
      const grad = ctx.createRadialGradient(
        cx - faceR * 0.3,
        cy - faceR * 0.32,
        faceR * 0.1,
        cx,
        cy,
        faceR
      );
      grad.addColorStop(0, '#fef9c3');
      grad.addColorStop(0.62, '#facc15');
      grad.addColorStop(1, '#d97706');
      ctx.beginPath();
      ctx.arc(cx, cy, faceR, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.lineWidth = Math.max(0.8, 0.95 * scale);
      ctx.strokeStyle = '#92400e';
      ctx.stroke();

      // High arched surprised eyebrows
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = Math.max(1.15, faceR * 0.12);
      ctx.beginPath();
      ctx.arc(cx - faceR * 0.33, cy - faceR * 0.36, faceR * 0.19, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx + faceR * 0.33, cy - faceR * 0.36, faceR * 0.19, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();

      // Wide open white sclera eyes + small surprised pupils
      const eyeY = cy - faceR * 0.12;
      const eyeOffX = faceR * 0.33;
      const scleraR = Math.max(1.8, faceR * 0.22);
      const pupilR = Math.max(0.95, scleraR * 0.46);
      for (let side = -1; side <= 1; side += 2) {
        const ex = cx + side * eyeOffX;
        ctx.beginPath();
        ctx.arc(ex, eyeY, scleraR, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.lineWidth = Math.max(0.8, 0.95 * scale);
        ctx.strokeStyle = '#451a03';
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(ex, eyeY, pupilR, 0, Math.PI * 2);
        ctx.fillStyle = '#0f172a';
        ctx.fill();
      }

      // Open surprised 'O' mouth
      ctx.beginPath();
      ctx.ellipse(cx, cy + faceR * 0.40, faceR * 0.22, faceR * 0.27, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#451a03';
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(cx, cy + faceR * 0.47, faceR * 0.13, faceR * 0.11, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#991b1b';
      ctx.fill();
    }

    return { canvas, logicalSize, halfSize };
  }

  private sampleNetDisp(nodes: NetNode[], tY: number): number {
    const clamped = clamp(tY, 0, 1);
    const fIdx = clamped * (NET_NODE_COUNT - 1);
    const i0 = Math.floor(fIdx);
    const i1 = Math.min(NET_NODE_COUNT - 1, i0 + 1);
    const frac = fIdx - i0;
    return lerp(nodes[i0].disp, nodes[i1].disp, frac);
  }

  private traceElasticGoalPath(
    ctx: CanvasRenderingContext2D,
    goalLineX: number,
    backX: number,
    dir: number,
    goalY: number,
    gw: number,
    gd: number,
    scale: number,
    nodes: NetNode[],
    closeAtGoalLine: boolean
  ): void {
    const cornerR = Math.min(gd * 0.38, gw * 0.14);
    const segY = gw / (NET_NODE_COUNT - 1);

    ctx.beginPath();
    ctx.moveTo(goalLineX, goalY);
    // Top side of goal pocket toward outer corner
    ctx.lineTo(backX - dir * cornerR, goalY);
    // Top outer corner curving into back wall
    const x1 = backX + dir * nodes[1].disp * scale;
    const y1 = goalY + segY;
    ctx.quadraticCurveTo(backX, goalY, x1, y1);

    // Smooth elastic curve through interior nodes 1..N-2
    for (let i = 1; i < NET_NODE_COUNT - 2; i++) {
      const currX = backX + dir * nodes[i].disp * scale;
      const currY = goalY + i * segY;
      const nextX = backX + dir * nodes[i + 1].disp * scale;
      const nextY = goalY + (i + 1) * segY;
      const midX = (currX + nextX) * 0.5;
      const midY = (currY + nextY) * 0.5;
      ctx.quadraticCurveTo(currX, currY, midX, midY);
    }

    const lastInteriorIdx = NET_NODE_COUNT - 2;
    const xLast = backX + dir * nodes[lastInteriorIdx].disp * scale;
    const yLast = goalY + lastInteriorIdx * segY;
    ctx.lineTo(xLast, yLast);

    // Bottom outer corner back to goal line
    ctx.quadraticCurveTo(backX, goalY + gw, backX - dir * cornerR, goalY + gw);
    ctx.lineTo(goalLineX, goalY + gw);

    if (closeAtGoalLine) {
      ctx.closePath();
    }
  }

  private drawElasticGoalNet(
    ctx: CanvasRenderingContext2D,
    m: LayoutMetrics,
    net: ElasticGoalNet,
    preset: TeamColorPreset
  ): void {
    const f = this.field;
    const s = m.scale;
    const px = m.pitchOriginX;
    const py = m.pitchOriginY;
    const pw = f.width * s;
    const ph = f.height * s;
    const gd = f.goalDepth * s;
    const gw = f.goalWidth * s;
    const goalY = py + (ph - gw) * 0.5;

    const isLeft = net.side === 'left';
    const dir = isLeft ? -1 : 1;
    const goalLineX = isLeft ? px : px + pw;
    const backX = goalLineX + dir * gd;
    const nodes = net.nodes;

    ctx.save();
    this.traceElasticGoalPath(ctx, goalLineX, backX, dir, goalY, gw, gd, s, nodes, true);
    ctx.fillStyle = preset.goalBg;
    ctx.fill();

    // Impact highlight tint inside net pocket
    if (net.flashAlpha > 0.005) {
      ctx.save();
      ctx.globalAlpha = net.flashAlpha * 0.42;
      ctx.fillStyle = preset.primary;
      ctx.fill();
      ctx.restore();
    }

    ctx.clip();

    // Inner elastic net grid (10 * scale spacing)
    const step = Math.max(6, 10 * s);
    ctx.lineWidth = 1;
    ctx.strokeStyle = preset.goalNet;

    ctx.beginPath();
    // Horizontal ropes: anchored at goalLineX, stretching outward at back wall
    for (let gy = goalY + step * 0.5; gy < goalY + gw; gy += step) {
      const tY = (gy - goalY) / gw;
      const dispPx = this.sampleNetDisp(nodes, tY) * s;
      ctx.moveTo(goalLineX, gy);
      ctx.lineTo(backX + dir * dispPx, gy);
    }

    // Vertical ropes: deform proportionally to depth fraction t in (0, 1)
    const cols = Math.max(2, Math.round(gd / step));
    const segY = gw / (NET_NODE_COUNT - 1);
    for (let c = 1; c < cols; c++) {
      const t = c / cols;
      const baseX = goalLineX + dir * (gd * t);
      ctx.moveTo(baseX, goalY);
      for (let i = 1; i < NET_NODE_COUNT; i++) {
        const ny = goalY + i * segY;
        const nx = baseX + dir * nodes[i].disp * s * t;
        ctx.lineTo(nx, ny);
      }
    }
    ctx.stroke();

    // Brighten net ropes briefly on impact
    if (net.flashAlpha > 0.005) {
      ctx.save();
      ctx.globalAlpha = net.flashAlpha;
      ctx.strokeStyle = preset.bright;
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();

    // Outer elastic goal frame (open at goal line)
    this.traceElasticGoalPath(ctx, goalLineX, backX, dir, goalY, gw, gd, s, nodes, false);
    ctx.strokeStyle = preset.primary;
    ctx.lineWidth = Math.max(2.2, 2.8 * s);
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Secondary accent trim on dual-color club presets (ensures high contrast e.g. Beşiktaş)
    if (preset.secondary) {
      ctx.strokeStyle = preset.secondary;
      ctx.lineWidth = Math.max(1.1, 1.3 * s);
      ctx.stroke();
    }
  }

  /**
   * Z5.5 Post-goal kickoff barrier:
   * - Halfway line dashed barrier (0..field.height)
   * - Locked semi-circle on the scoring team's side (forbidden zone)
   * - Soft inviting highlight on the kickoff team's semi-circle
   * Zero shadowBlur, zero per-frame array/object allocations.
   */
  private drawKickoffBarrier(
    ctx: CanvasRenderingContext2D,
    m: LayoutMetrics,
    kickoffTeam: TeamId,
    nowMs: number
  ): void {
    const s = m.scale;
    const f = this.field;
    const cx = m.pitchOriginX + f.width * 0.5 * s;
    const cy = m.pitchOriginY + f.height * 0.5 * s;
    const py = m.pitchOriginY;
    const ph = f.height * s;
    const ccr = f.centerCircleRadius * s;
    const kickoffPreset = kickoffTeam === 'A' ? this.teamAColor : this.teamBColor;

    // Team A defends left half, Team B defends right half.
    // When kickoffTeam === 'A', Team B (right half: -PI/2..PI/2) is locked out of center circle.
    // When kickoffTeam === 'B', Team A (left half: PI/2..3*PI/2) is locked out of center circle.
    const lockedStart = kickoffTeam === 'A' ? -Math.PI * 0.5 : Math.PI * 0.5;
    const lockedEnd = kickoffTeam === 'A' ? Math.PI * 0.5 : Math.PI * 1.5;
    const inviteStart = lockedEnd;
    const inviteEnd = lockedStart + Math.PI * 2;

    const pulse = this.reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(nowMs * 0.005);

    this.kickoffDashLine[0] = Math.max(7, 10 * s);
    this.kickoffDashLine[1] = Math.max(5, 7 * s);
    this.kickoffDashArc[0] = Math.max(6, 8 * s);
    this.kickoffDashArc[1] = Math.max(4.5, 6 * s);

    ctx.save();

    // 1) Locked half of center circle (subtle dark barrier fill + high-contrast dashed arc)
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, ccr, lockedStart, lockedEnd);
    ctx.closePath();
    ctx.fillStyle = ARENA_PALETTE.kickoffLockedFill;
    ctx.fill();

    // Backing stroke for readability across classic / futsal / ice themes
    ctx.beginPath();
    ctx.arc(cx, cy, ccr, lockedStart, lockedEnd);
    ctx.strokeStyle = ARENA_PALETTE.kickoffBarrierBacking;
    ctx.lineWidth = Math.max(3.6, 4.4 * s);
    ctx.stroke();

    ctx.setLineDash(this.kickoffDashArc);
    ctx.beginPath();
    ctx.arc(cx, cy, ccr, lockedStart, lockedEnd);
    ctx.strokeStyle = ARENA_PALETTE.kickoffLockedStroke;
    ctx.lineWidth = Math.max(2.0, 2.4 * s);
    ctx.stroke();
    ctx.setLineDash(this.emptyDash);

    // 2) Inviting half of center circle on kickoff team's side
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, ccr, inviteStart, inviteEnd);
    ctx.closePath();
    ctx.globalAlpha = 0.11 + pulse * 0.05;
    ctx.fillStyle = kickoffPreset.primary;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(cx, cy, ccr, inviteStart, inviteEnd);
    ctx.globalAlpha = 0.54 + pulse * 0.24;
    ctx.strokeStyle = kickoffPreset.bright;
    ctx.lineWidth = Math.max(2.0, 2.4 * s);
    ctx.stroke();

    // 3) Halfway line barrier (0..field.height) with dark backing + dashed team-bright line
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.moveTo(cx, py);
    ctx.lineTo(cx, py + ph);
    ctx.strokeStyle = ARENA_PALETTE.kickoffBarrierBacking;
    ctx.lineWidth = Math.max(3.8, 4.6 * s);
    ctx.stroke();

    ctx.setLineDash(this.kickoffDashLine);
    ctx.globalAlpha = 0.86;
    ctx.beginPath();
    ctx.moveTo(cx, py);
    ctx.lineTo(cx, py + ph);
    ctx.strokeStyle = kickoffPreset.bright;
    ctx.lineWidth = Math.max(2.0, 2.5 * s);
    ctx.stroke();

    ctx.setLineDash(this.emptyDash);
    ctx.restore();
  }

  /**
   * Z9.5 Calm kickoff invite ring around the ball while waiting for the kickoff touch.
   * Fixed ring under prefers-reduced-motion; strictly no shadowBlur.
   */
  private drawKickoffBallRing(
    ctx: CanvasRenderingContext2D,
    m: LayoutMetrics,
    ball: RenderBall,
    kickoffTeam: TeamId,
    nowMs: number
  ): void {
    const s = m.scale;
    const sx = this.worldToScreenX(ball.x, m);
    const sy = this.worldToScreenY(ball.y, m);
    const preset = kickoffTeam === 'A' ? this.teamAColor : this.teamBColor;

    ctx.save();
    if (this.reducedMotion) {
      const ringR = (PHYSICS.ballRadius + 6.5) * s;
      ctx.globalAlpha = 0.28;
      ctx.strokeStyle = preset.primary;
      ctx.lineWidth = Math.max(3.8, 4.6 * s);
      ctx.beginPath();
      ctx.arc(sx, sy, ringR, 0, Math.PI * 2);
      ctx.stroke();

      ctx.globalAlpha = 0.82;
      ctx.strokeStyle = preset.bright;
      ctx.lineWidth = Math.max(1.8, 2.2 * s);
      ctx.beginPath();
      ctx.arc(sx, sy, ringR, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      const pulse = 0.5 + 0.5 * Math.sin(nowMs * 0.0055);
      const outerR = (PHYSICS.ballRadius + 7.5 + pulse * 5.0) * s;
      const innerR = (PHYSICS.ballRadius + 5.2 + pulse * 2.6) * s;

      // Outer soft pulse halo
      ctx.globalAlpha = (1 - pulse) * 0.34;
      ctx.strokeStyle = preset.primary;
      ctx.lineWidth = Math.max(2.6, 3.2 * s);
      ctx.beginPath();
      ctx.arc(sx, sy, outerR, 0, Math.PI * 2);
      ctx.stroke();

      // Inner calm team-colored ring
      ctx.globalAlpha = 0.62 + (1 - pulse) * 0.28;
      ctx.strokeStyle = preset.bright;
      ctx.lineWidth = Math.max(1.8, 2.2 * s);
      ctx.beginPath();
      ctx.arc(sx, sy, innerR, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawGroundEffects(
    ctx: CanvasRenderingContext2D,
    m: LayoutMetrics,
    nowMs: number
  ): void {
    const s = m.scale;

    // Dash afterimage ghosts (team color; use secondary on dual-color presets for visibility on dark turf)
    const playerR = PHYSICS.playerRadius * s;
    for (let i = 0; i < this.dashGhosts.length; i++) {
      const ghost = this.dashGhosts[i];
      const progress = (nowMs - ghost.createdAt) / 180;
      const alpha = Math.max(0, (1 - progress) * 0.28);
      if (alpha <= 0.01) continue;
      const sx = this.worldToScreenX(ghost.x, m);
      const sy = this.worldToScreenY(ghost.y, m);
      const ghostPreset = ghost.team === 'A' ? this.teamAColor : this.teamBColor;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = ghostPreset.secondary ?? ghostPreset.primary;
      ctx.beginPath();
      ctx.arc(sx, sy, playerR * (0.85 + 0.12 * (1 - progress)), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Z6 Crisp Kick Shockwaves (165ms, ease-out, playerRadius+3.5 -> playerRadius+19, NO shadowBlur)
    for (let i = 0; i < this.kickShockwaves.length; i++) {
      const wave = this.kickShockwaves[i];
      const progress = clamp((nowMs - wave.createdAt) / 165, 0, 1);
      const easeOut = 1 - (1 - progress) * (1 - progress);
      const radius = lerp(PHYSICS.playerRadius + 3.5, PHYSICS.playerRadius + 19, easeOut) * s;
      const alpha = (1 - progress) * (wave.isPowerShot ? 0.9 : 0.78);
      if (alpha <= 0.01) continue;
      const sx = this.worldToScreenX(wave.x, m);
      const sy = this.worldToScreenY(wave.y, m);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = wave.isPowerShot ? ARENA_PALETTE.powerShotBright : ARENA_PALETTE.kickShockwave;
      ctx.lineWidth = Math.max(1.0, lerp(wave.isPowerShot ? 3.8 : 3.0, 1.0, progress) * s);
      ctx.beginPath();
      ctx.arc(sx, sy, radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Z6.2 PowerShot pickup & super-shot golden shockwave bursts (NO shadowBlur)
    for (let i = 0; i < this.powerShotBursts.length; i++) {
      const burst = this.powerShotBursts[i];
      const duration = burst.kind === 'pickup' ? 360 : 240;
      const progress = clamp((nowMs - burst.createdAt) / duration, 0, 1);
      if (progress >= 1) continue;
      const easeOut = 1 - (1 - progress) * (1 - progress);
      const sx = this.worldToScreenX(burst.x, m);
      const sy = this.worldToScreenY(burst.y, m);
      const outerR =
        (burst.kind === 'pickup'
          ? lerp(PHYSICS.powerShotRadius, PHYSICS.playerRadius + 28, easeOut)
          : lerp(PHYSICS.playerRadius + 5, PHYSICS.playerRadius + 34, easeOut)) * s;
      const innerR = outerR * 0.72;
      const alpha = (1 - progress) * (burst.kind === 'pickup' ? 0.88 : 0.92);
      if (alpha <= 0.01) continue;

      ctx.save();
      ctx.globalAlpha = alpha * 0.45;
      ctx.strokeStyle = ARENA_PALETTE.powerShotPrimary;
      ctx.lineWidth = Math.max(2.0, lerp(6.0, 1.5, progress) * s);
      ctx.beginPath();
      ctx.arc(sx, sy, outerR, 0, Math.PI * 2);
      ctx.stroke();

      ctx.globalAlpha = alpha;
      ctx.strokeStyle = ARENA_PALETTE.powerShotCore;
      ctx.lineWidth = Math.max(1.2, lerp(2.8, 0.9, progress) * s);
      ctx.beginPath();
      ctx.arc(sx, sy, innerR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Z6.3 SuperKeeper pickup turquoise-emerald shockwave bursts (NO shadowBlur)
    for (let i = 0; i < this.superKeeperEffects.length; i++) {
      const fx = this.superKeeperEffects[i];
      if (fx.kind !== 'pickup') continue;
      const progress = clamp((nowMs - fx.createdAt) / 360, 0, 1);
      if (progress >= 1) continue;
      const easeOut = 1 - (1 - progress) * (1 - progress);
      const sx = this.worldToScreenX(fx.x, m);
      const sy = this.worldToScreenY(fx.y, m);
      const outerR = lerp(PHYSICS.superKeeperRadius, PHYSICS.playerRadius + 30, easeOut) * s;
      const innerR = outerR * 0.72;
      const alpha = (1 - progress) * 0.88;
      if (alpha <= 0.01) continue;

      ctx.save();
      ctx.globalAlpha = alpha * 0.45;
      ctx.strokeStyle = ARENA_PALETTE.superKeeperPrimary;
      ctx.lineWidth = Math.max(2.0, lerp(6.0, 1.5, progress) * s);
      ctx.beginPath();
      ctx.arc(sx, sy, outerR, 0, Math.PI * 2);
      ctx.stroke();

      ctx.globalAlpha = alpha;
      ctx.strokeStyle = ARENA_PALETTE.superKeeperCore;
      ctx.lineWidth = Math.max(1.2, lerp(2.6, 0.9, progress) * s);
      ctx.beginPath();
      ctx.arc(sx, sy, innerR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Ball speed trail (turns golden-amber after a PowerShot kick)
    const ballR = PHYSICS.ballRadius * s;
    const trailLen = this.ballTrail.length;
    for (let i = 0; i < trailLen; i++) {
      const pt = this.ballTrail[i];
      const frac = (i + 1) / (trailLen + 1);
      const ageFactor = Math.max(0, 1 - (nowMs - pt.createdAt) / 150);
      const baseAlpha = pt.isPowerShot ? 0.44 : 0.22;
      const alpha = frac * ageFactor * baseAlpha;
      if (alpha <= 0.01) continue;
      const tx = this.worldToScreenX(pt.x, m);
      const ty = this.worldToScreenY(pt.y, m);
      ctx.save();
      if (pt.isPowerShot) {
        ctx.globalAlpha = alpha * 0.65;
        ctx.fillStyle = ARENA_PALETTE.powerShotPrimary;
        ctx.beginPath();
        ctx.arc(tx, ty, ballR * (0.65 + 0.55 * frac), 0, Math.PI * 2);
        ctx.fill();

        ctx.globalAlpha = alpha;
        ctx.fillStyle = ARENA_PALETTE.powerShotCore;
        ctx.beginPath();
        ctx.arc(tx, ty, ballR * (0.4 + 0.42 * frac), 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.globalAlpha = alpha;
        ctx.fillStyle = ARENA_PALETTE.ballFill;
        ctx.beginPath();
        ctx.arc(tx, ty, ballR * (0.45 + 0.45 * frac), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private drawShadows(
    ctx: CanvasRenderingContext2D,
    m: LayoutMetrics,
    players: RenderPlayer[],
    ball: RenderBall
  ): void {
    const s = m.scale;
    const playerR = PHYSICS.playerRadius * s;
    const ballR = PHYSICS.ballRadius * s;
    ctx.fillStyle = ARENA_PALETTE.shadow;

    for (let i = 0; i < players.length; i++) {
      const p = players[i];
      ctx.beginPath();
      ctx.ellipse(
        this.worldToScreenX(p.x, m),
        this.worldToScreenY(p.y, m) + 3.2 * s,
        playerR * 0.98,
        playerR * 0.78,
        0,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }

    ctx.beginPath();
    ctx.ellipse(
      this.worldToScreenX(ball.x, m),
      this.worldToScreenY(ball.y, m) + 2.7 * s,
      ballR * 0.96,
      ballR * 0.74,
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();
  }

  /**
   * Z7.5 PowerShot Pickup Orb on the pitch (radius = 11.73, ball-sized).
   * Pre-rendered golden lightning orb + calm pulse/rotation halo (reducedMotion compliant, zero shadowBlur).
   */
  private drawPowerShotPickup(
    ctx: CanvasRenderingContext2D,
    m: LayoutMetrics,
    pickup: PowerShotPickupState,
    nowMs: number
  ): void {
    const s = m.scale;
    const sx = this.worldToScreenX(pickup.x, m);
    const sy = this.worldToScreenY(pickup.y, m);
    const r = pickup.radius * s;
    const reduced = this.reducedMotion;
    const pulse = reduced ? 0.5 : 0.5 + 0.5 * Math.sin(nowMs * 0.0052);
    const bobY = reduced ? 0 : Math.sin(nowMs * 0.0044) * 1.6 * s;
    const orbY = sy + bobY;

    // Soft ground shadow
    ctx.fillStyle = ARENA_PALETTE.shadow;
    ctx.beginPath();
    ctx.ellipse(sx, sy + 3.0 * s, r * (0.94 - pulse * 0.08), r * 0.68, 0, 0, Math.PI * 2);
    ctx.fill();

    // Calm outer golden aura ring + subtle rotating energy arcs
    ctx.save();
    const haloR = r + (3.6 + pulse * 2.8) * s;
    ctx.globalAlpha = reduced ? 0.34 : 0.2 + (1 - pulse) * 0.28;
    ctx.strokeStyle = ARENA_PALETTE.powerShotPrimary;
    ctx.lineWidth = Math.max(2.4, 3.2 * s);
    ctx.beginPath();
    ctx.arc(sx, orbY, haloR, 0, Math.PI * 2);
    ctx.stroke();

    const orbitR = r + 4.4 * s;
    const rot = reduced ? 0.4 : nowMs * 0.0022;
    ctx.globalAlpha = 0.82;
    ctx.strokeStyle = ARENA_PALETTE.powerShotBright;
    ctx.lineWidth = Math.max(1.4, 1.7 * s);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(sx, orbY, orbitR, rot, rot + 1.05);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(sx, orbY, orbitR, rot + Math.PI, rot + Math.PI + 1.05);
    ctx.stroke();
    ctx.restore();

    // Pre-rendered golden-amber lightning sphere
    if (this.powerShotSprite) {
      const ratio = pickup.radius / PHYSICS.powerShotRadius;
      const drawSize = this.powerShotSprite.logicalSize * ratio;
      const drawHalf = this.powerShotSprite.halfSize * ratio;
      ctx.drawImage(
        this.powerShotSprite.canvas,
        sx - drawHalf,
        orbY - drawHalf,
        drawSize,
        drawSize
      );
    } else {
      ctx.beginPath();
      ctx.arc(sx, orbY, r, 0, Math.PI * 2);
      ctx.fillStyle = ARENA_PALETTE.powerShotPrimary;
      ctx.fill();
    }
  }

  /**
   * Z7.6 SuperKeeper Pickup Orb on the pitch (radius = 11.73, ball-sized).
   * Pre-rendered turquoise-emerald shield sphere + soft pulsing aura halo (zero shadowBlur).
   */
  private drawSuperKeeperPickup(
    ctx: CanvasRenderingContext2D,
    m: LayoutMetrics,
    pickup: SuperKeeperPickupState,
    nowMs: number
  ): void {
    const s = m.scale;
    const sx = this.worldToScreenX(pickup.x, m);
    const sy = this.worldToScreenY(pickup.y, m);
    const r = pickup.radius * s;
    const reduced = this.reducedMotion;
    const pulse = reduced ? 0.5 : 0.5 + 0.5 * Math.sin(nowMs * 0.0046 + 1.1);
    const bobY = reduced ? 0 : Math.sin(nowMs * 0.004 + 0.7) * 1.5 * s;
    const orbY = sy + bobY;

    // Soft ground shadow
    ctx.fillStyle = ARENA_PALETTE.shadow;
    ctx.beginPath();
    ctx.ellipse(sx, sy + 3.0 * s, r * (0.94 - pulse * 0.08), r * 0.68, 0, 0, Math.PI * 2);
    ctx.fill();

    // Soft turquoise-emerald pulsing outer aura + protective orbital arcs
    ctx.save();
    const softAuraR = r + (6.4 + pulse * 3.4) * s;
    ctx.globalAlpha = reduced ? 0.16 : 0.1 + (1 - pulse) * 0.16;
    ctx.fillStyle = ARENA_PALETTE.superKeeperCyan;
    ctx.beginPath();
    ctx.arc(sx, orbY, softAuraR, 0, Math.PI * 2);
    ctx.fill();

    const haloR = r + (3.6 + pulse * 2.6) * s;
    ctx.globalAlpha = reduced ? 0.4 : 0.24 + (1 - pulse) * 0.3;
    ctx.strokeStyle = ARENA_PALETTE.superKeeperPrimary;
    ctx.lineWidth = Math.max(2.2, 3.0 * s);
    ctx.beginPath();
    ctx.arc(sx, orbY, haloR, 0, Math.PI * 2);
    ctx.stroke();

    const orbitR = r + 4.5 * s;
    const rot = reduced ? -0.5 : -nowMs * 0.0019;
    ctx.globalAlpha = 0.86;
    ctx.strokeStyle = ARENA_PALETTE.superKeeperBright;
    ctx.lineWidth = Math.max(1.4, 1.75 * s);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(sx, orbY, orbitR, rot, rot + 1.15);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(sx, orbY, orbitR, rot + Math.PI, rot + Math.PI + 1.15);
    ctx.stroke();
    ctx.restore();

    // Pre-rendered turquoise-emerald shield sphere
    if (this.superKeeperSprite) {
      const ratio = pickup.radius / PHYSICS.superKeeperRadius;
      const drawSize = this.superKeeperSprite.logicalSize * ratio;
      const drawHalf = this.superKeeperSprite.halfSize * ratio;
      ctx.drawImage(
        this.superKeeperSprite.canvas,
        sx - drawHalf,
        orbY - drawHalf,
        drawSize,
        drawSize
      );
    } else {
      ctx.beginPath();
      ctx.arc(sx, orbY, r, 0, Math.PI * 2);
      ctx.fillStyle = ARENA_PALETTE.superKeeperPrimary;
      ctx.fill();
    }
  }

  /**
   * Z8.2 Golden-amber PowerShot aura and smooth 10s circular countdown arc around powered-up players.
   * Cleanly sits outside both localRing and kickRing, zero shadowBlur.
   */
  private drawPowerShotAuras(
    ctx: CanvasRenderingContext2D,
    m: LayoutMetrics,
    players: RenderPlayer[],
    nowMs: number
  ): void {
    const s = m.scale;
    const auraR = (PHYSICS.playerRadius + 6.8) * s;
    const trackW = Math.max(2.0, 2.4 * s);
    const haloW = Math.max(4.4, 5.4 * s);
    const arcW = Math.max(2.0, 2.5 * s);
    const startAngle = -Math.PI * 0.5;
    let touched = false;

    for (let i = 0; i < players.length; i++) {
      const p = players[i];
      if (p.powerShotRemaining <= 0) continue;
      const frac = clamp(p.powerShotRemaining / POWERSHOT_DURATION_SEC, 0, 1);
      if (frac <= 0.002) continue;

      if (!touched) {
        ctx.save();
        ctx.lineCap = 'round';
        touched = true;
      }

      const sx = this.worldToScreenX(p.x, m);
      const sy = this.worldToScreenY(p.y, m);
      const endAngle = startAngle + frac * Math.PI * 2;
      const urgencyAlpha =
        p.powerShotRemaining <= 3 && !this.reducedMotion
          ? 0.62 + 0.38 * Math.abs(Math.sin(nowMs * 0.012))
          : 1;

      // Dim background track circle
      ctx.globalAlpha = 0.9 * urgencyAlpha;
      ctx.strokeStyle = ARENA_PALETTE.powerShotTrack;
      ctx.lineWidth = trackW;
      ctx.beginPath();
      ctx.arc(sx, sy, auraR, 0, Math.PI * 2);
      ctx.stroke();

      // Soft golden outer aura behind active arc
      ctx.globalAlpha = 0.85 * urgencyAlpha;
      ctx.strokeStyle = ARENA_PALETTE.powerShotHalo;
      ctx.lineWidth = haloW;
      ctx.beginPath();
      ctx.arc(sx, sy, auraR, startAngle, endAngle);
      ctx.stroke();

      // Crisp golden countdown arc
      ctx.globalAlpha = urgencyAlpha;
      ctx.strokeStyle = ARENA_PALETTE.powerShotBright;
      ctx.lineWidth = arcW;
      ctx.beginPath();
      ctx.arc(sx, sy, auraR, startAngle, endAngle);
      ctx.stroke();
    }

    if (touched) {
      ctx.restore();
    }
  }

  /**
   * Z8 Prominent Tight 3-Layer Space Kick Ring (playerRadius + 1.8..4.5px).
   * Strictly NO shadowBlur and NO fill to preserve 60-240 Hz fluidity across all 3 field themes.
   */
  private drawKickRings(
    ctx: CanvasRenderingContext2D,
    m: LayoutMetrics,
    players: RenderPlayer[],
    nowMs: number
  ): void {
    const s = m.scale;
    const breathe = this.reducedMotion ? 0 : Math.sin(nowMs * 0.008) * 0.75 * s;
    const outerR = (PHYSICS.playerRadius + 4.5) * s + breathe;
    const mainR = (PHYSICS.playerRadius + 3.0) * s + breathe * 0.65;
    const innerR = (PHYSICS.playerRadius + 1.8) * s;
    const outerWidth = Math.max(4.5, 6.0 * s);
    const mainWidth = Math.max(2.2, 2.8 * s);
    const innerWidth = Math.max(1.0, 1.2 * s);

    for (let i = 0; i < players.length; i++) {
      const p = players[i];
      if (!p.kickActive) continue;
      const sx = this.worldToScreenX(p.x, m);
      const sy = this.worldToScreenY(p.y, m);
      const isLocal = p.id === this.localPlayerId;
      const hasPowerShot = p.powerShotRemaining > 0;

      // Layer 1: Prominent soft outer halo
      ctx.lineWidth = outerWidth;
      ctx.strokeStyle = hasPowerShot
        ? ARENA_PALETTE.powerShotKickHalo
        : isLocal
          ? ARENA_PALETTE.kickHaloLocal
          : ARENA_PALETTE.kickHaloOther;
      ctx.beginPath();
      ctx.arc(sx, sy, outerR, 0, Math.PI * 2);
      ctx.stroke();

      // Layer 2: Strong bright main kick ring
      ctx.lineWidth = mainWidth;
      ctx.strokeStyle = hasPowerShot
        ? ARENA_PALETTE.powerShotKickRing
        : isLocal
          ? ARENA_PALETTE.kickRingLocal
          : ARENA_PALETTE.kickRingOther;
      ctx.beginPath();
      ctx.arc(sx, sy, mainR, 0, Math.PI * 2);
      ctx.stroke();

      // Layer 3 (local player only): Crisp white inner spark edge
      if (isLocal) {
        ctx.lineWidth = innerWidth;
        ctx.strokeStyle = ARENA_PALETTE.kickInnerEdgeLocal;
        ctx.beginPath();
        ctx.arc(sx, sy, innerR, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  private getOrCreateEyeState(
    playerId: string,
    initGazeX: number,
    initGazeY: number
  ): PlayerEyeState {
    let state = this.playerEyeStates.get(playerId);
    if (!state) {
      const h = hashPlayerId(playerId);
      const uPeriod = (h & 0xffff) / 0xffff;
      const uPhase = ((h >>> 16) & 0xffff) / 0xffff;
      const uMicro = ((h >>> 8) & 0xffff) / 0xffff;
      const blinkPeriodMs = EYE_BLINK_MIN_PERIOD_MS + uPeriod * EYE_BLINK_PERIOD_RANGE_MS;
      state = {
        gazeX: initGazeX,
        gazeY: initGazeY,
        leanX: 0,
        leanY: 0,
        blinkPeriodMs,
        blinkPhaseMs: uPhase * blinkPeriodMs,
        microPhase: uMicro * Math.PI * 2,
      };
      this.playerEyeStates.set(playerId, state);
    }
    return state;
  }

  private drawPlayers(
    ctx: CanvasRenderingContext2D,
    m: LayoutMetrics,
    players: RenderPlayer[],
    ball: RenderBall,
    nowMs: number,
    dt: number
  ): void {
    const s = m.scale;
    const r = PHYSICS.playerRadius * s;
    const localRingW = Math.max(1.5, 1.8 * s);
    const localRingR = r + 2.5 * s;

    const eyeForward = r * 0.34;
    const eyeSpread = r * 0.29;
    const scleraR = Math.max(2.6, r * 0.205);
    const eyeStrokeW = Math.max(0.9, 1.15 * s);
    const lidStrokeW = Math.max(1.2, 1.45 * s);
    const lidHalf = scleraR * 0.92;
    const leanPx = r * 0.065;
    const showGlint = s >= 0.75;
    const reduced = this.reducedMotion;
    const leanSmooth = 1 - Math.exp(-14 * dt);
    const tSec = nowMs * 0.001;
    let touchedLineCap = false;

    for (let i = 0; i < players.length; i++) {
      const p = players[i];
      const sx = this.worldToScreenX(p.x, m);
      const sy = this.worldToScreenY(p.y, m);
      const isLocal = p.id === this.localPlayerId;
      const sprite = p.team === 'A' ? this.playerSpriteA : this.playerSpriteB;

      if (sprite) {
        ctx.drawImage(
          sprite.canvas,
          sx - sprite.halfSize,
          sy - sprite.halfSize,
          sprite.logicalSize,
          sprite.logicalSize
        );
      } else {
        const preset = p.team === 'A' ? this.teamAColor : this.teamBColor;
        ctx.beginPath();
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
        ctx.fillStyle = preset.primary;
        ctx.fill();
      }

      // Subtle local player identity ring only when kick ring is not already wrapping the edge
      if (isLocal && !p.kickActive) {
        ctx.lineWidth = localRingW;
        ctx.strokeStyle = ARENA_PALETTE.localRing;
        ctx.beginPath();
        ctx.arc(sx, sy, localRingR, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Z9: 2 expressive animated eyes (sclera follows facing, pupils track ball + natural blink)
      const fLen = Math.hypot(p.facingX, p.facingY) || 1;
      const fx = p.facingX / fLen;
      const fy = p.facingY / fLen;
      const perpX = -fy;
      const perpY = fx;

      const isFocused = p.kickActive || p.isDashing;

      // Blend ball direction with facing direction so pupils smoothly track the ball
      const bdx = ball.x - p.x;
      const bdy = ball.y - p.y;
      const bDist = Math.hypot(bdx, bdy);
      const tbx = bDist > 1e-3 ? bdx / bDist : fx;
      const tby = bDist > 1e-3 ? bdy / bDist : fy;

      const ballWeight = isFocused ? 0.94 : 0.8;
      const facingWeight = 1 - ballWeight;
      const rawGx = tbx * ballWeight + fx * facingWeight;
      const rawGy = tby * ballWeight + fy * facingWeight;
      const rawGLen = Math.hypot(rawGx, rawGy);
      const targetGx = rawGLen > 1e-4 ? rawGx / rawGLen : tbx;
      const targetGy = rawGLen > 1e-4 ? rawGy / rawGLen : tby;

      const eyeState = this.getOrCreateEyeState(p.id, targetGx, targetGy);

      const gazeRate = reduced ? 10 : isFocused ? 24 : 15;
      const gazeSmooth = 1 - Math.exp(-gazeRate * dt);
      eyeState.gazeX += (targetGx - eyeState.gazeX) * gazeSmooth;
      eyeState.gazeY += (targetGy - eyeState.gazeY) * gazeSmooth;

      // Subtle velocity-driven forward lean + gentle idle micro-aliveness (disabled when reducedMotion)
      let leanOffX = 0;
      let leanOffY = 0;
      let gx = eyeState.gazeX;
      let gy = eyeState.gazeY;

      if (!reduced) {
        const speed = Math.hypot(p.vx, p.vy);
        const speedNorm = clamp(speed / PHYSICS.playerMaxSpeed, 0, 1.3);
        const targetLeanX = speed > 1 ? (p.vx / speed) * speedNorm : 0;
        const targetLeanY = speed > 1 ? (p.vy / speed) * speedNorm : 0;
        eyeState.leanX += (targetLeanX - eyeState.leanX) * leanSmooth;
        eyeState.leanY += (targetLeanY - eyeState.leanY) * leanSmooth;
        leanOffX = eyeState.leanX * leanPx;
        leanOffY = eyeState.leanY * leanPx;

        if (!isFocused) {
          const idleFactor = clamp(1 - speed / 60, 0, 1);
          if (idleFactor > 0.01) {
            gx += Math.sin(tSec * 1.35 + eyeState.microPhase) * 0.09 * idleFactor;
            gy += Math.cos(tSec * 0.95 + eyeState.microPhase * 1.7) * 0.07 * idleFactor;
          }
        }
      }

      // Clamp combined gaze vector to unit disk so pupil never leaves sclera at any angle
      const gLen = Math.hypot(gx, gy);
      if (gLen > 1) {
        gx /= gLen;
        gy /= gLen;
      }

      // Natural periodic blink per player (suppressed during kick/dash focus or reducedMotion)
      let openness = 1;
      if (!reduced && !isFocused) {
        const cyclePos = (nowMs + eyeState.blinkPhaseMs) % eyeState.blinkPeriodMs;
        if (cyclePos < EYE_BLINK_DURATION_MS) {
          const u = cyclePos / EYE_BLINK_DURATION_MS;
          if (u < 0.42) {
            const t = u / 0.42;
            openness = 1 - t * t;
          } else {
            const t = (u - 0.42) / 0.58;
            openness = 1 - (1 - t) * (1 - t);
          }
        }
      }

      const pupilR = Math.max(1.3, scleraR * (isFocused ? 0.54 : 0.49));
      const maxSafeOff = Math.max(0, scleraR - pupilR - eyeStrokeW * 0.45);
      const pupilOff = Math.min(scleraR * (isFocused ? 0.36 : 0.3), maxSafeOff);
      const glintR = Math.max(0.7, pupilR * 0.34);

      if (openness < 0.16) {
        // Nearly closed: crisp dark eyelid stroke along eye-spread axis
        touchedLineCap = true;
        ctx.lineCap = 'round';
        ctx.lineWidth = lidStrokeW;
        ctx.strokeStyle = ARENA_PALETTE.eyePupil;
        for (let side = -1; side <= 1; side += 2) {
          const ex = sx + fx * eyeForward + perpX * eyeSpread * side + leanOffX;
          const ey = sy + fy * eyeForward + perpY * eyeSpread * side + leanOffY;
          ctx.beginPath();
          ctx.moveTo(ex - perpX * lidHalf, ey - perpY * lidHalf);
          ctx.lineTo(ex + perpX * lidHalf, ey + perpY * lidHalf);
          ctx.stroke();
        }
      } else if (openness < 0.995) {
        // Mid-blink: vertical squeeze along facing axis using ctx.ellipse (pupil stays strictly inside)
        const facingAngle = Math.atan2(fy, fx);
        const scleraRx = scleraR * openness;
        const pupilRx = Math.max(0.6, pupilR * openness);
        const gazeFwd = gx * fx + gy * fy;
        const gazePerp = gx * perpX + gy * perpY;
        const pOffX = fx * (gazeFwd * pupilOff * openness) + perpX * (gazePerp * pupilOff);
        const pOffY = fy * (gazeFwd * pupilOff * openness) + perpY * (gazePerp * pupilOff);

        for (let side = -1; side <= 1; side += 2) {
          const ex = sx + fx * eyeForward + perpX * eyeSpread * side + leanOffX;
          const ey = sy + fy * eyeForward + perpY * eyeSpread * side + leanOffY;

          ctx.beginPath();
          ctx.ellipse(ex, ey, scleraRx, scleraR, facingAngle, 0, Math.PI * 2);
          ctx.fillStyle = ARENA_PALETTE.eyeSclera;
          ctx.fill();
          ctx.lineWidth = eyeStrokeW;
          ctx.strokeStyle = ARENA_PALETTE.eyeStroke;
          ctx.stroke();

          const pxEye = ex + pOffX;
          const pyEye = ey + pOffY;
          ctx.beginPath();
          ctx.ellipse(pxEye, pyEye, pupilRx, pupilR, facingAngle, 0, Math.PI * 2);
          ctx.fillStyle = ARENA_PALETTE.eyePupil;
          ctx.fill();

          if (showGlint && openness > 0.45) {
            ctx.beginPath();
            ctx.arc(
              pxEye - pupilRx * 0.3,
              pyEye - pupilR * 0.3,
              glintR * Math.min(1, openness),
              0,
              Math.PI * 2
            );
            ctx.fillStyle = ARENA_PALETTE.eyeGlint;
            ctx.fill();
          }
        }
      } else {
        // Fully open fast path (ctx.arc, zero trig overhead)
        const pOffX = gx * pupilOff;
        const pOffY = gy * pupilOff;

        for (let side = -1; side <= 1; side += 2) {
          const ex = sx + fx * eyeForward + perpX * eyeSpread * side + leanOffX;
          const ey = sy + fy * eyeForward + perpY * eyeSpread * side + leanOffY;

          // 1) White sclera + thin dark outline
          ctx.beginPath();
          ctx.arc(ex, ey, scleraR, 0, Math.PI * 2);
          ctx.fillStyle = ARENA_PALETTE.eyeSclera;
          ctx.fill();
          ctx.lineWidth = eyeStrokeW;
          ctx.strokeStyle = ARENA_PALETTE.eyeStroke;
          ctx.stroke();

          // 2) Dark pupil tracking ball smoothly inside sclera bounds
          const pxEye = ex + pOffX;
          const pyEye = ey + pOffY;
          ctx.beginPath();
          ctx.arc(pxEye, pyEye, pupilR, 0, Math.PI * 2);
          ctx.fillStyle = ARENA_PALETTE.eyePupil;
          ctx.fill();

          // 3) Micro glint (skip on very small scale)
          if (showGlint) {
            ctx.beginPath();
            ctx.arc(pxEye - pupilR * 0.32, pyEye - pupilR * 0.32, glintR, 0, Math.PI * 2);
            ctx.fillStyle = ARENA_PALETTE.eyeGlint;
            ctx.fill();
          }
        }
      }
    }

    if (touchedLineCap) {
      ctx.lineCap = 'butt';
    }
  }

  private stepRocketSparks(ball: RenderBall, ballSpeed: number, nowMs: number, dt: number): void {
    // Update existing pooled sparks
    for (let i = 0; i < this.rocketSparks.length; i++) {
      const sp = this.rocketSparks[i];
      if (!sp.active) continue;
      if (nowMs - sp.bornAt >= sp.lifeMs) {
        sp.active = false;
        continue;
      }
      const drag = Math.exp(-3.4 * dt);
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.vx *= drag;
      sp.vy *= drag;
    }

    if (this.reducedMotion || nowMs >= this.rocketFlameUntil || ballSpeed < 60) {
      return;
    }

    const elapsed = nowMs - this.rocketFlameStart;
    const t = clamp(elapsed / ROCKET_FLAME_DURATION_MS, 0, 1);
    const fade = Math.pow(1 - t, 1.3);
    const speedNorm = clamp((ballSpeed - 45) / 500, 0, 1);
    const intensity = fade * speedNorm;
    if (intensity < 0.14) return;

    const spawnIntervalMs = lerp(34, 17, intensity);
    if (nowMs - this.lastRocketSparkAt < spawnIntervalMs) return;
    this.lastRocketSparkAt = nowMs;

    const ux = ball.vx / ballSpeed;
    const uy = ball.vy / ballSpeed;
    const px = -uy;
    const py = ux;

    const spawnCount = intensity > 0.55 ? 2 : 1;
    for (let k = 0; k < spawnCount; k++) {
      const sp = this.rocketSparks[this.rocketSparkCursor];
      this.rocketSparkCursor = (this.rocketSparkCursor + 1) % ROCKET_SPARK_POOL_SIZE;

      const lateral = (Math.random() - 0.5) * PHYSICS.ballRadius * 1.15;
      const backOff = PHYSICS.ballRadius * (0.75 + Math.random() * 0.75);
      const backSpeed = (65 + Math.random() * 135) * (0.55 + intensity * 0.65);
      const sideSpeed = (Math.random() - 0.5) * 68;

      sp.active = true;
      sp.x = ball.x - ux * backOff + px * lateral;
      sp.y = ball.y - uy * backOff + py * lateral;
      sp.vx = -ux * backSpeed + px * sideSpeed;
      sp.vy = -uy * backSpeed + py * sideSpeed;
      sp.bornAt = nowMs;
      sp.lifeMs = 220 + Math.random() * 210;
      sp.size = 1.6 + Math.random() * 2.1;
      sp.heat = 0.45 + Math.random() * 0.55;
    }
  }

  /**
   * Z9.8 Multi-layer soft rocket flame plume behind the PowerShot ball (-vx, -vy) + pooled drifting embers.
   * Zero shadowBlur, zero per-frame object allocations; reducedMotion draws a calm steady shorter tail.
   */
  private drawBallRocketFlame(
    ctx: CanvasRenderingContext2D,
    m: LayoutMetrics,
    ball: RenderBall,
    ballSpeed: number,
    nowMs: number
  ): void {
    const s = m.scale;

    // 1. Drifting glowing embers/sparks in world space (pooled, zero allocation)
    if (!this.reducedMotion) {
      let drewSpark = false;
      for (let i = 0; i < this.rocketSparks.length; i++) {
        const sp = this.rocketSparks[i];
        if (!sp.active) continue;
        const ageFrac = clamp((nowMs - sp.bornAt) / sp.lifeMs, 0, 1);
        const alpha = (1 - ageFrac) * (1 - ageFrac);
        if (alpha <= 0.02) continue;
        if (!drewSpark) {
          ctx.save();
          drewSpark = true;
        }
        const ex = this.worldToScreenX(sp.x, m);
        const ey = this.worldToScreenY(sp.y, m);
        const rad = Math.max(1.0, sp.size * (1 - ageFrac * 0.45) * s);

        // Soft outer ember halo
        ctx.globalAlpha = alpha * 0.36;
        ctx.fillStyle = sp.heat > 0.7 ? '#f97316' : '#dc2626';
        ctx.beginPath();
        ctx.arc(ex, ey, rad * 2.1, 0, Math.PI * 2);
        ctx.fill();

        // Warm bright ember core
        ctx.globalAlpha = alpha * 0.92;
        ctx.fillStyle = ageFrac < 0.35 && sp.heat > 0.68 ? '#fef08a' : '#fb923c';
        ctx.beginPath();
        ctx.arc(ex, ey, rad, 0, Math.PI * 2);
        ctx.fill();
      }
      if (drewSpark) {
        ctx.restore();
      }
    }

    if (nowMs >= this.rocketFlameUntil) return;

    const elapsed = nowMs - this.rocketFlameStart;
    const t = clamp(elapsed / ROCKET_FLAME_DURATION_MS, 0, 1);
    const rampIn = clamp(elapsed / 26, 0, 1);
    const fade = rampIn * Math.pow(1 - t, 1.32);

    if (ballSpeed > 40) {
      this.rocketDirX = ball.vx / ballSpeed;
      this.rocketDirY = ball.vy / ballSpeed;
    }
    const speedNorm = clamp((ballSpeed - 35) / 500, 0, 1.15);
    const intensity = fade * clamp(speedNorm, 0, 1);
    if (intensity <= 0.02) return;

    const sx = this.worldToScreenX(ball.x, m);
    const sy = this.worldToScreenY(ball.y, m);
    const r = PHYSICS.ballRadius * s;
    const flameAngle = Math.atan2(-this.rocketDirY, -this.rocketDirX);

    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(flameAngle);

    if (this.reducedMotion) {
      // Calm, flicker-free shorter soft gradient tail
      const outerLen = r * (1.7 + 1.9 * intensity);
      const outerW = r * 0.9;
      const outerGrad = ctx.createLinearGradient(0, 0, outerLen, 0);
      outerGrad.addColorStop(0, `rgba(251, 146, 60, ${(0.72 * intensity).toFixed(3)})`);
      outerGrad.addColorStop(0.55, `rgba(234, 88, 12, ${(0.36 * intensity).toFixed(3)})`);
      outerGrad.addColorStop(1, 'rgba(220, 38, 38, 0)');
      this.traceFlamePlume(ctx, outerLen, outerW, 0);
      ctx.fillStyle = outerGrad;
      ctx.fill();

      const coreLen = r * (0.95 + 1.1 * intensity);
      const coreW = r * 0.48;
      const coreGrad = ctx.createLinearGradient(0, 0, coreLen, 0);
      coreGrad.addColorStop(0, `rgba(254, 249, 195, ${(0.86 * intensity).toFixed(3)})`);
      coreGrad.addColorStop(0.6, `rgba(251, 191, 36, ${(0.42 * intensity).toFixed(3)})`);
      coreGrad.addColorStop(1, 'rgba(249, 115, 22, 0)');
      this.traceFlamePlume(ctx, coreLen, coreW, 0);
      ctx.fillStyle = coreGrad;
      ctx.fill();

      ctx.restore();
      return;
    }

    // Subtle organic rocket flame flicker & gentle wave
    const f1 = Math.sin(nowMs * 0.044);
    const f2 = Math.sin(nowMs * 0.073 + 1.4);
    const lenFlicker = 1 + f1 * 0.08 + f2 * 0.05;
    const widFlicker = 1 + f2 * 0.06;
    const swayOuter = (f1 * 0.14 + f2 * 0.08) * r;
    const swayMid = Math.sin(nowMs * 0.058 + 2.2) * 0.1 * r;

    const baseLen = r * (2.5 + 4.7 * intensity) * lenFlicker;

    // Layer 1: Wide soft outer heat / smoke halo (feathered alpha, zero shadowBlur)
    const hazeLen = baseLen * 1.24;
    const hazeW = r * 1.38 * widFlicker;
    const hazeGrad = ctx.createLinearGradient(-r * 0.15, 0, hazeLen, 0);
    hazeGrad.addColorStop(0, `rgba(234, 88, 12, ${(0.26 * intensity).toFixed(3)})`);
    hazeGrad.addColorStop(0.38, `rgba(180, 65, 25, ${(0.14 * intensity).toFixed(3)})`);
    hazeGrad.addColorStop(0.74, `rgba(95, 50, 40, ${(0.05 * intensity).toFixed(3)})`);
    hazeGrad.addColorStop(1, 'rgba(60, 40, 35, 0)');
    this.traceFlamePlume(ctx, hazeLen, hazeW, swayOuter * 1.15);
    ctx.fillStyle = hazeGrad;
    ctx.fill();

    // Layer 2: Crimson-orange outer rocket flame plume
    const outerW = r * 0.94 * widFlicker;
    const outerGrad = ctx.createLinearGradient(0, 0, baseLen, 0);
    outerGrad.addColorStop(0, `rgba(255, 125, 24, ${(0.88 * intensity).toFixed(3)})`);
    outerGrad.addColorStop(0.36, `rgba(249, 72, 22, ${(0.72 * intensity).toFixed(3)})`);
    outerGrad.addColorStop(0.74, `rgba(220, 38, 38, ${(0.32 * intensity).toFixed(3)})`);
    outerGrad.addColorStop(1, 'rgba(185, 28, 28, 0)');
    this.traceFlamePlume(ctx, baseLen, outerW, swayOuter);
    ctx.fillStyle = outerGrad;
    ctx.fill();

    // Layer 3: Bright orange-amber mid flame tongue
    const midLen = baseLen * 0.72;
    const midW = r * 0.66 * widFlicker;
    const midGrad = ctx.createLinearGradient(0, 0, midLen, 0);
    midGrad.addColorStop(0, `rgba(255, 218, 88, ${(0.94 * intensity).toFixed(3)})`);
    midGrad.addColorStop(0.46, `rgba(251, 146, 60, ${(0.78 * intensity).toFixed(3)})`);
    midGrad.addColorStop(0.84, `rgba(245, 101, 20, ${(0.22 * intensity).toFixed(3)})`);
    midGrad.addColorStop(1, 'rgba(245, 101, 20, 0)');
    this.traceFlamePlume(ctx, midLen, midW, swayMid);
    ctx.fillStyle = midGrad;
    ctx.fill();

    // Layer 4: Incandescent white-yellow hot inner jet core
    const coreLen = baseLen * 0.43;
    const coreW = r * 0.39;
    const coreGrad = ctx.createLinearGradient(0, 0, coreLen, 0);
    coreGrad.addColorStop(0, `rgba(255, 255, 245, ${(0.98 * intensity).toFixed(3)})`);
    coreGrad.addColorStop(0.48, `rgba(254, 240, 138, ${(0.78 * intensity).toFixed(3)})`);
    coreGrad.addColorStop(1, 'rgba(251, 191, 36, 0)');
    this.traceFlamePlume(ctx, coreLen, coreW, swayMid * 0.45);
    ctx.fillStyle = coreGrad;
    ctx.fill();

    // Soft radial nozzle bloom bridging ball edge into the jet core
    const nozzleR = r * 1.15;
    const nozzleGrad = ctx.createRadialGradient(r * 0.3, 0, r * 0.08, r * 0.3, 0, nozzleR);
    nozzleGrad.addColorStop(0, `rgba(254, 249, 195, ${(0.38 * intensity).toFixed(3)})`);
    nozzleGrad.addColorStop(0.55, `rgba(251, 146, 60, ${(0.16 * intensity).toFixed(3)})`);
    nozzleGrad.addColorStop(1, 'rgba(249, 115, 22, 0)');
    ctx.fillStyle = nozzleGrad;
    ctx.beginPath();
    ctx.arc(r * 0.3, 0, nozzleR, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  private traceFlamePlume(
    ctx: CanvasRenderingContext2D,
    length: number,
    halfWidth: number,
    tipSwayY: number
  ): void {
    ctx.beginPath();
    ctx.moveTo(0, -halfWidth);
    ctx.bezierCurveTo(
      length * 0.28,
      -halfWidth * 1.04,
      length * 0.68,
      -halfWidth * 0.36 + tipSwayY * 0.55,
      length,
      tipSwayY
    );
    ctx.bezierCurveTo(
      length * 0.68,
      halfWidth * 0.36 + tipSwayY * 0.55,
      length * 0.28,
      halfWidth * 1.04,
      0,
      halfWidth
    );
    ctx.closePath();
  }

  /**
   * Z9.9 Active SuperKeeper goal-line energy shield wall (Team A = left x=0, Team B = right x=field.width).
   * Renders soft protective light wash, flowing vertical energy ribbons, solid core beam, and last-1.2s warning blink.
   */
  private drawSuperKeeperGoalBarrier(
    ctx: CanvasRenderingContext2D,
    m: LayoutMetrics,
    team: TeamId,
    remainingSec: number,
    nowMs: number
  ): void {
    const f = this.field;
    const s = m.scale;
    const isLeft = team === 'A';
    const inwardDir = isLeft ? 1 : -1;
    const goalLineX = isLeft ? m.pitchOriginX : m.pitchOriginX + f.width * s;
    const goalTop = m.pitchOriginY + (f.height - f.goalWidth) * 0.5 * s;
    const gw = f.goalWidth * s;
    const goalBottom = goalTop + gw;
    const gd = f.goalDepth * s;
    const reduced = this.reducedMotion;

    const isEnding = remainingSec <= SUPERKEEPER_ENDING_WARN_SEC;
    const pulse = reduced ? 0.5 : 0.5 + 0.5 * Math.sin(nowMs * 0.008);
    const blinkMult = isEnding
      ? reduced
        ? 0.72
        : 0.38 + 0.62 * (0.5 + 0.5 * Math.sin(nowMs * 0.024))
      : 0.9 + 0.1 * pulse;

    ctx.save();

    // 1. Soft protective light wash spanning goal mouth & crease (zero shadowBlur)
    const backSpan = gd * 0.55;
    const frontSpan = 26 * s;
    const xStart = goalLineX - inwardDir * backSpan;
    const xEnd = goalLineX + inwardDir * frontSpan;
    const washGrad = ctx.createLinearGradient(xStart, 0, xEnd, 0);
    const lineStop = backSpan / (backSpan + frontSpan);
    washGrad.addColorStop(0, 'rgba(16, 185, 129, 0)');
    washGrad.addColorStop(
      clamp(lineStop - 0.14, 0.05, 0.9),
      `rgba(16, 185, 129, ${(0.22 * blinkMult).toFixed(3)})`
    );
    washGrad.addColorStop(lineStop, `rgba(34, 211, 238, ${(0.40 * blinkMult).toFixed(3)})`);
    washGrad.addColorStop(
      clamp(lineStop + 0.18, 0.1, 0.95),
      `rgba(16, 185, 129, ${(0.18 * blinkMult).toFixed(3)})`
    );
    washGrad.addColorStop(1, 'rgba(16, 185, 129, 0)');
    ctx.fillStyle = washGrad;
    ctx.fillRect(Math.min(xStart, xEnd), goalTop, Math.abs(xEnd - xStart), gw);

    // 2. Flowing energy lines along the goal mouth (clipped cleanly between posts)
    ctx.save();
    ctx.beginPath();
    ctx.rect(
      goalLineX - 18 * s,
      goalTop,
      36 * s,
      gw
    );
    ctx.clip();

    const dashLen = Math.max(9, 13 * s);
    const dashGap = Math.max(6, 9 * s);
    this.shieldDashLine[0] = dashLen;
    this.shieldDashLine[1] = dashGap;
    const flowOffset = reduced ? 0 : ((nowMs * 0.065) % (dashLen + dashGap)) * (isLeft ? -1 : 1);

    ctx.lineCap = 'round';
    ctx.setLineDash(this.shieldDashLine);
    ctx.lineDashOffset = flowOffset;
    ctx.strokeStyle = ARENA_PALETTE.superKeeperBright;
    ctx.globalAlpha = 0.56 * blinkMult;
    ctx.lineWidth = Math.max(1.3, 1.7 * s);
    ctx.beginPath();
    ctx.moveTo(goalLineX + inwardDir * 4.2 * s, goalTop);
    ctx.lineTo(goalLineX + inwardDir * 4.2 * s, goalBottom);
    ctx.stroke();

    ctx.lineDashOffset = -flowOffset * 1.15;
    ctx.strokeStyle = ARENA_PALETTE.superKeeperCyan;
    ctx.globalAlpha = 0.48 * blinkMult;
    ctx.beginPath();
    ctx.moveTo(goalLineX - inwardDir * 3.8 * s, goalTop);
    ctx.lineTo(goalLineX - inwardDir * 3.8 * s, goalBottom);
    ctx.stroke();

    ctx.setLineDash(this.emptyDash);
    ctx.lineDashOffset = 0;

    // Gentle sinusoidal energy ribbon weaving along the shield wall
    if (!reduced) {
      const wavePhase = nowMs * 0.007;
      const amp = 3.2 * s;
      const steps = 16;
      ctx.globalAlpha = 0.52 * blinkMult;
      ctx.strokeStyle = ARENA_PALETTE.superKeeperCore;
      ctx.lineWidth = Math.max(1.1, 1.35 * s);
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const frac = i / steps;
        const wy = goalTop + frac * gw;
        const wx = goalLineX + Math.sin(frac * Math.PI * 4 - wavePhase) * amp;
        if (i === 0) ctx.moveTo(wx, wy);
        else ctx.lineTo(wx, wy);
      }
      ctx.stroke();
    }
    ctx.restore();

    // 3. Solid multi-layer energy barrier beam on the exact goal line
    ctx.lineCap = 'butt';
    ctx.globalAlpha = 0.34 * blinkMult;
    ctx.strokeStyle = ARENA_PALETTE.superKeeperPrimary;
    ctx.lineWidth = Math.max(8, 10.5 * s);
    ctx.beginPath();
    ctx.moveTo(goalLineX, goalTop);
    ctx.lineTo(goalLineX, goalBottom);
    ctx.stroke();

    ctx.globalAlpha = 0.88 * blinkMult;
    ctx.strokeStyle = ARENA_PALETTE.superKeeperCyan;
    ctx.lineWidth = Math.max(3.6, 4.6 * s);
    ctx.beginPath();
    ctx.moveTo(goalLineX, goalTop);
    ctx.lineTo(goalLineX, goalBottom);
    ctx.stroke();

    ctx.globalAlpha = 0.96 * blinkMult;
    ctx.strokeStyle = ARENA_PALETTE.superKeeperCore;
    ctx.lineWidth = Math.max(1.5, 1.9 * s);
    ctx.beginPath();
    ctx.moveTo(goalLineX, goalTop);
    ctx.lineTo(goalLineX, goalBottom);
    ctx.stroke();

    // Subtle remaining-time progress bar inlaid subtly along outer edge of goal line
    const timeFrac = clamp(remainingSec / SUPERKEEPER_DURATION_SEC, 0, 1);
    const halfActive = (gw * 0.5) * timeFrac;
    const midY = goalTop + gw * 0.5;
    ctx.globalAlpha = 0.95 * blinkMult;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(1.2, 1.5 * s);
    ctx.beginPath();
    ctx.moveTo(goalLineX, midY - halfActive);
    ctx.lineTo(goalLineX, midY + halfActive);
    ctx.stroke();

    ctx.restore();
  }

  /**
   * Z10.3 Expanding shield deflection ripple & barrier light flare when a ball bounces off SuperKeeper.
   */
  private drawSuperKeeperBlockEffects(
    ctx: CanvasRenderingContext2D,
    m: LayoutMetrics,
    nowMs: number
  ): void {
    const s = m.scale;
    const f = this.field;
    const goalTop = m.pitchOriginY + (f.height - f.goalWidth) * 0.5 * s;
    const gw = f.goalWidth * s;
    const goalBottom = goalTop + gw;

    for (let i = 0; i < this.superKeeperEffects.length; i++) {
      const fx = this.superKeeperEffects[i];
      if (fx.kind !== 'block') continue;
      const progress = clamp((nowMs - fx.createdAt) / 360, 0, 1);
      if (progress >= 1) continue;
      const easeOut = 1 - (1 - progress) * (1 - progress);
      const alpha = 1 - progress;
      if (alpha <= 0.01) continue;

      const sx = this.worldToScreenX(fx.x, m);
      const sy = this.worldToScreenY(fx.y, m);
      const isLeft = fx.team ? fx.team === 'A' : fx.x < f.width * 0.5;
      const goalLineX = isLeft ? m.pitchOriginX : m.pitchOriginX + f.width * s;
      const clampedY = clamp(sy, goalTop, goalBottom);

      ctx.save();

      // 1. Soft radial deflection flash centered at impact point (zero shadowBlur)
      const flashR = lerp(12, 36, easeOut) * s;
      const flashGrad = ctx.createRadialGradient(sx, sy, 0, sx, sy, flashR);
      flashGrad.addColorStop(0, `rgba(236, 254, 255, ${(0.72 * alpha).toFixed(3)})`);
      flashGrad.addColorStop(0.45, `rgba(34, 211, 238, ${(0.38 * alpha).toFixed(3)})`);
      flashGrad.addColorStop(1, 'rgba(16, 185, 129, 0)');
      ctx.fillStyle = flashGrad;
      ctx.beginPath();
      ctx.arc(sx, sy, flashR, 0, Math.PI * 2);
      ctx.fill();

      // 2. Expanding concentric turquoise-emerald deflection rings
      const outerR = lerp(10, 44, easeOut) * s;
      ctx.globalAlpha = alpha * 0.52;
      ctx.strokeStyle = ARENA_PALETTE.superKeeperPrimary;
      ctx.lineWidth = Math.max(2.0, lerp(5.8, 1.4, progress) * s);
      ctx.beginPath();
      ctx.arc(sx, sy, outerR, 0, Math.PI * 2);
      ctx.stroke();

      ctx.globalAlpha = alpha * 0.94;
      ctx.strokeStyle = ARENA_PALETTE.superKeeperCore;
      ctx.lineWidth = Math.max(1.2, lerp(2.8, 0.9, progress) * s);
      ctx.beginPath();
      ctx.arc(sx, sy, outerR * 0.72, 0, Math.PI * 2);
      ctx.stroke();

      // 3. Localized bright vertical energy surge along the goal barrier
      const surgeHalfH = lerp(18, 52, easeOut) * s;
      const y0 = Math.max(goalTop, clampedY - surgeHalfH);
      const y1 = Math.min(goalBottom, clampedY + surgeHalfH);
      if (y1 > y0) {
        ctx.globalAlpha = alpha * 0.85;
        ctx.strokeStyle = ARENA_PALETTE.superKeeperCore;
        ctx.lineWidth = Math.max(2.6, lerp(6.0, 1.8, progress) * s);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(goalLineX, y0);
        ctx.lineTo(goalLineX, y1);
        ctx.stroke();
      }

      ctx.restore();
    }
  }

  /**
   * Z10.3 Compact on-pitch countdown badge ("5 sn", "4 sn"...) inside the protected goal pocket
   * so both teams and spectators immediately see which goal is shielded and for how long.
   */
  private drawSuperKeeperGoalTimerBadge(
    ctx: CanvasRenderingContext2D,
    m: LayoutMetrics,
    team: TeamId,
    remainingSec: number,
    nowMs: number
  ): void {
    const f = this.field;
    const s = m.scale;
    const isLeft = team === 'A';
    const inwardDir = isLeft ? 1 : -1;
    const goalLineX = isLeft ? m.pitchOriginX : m.pitchOriginX + f.width * s;
    const gd = f.goalDepth * s;
    const centerY = m.pitchOriginY + f.height * 0.5 * s;

    const sec = Math.max(1, Math.ceil(remainingSec));
    const isEnding = remainingSec <= SUPERKEEPER_ENDING_WARN_SEC;
    const blinkAlpha = isEnding && !this.reducedMotion
      ? 0.66 + 0.34 * (0.5 + 0.5 * Math.sin(nowMs * 0.024))
      : 1;

    const pillW = Math.max(38, 42 * s);
    const pillH = Math.max(18, 20 * s);
    const pillCx = goalLineX - inwardDir * (gd * 0.5);
    const pillCy = centerY;
    const x0 = pillCx - pillW * 0.5;
    const y0 = pillCy - pillH * 0.5;

    ctx.save();
    ctx.globalAlpha = blinkAlpha;

    drawRoundedRectPath(ctx, x0, y0, pillW, pillH, pillH * 0.5);
    ctx.fillStyle = ARENA_PALETTE.superKeeperBadgeBg;
    ctx.fill();
    ctx.lineWidth = Math.max(1.2, 1.45 * s);
    ctx.strokeStyle = isEnding ? ARENA_PALETTE.superKeeperCore : ARENA_PALETTE.superKeeperBadgeBorder;
    ctx.stroke();

    ctx.font = this.cachedShieldTimerFont;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = isEnding ? '#ffffff' : ARENA_PALETTE.superKeeperBadgeText;
    ctx.fillText(`${sec} sn`, pillCx, pillCy + 0.5);

    ctx.restore();
  }

  private drawBall(
    ctx: CanvasRenderingContext2D,
    m: LayoutMetrics,
    ball: RenderBall,
    nowMs: number
  ): void {
    const sx = this.worldToScreenX(ball.x, m);
    const sy = this.worldToScreenY(ball.y, m);
    const r = PHYSICS.ballRadius * m.scale;

    if (this.ballPatternSprite && this.ballShadingSprite) {
      // Layer A: Classic black-and-white pentagon pattern rotating with ball roll
      if (!this.reducedMotion && Math.abs(this.ballRollAngle) > 1e-4) {
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(this.ballRollAngle);
        ctx.drawImage(
          this.ballPatternSprite.canvas,
          -this.ballPatternSprite.halfSize,
          -this.ballPatternSprite.halfSize,
          this.ballPatternSprite.logicalSize,
          this.ballPatternSprite.logicalSize
        );
        ctx.restore();
      } else {
        ctx.drawImage(
          this.ballPatternSprite.canvas,
          sx - this.ballPatternSprite.halfSize,
          sy - this.ballPatternSprite.halfSize,
          this.ballPatternSprite.logicalSize,
          this.ballPatternSprite.logicalSize
        );
      }

      // Layer B: Non-rotating 3D spherical lighting, highlight, and contour stroke
      ctx.drawImage(
        this.ballShadingSprite.canvas,
        sx - this.ballShadingSprite.halfSize,
        sy - this.ballShadingSprite.halfSize,
        this.ballShadingSprite.logicalSize,
        this.ballShadingSprite.logicalSize
      );
    } else {
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fillStyle = ARENA_PALETTE.ballFill;
      ctx.fill();
    }

    // Subtle warm golden rim highlight while ball is supercharged from a PowerShot rocket kick (zero shadowBlur)
    if (nowMs < this.rocketFlameUntil) {
      const rem = clamp((this.rocketFlameUntil - nowMs) / ROCKET_FLAME_DURATION_MS, 0, 1);
      ctx.save();
      ctx.globalAlpha = 0.18 + rem * 0.62;
      ctx.strokeStyle = ARENA_PALETTE.powerShotBright;
      ctx.lineWidth = Math.max(1.5, 2.0 * m.scale);
      ctx.beginPath();
      ctx.arc(sx, sy, r + 1.5 * m.scale, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawGoalposts(
    ctx: CanvasRenderingContext2D,
    m: LayoutMetrics,
    nowMs: number
  ): void {
    const s = m.scale;
    const f = this.field;
    const goalTop = (f.height - f.goalWidth) * 0.5;
    const goalBottom = goalTop + f.goalWidth;
    const postR = f.postRadius * s;

    const theme = getFieldTheme(this.fieldType);
    ctx.fillStyle = theme.post;
    ctx.strokeStyle = theme.postStroke;
    ctx.lineWidth = 2;

    const drawPost = (wx: number, wy: number) => {
      const sx = this.worldToScreenX(wx, m);
      const sy = this.worldToScreenY(wy, m);
      ctx.beginPath();
      ctx.arc(sx, sy, postR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    };

    drawPost(0, goalTop);
    drawPost(0, goalBottom);
    drawPost(f.width, goalTop);
    drawPost(f.width, goalBottom);

    // Bounce post glow ring
    for (let i = 0; i < this.postFlashes.length; i++) {
      const flash = this.postFlashes[i];
      const progress = clamp((nowMs - flash.createdAt) / 220, 0, 1);
      const alpha = Math.max(0, 1 - progress);
      if (alpha <= 0.01) continue;
      const sx = this.worldToScreenX(flash.x, m);
      const sy = this.worldToScreenY(flash.y, m);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = ARENA_PALETTE.localRing;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(sx, sy, postR + (4 + progress * 10) * s, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawPlayerOverlays(
    ctx: CanvasRenderingContext2D,
    m: LayoutMetrics,
    players: RenderPlayer[]
  ): void {
    const s = m.scale;
    const playerR = PHYSICS.playerRadius * s;
    const dotR = Math.max(2.5, playerR * 0.152);
    const dotGap = dotR * 2.8;

    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.font = this.cachedNameFont;

    for (let idx = 0; idx < players.length; idx++) {
      const p = players[idx];
      const sx = this.worldToScreenX(p.x, m);
      const sy = this.worldToScreenY(p.y, m);
      const isLocal = p.id === this.localPlayerId;

      // Nickname above disc (extra clearance when golden PowerShot arc is active)
      const auraClearance = p.powerShotRemaining > 0 ? Math.max(2.4, playerR * 0.16) : 0;
      const nameY = sy - playerR - Math.max(7.5, playerR * 0.41) - auraClearance;
      ctx.lineWidth = 3;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = ARENA_PALETTE.nameShadow;
      ctx.strokeText(p.nickname, sx, nameY);
      ctx.fillStyle = ARENA_PALETTE.nameText;
      ctx.fillText(p.nickname, sx, nameY);

      // 3 Dash Charge Dots below disc
      const dotsY = sy + playerR + Math.max(8.5, playerR * 0.46) + auraClearance;
      for (let i = 0; i < PHYSICS.dashMaxCharges; i++) {
        const dx = sx + (i - 1) * dotGap;

        if (i < p.dashCharges) {
          ctx.beginPath();
          ctx.arc(dx, dotsY, dotR, 0, Math.PI * 2);
          ctx.fillStyle = isLocal ? ARENA_PALETTE.dashFullLocal : ARENA_PALETTE.dashFullOther;
          ctx.fill();
          ctx.lineWidth = 1.2;
          ctx.strokeStyle = ARENA_PALETTE.dashTrackStroke;
          ctx.stroke();
        } else if (i === p.dashCharges && p.dashCharges < PHYSICS.dashMaxCharges) {
          // Base empty track
          ctx.beginPath();
          ctx.arc(dx, dotsY, dotR, 0, Math.PI * 2);
          ctx.fillStyle = ARENA_PALETTE.dashEmpty;
          ctx.fill();

          // Clockwise recharge wedge starting at 12 o'clock
          const prog = clamp(p.dashRechargeProgress, 0, 1);
          if (prog > 0.01) {
            ctx.beginPath();
            ctx.moveTo(dx, dotsY);
            ctx.arc(
              dx,
              dotsY,
              dotR,
              -Math.PI / 2,
              -Math.PI / 2 + prog * Math.PI * 2
            );
            ctx.closePath();
            ctx.fillStyle = ARENA_PALETTE.dashRecharging;
            ctx.fill();
          }

          ctx.lineWidth = 1.2;
          ctx.strokeStyle = ARENA_PALETTE.dashTrackStroke;
          ctx.beginPath();
          ctx.arc(dx, dotsY, dotR, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.arc(dx, dotsY, dotR, 0, Math.PI * 2);
          ctx.fillStyle = ARENA_PALETTE.dashEmpty;
          ctx.fill();
          ctx.lineWidth = 1.2;
          ctx.strokeStyle = ARENA_PALETTE.dashTrackStroke;
          ctx.stroke();
        }
      }
    }
  }

  /**
   * Z12 In-match character emote bubbles (pre-rendered vector sprites, zero shadowBlur, zero allocations).
   * Positioned at top-right of player and automatically flipped/clamped inside canvas bounds near edges.
   */
  private drawPlayerEmotes(
    ctx: CanvasRenderingContext2D,
    m: LayoutMetrics,
    players: RenderPlayer[],
    nowMs: number
  ): void {
    const s = m.scale;
    const playerR = PHYSICS.playerRadius * s;
    const bubbleR = Math.max(10.5, 13.5 * s);
    const offX = playerR * 0.94 + bubbleR * 0.56;
    const offY = playerR * 0.88 + bubbleR * 0.54;
    const pitchRight = m.pitchOriginX + (this.field.width + this.field.goalDepth) * s;
    const pitchTop = m.pitchOriginY;
    const safeMinX = bubbleR + 8;
    const safeMaxX = m.viewportW - bubbleR - 8;
    const safeMinY = bubbleR + 8;
    const safeMaxY = m.viewportH - bubbleR - 8;
    const reduced = this.reducedMotion;

    for (let i = 0; i < players.length; i++) {
      const p = players[i];
      if (!p.activeEmote || p.emoteRemaining <= 0) continue;

      const sprite =
        p.activeEmote === 'laugh'
          ? this.emoteSpriteLaugh
          : p.activeEmote === 'angry'
            ? this.emoteSpriteAngry
            : this.emoteSpriteSurprised;
      if (!sprite) continue;

      const sx = this.worldToScreenX(p.x, m);
      const sy = this.worldToScreenY(p.y, m);

      const rem = clamp(p.emoteRemaining, 0, EMOTE_DURATION_SEC);
      const elapsed = clamp(EMOTE_DURATION_SEC - rem, 0, EMOTE_DURATION_SEC);

      // Smooth 0.18s entrance & 0.35s fade-out (calm fade without bounce under reducedMotion)
      const tIn = clamp(elapsed / EMOTE_ENTRANCE_SEC, 0, 1);
      const tOut = rem < EMOTE_EXIT_SEC ? clamp(rem / EMOTE_EXIT_SEC, 0, 1) : 1;
      const alpha = Math.min(tIn, tOut);
      if (alpha <= 0.01) continue;

      let animScale = 1;
      let floatY = 0;
      if (!reduced) {
        const easeIn = 1 - (1 - tIn) * (1 - tIn);
        const scaleIn = 0.68 + 0.32 * easeIn + Math.sin(tIn * Math.PI) * 0.11;
        const scaleOut = 0.88 + 0.12 * tOut;
        animScale = scaleIn * scaleOut;
        floatY = Math.sin(nowMs * 0.0062 + i * 1.7) * 1.35 * s;
      }

      // Default top-right placement; flip inward when close to right/top pitch or viewport edges
      let sideX = 1;
      let sideY = -1;
      if (sx + offX + bubbleR > Math.min(safeMaxX, pitchRight)) {
        sideX = -1;
      }
      if (sy - offY - bubbleR < Math.max(safeMinY, pitchTop - m.wallMargin * s * 0.45)) {
        sideY = 1;
      }

      const bx = clamp(sx + sideX * offX, safeMinX, safeMaxX);
      const by = clamp(sy + sideY * offY + floatY, safeMinY, safeMaxY);

      // Compute pointer tail direction from bubble center toward player center
      const dx = sx - bx;
      const dy = sy - by;
      const dist = Math.hypot(dx, dy);

      ctx.save();
      ctx.globalAlpha = alpha;

      if (dist > bubbleR * 0.6) {
        const ux = dx / dist;
        const uy = dy / dist;
        const pxVec = -uy;
        const pyVec = ux;
        const tailBaseR = bubbleR * 0.72 * animScale;
        const tailTipR = (bubbleR + Math.max(4.0, 4.8 * s)) * animScale;
        const tailHalfW = Math.max(3.0, 3.8 * s) * animScale;

        const baseX = bx + ux * tailBaseR;
        const baseY = by + uy * tailBaseR;
        const tipX = bx + ux * tailTipR;
        const tipY = by + uy * tailTipR;

        ctx.beginPath();
        ctx.moveTo(tipX, tipY);
        ctx.lineTo(baseX + pxVec * tailHalfW, baseY + pyVec * tailHalfW);
        ctx.lineTo(baseX - pxVec * tailHalfW, baseY - pyVec * tailHalfW);
        ctx.closePath();
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.lineWidth = Math.max(1.3, 1.65 * s);
        ctx.lineJoin = 'round';
        ctx.strokeStyle = 'rgba(7, 16, 11, 0.90)';
        ctx.stroke();
      }

      const drawSize = sprite.logicalSize * animScale;
      const drawHalf = sprite.halfSize * animScale;
      ctx.drawImage(sprite.canvas, bx - drawHalf, by - drawHalf, drawSize, drawSize);
      ctx.restore();
    }
  }

  private stepGoalConfetti(nowMs: number, dt: number): void {
    if (!this.goalBanner.active || this.reducedMotion || dt <= 0) return;
    const drag = Math.exp(-2.35 * dt);
    for (let i = 0; i < this.goalConfetti.length; i++) {
      const p = this.goalConfetti[i];
      if (!p.active) continue;
      if (nowMs < p.bornAt) continue;
      if (nowMs - p.bornAt >= p.lifeMs) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= drag;
      p.vy *= drag;
      p.rot += p.vRot * dt;
    }
  }

  /**
   * Z12.5 Behind-the-goal stadium LED "GOOOL" celebration board (v0.8.1):
   * - Positioned immediately behind the conceded goal's back net, aligned with the goal opening
   *   between top & bottom ad boards, rotated -90 deg (left) / +90 deg (right) to face the pitch.
   * - Rhythmic scaling pulse (0.90 <-> 1.13) & synchronized LED flashing (~3.7 Hz) over 2300ms.
   * - Clamped safely with max-scale headroom so it never clips viewport or overlaps net/ad boards.
   * - Strictly zero shadowBlur, zero per-frame allocations, calm static fade under reducedMotion.
   */
  private drawGoalBanner(
    ctx: CanvasRenderingContext2D,
    m: LayoutMetrics,
    nowMs: number
  ): void {
    const elapsed = nowMs - this.goalBanner.startedAt;
    if (elapsed < 0 || elapsed >= GOAL_BANNER_DURATION_MS) {
      this.clearGoalBanner();
      return;
    }

    const f = this.field;
    const s = m.scale;
    const px = m.pitchOriginX;
    const py = m.pitchOriginY;
    const pw = f.width * s;
    const ph = f.height * s;
    const gd = f.goalDepth * s;
    const gw = f.goalWidth * s;

    const reduced = this.reducedMotion;
    const maxScale = reduced ? 1 : GOAL_BANNER_MAX_PULSE_SCALE;

    const isLeft = this.goalBanner.side === 'left';
    const outwardDir = isLeft ? -1 : 1;
    const goalBackX = isLeft ? px - gd : px + pw + gd;
    const cy = py + ph * 0.5;

    // Fit cleanly inside goal opening with max-scale clearance so ad boards & viewport edges are never touched
    const adBoardGapPx = gw + (f.postRadius + 8) * 2 * s;
    const maxLenForAdClearance = (adBoardGapPx - Math.max(8, 10 * s)) / maxScale;
    const maxLenForViewport = Math.max(48, (m.viewportH - 16) / maxScale);
    const boardLenPx = Math.max(
      64,
      Math.min(gw * 0.92, gw - Math.max(4, 6 * s), maxLenForAdClearance, maxLenForViewport)
    );

    // Reserve full max-scale thickness so peak pulse never clips viewport or overlaps elastic net bulge
    const spaceToEdge = isLeft ? goalBackX : m.viewportW - goalBackX;
    const viewportPad = Math.max(5, 6 * s);
    const netClearance = (NET_MAX_DISP + 3.5) * s;
    const availScaledThick = spaceToEdge - netClearance - viewportPad;
    const idealThick = clamp(42 * s, 24, 48);

    let boardThickPx: number;
    let rawCx: number;
    if (availScaledThick >= 24) {
      boardThickPx = Math.min(idealThick, availScaledThick / maxScale);
      const scaledHalfThick = boardThickPx * maxScale * 0.5;
      const extraSlack = Math.max(0, availScaledThick - boardThickPx * maxScale);
      const innerEdgeDist = netClearance + Math.min(4 * s, extraSlack * 0.25);
      rawCx = goalBackX + outwardDir * (innerEdgeDist + scaledHalfThick);
    } else {
      boardThickPx = clamp((spaceToEdge - viewportPad * 2) / maxScale, 18, 32);
      const scaledHalfThick = boardThickPx * maxScale * 0.5;
      const fallbackDist = Math.max(3 * s + scaledHalfThick, spaceToEdge - viewportPad - scaledHalfThick);
      rawCx = goalBackX + outwardDir * fallbackDist;
    }

    const scaledHalfThick = boardThickPx * maxScale * 0.5;
    const minCx = viewportPad + scaledHalfThick;
    const maxCx = m.viewportW - viewportPad - scaledHalfThick;
    const cx = minCx <= maxCx ? clamp(rawCx, minCx, maxCx) : m.viewportW * 0.5;

    // Timing curves: pop-in (210ms) -> rhythmic scale pulse & LED flash -> smooth fade-out (420ms)
    const remaining = GOAL_BANNER_DURATION_MS - elapsed;
    const tIn = clamp(elapsed / GOAL_BANNER_POP_IN_MS, 0, 1);
    const tOut = remaining < GOAL_BANNER_FADE_OUT_MS ? clamp(remaining / GOAL_BANNER_FADE_OUT_MS, 0, 1) : 1;
    const alphaIn = clamp(elapsed / 135, 0, 1);
    const alphaOut = tOut * tOut * (3 - 2 * tOut); // smoothstep fade-out
    const masterAlpha = Math.min(alphaIn, alphaOut);
    if (masterAlpha <= 0.008) return;

    let animScale = 1;
    let blinkWave = 0.55;
    let textPulseScale = 1;
    if (!reduced) {
      let scaleBase: number;
      if (elapsed < GOAL_BANNER_POP_IN_MS) {
        const inv = 1 - tIn;
        const easeIn = 1 - inv * inv * inv;
        scaleBase = lerp(0.52, GOAL_BANNER_MAX_PULSE_SCALE, easeIn);
        blinkWave = easeIn;
      } else {
        const pulseElapsedSec = (elapsed - GOAL_BANNER_POP_IN_MS) * 0.001;
        const rawWave = 0.5 + 0.5 * Math.cos(pulseElapsedSec * Math.PI * 2 * GOAL_BANNER_PULSE_HZ);
        scaleBase = lerp(GOAL_BANNER_MIN_PULSE_SCALE, GOAL_BANNER_MAX_PULSE_SCALE, rawWave);
        // Smoothstepped 0..1 LED flash curve: bold bright peaks & clear dim troughs without harsh strobe
        blinkWave = rawWave * rawWave * (3 - 2 * rawWave);
      }
      const scaleOut = lerp(0.92, 1.0, alphaOut);
      animScale = scaleBase * scaleOut;
      textPulseScale = 1 + (blinkWave - 0.5) * 0.06;
    }

    // High-contrast team celebration colors (ensures Beşiktaş dark primary & White light primary both pop)
    const preset = this.goalBanner.team === 'A' ? this.teamAColor : this.teamBColor;
    const isDualColor = Boolean(preset.secondary);
    const accentA = preset.id === 'besiktas' ? '#f8fafc' : preset.primary;
    const accentB = preset.secondary ?? preset.bright;
    const highlightColor = preset.bright;
    const goldColor = ARENA_PALETTE.goalBannerGold;

    const cornerR = Math.max(4.5, Math.min(9 * s, boardThickPx * 0.24));

    // 1) Soft radiating stadium spotlight beams behind the goal (flashing rhythm, skipped under reducedMotion)
    if (!reduced) {
      const beamAlpha = masterAlpha * (0.05 + 0.25 * blinkWave) * clamp(1 - elapsed / 2100, 0.22, 1);
      if (beamAlpha > 0.01) {
        const inwardDir = -outwardDir;
        const beamLen = Math.max(boardLenPx * 0.85, gd + 78 * s);
        const rayCount = 5;
        ctx.save();
        ctx.translate(cx, cy);
        for (let i = 0; i < rayCount; i++) {
          const norm = (i / (rayCount - 1)) * 2 - 1; // -1 .. +1
          const sway = Math.sin(elapsed * 0.0044 + i * 1.15) * 0.09;
          const baseAngle = (inwardDir > 0 ? 0 : Math.PI) + norm * 0.62 + sway;
          const spread = 0.085 + (1 - Math.abs(norm)) * 0.045;
          const tipX = Math.cos(baseAngle) * beamLen;
          const tipY = Math.sin(baseAngle) * beamLen;
          const rayGrad = ctx.createLinearGradient(0, 0, tipX, tipY);
          const rayColor = i % 2 === 0 ? accentB : goldColor;
          rayGrad.addColorStop(0, rayColor);
          rayGrad.addColorStop(0.45, accentA);
          rayGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');

          ctx.globalAlpha = beamAlpha * (i === 2 ? 1.18 : 0.85);
          ctx.fillStyle = rayGrad;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(
            Math.cos(baseAngle - spread) * beamLen,
            Math.sin(baseAngle - spread) * beamLen
          );
          ctx.lineTo(
            Math.cos(baseAngle + spread) * beamLen,
            Math.sin(baseAngle + spread) * beamLen
          );
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }
    }

    // 2) Behind-the-goal Stadium LED "GOOOL" Board (oriented -90 deg left / +90 deg right facing pitch)
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(isLeft ? -Math.PI * 0.5 : Math.PI * 0.5);
    ctx.scale(animScale, animScale);
    ctx.globalAlpha = masterAlpha;

    const x0 = -boardLenPx * 0.5;
    const y0 = -boardThickPx * 0.5;

    // Multi-ring flashing LED bloom halo (strictly zero shadowBlur)
    const outerHaloPad = Math.max(4, (4.2 + blinkWave * 5.2) * s);
    ctx.save();
    ctx.globalAlpha = masterAlpha * (reduced ? 0.16 : 0.05 + blinkWave * 0.27);
    drawRoundedRectPath(
      ctx,
      x0 - outerHaloPad,
      y0 - outerHaloPad,
      boardLenPx + outerHaloPad * 2,
      boardThickPx + outerHaloPad * 2,
      cornerR + outerHaloPad * 0.75
    );
    ctx.fillStyle = accentA;
    ctx.fill();

    const innerHaloPad = Math.max(2, (2.2 + blinkWave * 2.4) * s);
    ctx.globalAlpha = masterAlpha * (reduced ? 0.24 : 0.08 + blinkWave * 0.36);
    drawRoundedRectPath(
      ctx,
      x0 - innerHaloPad,
      y0 - innerHaloPad,
      boardLenPx + innerHaloPad * 2,
      boardThickPx + innerHaloPad * 2,
      cornerR + innerHaloPad * 0.7
    );
    ctx.fillStyle = accentB;
    ctx.fill();

    // Stadium peak LED flash aura burst (white-gold flare at blink crest)
    if (!reduced && blinkWave > 0.45) {
      const flashStrength = (blinkWave - 0.45) / 0.55;
      const flashPad = Math.max(1.5, (1.4 + flashStrength * 1.8) * s);
      ctx.globalAlpha = masterAlpha * flashStrength * 0.36;
      drawRoundedRectPath(
        ctx,
        x0 - flashPad,
        y0 - flashPad,
        boardLenPx + flashPad * 2,
        boardThickPx + flashPad * 2,
        cornerR + flashPad * 0.7
      );
      ctx.fillStyle = isDualColor ? goldColor : '#ffffff';
      ctx.fill();
    }
    ctx.restore();

    // Dark obsidian stadium LED housing base (guarantees crisp contrast on classic/futsal/ice & all 15 presets)
    drawRoundedRectPath(ctx, x0, y0, boardLenPx, boardThickPx, cornerR);
    const panelGrad = ctx.createLinearGradient(0, y0, 0, y0 + boardThickPx);
    panelGrad.addColorStop(0, ARENA_PALETTE.goalBannerBgTop);
    panelGrad.addColorStop(1, ARENA_PALETTE.goalBannerBgBottom);
    ctx.fillStyle = panelGrad;
    ctx.fill();

    // Clip inner LED screen details (blinking team wash, LED flash burst, dual-color trim, GOOOL text & shimmer)
    ctx.save();
    drawRoundedRectPath(ctx, x0, y0, boardLenPx, boardThickPx, cornerR);
    ctx.clip();

    // Team-tinted backlit stadium wash pulsing inside LED screen
    const washGrad = ctx.createLinearGradient(x0, 0, x0 + boardLenPx, 0);
    washGrad.addColorStop(0, accentA);
    washGrad.addColorStop(0.5, isDualColor ? accentB : highlightColor);
    washGrad.addColorStop(1, isDualColor ? accentB : accentA);
    ctx.globalAlpha = masterAlpha * (reduced ? 0.22 : 0.08 + blinkWave * 0.36);
    ctx.fillStyle = washGrad;
    ctx.fillRect(x0, y0, boardLenPx, boardThickPx);

    // Peak luminous LED flash wash across panel interior
    if (!reduced && blinkWave > 0.25) {
      const flashGrad = ctx.createLinearGradient(x0, 0, x0 + boardLenPx, 0);
      flashGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
      flashGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.92)');
      flashGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.globalAlpha = masterAlpha * blinkWave * blinkWave * 0.28;
      ctx.fillStyle = flashGrad;
      ctx.fillRect(x0, y0, boardLenPx, boardThickPx);
    }

    // Top & bottom stadium LED accent strips (flashes vividly, keeps both club colors clear on GS/FB/BJK)
    const stripH = Math.max(2.2, 3.0 * s);
    ctx.globalAlpha = masterAlpha * (reduced ? 0.92 : 0.44 + blinkWave * 0.56);
    ctx.fillStyle = preset.id === 'besiktas' ? '#e2e8f0' : preset.primary;
    ctx.fillRect(x0, y0, boardLenPx, stripH);
    ctx.fillStyle = isDualColor ? accentB : goldColor;
    ctx.fillRect(x0, y0 + boardThickPx - stripH, boardLenPx, stripH);

    // Subtle LED scanline sheen along upper edge (brightens on LED flash peak)
    ctx.globalAlpha = masterAlpha * (reduced ? 0.22 : 0.10 + blinkWave * 0.42);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x0, y0 + stripH, boardLenPx, Math.max(1, 1.3 * s));

    // Bold athletic "GOOOL" typography with synchronized pulse & blink luminance
    const padX = Math.max(7, 9 * s);
    const maxTextW = Math.max(24, (boardLenPx - padX * 2) * 0.94);
    const targetFontPx = Math.max(
      11,
      Math.round(Math.min(boardThickPx * 0.65, maxTextW / 3.45))
    );
    if (targetFontPx !== this.cachedGoalBannerFontPx) {
      this.cachedGoalBannerFontPx = targetFontPx;
      this.cachedGoalBannerFont = `800 ${targetFontPx}px "Space Grotesk", Inter, system-ui, sans-serif`;
    }

    ctx.save();
    if (textPulseScale !== 1) {
      ctx.scale(textPulseScale, textPulseScale);
    }

    ctx.font = this.cachedGoalBannerFont;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';

    // Crisp drop offset + dark outer contour for rock-solid legibility at both bright peak and dim trough
    const textY = 0.5;
    ctx.globalAlpha = masterAlpha * (reduced ? 1 : 0.74 + blinkWave * 0.26);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.74)';
    ctx.fillText('GOOOL', 0, textY + Math.max(1.2, 1.6 * s), maxTextW);

    ctx.lineWidth = Math.max(2.6, targetFontPx * 0.15);
    ctx.strokeStyle = ARENA_PALETTE.goalBannerTextStroke;
    ctx.strokeText('GOOOL', 0, textY, maxTextW);

    // Luminous white -> bright -> gold/accent athletic letter gradient (blinks noticeably dim <-> bright)
    const textGrad = ctx.createLinearGradient(0, -targetFontPx * 0.52, 0, targetFontPx * 0.52);
    textGrad.addColorStop(0, '#ffffff');
    textGrad.addColorStop(0.48, highlightColor);
    textGrad.addColorStop(1, isDualColor ? accentB : goldColor);
    ctx.globalAlpha = masterAlpha * (reduced ? 1 : 0.56 + blinkWave * 0.44);
    ctx.fillStyle = textGrad;
    ctx.fillText('GOOOL', 0, textY, maxTextW);

    // Peak hot white LED letter flash burst
    if (!reduced && blinkWave > 0.4) {
      const peakLetterFlash = (blinkWave - 0.4) / 0.6;
      ctx.globalAlpha = masterAlpha * peakLetterFlash * peakLetterFlash * 0.58;
      ctx.fillStyle = '#ffffff';
      ctx.fillText('GOOOL', 0, textY, maxTextW);
    }
    ctx.restore();

    // Flowing light / shimmer wave sweeping across the "GOOOL" letters (skipped under reducedMotion)
    if (!reduced) {
      const cyclePos = (elapsed * 0.00125) % 1; // ~2.8 smooth passes over 2300ms
      const sweepSpan = boardLenPx + boardThickPx * 1.6;
      const sweepX = x0 - boardThickPx * 0.8 + cyclePos * sweepSpan;
      const bandW = Math.max(18, boardLenPx * 0.24);
      const skew = boardThickPx * 0.42;

      // Translucent diagonal LED panel sheen
      const sheenGrad = ctx.createLinearGradient(sweepX - bandW, 0, sweepX + bandW, 0);
      sheenGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
      sheenGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.32)');
      sheenGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.globalAlpha = masterAlpha;
      ctx.fillStyle = sheenGrad;
      ctx.beginPath();
      ctx.moveTo(sweepX - bandW + skew, y0);
      ctx.lineTo(sweepX + bandW + skew, y0);
      ctx.lineTo(sweepX + bandW - skew, y0 + boardThickPx);
      ctx.lineTo(sweepX - bandW - skew, y0 + boardThickPx);
      ctx.closePath();
      ctx.fill();

      // Bright clipped gleam directly over the "GOOOL" letterforms
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(sweepX - bandW * 0.65 + skew, y0);
      ctx.lineTo(sweepX + bandW * 0.65 + skew, y0);
      ctx.lineTo(sweepX + bandW * 0.65 - skew, y0 + boardThickPx);
      ctx.lineTo(sweepX - bandW * 0.65 - skew, y0 + boardThickPx);
      ctx.closePath();
      ctx.clip();
      if (textPulseScale !== 1) {
        ctx.scale(textPulseScale, textPulseScale);
      }
      ctx.globalAlpha = masterAlpha * 0.78;
      ctx.fillStyle = '#ffffff';
      ctx.fillText('GOOOL', 0, textY, maxTextW);
      ctx.restore();
    }

    ctx.restore(); // end LED inner clip

    // Outer dark separation rim + flashing luminous LED frame border
    drawRoundedRectPath(ctx, x0, y0, boardLenPx, boardThickPx, cornerR);
    ctx.globalAlpha = masterAlpha;
    ctx.lineWidth = Math.max(2.2, 2.8 * s);
    ctx.strokeStyle = ARENA_PALETTE.goalBannerOuterStroke;
    ctx.stroke();

    const borderGrad = ctx.createLinearGradient(x0, y0, x0 + boardLenPx, y0 + boardThickPx);
    borderGrad.addColorStop(0, accentB);
    borderGrad.addColorStop(0.5, '#ffffff');
    borderGrad.addColorStop(1, isDualColor ? accentA : goldColor);
    ctx.globalAlpha = masterAlpha * (reduced ? 0.92 : 0.36 + blinkWave * 0.64);
    ctx.lineWidth = Math.max(1.35, (1.5 + blinkWave * 0.65) * s);
    ctx.strokeStyle = borderGrad;
    ctx.stroke();

    // Crisp hot white/gold peak LED frame flash
    if (!reduced && blinkWave > 0.5) {
      const rimFlash = (blinkWave - 0.5) / 0.5;
      ctx.globalAlpha = masterAlpha * rimFlash * 0.72;
      ctx.lineWidth = Math.max(1.1, 1.35 * s);
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
    }

    ctx.restore(); // end rotated LED board

    // 3) Pooled team-color & gold confetti / spark burst (zero GC, skipped under reducedMotion)
    if (!reduced) {
      let drewConfetti = false;
      for (let i = 0; i < this.goalConfetti.length; i++) {
        const p = this.goalConfetti[i];
        if (!p.active || nowMs < p.bornAt) continue;
        const ageFrac = clamp((nowMs - p.bornAt) / p.lifeMs, 0, 1);
        const pAlpha = (1 - ageFrac * ageFrac) * masterAlpha;
        if (pAlpha <= 0.015) continue;

        if (!drewConfetti) {
          ctx.save();
          drewConfetti = true;
        }

        const sx = this.worldToScreenX(p.x, m);
        const sy = this.worldToScreenY(p.y, m);
        const color =
          p.colorSlot === 0
            ? accentA
            : p.colorSlot === 1
              ? accentB
              : p.colorSlot === 2
                ? goldColor
                : '#ffffff';

        if (p.shape === 0) {
          // Luminous spark dot with soft outer ring
          const rad = Math.max(1.2, p.sizeW * (1 - ageFrac * 0.4) * s);
          ctx.globalAlpha = pAlpha * 0.34;
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(sx, sy, rad * 2.0, 0, Math.PI * 2);
          ctx.fill();

          ctx.globalAlpha = pAlpha * 0.96;
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(sx, sy, rad * 0.85, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Fluttering 3D-tumbling confetti ribbon
          const rw = Math.max(2.6, p.sizeW * s);
          const tumble = Math.max(0.28, Math.abs(Math.cos(p.rot * 1.45)));
          const rh = Math.max(1.2, p.sizeH * s * tumble);
          ctx.save();
          ctx.translate(sx, sy);
          ctx.rotate(p.rot);
          ctx.globalAlpha = pAlpha * 0.94;
          ctx.fillStyle = color;
          ctx.fillRect(-rw * 0.5, -rh * 0.5, rw, rh);
          ctx.restore();
        }
      }
      if (drewConfetti) {
        ctx.restore();
      }
    }
  }
}
