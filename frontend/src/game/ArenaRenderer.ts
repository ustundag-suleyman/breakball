import {
  PHYSICS,
  SNAPSHOT_RATE,
  type FieldConfig,
  type MatchSnapshot,
  type PlayerPhysicsState,
  type TeamId,
} from '@breakball/shared';
import { ARENA_PALETTE } from './arenaPalette.ts';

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
}

interface GoalFlash {
  team: TeamId;
  createdAt: number;
}

interface RenderPlayer {
  id: string;
  nickname: string;
  team: TeamId;
  x: number;
  y: number;
  facingX: number;
  facingY: number;
  kickActive: boolean;
  dashCharges: number;
  dashRechargeProgress: number;
  isDashing: boolean;
}

interface RenderBall {
  x: number;
  y: number;
  vx: number;
  vy: number;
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

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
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

function drawGoalPocketPath(
  ctx: CanvasRenderingContext2D,
  side: 'left' | 'right',
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w, h / 2);
  ctx.beginPath();
  if (side === 'left') {
    ctx.moveTo(x + w, y);
    ctx.lineTo(x + radius, y);
    ctx.quadraticCurveTo(x, y, x, y + radius);
    ctx.lineTo(x, y + h - radius);
    ctx.quadraticCurveTo(x, y + h, x + radius, y + h);
    ctx.lineTo(x + w, y + h);
  } else {
    ctx.moveTo(x, y);
    ctx.lineTo(x + w - radius, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
    ctx.lineTo(x + w, y + h - radius);
    ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
    ctx.lineTo(x, y + h);
  }
  ctx.closePath();
}

/**
 * High-performance 60 FPS HTML5 2D Arena Renderer with static offscreen pitch caching,
 * snapshot interpolation, and visual effects per design/HANDOFF_FRONTEND.md.
 */
export class ArenaRenderer {
  private field: FieldConfig;
  private localPlayerId: string | null;
  private reducedMotion: boolean;

  private metrics: LayoutMetrics | null = null;
  private pitchCacheCanvas: HTMLCanvasElement | null = null;
  private pitchCacheKey = '';

  private prevSnapshot: MatchSnapshot | null = null;
  private currSnapshot: MatchSnapshot | null = null;
  private currSnapshotTime = 0;
  private smoothedSnapshotIntervalMs = Math.max(
    MIN_SNAPSHOT_INTERVAL_MS,
    Math.min(MAX_SNAPSHOT_INTERVAL_MS, EXPECTED_SNAPSHOT_INTERVAL_MS)
  );

  private dashGhosts: DashGhost[] = [];
  private kickShockwaves: KickShockwave[] = [];
  private postFlashes: PostFlash[] = [];
  private ballTrail: BallTrailPoint[] = [];
  private goalFlash: GoalFlash | null = null;
  private lastDashGhostTime = new Map<string, number>();
  private lastBallTrailTime = 0;

  constructor(field: FieldConfig, localPlayerId: string | null, reducedMotion = false) {
    this.field = field;
    this.localPlayerId = localPlayerId;
    this.reducedMotion = reducedMotion;
  }

  public setField(field: FieldConfig): void {
    if (
      this.field.format !== field.format ||
      this.field.width !== field.width ||
      this.field.height !== field.height
    ) {
      this.field = field;
      this.pitchCacheKey = '';
    }
  }

  public setLocalPlayerId(id: string | null): void {
    this.localPlayerId = id;
  }

  public setReducedMotion(reduced: boolean): void {
    this.reducedMotion = reduced;
  }

