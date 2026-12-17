import type { AttireId } from '../types/editor';

/**
 * Draws a crisp, studio-proportioned formal Vietnamese ID photo outfit overlay
 * positioned at the shoulder/collar region of the ID photo frame.
 * Coordinates are normalized to a 300x400 ID reference space and scaled cleanly to any DPI.
 */
export function drawStudioAttire(
  ctx: CanvasRenderingContext2D,
  outW: number,
  outH: number,
  attireId: AttireId,
  attireY: number, // -0.25..0.25
  attireScale: number // 0.7..1.4
): void {
  if (attireId === 'none') return;

  ctx.save();
  // Map virtual 300x400 studio space to actual canvas dimensions
  const sx = outW / 300;
  const sy = outH / 400;
  const cx = outW * 0.5;
  const baseY = outH * (0.76 + attireY * 0.6);

  ctx.translate(cx, baseY);
  ctx.scale(sx * attireScale, sy * attireScale);
  // Virtual origin (0, 0) is right at the collarbone / base of neck, bottom of frame is ~ +120

  // Subtle neck cast shadow for seamless blend over real neck skin
  const drawNeckShadow = (width: number, dropY: number) => {
    const shGrad = ctx.createRadialGradient(0, dropY, 4, 0, dropY + 12, width);
    shGrad.addColorStop(0, 'rgba(15, 23, 42, 0.24)');
    shGrad.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = shGrad;
    ctx.beginPath();
    ctx.ellipse(0, dropY + 10, width, 16, 0, 0, Math.PI * 2);
    ctx.fill();
  };

  if (attireId === 'shirt-male') {
    // Crisp white formal men's collared shirt
    const shirtGrad = ctx.createLinearGradient(-150, 0, 150, 130);
    shirtGrad.addColorStop(0, '#E2E8F0');
    shirtGrad.addColorStop(0.25, '#F8FAFC');
    shirtGrad.addColorStop(0.5, '#FFFFFF');
    shirtGrad.addColorStop(0.75, '#F1F5F9');
    shirtGrad.addColorStop(1, '#CBD5E1');

    // Shoulders & chest
    ctx.fillStyle = shirtGrad;
    ctx.beginPath();
    ctx.moveTo(-42, -16);
    ctx.quadraticCurveTo(-115, 4, -158, 42);
    ctx.lineTo(-175, 165);
    ctx.lineTo(175, 165);
    ctx.lineTo(158, 42);
    ctx.quadraticCurveTo(115, 4, 42, -16);
    // Open collar neckline cutout (shows user's real neck)
    ctx.quadraticCurveTo(26, 22, 0, 32);
    ctx.quadraticCurveTo(-26, 22, -42, -16);
    ctx.closePath();
    ctx.fill();

    // Placket (button strip)
    ctx.fillStyle = '#F1F5F9';
    ctx.fillRect(-7, 30, 14, 135);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-7, 30);
    ctx.lineTo(-7, 165);
    ctx.moveTo(7, 30);
    ctx.lineTo(7, 165);
    ctx.stroke();

    // Subtle pearl buttons
    for (const by of [54, 88, 122]) {
      ctx.fillStyle = '#E2E8F0';
      ctx.beginPath();
      ctx.arc(0, by, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }

    // Left & Right folded shirt collars with realistic shadows
    const drawCollar = (side: -1 | 1) => {
      ctx.save();
      ctx.scale(side, 1);
      ctx.shadowColor = 'rgba(15, 23, 42, 0.16)';
      ctx.shadowBlur = 5;
      ctx.shadowOffsetY = 2;
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(42, -18);
      ctx.quadraticCurveTo(50, 8, 38, 36);
      ctx.lineTo(2, 26);
      ctx.quadraticCurveTo(24, 12, 36, -18);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();
    };
    drawCollar(-1);
    drawCollar(1);
    drawNeckShadow(36, 16);
  } else if (attireId === 'vest-male') {
    // Formal dark navy/black suit jacket + white shirt + navy studio necktie
    // 1. Inner white shirt V-area
    const innerShirt = ctx.createLinearGradient(-45, -10, 45, 90);
    innerShirt.addColorStop(0, '#F1F5F9');
    innerShirt.addColorStop(0.5, '#FFFFFF');
    innerShirt.addColorStop(1, '#E2E8F0');
    ctx.fillStyle = innerShirt;
    ctx.beginPath();
    ctx.moveTo(-44, -18);
    ctx.lineTo(-56, 115);
    ctx.lineTo(56, 115);
    ctx.lineTo(44, -18);
    ctx.quadraticCurveTo(22, 16, 0, 24);
    ctx.quadraticCurveTo(-22, 16, -44, -18);
    ctx.closePath();
    ctx.fill();

    // 2. Crisp navy silk tie
    const tieGrad = ctx.createLinearGradient(-16, 20, 16, 120);
    tieGrad.addColorStop(0, '#1E3A8A');
    tieGrad.addColorStop(0.5, '#1D4ED8');
    tieGrad.addColorStop(1, '#172554');
    ctx.fillStyle = tieGrad;
    // Tie blade
    ctx.beginPath();
    ctx.moveTo(-7, 36);
    ctx.lineTo(7, 36);
    ctx.lineTo(15, 130);
    ctx.lineTo(-15, 130);
    ctx.closePath();
    ctx.fill();
    // Tie knot
    ctx.fillStyle = '#1E3A8A';
    ctx.beginPath();
    ctx.moveTo(-11, 20);
    ctx.lineTo(11, 20);
    ctx.lineTo(7, 39);
    ctx.lineTo(-7, 39);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // 3. White shirt collar points framing the tie knot
    for (const side of [-1, 1] as const) {
      ctx.save();
      ctx.scale(side, 1);
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(42, -19);
      ctx.lineTo(36, 33);
      ctx.lineTo(9, 22);
      ctx.quadraticCurveTo(28, 6, 36, -19);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    }

    // 4. Structured black/charcoal suit jacket & lapels
    const suitGrad = ctx.createLinearGradient(-160, 0, 160, 140);
    suitGrad.addColorStop(0, '#1E293B');
    suitGrad.addColorStop(0.35, '#0F172A');
    suitGrad.addColorStop(0.65, '#111827');
    suitGrad.addColorStop(1, '#1E293B');

    ctx.fillStyle = suitGrad;
    ctx.beginPath();
    ctx.moveTo(-44, -18);
    ctx.quadraticCurveTo(-118, 2, -162, 42);
    ctx.lineTo(-178, 170);
    ctx.lineTo(178, 170);
    ctx.lineTo(162, 42);
    ctx.quadraticCurveTo(118, 2, 44, -18);
    ctx.lineTo(54, 4);
    ctx.lineTo(0, 118);
    ctx.lineTo(-54, 4);
    ctx.closePath();
    ctx.fill();

    // Jacket notched lapels
    for (const side of [-1, 1] as const) {
      ctx.save();
      ctx.scale(side, 1);
      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.moveTo(43, -18);
      ctx.lineTo(66, 22);
      ctx.lineTo(54, 34);
      ctx.lineTo(64, 46);
      ctx.lineTo(2, 118);
      ctx.lineTo(44, 6);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();
    }
    drawNeckShadow(36, 12);
  } else if (attireId === 'vest-female') {
    // Elegant women's dark blazer + soft white inner blouse
    // Inner blouse
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(-42, -12);
    ctx.lineTo(-48, 130);
    ctx.lineTo(48, 130);
    ctx.lineTo(42, -12);
    ctx.quadraticCurveTo(0, 44, -42, -12);
    ctx.closePath();
    ctx.fill();

    // Soft scoop neckline edge
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-40, 22);
    ctx.quadraticCurveTo(0, 56, 40, 22);
    ctx.stroke();

    // Tailored dark blazer
    const blazerGrad = ctx.createLinearGradient(-150, 0, 150, 140);
    blazerGrad.addColorStop(0, '#1E293B');
    blazerGrad.addColorStop(0.5, '#0F172A');
    blazerGrad.addColorStop(1, '#1E293B');
    ctx.fillStyle = blazerGrad;
    ctx.beginPath();
    ctx.moveTo(-42, -14);
    ctx.quadraticCurveTo(-105, 6, -144, 44);
    ctx.lineTo(-164, 170);
    ctx.lineTo(164, 170);
    ctx.lineTo(144, 44);
    ctx.quadraticCurveTo(105, 6, 42, -14);
    ctx.lineTo(48, 18);
    ctx.lineTo(0, 126);
    ctx.lineTo(-48, 18);
    ctx.closePath();
    ctx.fill();

    // Sleek shawl lapels
    for (const side of [-1, 1] as const) {
      ctx.save();
      ctx.scale(side, 1);
      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.moveTo(41, -14);
      ctx.quadraticCurveTo(64, 24, 52, 54);
      ctx.lineTo(2, 126);
      ctx.lineTo(42, 14);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.09)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();
    }
    drawNeckShadow(34, 14);
  } else if (attireId === 'shirt-female') {
    // Crisp women's white collared office blouse
    const blouseGrad = ctx.createLinearGradient(-140, 0, 140, 130);
    blouseGrad.addColorStop(0, '#E2E8F0');
    blouseGrad.addColorStop(0.3, '#FFFFFF');
    blouseGrad.addColorStop(0.7, '#F8FAFC');
    blouseGrad.addColorStop(1, '#CBD5E1');

    ctx.fillStyle = blouseGrad;
    ctx.beginPath();
    ctx.moveTo(-38, -14);
    ctx.quadraticCurveTo(-104, 6, -142, 44);
    ctx.lineTo(-162, 165);
    ctx.lineTo(162, 165);
    ctx.lineTo(142, 44);
    ctx.quadraticCurveTo(104, 6, 38, -14);
    ctx.quadraticCurveTo(18, 30, 0, 46);
    ctx.quadraticCurveTo(-18, 30, -38, -14);
    ctx.closePath();
    ctx.fill();

    // Open V-collar flaps
    for (const side of [-1, 1] as const) {
      ctx.save();
      ctx.scale(side, 1);
      ctx.shadowColor = 'rgba(15, 23, 42, 0.14)';
      ctx.shadowBlur = 4;
      ctx.shadowOffsetY = 2;
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(38, -15);
      ctx.quadraticCurveTo(54, 14, 42, 42);
      ctx.lineTo(6, 40);
      ctx.quadraticCurveTo(26, 16, 33, -15);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 1.1;
      ctx.stroke();
      ctx.restore();
    }

    // Minimal pearl buttons below V-neck
    for (const by of [66, 98, 130]) {
      ctx.fillStyle = '#E2E8F0';
      ctx.beginPath();
      ctx.arc(0, by, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
    drawNeckShadow(32, 16);
  } else if (attireId === 'aodai-female') {
    // Traditional Vietnamese White Áo Dài (mandarin collar + raglan sleeve seams)
    const silkGrad = ctx.createLinearGradient(-145, 0, 145, 140);
    silkGrad.addColorStop(0, '#E2E8F0');
    silkGrad.addColorStop(0.28, '#FFFFFF');
    silkGrad.addColorStop(0.55, '#F8FAFC');
    silkGrad.addColorStop(1, '#CBD5E1');

    ctx.fillStyle = silkGrad;
    ctx.beginPath();
    ctx.moveTo(-36, -12);
    ctx.quadraticCurveTo(-102, 8, -142, 46);
    ctx.lineTo(-162, 168);
    ctx.lineTo(162, 168);
    ctx.lineTo(142, 46);
    ctx.quadraticCurveTo(102, 8, 36, -12);
    ctx.closePath();
    ctx.fill();

    // Mandarin standing collar (cổ tàu truyền thống)
    const collarGrad = ctx.createLinearGradient(-36, -24, 36, 4);
    collarGrad.addColorStop(0, '#E2E8F0');
    collarGrad.addColorStop(0.5, '#FFFFFF');
    collarGrad.addColorStop(1, '#E2E8F0');
    ctx.fillStyle = collarGrad;
    ctx.beginPath();
    ctx.moveTo(-36, -24);
    ctx.quadraticCurveTo(0, -14, 36, -24);
    ctx.lineTo(39, -2);
    ctx.quadraticCurveTo(0, 10, -39, -2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Delicate diagonal raglan seams characteristic of Áo dài
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.5)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-36, -2);
    ctx.quadraticCurveTo(-68, 42, -96, 118);
    ctx.moveTo(36, -2);
    ctx.quadraticCurveTo(68, 42, 96, 118);
    ctx.stroke();

    // Subtle tiny collar clasp accent
    ctx.fillStyle = '#CBD5E1';
    ctx.beginPath();
    ctx.arc(0, -8, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}
