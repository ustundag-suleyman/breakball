import { COSMETIC_IDS, type CosmeticId } from '@breakball/shared';

export interface CosmeticOption {
  id: CosmeticId;
  label: string;
}

export const COSMETIC_LABELS: Record<CosmeticId, string> = {
  none: 'Yok',
  bandana: 'Bandana',
  cap: 'Şapka',
  glasses: 'Gözlük',
  crown: 'Taç',
  angry_brows: 'Kızgın Kaş',
  short_hair: 'Kısa Saç',
  curly_hair: 'Kıvırcık Saç',
};

export const COSMETIC_OPTIONS: readonly CosmeticOption[] = COSMETIC_IDS.map((id) => ({
  id,
  label: COSMETIC_LABELS[id],
}));

export function getCosmeticLabel(cosmetic: CosmeticId | undefined): string {
  return COSMETIC_LABELS[cosmetic ?? 'none'] ?? COSMETIC_LABELS.none;
}

export function getCosmeticTopClearance(cosmetic: CosmeticId, playerRadiusPx: number): number {
  switch (cosmetic) {
    case 'crown':
      return playerRadiusPx * 0.34;
    case 'cap':
      return playerRadiusPx * 0.16;
    case 'curly_hair':
      return playerRadiusPx * 0.14;
    case 'short_hair':
      return playerRadiusPx * 0.10;
    case 'angry_brows':
      return 0;
    default:
      return 0;
  }
}

// Static normalized (dx, dy, radius) puffs for compact curly hair (zero per-frame allocation)
const CURLY_PUFFS: readonly (readonly [number, number, number])[] = [
  [-0.76, -0.56, 0.20],
  [-0.48, -0.82, 0.21],
  [-0.25, -0.88, 0.20],
  [0.0, -0.91, 0.22],
  [0.25, -0.88, 0.20],
  [0.48, -0.82, 0.21],
  [0.76, -0.56, 0.20],
  [-0.52, -0.60, 0.175],
  [-0.18, -0.66, 0.185],
  [0.18, -0.66, 0.185],
  [0.52, -0.60, 0.175],
];

// Subtle warm curl highlight arcs inside puffs: [dx, dy, radius, startAngle, endAngle]
const CURLY_HIGHLIGHTS: readonly (readonly [number, number, number, number, number])[] = [
  [-0.50, -0.83, 0.105, Math.PI * 1.15, Math.PI * 1.75],
  [0.0, -0.92, 0.115, Math.PI * 1.15, Math.PI * 1.78],
  [0.46, -0.83, 0.105, Math.PI * 1.18, Math.PI * 1.80],
  [-0.52, -0.60, 0.085, Math.PI * 1.12, Math.PI * 1.72],
  [-0.18, -0.66, 0.095, Math.PI * 1.12, Math.PI * 1.75],
  [0.18, -0.66, 0.095, Math.PI * 1.15, Math.PI * 1.78],
  [0.52, -0.60, 0.085, Math.PI * 1.18, Math.PI * 1.78],
];

function traceShortHairPath(
  ctx: CanvasRenderingContext2D,
  hx: number,
  hy: number,
  r: number
): void {
  ctx.beginPath();
  ctx.moveTo(hx - r * 0.88, hy - r * 0.44);
  ctx.bezierCurveTo(
    hx - r * 0.92,
    hy - r * 0.96,
    hx - r * 0.34,
    hy - r * 1.08,
    hx + r * 0.08,
    hy - r * 1.07
  );
  ctx.bezierCurveTo(
    hx + r * 0.56,
    hy - r * 1.05,
    hx + r * 0.94,
    hy - r * 0.84,
    hx + r * 0.89,
    hy - r * 0.44
  );
  ctx.quadraticCurveTo(hx + r * 0.62, hy - r * 0.58, hx + r * 0.26, hy - r * 0.50);
  ctx.quadraticCurveTo(hx - r * 0.08, hy - r * 0.43, hx - r * 0.38, hy - r * 0.55);
  ctx.quadraticCurveTo(hx - r * 0.68, hy - r * 0.60, hx - r * 0.88, hy - r * 0.44);
  ctx.closePath();
}

