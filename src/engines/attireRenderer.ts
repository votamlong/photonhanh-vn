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

export interface GarmentPlacementOptions {
  attireX?: number; // -0.18..0.18
  attireY?: number; // -0.25..0.25
  attireScale?: number; // 0.75..1.35
  attireTilt?: number; // -10..10 degrees
  attireBrightness?: number; // -30..30
  hideOldClothes?: boolean;
  bgColor?: string;
  bgRemoved?: boolean;
}

function skinProb(r: number, g: number, b: number): number {
  const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
  const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
  const y = 0.299 * r + 0.587 * g + 0.114 * b;
  if (y < 42 || y > 248) return 0;
  const cbDist = cb < 78 ? (78 - cb) / 15 : cb > 129 ? (cb - 129) / 15 : 0;
  const crDist = cr < 131 ? (131 - cr) / 15 : cr > 177 ? (cr - 177) / 15 : 0;
  const d = Math.max(cbDist, crDist);
  return d >= 1 ? 0 : 1 - d;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length === 6) {
    return [
      parseInt(clean.slice(0, 2), 16) || 0,
      parseInt(clean.slice(2, 4), 16) || 102,
      parseInt(clean.slice(4, 6), 16) || 204,
    ];
  }
  return [0, 102, 204];
}

/**
 * Cleanly conceals the person's old clothes/shoulders below the collarbone AND seamlessly
 * fills any old-collar fabric inside the new V-neck opening with the person's sampled real neck skin tone,
 * so the new photographed collar hugs the real neck with ZERO old clothing peeking behind it!
 */
