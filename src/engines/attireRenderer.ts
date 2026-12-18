import type { AttireId } from '../types/editor';

export const STUDIO_ATTIRE_URLS: Record<Exclude<AttireId, 'none'>, string> = {
  'shirt-male': './attires/shirt-male.png',
  'vest-male': './attires/vest-male.png',
  'vest-female': './attires/vest-female.png',
  'shirt-female': './attires/shirt-female.png',
  'aodai-female': './attires/aodai-female.png',
};

const attireCache = new Map<string, HTMLImageElement>();
const pendingLoads = new Map<string, Promise<HTMLImageElement | null>>();

export function getCachedStudioAttire(attireId: AttireId): HTMLImageElement | null {
  if (attireId === 'none') return null;
  return attireCache.get(attireId) ?? null;
}

export function loadStudioAttire(attireId: AttireId): Promise<HTMLImageElement | null> {
  if (attireId === 'none') return Promise.resolve(null);
  const cached = attireCache.get(attireId);
  if (cached) return Promise.resolve(cached);

  const existing = pendingLoads.get(attireId);
  if (existing) return existing;

  const url = STUDIO_ATTIRE_URLS[attireId];
  const promise = new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      attireCache.set(attireId, img);
      pendingLoads.delete(attireId);
      resolve(img);
    };
    img.onerror = () => {
      pendingLoads.delete(attireId);
      resolve(null);
    };
    img.src = url;
  });

  pendingLoads.set(attireId, promise);
  return promise;
}

/**
 * Composites a real DSLR-photographed transparent PNG garment onto the ID photo frame.
 * Anchors naturally at the collarbone/shoulders so shoulders extend flush to the bottom
 * of the ID card with zero floating gap and optional studio brightness matching.
 */
export function drawRealGarmentPng(
  ctx: CanvasRenderingContext2D,
  outW: number,
  outH: number,
  garmentImg: HTMLImageElement,
  attireY: number, // -0.25..0.25
  attireScale: number, // 0.75..1.35
  attireBrightness = 0 // -30..30
): void {
  const natW = garmentImg.naturalWidth;
  const natH = garmentImg.naturalHeight;
  if (!natW || !natH) return;

  const aspect = natH / natW;
  // Wide natural studio shoulder fit so real collar aligns at ~67-70% of ID frame height
  // and torso extends cleanly past the bottom edge
  const targetW = outW * 1.12 * attireScale;
  const targetH = targetW * aspect;

  const drawX = (outW - targetW) / 2;
  // Base Y places the top of the collar neatly at the base of the neck (~65% down the 3x4 ID frame)
  const drawY = outH * (0.655 + attireY * 0.55);

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  // Soft realistic neck-to-collar contact shadow behind the front collar opening
  const shadowGrad = ctx.createRadialGradient(
    outW * 0.5,
    drawY + targetH * 0.14,
    targetW * 0.04,
    outW * 0.5,
    drawY + targetH * 0.17,
    targetW * 0.22
  );
  shadowGrad.addColorStop(0, 'rgba(15, 23, 42, 0.16)');
  shadowGrad.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = shadowGrad;
  ctx.beginPath();
  ctx.ellipse(
    outW * 0.5,
    drawY + targetH * 0.16,
    targetW * 0.22,
    targetH * 0.09,
    0,
    0,
    Math.PI * 2
  );
  ctx.fill();

  if (attireBrightness !== 0) {
    ctx.filter = `brightness(${100 + attireBrightness}%)`;
  }

  ctx.drawImage(garmentImg, drawX, drawY, targetW, targetH);
  ctx.restore();
}

export function drawStudioAttire(
  ctx: CanvasRenderingContext2D,
  outW: number,
  outH: number,
  attireId: AttireId,
  attireY: number,
  attireScale: number,
  attireBrightness = 0
): void {
  if (attireId === 'none') return;
  const img = getCachedStudioAttire(attireId);
  if (!img) return;
  drawRealGarmentPng(ctx, outW, outH, img, attireY, attireScale, attireBrightness);
}
