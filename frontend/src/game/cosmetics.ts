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
      return playerRadiusPx * 0.18;
    case 'cap':
      return playerRadiusPx * 0.16;
    default:
      return 0;
  }
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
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
    // Sleek sport sunglasses aligned directly over the centered eyes
    const gx = sx + leanOffX;
    const gy = sy - r * 0.05 + leanOffY;
    const lensW = r * 0.48;
    const lensH = r * 0.34;
    const lensGap = r * 0.10;
    const lensR = Math.max(1.8, r * 0.10);
    const frameW = Math.max(1.25, 1.55 * scale);

    // Side temple arms connecting to head edges
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = Math.max(1.4, 1.75 * scale);
    ctx.beginPath();
    ctx.moveTo(gx - lensGap * 0.5 - lensW, gy - lensH * 0.14);
    ctx.lineTo(sx - r * 0.95, gy - lensH * 0.22);
    ctx.moveTo(gx + lensGap * 0.5 + lensW, gy - lensH * 0.14);
    ctx.lineTo(sx + r * 0.95, gy - lensH * 0.22);
    ctx.stroke();

    // Nose bridge
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = Math.max(1.3, 1.65 * scale);
    ctx.beginPath();
    ctx.moveTo(gx - lensGap * 0.6, gy - lensH * 0.10);
    ctx.quadraticCurveTo(gx, gy - lensH * 0.24, gx + lensGap * 0.6, gy - lensH * 0.10);
    ctx.stroke();

    // Left & right lenses with crisp metallic outer rim (pops on both dark & white jerseys)
    const lx0 = gx - lensGap * 0.5 - lensW;
    const rx0 = gx + lensGap * 0.5;
    const ly0 = gy - lensH * 0.5;

    for (let side = 0; side < 2; side++) {
      const x0 = side === 0 ? lx0 : rx0;

      // Subtle bright outer halo so frames remain clear on dark Beşiktaş/Fenerbahçe heads
      drawRoundedRect(ctx, x0, ly0, lensW, lensH, lensR);
      ctx.fillStyle = '#0b1220';
      ctx.fill();
      ctx.lineWidth = frameW + Math.max(0.7, 0.9 * scale);
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.85)';
      ctx.stroke();

      ctx.lineWidth = Math.max(0.85, 1.05 * scale);
      ctx.strokeStyle = '#090d14';
      ctx.stroke();

      // Diagonal cool tinted glint on each lens
      ctx.save();
      drawRoundedRect(ctx, x0 + 0.5, ly0 + 0.5, lensW - 1, lensH - 1, Math.max(1, lensR - 0.5));
      ctx.clip();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.56)';
      ctx.lineWidth = Math.max(1.1, lensH * 0.22);
      ctx.beginPath();
      ctx.moveTo(x0 + lensW * 0.16, ly0 + lensH * 0.88);
      ctx.lineTo(x0 + lensW * 0.48, ly0 + lensH * 0.08);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.34)';
      ctx.lineWidth = Math.max(0.8, lensH * 0.12);
      ctx.beginPath();
      ctx.moveTo(x0 + lensW * 0.56, ly0 + lensH * 0.92);
      ctx.lineTo(x0 + lensW * 0.80, ly0 + lensH * 0.18);
      ctx.stroke();
      ctx.restore();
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
    // Sleek over-ear studio/gaming headphones arching around the head
    const bandR = r * 1.04;
    const startA = Math.PI * 1.04;
    const endA = Math.PI * 1.96;

    // Outer dark contour of headband
    ctx.beginPath();
    ctx.arc(sx, sy, bandR, startA, endA);
    ctx.strokeStyle = '#090d14';
    ctx.lineWidth = Math.max(3.4, r * 0.24);
    ctx.stroke();

    // Main charcoal headband
    ctx.beginPath();
    ctx.arc(sx, sy, bandR, startA, endA);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = Math.max(2.1, r * 0.155);
    ctx.stroke();

    // Top bright accent highlight on band
    ctx.beginPath();
    ctx.arc(sx, sy, bandR + r * 0.015, Math.PI * 1.24, Math.PI * 1.76);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = Math.max(0.95, r * 0.06);
    ctx.stroke();

    // Left & right padded earcups
    const cupW = Math.max(3.6, r * 0.27);
    const cupH = Math.max(7.2, r * 0.56);
    const cupY = sy - cupH * 0.5 - r * 0.02;
    const cupRad = cupW * 0.46;

    for (let side = -1; side <= 1; side += 2) {
      const cupX = side < 0 ? sx - r * 1.07 - cupW * 0.45 : sx + r * 1.07 - cupW * 0.55;

      drawRoundedRect(ctx, cupX, cupY, cupW, cupH, cupRad);
      ctx.fillStyle = '#1e293b';
      ctx.fill();
      ctx.lineWidth = outlineW;
      ctx.strokeStyle = '#090d14';
      ctx.stroke();

      // Inner soft cushion trim facing the head
      const cushionW = cupW * 0.34;
      const cushionX = side < 0 ? cupX + cupW - cushionW - 0.5 : cupX + 0.5;
      drawRoundedRect(ctx, cushionX, cupY + cupH * 0.12, cushionW, cupH * 0.76, cushionW * 0.5);
      ctx.fillStyle = '#475569';
      ctx.fill();

      // Outer glowing cyan accent LED bar on earcup shell
      const ledX = side < 0 ? cupX + cupW * 0.24 : cupX + cupW * 0.76;
      ctx.beginPath();
      ctx.moveTo(ledX, cupY + cupH * 0.26);
      ctx.lineTo(ledX, cupY + cupH * 0.74);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = Math.max(1.0, cupW * 0.18);
      ctx.stroke();
    }
  }

  ctx.restore();
}