function prepareCleanNeckAndShoulders(
  ctx: CanvasRenderingContext2D,
  outW: number,
  outH: number,
  centerX: number,
  collarTopY: number,
  targetW: number,
  targetH: number,
  bgColor: string,
  bgRemoved: boolean
): void {
  const imgData = ctx.getImageData(0, 0, outW, outH);
  const data = imgData.data;

  // 1. Sample real background color from upper-left & upper-right studio areas (matches radial gradient!)
  let bgR = 0,
    bgG = 102,
    bgB = 204;
  if (bgRemoved) {
    [bgR, bgG, bgB] = hexToRgb(bgColor);
  } else {
    let sr = 0,
      sg = 0,
      sb = 0,
      cnt = 0;
    const sampleY = Math.round(outH * 0.15);
    for (const sx of [Math.round(outW * 0.06), Math.round(outW * 0.94)]) {
      for (let dy = -4; dy <= 4; dy++) {
        const py = Math.max(0, Math.min(outH - 1, sampleY + dy));
        const p = (py * outW + sx) * 4;
        sr += data[p];
        sg += data[p + 1];
        sb += data[p + 2];
        cnt++;
      }
    }
    if (cnt > 0) {
      bgR = Math.round(sr / cnt);
      bgG = Math.round(sg / cnt);
      bgB = Math.round(sb / cnt);
    }
  }

  // 2. Measure the person's ACTUAL neck left/right edges & exact skin color right above the collar!
  //    This adapts automatically to a thin child's neck OR a broader adult neck — zero boxy tabs on the background!
  let neckR = 222,
    neckG = 178,
    neckB = 152,
    neckCount = 0;
  const maxScanHalfW = Math.round(targetW * 0.14);
  const neckSampleY0 = Math.max(0, Math.round(collarTopY - targetH * 0.14));
  const neckSampleY1 = Math.max(neckSampleY0 + 3, Math.round(collarTopY - targetH * 0.03));
  const scanX0 = Math.max(0, Math.round(centerX - maxScanHalfW));
  const scanX1 = Math.min(outW - 1, Math.round(centerX + maxScanHalfW));

  let nSumR = 0,
    nSumG = 0,
    nSumB = 0;
  let measuredLeftSum = 0,
    measuredRightSum = 0,
    measuredRows = 0;

  for (let y = neckSampleY0; y <= neckSampleY1; y++) {
    let rowMinX = outW;
    let rowMaxX = -1;
    for (let x = scanX0; x <= scanX1; x++) {
      const p = (y * outW + x) * 4;
      if (skinProb(data[p], data[p + 1], data[p + 2]) > 0.38) {
        if (x < rowMinX) rowMinX = x;
        if (x > rowMaxX) rowMaxX = x;
        nSumR += data[p];
        nSumG += data[p + 1];
        nSumB += data[p + 2];
        neckCount++;
      }
    }
    if (rowMaxX - rowMinX > targetW * 0.05) {
      measuredLeftSum += rowMinX;
      measuredRightSum += rowMaxX;
      measuredRows++;
    }
  }
  if (neckCount > 12) {
    neckR = nSumR / neckCount;
    neckG = nSumG / neckCount;
    neckB = nSumB / neckCount;
  }

  // Exact measured real neck column (falls back to safe default if obscured)
  const realNeckLeft =
    measuredRows > 2 ? measuredLeftSum / measuredRows : centerX - targetW * 0.082;
  const realNeckRight =
    measuredRows > 2 ? measuredRightSum / measuredRows : centerX + targetW * 0.082;
  const realNeckCx = (realNeckLeft + realNeckRight) * 0.5;
  const realNeckHalfW = Math.max(targetW * 0.045, (realNeckRight - realNeckLeft) * 0.5);

  // Compute subtle studio backdrop gradient matching buildCutoutCanvas when bgRemoved
  const isWhiteBg = bgColor.toUpperCase() === '#FFFFFF';
  const getBackdropAt = (x: number, y: number): [number, number, number] => {
    if (!bgRemoved || isWhiteBg) return [bgR, bgG, bgB];
    const dist = Math.hypot((x - outW * 0.5) / (outW * 0.72), (y - outH * 0.45) / (outH * 0.72));
    const t = Math.max(0, Math.min(1, dist));
    const r = bgR + (1 - t) * (255 - bgR) * 0.09 - t * (bgR - 15) * 0.07;
    const g = bgG + (1 - t) * (255 - bgG) * 0.09 - t * (bgG - 23) * 0.07;
    const b = bgB + (1 - t) * (255 - bgB) * 0.09 - t * (bgB - 42) * 0.07;
    return [r, g, b];
  };

  // 3. Clean old shoulders outside the REAL neck column AND seamlessly continue real neck skin into the V-neck!
  const startY = Math.max(0, Math.round(collarTopY - targetH * 0.16));
  const featherPx = Math.max(3, targetW * 0.012);

  for (let y = startY; y < outH; y++) {
    const relY = (y - collarTopY) / Math.max(1, targetH); // 0 at collar top, ~0.24 at collar V bottom
    // Neck tapers very gently downward toward the collar opening (matches real anatomy)
    const neckWAtY = realNeckHalfW * (1 + Math.max(0, relY) * 0.14);

    for (let x = 0; x < outW; x++) {
      const dxFromNeck = Math.abs(x - realNeckCx);
      const p = (y * outW + x) * 4;
      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];
      const sProb = skinProb(r, g, b);

      // A) Outside the REAL measured neck cylinder -> restore clean studio backdrop (zero old shoulders & zero peach tabs!)
      const clearStartRelY = -0.11;
      if (dxFromNeck > neckWAtY + 1 && relY > clearStartRelY) {
        // Protect real chin/jaw skin high up near center
        if (relY < -0.02 && dxFromNeck < neckWAtY * 1.35 && sProb > 0.42) continue;

        const blendX = Math.min(1, (dxFromNeck - neckWAtY) / featherPx);
        const blendY = Math.min(1, (relY - clearStartRelY) / 0.045);
        const blend = blendX * blendY;
        const [br, bg, bb] = getBackdropAt(x, y);
        data[p] = Math.round(r * (1 - blend) + br * blend);
        data[p + 1] = Math.round(g * (1 - blend) + bg * blend);
        data[p + 2] = Math.round(b * (1 - blend) + bb * blend);
      }
      // B) Strictly INSIDE the REAL measured neck cylinder below collarTopY:
      //    Smoothly blend into clean sampled neck skin with natural cylindrical shading (erases ALL old collar seams/stripes!)
      else if (dxFromNeck <= neckWAtY + 1 && relY > -0.02 && relY < 0.36) {
        // Never overwrite pixels that are already clean studio background
        const [br, bg, bb] = getBackdropAt(x, y);
        const bgDist = Math.hypot(r - br, g - bg, b - bb);
        if (bgDist < 42) continue;

        const verticalRamp = Math.min(1, (relY + 0.02) / 0.075);
        // Smoothstep ramp so transition from real upper neck into collar cavity has zero visible line
        const smoothV = verticalRamp * verticalRamp * (3 - 2 * verticalRamp);
        const edgeFade = Math.min(1, (neckWAtY + 1 - dxFromNeck) / Math.max(2, featherPx * 0.7));
        const blend = smoothV * edgeFade;

        const normDx = dxFromNeck / Math.max(1, neckWAtY);
        const sideShade = 1 - normDx * normDx * 0.11;
        const depthShade = 1 - Math.max(0, relY) * 0.16;
        const shade = sideShade * depthShade;

        data[p] = Math.round(r * (1 - blend) + neckR * shade * blend);
        data[p + 1] = Math.round(g * (1 - blend) + neckG * shade * blend);
        data[p + 2] = Math.round(b * (1 - blend) + neckB * shade * blend);
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);
}

/**
 * Composites a real DSLR-photographed transparent PNG garment onto the ID photo frame
 * with automatic old-clothes cleanup, neck skin continuity, collar-rim contact shadow, and brightness matching.
 */
export function drawRealGarmentPng(
  ctx: CanvasRenderingContext2D,
  outW: number,
  outH: number,
  garmentImg: HTMLImageElement,
  opts: GarmentPlacementOptions = {}
): void {
  const natW = garmentImg.naturalWidth;
  const natH = garmentImg.naturalHeight;
  if (!natW || !natH) return;

  const {
    attireX = 0,
    attireY = 0,
    attireScale = 1,
    attireTilt = 0,
    attireBrightness = 0,
    hideOldClothes = true,
    bgColor = '#0066CC',
    bgRemoved = true,
  } = opts;

  const aspect = natH / natW;
  const targetW = outW * 1.15 * attireScale;
  const targetH = targetW * aspect;

  const centerX = outW * (0.5 + attireX * 0.55);
  // Anatomical base-of-neck alignment (~61.5% down 3x4 frame) so collar hugs real neck snugly
  const drawY = outH * (0.615 + attireY * 0.55);

  // Step 1: Automatically clean old clothes/shoulders and ensure seamless real neck skin inside collar!
  if (hideOldClothes) {
    prepareCleanNeckAndShoulders(
      ctx,
      outW,
      outH,
      centerX,
      drawY,
      targetW,
      targetH,
      bgColor,
      bgRemoved
    );
  }

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  ctx.translate(centerX, drawY + targetH * 0.25);
  if (attireTilt !== 0) {
    ctx.rotate((attireTilt * Math.PI) / 180);
  }

  // Step 2: Realistic anatomical ambient-occlusion contact shadow hugging the collar onto the neck skin
  const collarShadow = ctx.createRadialGradient(
    0,
    -targetH * 0.10,
    targetW * 0.055,
    0,
    -targetH * 0.08,
    targetW * 0.145
  );
  collarShadow.addColorStop(0, 'rgba(65, 36, 22, 0)');
  collarShadow.addColorStop(0.68, 'rgba(55, 30, 18, 0.16)');
  collarShadow.addColorStop(1, 'rgba(30, 18, 12, 0)');
  ctx.fillStyle = collarShadow;
  ctx.beginPath();
  ctx.ellipse(0, -targetH * 0.09, targetW * 0.15, targetH * 0.14, 0, 0, Math.PI * 2);
  ctx.fill();

  // Step 3: Draw the real photographed transparent PNG garment with optional exposure matching
  if (attireBrightness !== 0) {
    ctx.filter = `brightness(${100 + attireBrightness}%)`;
  }

  ctx.drawImage(garmentImg, -targetW / 2, -targetH * 0.25, targetW, targetH);
  ctx.restore();
}

export function drawStudioAttire(
  ctx: CanvasRenderingContext2D,
  outW: number,
  outH: number,
  attireId: AttireId,
  opts: GarmentPlacementOptions = {}
): void {
  if (attireId === 'none') return;
  const img = getCachedStudioAttire(attireId);
  if (!img) return;
  drawRealGarmentPng(ctx, outW, outH, img, opts);
}