function traceWayfarerFrame(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gy: number,
  r: number,
  side: number
): void {
  ctx.beginPath();
  ctx.moveTo(gx + side * r * 0.06, gy - r * 0.22);
  ctx.lineTo(gx + side * r * 0.69, gy - r * 0.21);
  ctx.quadraticCurveTo(gx + side * r * 0.72, gy - r * 0.20, gx + side * r * 0.68, gy - r * 0.07);
  ctx.lineTo(gx + side * r * 0.61, gy + r * 0.08);
  ctx.quadraticCurveTo(gx + side * r * 0.57, gy + r * 0.23, gx + side * r * 0.41, gy + r * 0.23);
  ctx.lineTo(gx + side * r * 0.20, gy + r * 0.23);
  ctx.quadraticCurveTo(gx + side * r * 0.07, gy + r * 0.23, gx + side * r * 0.06, gy + r * 0.07);
  ctx.closePath();
}

function traceWayfarerLensInner(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gy: number,
  r: number,
  side: number
): void {
  ctx.beginPath();
  ctx.moveTo(gx + side * r * 0.115, gy - r * 0.15);
  ctx.lineTo(gx + side * r * 0.615, gy - r * 0.145);
  ctx.lineTo(gx + side * r * 0.555, gy + r * 0.06);
  ctx.quadraticCurveTo(gx + side * r * 0.525, gy + r * 0.165, gx + side * r * 0.395, gy + r * 0.165);
  ctx.lineTo(gx + side * r * 0.215, gy + r * 0.165);
  ctx.quadraticCurveTo(gx + side * r * 0.115, gy + r * 0.165, gx + side * r * 0.115, gy + r * 0.05);
  ctx.closePath();
}

/**
 * Draws head cosmetics cleanly on top of a front-facing round character head.
 * Zero shadowBlur, zero per-frame object/array allocations.
 */