  public pushSnapshot(snapshot: MatchSnapshot, nowMs = performance.now()): void {
    const prev = this.currSnapshot;
    let isReset = false;

    // Detect kickoff/goal reset teleport to clear visual trails cleanly
    if (prev) {
      const ballJump = Math.hypot(snapshot.ball.x - prev.ball.x, snapshot.ball.y - prev.ball.y);
      if (ballJump > TELEPORT_THRESHOLD || (snapshot.phase !== prev.phase && snapshot.phase === 'countdown')) {
        isReset = true;
        this.ballTrail = [];
        this.dashGhosts = [];
        this.prevSnapshot = snapshot;
      } else {
        this.prevSnapshot = prev;
        const measuredDelta = nowMs - this.currSnapshotTime;
        if (measuredDelta > 0) {
          const clampedDelta = Math.max(
            MIN_SNAPSHOT_INTERVAL_MS,
            Math.min(MAX_SNAPSHOT_INTERVAL_MS, measuredDelta)
          );
          this.smoothedSnapshotIntervalMs = Math.max(
            MIN_SNAPSHOT_INTERVAL_MS,
            Math.min(
              MAX_SNAPSHOT_INTERVAL_MS,
              this.smoothedSnapshotIntervalMs * 0.8 + clampedDelta * 0.2
            )
          );
        }
      }
    } else {
      isReset = true;
      this.prevSnapshot = snapshot;
    }

    if (isReset) {
      this.smoothedSnapshotIntervalMs = Math.max(
        MIN_SNAPSHOT_INTERVAL_MS,
        Math.min(MAX_SNAPSHOT_INTERVAL_MS, EXPECTED_SNAPSHOT_INTERVAL_MS)
      );
    }

    this.currSnapshot = snapshot;
    this.currSnapshotTime = nowMs;

    // Spawn transient visual effects from snapshot state & sound events
    for (const p of snapshot.players) {
      if (p.kickTriggered) {
        this.kickShockwaves.push({ x: p.x, y: p.y, createdAt: nowMs });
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

    if (snapshot.events && snapshot.events.length > 0) {
      for (const evt of snapshot.events) {
        if (evt.type === 'bounce_post' && evt.x !== undefined && evt.y !== undefined) {
          this.postFlashes.push({ x: evt.x, y: evt.y, createdAt: nowMs });
        } else if (evt.type === 'goal' && evt.team) {
          this.goalFlash = { team: evt.team, createdAt: nowMs };
        }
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

    this.rebuildStaticCacheIfNeeded();
  }

  public render(ctx: CanvasRenderingContext2D, nowMs = performance.now()): void {
    if (!this.metrics) return;
    this.rebuildStaticCacheIfNeeded();

    const m = this.metrics;
    ctx.setTransform(m.dpr, 0, 0, m.dpr, 0, 0);

    // Z0 - Z5: Blit cached static stadium & pitch
    if (this.pitchCacheCanvas) {
      ctx.drawImage(this.pitchCacheCanvas, 0, 0, m.viewportW, m.viewportH);
    } else {
      ctx.fillStyle = ARENA_PALETTE.voidBg;
      ctx.fillRect(0, 0, m.viewportW, m.viewportH);
    }

    // Optional goal edge floodlight flash
    if (this.goalFlash && !this.reducedMotion) {
      const age = nowMs - this.goalFlash.createdAt;
      if (age < 700) {
        const alpha = (1 - age / 700) * 0.28;
        const glowColor =
          this.goalFlash.team === 'A'
            ? `rgba(167, 139, 250, ${alpha.toFixed(3)})`
            : `rgba(251, 146, 60, ${alpha.toFixed(3)})`;
        const grad = ctx.createRadialGradient(
          m.viewportW / 2,
          m.viewportH / 2,
          Math.min(m.viewportW, m.viewportH) * 0.2,
          m.viewportW / 2,
          m.viewportH / 2,
          Math.max(m.viewportW, m.viewportH) * 0.7
        );
        grad.addColorStop(0, 'rgba(0,0,0,0)');
        grad.addColorStop(1, glowColor);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, m.viewportW, m.viewportH);
      } else {
        this.goalFlash = null;
      }
    }

    const snap = this.currSnapshot;
    if (!snap) {
      this.drawGoalposts(ctx, m, nowMs);
      return;
    }

    const { ball, players } = this.computeInterpolatedState(nowMs);

    // Update ball trail when moving fast
    const ballSpeed = Math.hypot(ball.vx, ball.vy);
    if (ballSpeed > 360 && nowMs - this.lastBallTrailTime >= 16) {
      this.ballTrail.push({ x: ball.x, y: ball.y, createdAt: nowMs });
      if (this.ballTrail.length > 5) {
        this.ballTrail.shift();
      }
      this.lastBallTrailTime = nowMs;
    }
    this.ballTrail = this.ballTrail.filter((pt) => nowMs - pt.createdAt < 130);
    this.dashGhosts = this.dashGhosts.filter((g) => nowMs - g.createdAt < 180);
    this.kickShockwaves = this.kickShockwaves.filter((s) => nowMs - s.createdAt < 180);
    this.postFlashes = this.postFlashes.filter((f) => nowMs - f.createdAt < 220);

    // Z6: Ground Effects (dash ghosts, kick shockwaves, ball trail)
    this.drawGroundEffects(ctx, m, nowMs);

    // Z7: Ground Shadows
    this.drawShadows(ctx, m, players, ball);

    // Z8: Active Kick Rings
    this.drawKickRings(ctx, m, players);

    // Z9: Player Discs
    this.drawPlayers(ctx, m, players);

    // Z10: Ball & Goalposts
    this.drawBall(ctx, m, ball);
    this.drawGoalposts(ctx, m, nowMs);

    // Z11: Player Names & 3-Dot Dash Charge Indicators
    this.drawPlayerOverlays(ctx, m, players);
  }

  private worldToScreenX(x: number, m: LayoutMetrics): number {
    return m.pitchOriginX + x * m.scale;
  }

  private worldToScreenY(y: number, m: LayoutMetrics): number {
    return m.pitchOriginY + y * m.scale;
  }

  private computeInterpolatedState(nowMs: number): {
    ball: RenderBall;
    players: RenderPlayer[];
  } {
    const curr = this.currSnapshot!;
    const prev = this.prevSnapshot;

    if (!prev || prev === curr) {
      return {
        ball: { x: curr.ball.x, y: curr.ball.y, vx: curr.ball.vx, vy: curr.ball.vy },
        players: curr.players.map((p) => this.toRenderPlayer(p, p.x, p.y)),
      };
    }

    const interval = Math.max(
      MIN_SNAPSHOT_INTERVAL_MS,
      Math.min(
        MAX_SNAPSHOT_INTERVAL_MS,
        this.smoothedSnapshotIntervalMs || EXPECTED_SNAPSHOT_INTERVAL_MS
      )
    );
    const elapsed = Math.max(0, nowMs - this.currSnapshotTime);
    const alpha = Math.max(0, Math.min(1, elapsed / interval));

    const canExtrapolate =
      elapsed > interval &&
      (curr.phase === 'playing' || curr.phase === 'overtime' || curr.phase === 'goal_scored');
    const extraSec = canExtrapolate
      ? Math.min(MAX_EXTRAPOLATION_MS, elapsed - interval) / 1000
      : 0;

    const ballDist = Math.hypot(curr.ball.x - prev.ball.x, curr.ball.y - prev.ball.y);
    let ballX: number;
    let ballY: number;
    if (ballDist > TELEPORT_THRESHOLD) {
      ballX = curr.ball.x;
      ballY = curr.ball.y;
    } else if (extraSec > 0) {
      const extrapolated = this.extrapolatePosition(
        curr.ball.x,
        curr.ball.y,
        curr.ball.vx,
        curr.ball.vy,
        extraSec,
        PHYSICS.ballRadius
      );
      ballX = extrapolated.x;
      ballY = extrapolated.y;
    } else {
      ballX = lerp(prev.ball.x, curr.ball.x, alpha);
      ballY = lerp(prev.ball.y, curr.ball.y, alpha);
    }

    const prevMap = new Map<string, PlayerPhysicsState>();
    for (const p of prev.players) {
      prevMap.set(p.id, p);
    }

    const players: RenderPlayer[] = curr.players.map((cp) => {
      const pp = prevMap.get(cp.id);
      if (!pp) {
        return this.toRenderPlayer(cp, cp.x, cp.y);
      }
      const dist = Math.hypot(cp.x - pp.x, cp.y - pp.y);
      if (dist > TELEPORT_THRESHOLD) {
        return this.toRenderPlayer(cp, cp.x, cp.y);
      }
      if (extraSec > 0) {
        const extrapolated = this.extrapolatePosition(
          cp.x,
          cp.y,
          cp.vx,
          cp.vy,
          extraSec,
          PHYSICS.playerRadius
        );
        return this.toRenderPlayer(cp, extrapolated.x, extrapolated.y);
      }
      return this.toRenderPlayer(cp, lerp(pp.x, cp.x, alpha), lerp(pp.y, cp.y, alpha));
    });

    return {
      ball: { x: ballX, y: ballY, vx: curr.ball.vx, vy: curr.ball.vy },
      players,
    };
  }

  private extrapolatePosition(
    baseX: number,
    baseY: number,
    vx: number,
    vy: number,
    extraSec: number,
    radius: number
  ): { x: number; y: number } {
    if (extraSec <= 0 || (vx === 0 && vy === 0)) {
      return { x: baseX, y: baseY };
    }

    let dx = vx * extraSec;
    let dy = vy * extraSec;
    const stepDist = Math.hypot(dx, dy);
    if (stepDist > TELEPORT_THRESHOLD) {
      const ratio = TELEPORT_THRESHOLD / stepDist;
      dx *= ratio;
      dy *= ratio;
    }

    return this.clampToFieldBounds(baseX + dx, baseY + dy, radius);
  }

  private clampToFieldBounds(
    x: number,
    y: number,
    radius: number
  ): { x: number; y: number } {
    const { width, height, goalWidth, goalDepth, cornerRadius } = this.field;
    const goalTop = (height - goalWidth) / 2;
    const goalBottom = (height + goalWidth) / 2;

    let cx = x;
    let cy = y;

    if (cx < 0 || cx > width) {
      cx = Math.max(-goalDepth + radius, Math.min(width + goalDepth - radius, cx));
      cy = Math.max(goalTop + radius, Math.min(goalBottom - radius, cy));
      return { x: cx, y: cy };
    }

    cy = Math.max(radius, Math.min(height - radius, cy));
    const inGoalOpening = cy >= goalTop && cy <= goalBottom;
    if (!inGoalOpening) {
      cx = Math.max(radius, Math.min(width - radius, cx));
    }

    const maxCornerDist = cornerRadius - radius;
    if (maxCornerDist > 0) {
      let cornerCx: number | null = null;
      let cornerCy: number | null = null;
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

      if (cornerCx !== null && cornerCy !== null) {
        const cdx = cx - cornerCx;
        const cdy = cy - cornerCy;
        const cdist = Math.hypot(cdx, cdy);
        if (cdist > maxCornerDist && cdist > 1e-6) {
          cx = cornerCx + (cdx / cdist) * maxCornerDist;
          cy = cornerCy + (cdy / cdist) * maxCornerDist;
        }
      }
    }

    return { x: cx, y: cy };
  }

  private toRenderPlayer(p: PlayerPhysicsState, x: number, y: number): RenderPlayer {
    return {
      id: p.id,
      nickname: p.nickname,
      team: p.team,
      x,
      y,
      facingX: p.facingX,
      facingY: p.facingY,
      kickActive: p.kickActive,
      dashCharges: p.dashCharges,
      dashRechargeProgress: p.dashRechargeProgress,
      isDashing: p.isDashing,
    };
  }

  private rebuildStaticCacheIfNeeded(): void {
    const m = this.metrics;
    if (!m || typeof document === 'undefined') return;

    const key = `${m.viewportW}x${m.viewportH}@${m.dpr}:${this.field.format}:${this.field.width}x${this.field.height}`;
    if (key === this.pitchCacheKey && this.pitchCacheCanvas) {
      return;
    }

    const offscreen = this.pitchCacheCanvas ?? document.createElement('canvas');
    offscreen.width = Math.floor(m.viewportW * m.dpr);
    offscreen.height = Math.floor(m.viewportH * m.dpr);
    const ctx = offscreen.getContext('2d');
    if (!ctx) return;

    ctx.setTransform(m.dpr, 0, 0, m.dpr, 0, 0);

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

    // Z0: Stadium void + radial vignette
    ctx.fillStyle = ARENA_PALETTE.voidBg;
    ctx.fillRect(0, 0, m.viewportW, m.viewportH);

    const vig = ctx.createRadialGradient(
      m.viewportW / 2,
      m.viewportH / 2,
      Math.min(pw, ph) * 0.25,
      m.viewportW / 2,
      m.viewportH / 2,
      Math.max(m.viewportW, m.viewportH) * 0.78
    );
    vig.addColorStop(0, 'rgba(26, 46, 42, 0.22)');
    vig.addColorStop(1, 'rgba(4, 8, 7, 0.58)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, m.viewportW, m.viewportH);

    // Z1: Outer safety wall around pitch + goals
    const wallX = px - gd - wallPad;
    const wallY = py - wallPad;
    const wallW = pw + gd * 2 + wallPad * 2;
    const wallH = ph + wallPad * 2;
    drawRoundedRectPath(ctx, wallX, wallY, wallW, wallH, 18 * s);
    ctx.fillStyle = ARENA_PALETTE.wallBg;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = ARENA_PALETTE.wallBorder;
    ctx.stroke();

    // Z2: Turf + 10 alternating vertical stripes clipped by rounded pitch corners
    ctx.save();
    drawRoundedRectPath(ctx, px, py, pw, ph, f.cornerRadius * s);
    ctx.clip();

    const stripes = 10;
    const stripeW = pw / stripes;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? ARENA_PALETTE.turfA : ARENA_PALETTE.turfB;
      ctx.fillRect(px + i * stripeW, py, stripeW + 0.5, ph);
    }

    // Z3: 4 corner floodlights
    const floodR = pw * 0.42;
    const corners: Array<[number, number]> = [
      [px, py],
      [px + pw, py],
      [px, py + ph],
      [px + pw, py + ph],
    ];
    for (const [cx, cy] of corners) {
      const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, floodR);
      grad.addColorStop(0, ARENA_PALETTE.floodlightCenter);
      grad.addColorStop(1, ARENA_PALETTE.floodlightEdge);
      ctx.fillStyle = grad;
      ctx.fillRect(px, py, pw, ph);
    }

    // Z4: Pitch lines inside clipped turf
    const lineW = Math.max(1.5, 2 * s);
    ctx.strokeStyle = ARENA_PALETTE.line;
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
    ctx.fillStyle = ARENA_PALETTE.lineStrong;
    ctx.beginPath();
    ctx.arc(px + pw / 2, py + ph / 2, Math.max(3, 4 * s), 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    // Z5: Rounded Goals (Left = Team A, Right = Team B)
    this.drawGoalPocket(ctx, 'left', px - gd, goalY, gd, gw, s, ARENA_PALETTE.teamA);
    this.drawGoalPocket(ctx, 'right', px + pw, goalY, gd, gw, s, ARENA_PALETTE.teamB);

    // Outer pitch boundary stroke (skipping goal openings cleanly)
    const cr = f.cornerRadius * s;
    ctx.strokeStyle = ARENA_PALETTE.line;
    ctx.lineWidth = Math.max(1.5, 2 * s);
    ctx.beginPath();
    // Top-left from goal top up around top wall to right goal top
    ctx.moveTo(px, goalY);
    ctx.lineTo(px, py + cr);
    ctx.quadraticCurveTo(px, py, px + cr, py);
    ctx.lineTo(px + pw - cr, py);
    ctx.quadraticCurveTo(px + pw, py, px + pw, py + cr);
    ctx.lineTo(px + pw, goalY);

    // Bottom segment from right goal bottom around bottom wall to left goal bottom
    ctx.moveTo(px + pw, goalY + gw);
    ctx.lineTo(px + pw, py + ph - cr);
    ctx.quadraticCurveTo(px + pw, py + ph, px + pw - cr, py + ph);
    ctx.lineTo(px + cr, py + ph);
    ctx.quadraticCurveTo(px, py + ph, px, py + ph - cr);
    ctx.lineTo(px, goalY + gw);
    ctx.stroke();

    // Crisp goal lines
    ctx.strokeStyle = ARENA_PALETTE.lineStrong;
    ctx.lineWidth = Math.max(1.5, 2 * s);
    ctx.beginPath();
    ctx.moveTo(px, goalY);
    ctx.lineTo(px, goalY + gw);
    ctx.moveTo(px + pw, goalY);
    ctx.lineTo(px + pw, goalY + gw);
    ctx.stroke();

    this.pitchCacheCanvas = offscreen;
    this.pitchCacheKey = key;
  }

  private drawGoalPocket(
    ctx: CanvasRenderingContext2D,
    side: 'left' | 'right',
    x: number,
    y: number,
    w: number,
    h: number,
    scale: number,
    palette: { fill: string; goalBg: string; goalNet: string }
  ): void {
    const cornerR = w * 0.45;
    ctx.save();
    drawGoalPocketPath(ctx, side, x, y, w, h, cornerR);
    ctx.fillStyle = palette.goalBg;
    ctx.fill();
    ctx.clip();

    // Net grid
    const step = Math.max(6, 10 * scale);
    ctx.strokeStyle = palette.goalNet;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let gx = x; gx <= x + w; gx += step) {
      ctx.moveTo(gx, y);
      ctx.lineTo(gx, y + h);
    }
    for (let gy = y; gy <= y + h; gy += step) {
      ctx.moveTo(x, gy);
      ctx.lineTo(x + w, gy);
    }
    ctx.stroke();
    ctx.restore();

    // Outer goal frame
    drawGoalPocketPath(ctx, side, x, y, w, h, cornerR);
    ctx.strokeStyle = palette.fill;
    ctx.lineWidth = Math.max(2, 2.5 * scale);
    ctx.stroke();
  }

  private drawGroundEffects(
    ctx: CanvasRenderingContext2D,
    m: LayoutMetrics,
    nowMs: number
  ): void {
    const s = m.scale;

    // Dash afterimage ghosts
    const playerR = PHYSICS.playerRadius * s;
    for (const ghost of this.dashGhosts) {
      const progress = (nowMs - ghost.createdAt) / 180;
      const alpha = Math.max(0, (1 - progress) * 0.28);
      const sx = this.worldToScreenX(ghost.x, m);
      const sy = this.worldToScreenY(ghost.y, m);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = ghost.team === 'A' ? ARENA_PALETTE.teamA.fill : ARENA_PALETTE.teamB.fill;
      ctx.beginPath();
      ctx.arc(sx, sy, playerR * (0.85 + 0.12 * (1 - progress)), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Kick shockwaves
    for (const wave of this.kickShockwaves) {
      const progress = Math.min(1, (nowMs - wave.createdAt) / 180);
      const radius = lerp(PHYSICS.playerRadius * 1.1, PHYSICS.kickRange * 1.15, progress) * s;
      const alpha = Math.max(0, (1 - progress) * 0.7);
      const sx = this.worldToScreenX(wave.x, m);
      const sy = this.worldToScreenY(wave.y, m);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = ARENA_PALETTE.kickShockwave;
      ctx.lineWidth = Math.max(1.5, 2.5 * s * (1 - progress * 0.4));
      ctx.beginPath();
      ctx.arc(sx, sy, radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Ball speed trail
    const ballR = PHYSICS.ballRadius * s;
    for (let i = 0; i < this.ballTrail.length; i++) {
      const pt = this.ballTrail[i];
      const frac = (i + 1) / (this.ballTrail.length + 1);
      const ageFactor = Math.max(0, 1 - (nowMs - pt.createdAt) / 130);
      const alpha = frac * ageFactor * 0.22;
      if (alpha <= 0.01) continue;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = ARENA_PALETTE.ballFill;
      ctx.beginPath();
      ctx.arc(
        this.worldToScreenX(pt.x, m),
        this.worldToScreenY(pt.y, m),
        ballR * (0.45 + 0.45 * frac),
        0,
        Math.PI * 2
      );
      ctx.fill();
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

    for (const p of players) {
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
      this.worldToScreenY(ball.y, m) + 3 * s,
      ballR * 0.96,
      ballR * 0.74,
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();
  }

  private drawKickRings(
    ctx: CanvasRenderingContext2D,
    m: LayoutMetrics,
    players: RenderPlayer[]
  ): void {
    const kickR = PHYSICS.kickRange * m.scale;
    for (const p of players) {
      if (!p.kickActive) continue;
      const sx = this.worldToScreenX(p.x, m);
      const sy = this.worldToScreenY(p.y, m);
      ctx.save();
      ctx.beginPath();
      ctx.arc(sx, sy, kickR, 0, Math.PI * 2);
      ctx.fillStyle = ARENA_PALETTE.kickRingFill;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = ARENA_PALETTE.kickRingActive;
      ctx.shadowColor = ARENA_PALETTE.localRing;
      ctx.shadowBlur = 8;
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawPlayers(
    ctx: CanvasRenderingContext2D,
    m: LayoutMetrics,
    players: RenderPlayer[]
  ): void {
    const s = m.scale;
    const r = PHYSICS.playerRadius * s;

    for (const p of players) {
      const sx = this.worldToScreenX(p.x, m);
      const sy = this.worldToScreenY(p.y, m);
      const teamPal = p.team === 'A' ? ARENA_PALETTE.teamA : ARENA_PALETTE.teamB;
      const isLocal = p.id === this.localPlayerId;

      // Subtle radial lighting gradient on disc
      const grad = ctx.createRadialGradient(sx - r * 0.32, sy - r * 0.32, r * 0.1, sx, sy, r);
      grad.addColorStop(0, teamPal.stroke);
      grad.addColorStop(0.55, teamPal.fill);
      grad.addColorStop(1, teamPal.deep);

      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();

      // Inner bright rim
      ctx.lineWidth = Math.max(1.5, 2 * s);
      ctx.strokeStyle = teamPal.stroke;
      ctx.beginPath();
      ctx.arc(sx, sy, Math.max(1, r - 1.5 * s), 0, Math.PI * 2);
      ctx.stroke();

      // Outer dark separation border
      ctx.lineWidth = Math.max(1.2, 1.6 * s);
      ctx.strokeStyle = '#0c1312';
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.stroke();

      // Local player identity ring
      if (isLocal) {
        ctx.lineWidth = 2;
        ctx.strokeStyle = ARENA_PALETTE.localRing;
        ctx.beginPath();
        ctx.arc(sx, sy, r + 3.2 * s, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Facing dot inside disc
      const fLen = Math.hypot(p.facingX, p.facingY) || 1;
      const fx = p.facingX / fLen;
      const fy = p.facingY / fLen;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.beginPath();
      ctx.arc(sx + fx * r * 0.58, sy + fy * r * 0.58, Math.max(2, 3 * s), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawBall(ctx: CanvasRenderingContext2D, m: LayoutMetrics, ball: RenderBall): void {
    const s = m.scale;
    const r = PHYSICS.ballRadius * s;
    const sx = this.worldToScreenX(ball.x, m);
    const sy = this.worldToScreenY(ball.y, m);

    const grad = ctx.createRadialGradient(sx - r * 0.35, sy - r * 0.35, r * 0.08, sx, sy, r);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.7, ARENA_PALETTE.ballFill);
    grad.addColorStop(1, '#cbd5e1');

    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();

    // Specular highlight
    ctx.fillStyle = ARENA_PALETTE.ballHighlight;
    ctx.beginPath();
    ctx.arc(sx - r * 0.32, sy - r * 0.32, Math.max(1.6, r * 0.24), 0, Math.PI * 2);
    ctx.fill();

    // High-contrast stroke
    ctx.lineWidth = Math.max(1.5, 2 * s);
    ctx.strokeStyle = ARENA_PALETTE.ballStroke;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  private drawGoalposts(
    ctx: CanvasRenderingContext2D,
    m: LayoutMetrics,
    nowMs: number
  ): void {
    const s = m.scale;
    const f = this.field;
    const goalTop = (f.height - f.goalWidth) / 2;
    const goalBottom = goalTop + f.goalWidth;
    const postR = f.postRadius * s;

    const posts: Array<[number, number]> = [
      [0, goalTop],
      [0, goalBottom],
      [f.width, goalTop],
      [f.width, goalBottom],
    ];

    for (const [wx, wy] of posts) {
      const sx = this.worldToScreenX(wx, m);
      const sy = this.worldToScreenY(wy, m);

      ctx.beginPath();
      ctx.arc(sx, sy, postR, 0, Math.PI * 2);
      ctx.fillStyle = ARENA_PALETTE.goalpost;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = ARENA_PALETTE.goalpostStroke;
      ctx.stroke();
    }

    // Bounce post glow ring
    for (const flash of this.postFlashes) {
      const progress = Math.min(1, (nowMs - flash.createdAt) / 220);
      const alpha = Math.max(0, 1 - progress);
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
    const dotR = Math.max(2.6, 3.2 * s);
    const dotGap = dotR * 2.8;

    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.font = `600 ${Math.max(10, Math.round(11 * Math.min(1.2, Math.max(0.9, s))))}px Inter, system-ui, sans-serif`;

    for (const p of players) {
      const sx = this.worldToScreenX(p.x, m);
      const sy = this.worldToScreenY(p.y, m);
      const isLocal = p.id === this.localPlayerId;

      // Nickname above disc
      const nameY = sy - playerR - 8;
      ctx.lineWidth = 3;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = ARENA_PALETTE.nameShadow;
      ctx.strokeText(p.nickname, sx, nameY);
      ctx.fillStyle = ARENA_PALETTE.nameText;
      ctx.fillText(p.nickname, sx, nameY);

      // 3 Dash Charge Dots below disc
      const dotsY = sy + playerR + 9;
      for (let i = 0; i < PHYSICS.dashMaxCharges; i++) {
        const dx = sx + (i - 1) * dotGap;

        if (i < p.dashCharges) {
          ctx.beginPath();
          ctx.arc(dx, dotsY, dotR, 0, Math.PI * 2);
          ctx.fillStyle = isLocal ? ARENA_PALETTE.dashFull : ARENA_PALETTE.dashFullOther;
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
          const prog = Math.max(0, Math.min(1, p.dashRechargeProgress));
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
}
