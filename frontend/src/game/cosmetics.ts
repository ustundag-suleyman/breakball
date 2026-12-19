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
  headphones: 'Kulaklık',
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
    case 'headphones':
      return playerRadiusPx * 0.32;
    case 'cap':
      return playerRadiusPx * 0.16;
    default:
      return 0;
  }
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
  } else if (cosmetic === 'headphones') {
    // Studio / DJ over-ear headphones: white padded crown + red top cushion + silver yokes + white/red oval earcups
    const bandCy = sy - r * 0.14;
    const bandRx = r * 1.06;
    const bandRy = r * 1.04;
    const cupCy = sy + r * 0.01;
    const darkContour = '#0b1017';

    // 1) Metallic silver side slider yokes connecting headband to earcups
    const yokeOuterW = Math.max(3.1, r * 0.20);
    const yokeInnerW = Math.max(1.7, r * 0.115);

    ctx.strokeStyle = darkContour;
    ctx.lineWidth = yokeOuterW;
    ctx.beginPath();
    ctx.moveTo(sx - r * 1.02, sy - r * 0.42);
    ctx.lineTo(sx - r * 1.12, sy - r * 0.08);
    ctx.moveTo(sx + r * 1.02, sy - r * 0.42);
    ctx.lineTo(sx + r * 1.12, sy - r * 0.08);
    ctx.stroke();

    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = yokeInnerW;
    ctx.beginPath();
    ctx.moveTo(sx - r * 1.02, sy - r * 0.42);
    ctx.lineTo(sx - r * 1.12, sy - r * 0.08);
    ctx.moveTo(sx + r * 1.02, sy - r * 0.42);
    ctx.lineTo(sx + r * 1.12, sy - r * 0.08);
    ctx.stroke();

    // 2) Voluminous arched white padded headband with crisp dark contour & red top pad accent
    const bandStart = Math.PI * 1.09;
    const bandEnd = Math.PI * 1.91;

    ctx.beginPath();
    ctx.ellipse(sx, bandCy, bandRx, bandRy, 0, bandStart, bandEnd);
    ctx.strokeStyle = darkContour;
    ctx.lineWidth = Math.max(4.4, r * 0.31);
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(sx, bandCy, bandRx, bandRy, 0, bandStart, bandEnd);
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = Math.max(2.9, r * 0.21);
    ctx.stroke();

    // Center red/coral padded crown accent
    ctx.beginPath();
    ctx.ellipse(sx, bandCy, bandRx, bandRy, 0, Math.PI * 1.30, Math.PI * 1.70);
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = Math.max(1.35, r * 0.095);
    ctx.stroke();

    // 3) Fuller rounded oval studio earcups (dark inner foam + white shell + red acoustic disc + silver center dot)
    const cushionRx = Math.max(2.1, r * 0.155);
    const cushionRy = Math.max(4.6, r * 0.34);
    const shellRx = Math.max(2.4, r * 0.175);
    const shellRy = Math.max(4.1, r * 0.305);
    const discRx = Math.max(1.4, r * 0.105);
    const discRy = Math.max(2.3, r * 0.175);
    const dotR = Math.max(0.9, r * 0.048);
    const discStrokeW = Math.max(0.75, 0.9 * scale);
    const dotStrokeW = Math.max(0.55, 0.65 * scale);

    for (let side = -1; side <= 1; side += 2) {
      // Soft dark inner foam cushion against the head
      ctx.beginPath();
      ctx.ellipse(sx + side * r * 0.99, cupCy, cushionRx, cushionRy, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#1e293b';
      ctx.fill();
      ctx.lineWidth = outlineW;
      ctx.strokeStyle = darkContour;
      ctx.stroke();

      // Bright white outer studio cup shell
      ctx.beginPath();
      ctx.ellipse(sx + side * r * 1.14, cupCy, shellRx, shellRy, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#f1f5f9';
      ctx.fill();
      ctx.lineWidth = outlineW;
      ctx.strokeStyle = darkContour;
      ctx.stroke();

      // Prominent red circular/oval acoustic disc
      ctx.beginPath();
      ctx.ellipse(sx + side * r * 1.17, cupCy, discRx, discRy, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#ef4444';
      ctx.fill();
      ctx.lineWidth = discStrokeW;
      ctx.strokeStyle = darkContour;
      ctx.stroke();

      // Small metallic center dot
      ctx.beginPath();
      ctx.arc(sx + side * r * 1.18, cupCy, dotR, 0, Math.PI * 2);
      ctx.fillStyle = '#e2e8f0';
      ctx.fill();
      ctx.lineWidth = dotStrokeW;
      ctx.strokeStyle = darkContour;
      ctx.stroke();
    }
  }

  ctx.restore();
}