export function drawPlayerCosmetic(
  ctx: CanvasRenderingContext2D,
  cosmetic: CosmeticId,
  sx: number,
  sy: number,
  r: number,
  leanOffX: number,
  leanOffY: number,
  scale: number
): void {
  if (cosmetic === 'none') return;

  const hx = sx + leanOffX * 0.45;
  const hy = sy + leanOffY * 0.45;
  const outlineW = Math.max(1.0, 1.35 * scale);

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (cosmetic === 'bandana') {
    // Crimson athletic forehead band clipped neatly to head + side knot & twin fluttering tails
    ctx.save();
    ctx.beginPath();
    ctx.arc(sx, sy, r * 0.99, 0, Math.PI * 2);
    ctx.clip();

    const bandTop = hy - r * 0.56;
    const bandBot = hy - r * 0.30;
    const curveDip = r * 0.08;

    ctx.beginPath();
    ctx.moveTo(hx - r * 1.08, bandTop - curveDip);
    ctx.quadraticCurveTo(hx, bandTop + curveDip, hx + r * 1.08, bandTop - curveDip);
    ctx.lineTo(hx + r * 1.08, bandBot - curveDip);
    ctx.quadraticCurveTo(hx, bandBot + curveDip, hx - r * 1.08, bandBot - curveDip);
    ctx.closePath();
    ctx.fillStyle = '#dc2626';
    ctx.fill();

    // Subtle crisp white highlight stripe along center of bandana (readable even on red jerseys)
    ctx.beginPath();
    ctx.moveTo(hx - r * 1.04, (bandTop + bandBot) * 0.5 - curveDip * 0.85);
    ctx.quadraticCurveTo(
      hx,
      (bandTop + bandBot) * 0.5 + curveDip * 0.85,
      hx + r * 1.04,
      (bandTop + bandBot) * 0.5 - curveDip * 0.85
    );
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.52)';
    ctx.lineWidth = Math.max(0.85, r * 0.065);
    ctx.stroke();

    // Dark top & bottom trim strokes
    ctx.strokeStyle = '#180c0c';
    ctx.lineWidth = outlineW;
    ctx.beginPath();
    ctx.moveTo(hx - r * 1.08, bandTop - curveDip);
    ctx.quadraticCurveTo(hx, bandTop + curveDip, hx + r * 1.08, bandTop - curveDip);
    ctx.moveTo(hx - r * 1.08, bandBot - curveDip);
    ctx.quadraticCurveTo(hx, bandBot + curveDip, hx + r * 1.08, bandBot - curveDip);
    ctx.stroke();
    ctx.restore();

    // Side knot & two flowing ribbon tails on right temple
    const knotX = sx + r * 0.89 + leanOffX * 0.25;
    const knotY = hy - r * 0.44;

    // Upper ribbon tail
    ctx.beginPath();
    ctx.moveTo(knotX, knotY);
    ctx.quadraticCurveTo(knotX + r * 0.24, knotY - r * 0.16, knotX + r * 0.42, knotY - r * 0.06);
    ctx.lineTo(knotX + r * 0.33, knotY + r * 0.07);
    ctx.quadraticCurveTo(knotX + r * 0.16, knotY - r * 0.01, knotX, knotY + r * 0.06);
    ctx.closePath();
    ctx.fillStyle = '#ef4444';
    ctx.fill();
    ctx.lineWidth = outlineW;
    ctx.strokeStyle = '#180c0c';
    ctx.stroke();

    // Lower ribbon tail
    ctx.beginPath();
    ctx.moveTo(knotX, knotY + r * 0.02);
    ctx.quadraticCurveTo(knotX + r * 0.22, knotY + r * 0.14, knotX + r * 0.34, knotY + r * 0.31);
    ctx.lineTo(knotX + r * 0.19, knotY + r * 0.31);
    ctx.quadraticCurveTo(knotX + r * 0.10, knotY + r * 0.16, knotX - r * 0.03, knotY + r * 0.08);
    ctx.closePath();
    ctx.fillStyle = '#b91c1c';
    ctx.fill();
    ctx.stroke();

    // Knot center
    ctx.beginPath();
    ctx.arc(knotX, knotY + r * 0.02, Math.max(1.9, r * 0.14), 0, Math.PI * 2);
    ctx.fillStyle = '#ef4444';
    ctx.fill();
    ctx.stroke();
  } else if (cosmetic === 'cap') {
    // Sporty cap dome sitting above the forehead + sleek forward-right visor (keeps eyes completely clear)
    const capBaseY = hy - r * 0.38;

    // Cap dome
    ctx.beginPath();
    ctx.moveTo(hx - r * 0.92, capBaseY);
    ctx.bezierCurveTo(
      hx - r * 0.88,
      hy - r * 1.16,
      hx + r * 0.88,
      hy - r * 1.16,
      hx + r * 0.92,
      capBaseY
    );
    ctx.quadraticCurveTo(hx, capBaseY - r * 0.14, hx - r * 0.92, capBaseY);
    ctx.closePath();
    ctx.fillStyle = '#1e293b';
    ctx.fill();

    // Lighter front crown highlight panel
    ctx.beginPath();
    ctx.moveTo(hx - r * 0.44, capBaseY - r * 0.06);
    ctx.quadraticCurveTo(hx, hy - r * 1.06, hx + r * 0.44, capBaseY - r * 0.06);
    ctx.quadraticCurveTo(hx, capBaseY - r * 0.14, hx - r * 0.44, capBaseY - r * 0.06);
    ctx.closePath();
    ctx.fillStyle = '#334155';
    ctx.fill();

    // Crisp dome outline
    ctx.beginPath();
    ctx.moveTo(hx - r * 0.92, capBaseY);
    ctx.bezierCurveTo(
      hx - r * 0.88,
      hy - r * 1.16,
      hx + r * 0.88,
      hy - r * 1.16,
      hx + r * 0.92,
      capBaseY
    );
    ctx.quadraticCurveTo(hx, capBaseY - r * 0.14, hx - r * 0.92, capBaseY);
    ctx.closePath();
    ctx.lineWidth = outlineW;
    ctx.strokeStyle = '#090d14';
    ctx.stroke();

    // Top cap button
    ctx.beginPath();
    ctx.arc(hx, hy - r * 1.05, Math.max(1.3, r * 0.10), 0, Math.PI * 2);
    ctx.fillStyle = '#e2e8f0';
    ctx.fill();
    ctx.lineWidth = Math.max(0.8, 1.0 * scale);
    ctx.strokeStyle = '#090d14';
    ctx.stroke();

    // Curved front visor protruding cleanly above eyes (angled slightly right for sporty silhouette)
    ctx.beginPath();
    ctx.moveTo(hx - r * 0.86, capBaseY - r * 0.02);
    ctx.quadraticCurveTo(hx + r * 0.12, capBaseY - r * 0.20, hx + r * 1.18, capBaseY - r * 0.02);
    ctx.quadraticCurveTo(hx + r * 0.44, capBaseY + r * 0.15, hx - r * 0.86, capBaseY + r * 0.02);
    ctx.closePath();
    ctx.fillStyle = '#0f172a';
    ctx.fill();
    ctx.lineWidth = outlineW;
    ctx.strokeStyle = '#090d14';
    ctx.stroke();

    // Thin bright edge highlight along visor rim
    ctx.beginPath();
    ctx.moveTo(hx - r * 0.56, capBaseY - r * 0.03);
    ctx.quadraticCurveTo(hx + r * 0.24, capBaseY - r * 0.12, hx + r * 1.02, capBaseY - r * 0.02);
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.55)';
    ctx.lineWidth = Math.max(0.75, 0.95 * scale);
    ctx.stroke();
  } else if (cosmetic === 'glasses') {
    // Bold classic black Wayfarer sunglasses aligned squarely over the centered eyes
    const gx = sx + leanOffX;
    const gy = sy - r * 0.03 + leanOffY;
    const armW = Math.max(1.75, r * 0.11);
    const subtleEdgeW = Math.max(1.2, 1.45 * scale);

    // Subtle outer contrast hairline so jet-black frames stay readable on dark jerseys (Beşiktaş/FB)
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
    ctx.lineWidth = subtleEdgeW;
    for (let side = -1; side <= 1; side += 2) {
      traceWayfarerFrame(ctx, gx, gy, r, side);
      ctx.stroke();
    }

    // Solid jet-black temple arms connecting outer corners to head edges
    ctx.strokeStyle = '#06090f';
    ctx.lineWidth = armW;
    ctx.beginPath();
    ctx.moveTo(gx - r * 0.65, gy - r * 0.165);
    ctx.lineTo(sx - r * 0.96, gy - r * 0.205);
    ctx.moveTo(gx + r * 0.65, gy - r * 0.165);
    ctx.lineTo(sx + r * 0.96, gy - r * 0.205);
    ctx.stroke();

    // Thick jet-black keyhole nose bridge
    ctx.beginPath();
    ctx.moveTo(gx - r * 0.09, gy - r * 0.215);
    ctx.lineTo(gx + r * 0.09, gy - r * 0.215);
    ctx.lineTo(gx + r * 0.075, gy - r * 0.085);
    ctx.quadraticCurveTo(gx, gy - r * 0.135, gx - r * 0.075, gy - r * 0.085);
    ctx.closePath();
    ctx.fillStyle = '#06090f';
    ctx.fill();

    // Left & right bold jet-black Wayfarer frames + deep dark obsidian lenses + white diagonal glints
    for (let side = -1; side <= 1; side += 2) {
      // Jet-black outer frame body
      traceWayfarerFrame(ctx, gx, gy, r, side);
      ctx.fillStyle = '#06090f';
      ctx.fill();

      // Deep dark tinted inner lens
      traceWayfarerLensInner(ctx, gx, gy, r, side);
      ctx.fillStyle = '#0b111b';
      ctx.fill();

      // Sleek diagonal white reflection glints clipped inside each dark lens
      ctx.save();
      traceWayfarerLensInner(ctx, gx, gy, r, side);
      ctx.clip();

      const lensLeft = side < 0 ? gx - r * 0.615 : gx + r * 0.115;
      const lensSpan = r * 0.50;
      const lensTop = gy - r * 0.15;
      const lensBot = gy + r * 0.165;

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
      ctx.lineWidth = Math.max(1.15, r * 0.075);
      ctx.beginPath();
      ctx.moveTo(lensLeft + lensSpan * 0.18, lensBot + r * 0.02);
      ctx.lineTo(lensLeft + lensSpan * 0.54, lensTop - r * 0.02);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
      ctx.lineWidth = Math.max(0.65, r * 0.036);
      ctx.beginPath();
      ctx.moveTo(lensLeft + lensSpan * 0.46, lensBot + r * 0.02);
      ctx.lineTo(lensLeft + lensSpan * 0.78, lensTop - r * 0.02);
      ctx.stroke();
      ctx.restore();

      // Crisp thin glossy specular highlight along top brow rim (adds polish + dark-jersey definition)
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
      ctx.lineWidth = Math.max(0.65, 0.8 * scale);
      ctx.beginPath();
      ctx.moveTo(gx + side * r * 0.11, gy - r * 0.195);
      ctx.lineTo(gx + side * r * 0.63, gy - r * 0.188);
      ctx.stroke();

      // Classic subtle Wayfarer corner rivet dot
      ctx.fillStyle = 'rgba(226, 232, 240, 0.76)';
      ctx.beginPath();
      ctx.arc(gx + side * r * 0.63, gy - r * 0.145, Math.max(0.65, r * 0.034), 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (cosmetic === 'crown') {
    // Golden 3-pronged royal crown seated cleanly at top of the head
    const baseY = hy - r * 0.78;
    const crownHalfW = r * 0.54;
    const crownH = r * 0.52;
    const peakY = baseY - crownH;

    ctx.beginPath();
    ctx.moveTo(hx - crownHalfW * 0.88, baseY);
    ctx.lineTo(hx - crownHalfW, peakY + crownH * 0.18);
    ctx.lineTo(hx - crownHalfW * 0.42, baseY - crownH * 0.44);
    ctx.lineTo(hx, peakY);
    ctx.lineTo(hx + crownHalfW * 0.42, baseY - crownH * 0.44);
    ctx.lineTo(hx + crownHalfW, peakY + crownH * 0.18);
    ctx.lineTo(hx + crownHalfW * 0.88, baseY);
    ctx.closePath();

    ctx.fillStyle = '#facc15';
    ctx.fill();

    // Warm gold lower band inside crown
    ctx.save();
    ctx.clip();
    ctx.fillStyle = '#eab308';
    ctx.fillRect(hx - crownHalfW, baseY - crownH * 0.28, crownHalfW * 2, crownH * 0.30);
    ctx.restore();

    ctx.lineWidth = outlineW;
    ctx.strokeStyle = '#451a03';
    ctx.stroke();

    // Tiny golden pearl tips on the 3 peaks (unrolled: zero per-frame array allocation)
    const tipR = Math.max(1.0, r * 0.068);
    ctx.fillStyle = '#fef08a';
    ctx.strokeStyle = '#451a03';
    ctx.lineWidth = Math.max(0.75, 0.9 * scale);

    ctx.beginPath();
    ctx.arc(hx - crownHalfW, peakY + crownH * 0.18, tipR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(hx, peakY, tipR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(hx + crownHalfW, peakY + crownH * 0.18, tipR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 3 tiny colorful royal gems on crown band
    const gemY = baseY - crownH * 0.15;
    const gemR = Math.max(1.0, r * 0.066);
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(hx - crownHalfW * 0.46, gemY, gemR, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(hx, gemY - gemR * 0.15, gemR * 1.15, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#34d399';
    ctx.beginPath();
    ctx.arc(hx + crownHalfW * 0.46, gemY, gemR, 0, Math.PI * 2);
    ctx.fill();
  } else if (cosmetic === 'angry_brows') {
    // Sharp angular V-shaped angry eyebrows hovering right over the centered eyes
    const gx = sx + leanOffX;
    const gy = sy + leanOffY;
    const contrastStrokeW = Math.max(1.5, 2.05 * scale);

    ctx.lineJoin = 'miter';
    ctx.miterLimit = 3;

    for (let side = -1; side <= 1; side += 2) {
      ctx.beginPath();
      ctx.moveTo(gx + side * r * 0.57, gy - r * 0.44);
      ctx.lineTo(gx + side * r * 0.61, gy - r * 0.30);
      ctx.lineTo(gx + side * r * 0.09, gy - r * 0.14);
      ctx.lineTo(gx + side * r * 0.07, gy - r * 0.28);
      ctx.closePath();

      // Thin bright outer halo drawn behind fill so dark jerseys (Beşiktaş/FB) keep crisp readability
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
      ctx.lineWidth = contrastStrokeW;
      ctx.stroke();

      ctx.fillStyle = '#0b0f17';
      ctx.fill();
    }
  } else if (cosmetic === 'short_hair') {
    // Neat sporty short hair hugging the crown with a slight side sweep (keeps eyes fully clear)
    // Subtle bright outer contrast rim so dark espresso hair stays visible on dark jerseys
    traceShortHairPath(ctx, hx, hy, r);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
    ctx.lineWidth = Math.max(1.8, 2.35 * scale);
    ctx.stroke();

    // Espresso hair body
    traceShortHairPath(ctx, hx, hy, r);
    ctx.fillStyle = '#2b1e17';
    ctx.fill();

    // Soft side-swept highlight strand
    ctx.beginPath();
    ctx.moveTo(hx - r * 0.48, hy - r * 0.82);
    ctx.quadraticCurveTo(hx - r * 0.02, hy - r * 0.95, hx + r * 0.44, hy - r * 0.78);
    ctx.quadraticCurveTo(hx + r * 0.06, hy - r * 0.78, hx - r * 0.34, hy - r * 0.68);
    ctx.closePath();
    ctx.fillStyle = '#4a3428';
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(hx - r * 0.18, hy - r * 0.66);
    ctx.quadraticCurveTo(hx + r * 0.18, hy - r * 0.70, hx + r * 0.52, hy - r * 0.60);
    ctx.strokeStyle = '#4a3428';
    ctx.lineWidth = Math.max(1.0, 1.35 * scale);
    ctx.stroke();

    // Crisp dark outline
    traceShortHairPath(ctx, hx, hy, r);
    ctx.strokeStyle = '#140d09';
    ctx.lineWidth = Math.max(0.9, 1.15 * scale);
    ctx.stroke();
  } else if (cosmetic === 'curly_hair') {
    // Compact short curly hair hugging the crown & upper forehead (zero per-frame allocation)
    const haloPad = Math.max(1.25, 1.55 * scale);
    const borderPad = Math.max(0.65, 0.8 * scale);

    // 1) Subtle light outer contrast halo for readability on dark jerseys
    ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
    for (let i = 0; i < CURLY_PUFFS.length; i++) {
      const puff = CURLY_PUFFS[i];
      ctx.beginPath();
      ctx.arc(hx + puff[0] * r, hy + puff[1] * r, puff[2] * r + haloPad, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2) Crisp dark outer silhouette border
    ctx.fillStyle = '#120c09';
    for (let i = 0; i < CURLY_PUFFS.length; i++) {
      const puff = CURLY_PUFFS[i];
      ctx.beginPath();
      ctx.arc(hx + puff[0] * r, hy + puff[1] * r, puff[2] * r + borderPad, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3) Deep warm espresso/charcoal curly fill
    ctx.fillStyle = '#231a16';
    for (let i = 0; i < CURLY_PUFFS.length; i++) {
      const puff = CURLY_PUFFS[i];
      ctx.beginPath();
      ctx.arc(hx + puff[0] * r, hy + puff[1] * r, puff[2] * r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 4) Subtle warm brown curl highlight arcs inside puffs
    ctx.strokeStyle = '#3f2e25';
    ctx.lineWidth = Math.max(1.0, 1.3 * scale);
    for (let i = 0; i < CURLY_HIGHLIGHTS.length; i++) {
      const hi = CURLY_HIGHLIGHTS[i];
      ctx.beginPath();
      ctx.arc(hx + hi[0] * r, hy + hi[1] * r, hi[2] * r, hi[3], hi[4]);
      ctx.stroke();
    }
  }

  ctx.restore();
}
