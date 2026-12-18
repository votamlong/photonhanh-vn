import type {
  BlemishSpot,
  IdPhotoState,
  MaskBrushStroke,
  QuickEditState,
  QuickFilterId,
  QuickFixId,
  SegmentationResult,
  SkinPreset,
  WatermarkConfig,
} from '../types/editor';
import { ID_SIZE_SPECS } from '../types/editor';
import { refineAlphaMask } from './segmentation';
import { drawStudioAttire } from './attireRenderer';

function clampByte(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : v | 0;
}

/**
 * Create a fast working preview canvas (maxDim px on longest edge) for smooth 60fps slider adjustments.
 */
export function createPreviewCanvas(
  source: HTMLImageElement | HTMLCanvasElement,
  maxDim = 960
): HTMLCanvasElement {
  const srcW = source instanceof HTMLImageElement ? source.naturalWidth : source.width;
  const srcH = source instanceof HTMLImageElement ? source.naturalHeight : source.height;
  const scale = Math.min(1, maxDim / Math.max(srcW, srcH));
  const w = Math.max(1, Math.round(srcW * scale));
  const h = Math.max(1, Math.round(srcH * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, w, h);
  return canvas;
}

/**
 * Separable RGB box blur (O(N) regardless of radius).
 */
function boxBlurRGB(
  src: Uint8ClampedArray,
  width: number,
  height: number,
  radius: number
): Uint8ClampedArray {
  const r = Math.max(1, Math.min(24, Math.round(radius)));
  const tmp = new Uint8ClampedArray(src.length);
  const dst = new Uint8ClampedArray(src.length);
  const win = r * 2 + 1;

  // Horizontal
  for (let y = 0; y < height; y++) {
    let sr = 0,
      sg = 0,
      sb = 0;
    const row = y * width;
    for (let x = -r; x <= r; x++) {
      const cx = x < 0 ? 0 : x >= width ? width - 1 : x;
      const p = (row + cx) * 4;
      sr += src[p];
      sg += src[p + 1];
      sb += src[p + 2];
    }
    for (let x = 0; x < width; x++) {
      const outP = (row + x) * 4;
      tmp[outP] = (sr / win) | 0;
      tmp[outP + 1] = (sg / win) | 0;
      tmp[outP + 2] = (sb / win) | 0;
      tmp[outP + 3] = src[outP + 3];

      const remX = x - r < 0 ? 0 : x - r;
      const addX = x + r + 1 >= width ? width - 1 : x + r + 1;
      const remP = (row + remX) * 4;
      const addP = (row + addX) * 4;
      sr += src[addP] - src[remP];
      sg += src[addP + 1] - src[remP + 1];
      sb += src[addP + 2] - src[remP + 2];
    }
  }

  // Vertical
  for (let x = 0; x < width; x++) {
    let sr = 0,
      sg = 0,
      sb = 0;
    for (let y = -r; y <= r; y++) {
      const cy = y < 0 ? 0 : y >= height ? height - 1 : y;
      const p = (cy * width + x) * 4;
      sr += tmp[p];
      sg += tmp[p + 1];
      sb += tmp[p + 2];
    }
    for (let y = 0; y < height; y++) {
      const outP = (y * width + x) * 4;
      dst[outP] = (sr / win) | 0;
      dst[outP + 1] = (sg / win) | 0;
      dst[outP + 2] = (sb / win) | 0;
      dst[outP + 3] = tmp[outP + 3];

      const remY = y - r < 0 ? 0 : y - r;
      const addY = y + r + 1 >= height ? height - 1 : y + r + 1;
      const remP = (remY * width + x) * 4;
      const addP = (addY * width + x) * 4;
      sr += tmp[addP] - tmp[remP];
      sg += tmp[addP + 1] - tmp[remP + 1];
      sb += tmp[addP + 2] - tmp[remP + 2];
    }
  }

  return dst;
}

/**
 * Computes soft skin-tone probability in YCbCr space (0..1) for natural human skin tones.
 */
function skinProbability(r: number, g: number, b: number): number {
  const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
  const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
  const y = 0.299 * r + 0.587 * g + 0.114 * b;

  if (y < 42 || y > 248) return 0;

  // Soft trapezoidal membership around Cb [77..128], Cr [132..176]
  const cbDist = cb < 80 ? (80 - cb) / 14 : cb > 127 ? (cb - 127) / 14 : 0;
  const crDist = cr < 133 ? (133 - cr) / 14 : cr > 175 ? (cr - 175) / 14 : 0;
  const d = Math.max(cbDist, crDist);
  if (d >= 1) return 0;
  return 1 - d;
}

/**
 * Natural frequency-separation style edge-preserving skin retouching for REAL human portraits.
 * Smooths uneven blotches/blemishes on skin tones while preserving sharp features (eyes, brows, lashes, hair)
 * AND re-injecting fine real-skin micro-texture so skin NEVER looks waxy or plastic.
 */
function applySkinRetouch(
  imgData: ImageData,
  strength: number, // 0..1
  brightLift: number // 0..0.18
): void {
  if (strength <= 0 && brightLift <= 0) return;

  const { data, width, height } = imgData;
  const lowFreqRadius = Math.max(2, Math.round(Math.min(width, height) * 0.011));
  const fineRadius = Math.max(1, Math.round(Math.min(width, height) * 0.0022));
  const blurred = strength > 0 ? boxBlurRGB(data, width, height, lowFreqRadius) : null;
  const microBlur = strength > 0 ? boxBlurRGB(data, width, height, fineRadius) : null;

  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];

    const skinW = skinProbability(r, g, b);
    let nr = r;
    let ng = g;
    let nb = b;

    if (blurred && microBlur && strength > 0 && skinW > 0.02) {
      const br = blurred[i];
      const bg = blurred[i + 1];
      const bb = blurred[i + 2];

      // Bilateral edge guard: preserve sharp boundaries (eyes, lashes, brows, nostrils, lips, hair)
      const diff = (Math.abs(r - br) + Math.abs(g - bg) + Math.abs(b - bb)) / 3;
      const edgePreserve = Math.exp(-(diff * diff) / (2 * 18 * 18));
      const mix = strength * 0.56 * skinW * edgePreserve;

      // Re-inject subtle real micro-texture (high-frequency pores) so skin stays 100% authentic, never plastic
      const poreKeep = 0.34;
      const hiR = (r - microBlur[i]) * poreKeep;
      const hiG = (g - microBlur[i + 1]) * poreKeep;
      const hiB = (b - microBlur[i + 2]) * poreKeep;

      nr = r + (br - r) * mix + hiR * mix;
      ng = g + (bg - g) * mix + hiG * mix;
      nb = b + (bb - b) * mix + hiB * mix;
    }

    if (brightLift > 0) {
      // Gentle natural studio lift preserving highlights and natural skin undertone
      const lum = (0.299 * nr + 0.587 * ng + 0.114 * nb) / 255;
      const shadowWeight = (1 - lum) * (0.48 + 0.52 * skinW);
      const boost = 1 + brightLift * 0.85 * shadowWeight;
      nr = nr * boost + brightLift * 10 * skinW;
      ng = ng * boost + brightLift * 8 * skinW;
      nb = nb * boost + brightLift * 7.5 * skinW;
    }

    data[i] = clampByte(nr);
    data[i + 1] = clampByte(ng);
    data[i + 2] = clampByte(nb);
  }
}

/**
 * Unsharp Mask sharpening with halo clamping.
 */
function applyUnsharpMask(imgData: ImageData, amount: number): void {
  if (amount <= 0) return;
  const { data, width, height } = imgData;
  const radius = Math.max(1, Math.round(Math.min(width, height) * 0.0035));
  const blurred = boxBlurRGB(data, width, height, radius);
  const gain = amount * 1.45;

  for (let i = 0; i < data.length; i += 4) {
    for (let c = 0; c < 3; c++) {
      const orig = data[i + c];
      const diff = orig - blurred[i + c];
      // Threshold tiny noise while sharpening real edges
      if (Math.abs(diff) > 3) {
        data[i + c] = clampByte(orig + diff * gain);
      }
    }
  }
}

/**
 * Adaptive document B&W enhancement (ideal for photocopying/printing IDs, papers, notes).
 */
function applyCrispDocumentBW(imgData: ImageData): void {
  const { data, width, height } = imgData;
  const localRadius = Math.max(8, Math.round(Math.min(width, height) * 0.025));
  const bg = boxBlurRGB(data, width, height, localRadius);

  for (let i = 0; i < data.length; i += 4) {
    const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    const bgLum = Math.max(25, 0.299 * bg[i] + 0.587 * bg[i + 1] + 0.114 * bg[i + 2]);

    // Normalize uneven lighting by dividing by local background luminance
    const normalized = (lum / bgLum) * 238;
    // Strong clean S-curve contrast for crisp ink on bright paper
    let v = (normalized - 135) * 2.1 + 148;
    if (v > 235) v = 255;
    if (v < 28) v = Math.max(0, v * 0.5);

    const byte = clampByte(v);
    data[i] = byte;
    data[i + 1] = byte;
    data[i + 2] = byte;
  }
}

/**
 * Analyzes image histogram & color cast to compute 1-click Auto Enhance slider presets.
 */
export function computeAutoEnhanceValues(
  source: HTMLImageElement | HTMLCanvasElement
): { brightness: number; contrast: number; saturation: number; warmth: number } {
  const sample = createPreviewCanvas(source, 240);
  const ctx = sample.getContext('2d', { willReadFrequently: true })!;
  const { data } = ctx.getImageData(0, 0, sample.width, sample.height);

  const hist = new Uint32Array(256);
  let sumR = 0,
    sumG = 0,
    sumB = 0,
    sumSat = 0;
  const total = sample.width * sample.height;

  for (let i = 0; i < data.length; i += 4) {
    const r = data[i],
      g = data[i + 1],
      b = data[i + 2];
    sumR += r;
    sumG += g;
    sumB += b;
    const lum = clampByte(0.299 * r + 0.587 * g + 0.114 * b);
    hist[lum]++;
    const mx = Math.max(r, g, b);
    const mn = Math.min(r, g, b);
    sumSat += mx > 0 ? (mx - mn) / mx : 0;
  }

  let acc = 0;
  let p05 = 0,
    p50 = 128,
    p95 = 255;
  for (let v = 0; v < 256; v++) {
    acc += hist[v];
    if (acc >= total * 0.05 && p05 === 0) p05 = v;
    if (acc >= total * 0.5 && p50 === 128) p50 = v;
    if (acc >= total * 0.95) {
      p95 = v;
      break;
    }
  }

  const avgR = sumR / total;
  const avgB = sumB / total;
  const avgSat = sumSat / total;

  // Brightness target midtone ~132
  const brightness = Math.max(-18, Math.min(24, Math.round((132 - p50) * 0.35)));
  // Contrast boost if dynamic range is narrow
  const dynamicRange = Math.max(40, p95 - p05);
  const contrast = Math.max(4, Math.min(26, Math.round(((225 - dynamicRange) / 225) * 32 + 6)));
  // Saturation gentle pop
  const saturation = avgSat < 0.35 ? 18 : avgSat < 0.5 ? 12 : 6;
  // Subtle white-balance warmth correction
  const rbDiff = avgB - avgR;
  const warmth = Math.max(-12, Math.min(12, Math.round(rbDiff * 0.18)));

  return { brightness, contrast, saturation, warmth };
}

/**
 * Applies color adjustments, fix presets, and everyday filters in a single fast pass.
 */
function applyColorPipeline(
  imgData: ImageData,
  opts: {
    brightness: number;
    contrast: number;
    saturation: number;
    warmth: number;
    fixPreset: QuickFixId;
    filter: QuickFilterId;
  }
): void {
  const { data } = imgData;
  const { brightness, contrast, saturation, warmth, fixPreset, filter } = opts;

  // Special full-document B&W pass
  if (fixPreset === 'doc-bw') {
    applyCrispDocumentBW(imgData);
    return;
  }

  // Combine user sliders with everyday filter deltas
  let bDelta = brightness;
  let cDelta = contrast;
  let sDelta = saturation;
  let wDelta = warmth;
  let forceBW = false;
  let sepiaMix = 0;
  let shadowLift = 0;
  let highlightCompress = 0;

  if (fixPreset === 'backlight') {
    shadowLift = 0.52;
    cDelta += 8;
    sDelta += 10;
  } else if (fixPreset === 'reduce-glare') {
    highlightCompress = 0.45;
    bDelta -= 6;
    cDelta += 10;
    wDelta += 4;
  }

  switch (filter) {
    case 'bright-clear':
      bDelta += 10;
      cDelta += 10;
      sDelta += 8;
      wDelta -= 4;
      break;
    case 'vibrant':
      bDelta += 4;
      cDelta += 12;
      sDelta += 28;
      wDelta += 6;
      break;
    case 'soft-portrait':
      bDelta += 7;
      cDelta -= 4;
      sDelta += 6;
      wDelta += 8;
      shadowLift = Math.max(shadowLift, 0.18);
      break;
    case 'sharp-doc':
      bDelta += 8;
      cDelta += 28;
      sDelta -= 30;
      break;
    case 'light-vintage':
      bDelta += 2;
      cDelta += 4;
      sDelta -= 14;
      wDelta += 14;
      sepiaMix = 0.18;
      break;
    case 'bw':
      forceBW = true;
      cDelta += 12;
      break;
    default:
      break;
  }

  const contrastFactor = Math.pow((cDelta + 100) / 100, 1.35);
  const brightOffset = bDelta * 2.1;
  const satFactor = Math.max(0, 1 + sDelta / 100);
  const warmR = wDelta * 0.72;
  const warmB = -wDelta * 0.72;

  for (let i = 0; i < data.length; i += 4) {
    let r = data[i];
    let g = data[i + 1];
    let b = data[i + 2];

    // Shadow recovery (backlight rescue)
    if (shadowLift > 0) {
      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      const boost = 1 + shadowLift * Math.pow(1 - lum, 2.2) * 1.45;
      r *= boost;
      g *= boost;
      b *= boost;
    }

    // Highlight compression (glare reduction)
    if (highlightCompress > 0) {
      const compress = (v: number) => {
        if (v <= 170) return v;
        const excess = (v - 170) / 85;
        return 170 + (1 - highlightCompress * 0.55) * excess * 85 - highlightCompress * 18 * excess * excess;
      };
      r = compress(r);
      g = compress(g);
      b = compress(b);
    }

    // Brightness + Contrast
    r = (r - 128) * contrastFactor + 128 + brightOffset;
    g = (g - 128) * contrastFactor + 128 + brightOffset;
    b = (b - 128) * contrastFactor + 128 + brightOffset;

    // Warmth
    r += warmR;
    b += warmB;

    // Saturation or B&W
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    if (forceBW) {
      r = lum;
      g = lum;
      b = lum;
    } else if (satFactor !== 1) {
      r = lum + (r - lum) * satFactor;
      g = lum + (g - lum) * satFactor;
      b = lum + (b - lum) * satFactor;
    }

    // Light vintage warmth tint
    if (sepiaMix > 0) {
      const sr = r * 0.393 + g * 0.769 + b * 0.189;
      const sg = r * 0.349 + g * 0.686 + b * 0.168;
      const sb = r * 0.272 + g * 0.534 + b * 0.131;
      r = r * (1 - sepiaMix) + sr * sepiaMix;
      g = g * (1 - sepiaMix) + sg * sepiaMix;
      b = b * (1 - sepiaMix) + sb * sepiaMix;
    }

    data[i] = clampByte(r);
    data[i + 1] = clampByte(g);
    data[i + 2] = clampByte(b);
  }
}

/**
 * Seamless radial ring-sampled spot healing (Cọ tẩy mụn / xóa khuyết điểm).
 * Replaces each tapped blemish circle by blending clean skin pixels from the surrounding outer ring.
 */
export function applyBlemishSpots(imgData: ImageData, spots: BlemishSpot[]): void {
  if (!spots || spots.length === 0) return;
  const { data, width, height } = imgData;
  const minDim = Math.min(width, height);
  const srcCopy = new Uint8ClampedArray(data);

  for (const spot of spots) {
    const cx = Math.round(spot.x * width);
    const cy = Math.round(spot.y * height);
    const rad = Math.max(4, Math.round(spot.r * minDim));
    const sampleRad = rad * 1.65;

    // Sample 16 points around the surrounding ring to estimate clean skin color & micro-texture
    const ringColors: Array<[number, number, number]> = [];
    for (let k = 0; k < 16; k++) {
      const ang = (k / 16) * Math.PI * 2;
      const sx = Math.max(0, Math.min(width - 1, Math.round(cx + Math.cos(ang) * sampleRad)));
      const sy = Math.max(0, Math.min(height - 1, Math.round(cy + Math.sin(ang) * sampleRad)));
      const sp = (sy * width + sx) * 4;
      ringColors.push([srcCopy[sp], srcCopy[sp + 1], srcCopy[sp + 2]]);
    }

    const x0 = Math.max(0, cx - rad);
    const x1 = Math.min(width - 1, cx + rad);
    const y0 = Math.max(0, cy - rad);
    const y1 = Math.min(height - 1, cy + rad);

    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const dx = x - cx;
        const dy = y - cy;
        const dist = Math.hypot(dx, dy);
        if (dist > rad) continue;

        // Smooth cosine feathering from center (1.0) to edge (0.0)
        const t = dist / rad;
        const blend = 0.5 * (1 + Math.cos(Math.PI * t));

        // Weighted interpolation from surrounding ring based on directional proximity
        let wr = 0,
          wg = 0,
          wb = 0,
          wSum = 0;
        for (let k = 0; k < 16; k++) {
          const ang = (k / 16) * Math.PI * 2;
          const rx = Math.cos(ang) * sampleRad;
          const ry = Math.sin(ang) * sampleRad;
          const d2 = (dx - rx) * (dx - rx) + (dy - ry) * (dy - ry) + 4;
          const w = 1 / d2;
          wr += ringColors[k][0] * w;
          wg += ringColors[k][1] * w;
          wb += ringColors[k][2] * w;
          wSum += w;
        }

        const p = (y * width + x) * 4;
        const hr = wr / wSum;
        const hg = wg / wSum;
        const hb = wb / wSum;

        data[p] = clampByte(data[p] * (1 - blend) + hr * blend);
        data[p + 1] = clampByte(data[p + 1] * (1 - blend) + hg * blend);
        data[p + 2] = clampByte(data[p + 2] * (1 - blend) + hb * blend);
      }
    }
  }
}

/**
 * Neutralizes warm indoor yellow / green fluorescent light casts (Khử ám vàng đèn tuýp).
 */
function applyRemoveYellowCast(imgData: ImageData): void {
  const { data } = imgData;
  let sumR = 0,
    sumG = 0,
    sumB = 0;
  let count = 0;
  for (let i = 0; i < data.length; i += 16) {
    sumR += data[i];
    sumG += data[i + 1];
    sumB += data[i + 2];
    count++;
  }
  const avgR = sumR / Math.max(1, count);
  const avgG = sumG / Math.max(1, count);
  const avgB = sumB / Math.max(1, count);
  const gray = (avgR + avgG + avgB) / 3;

  // Dampened gray-world correction (55% strength) so natural skin warmth is preserved
  const gainR = 1 + (gray / Math.max(20, avgR) - 1) * 0.55;
  const gainG = 1 + (gray / Math.max(20, avgG) - 1) * 0.55;
  const gainB = 1 + (gray / Math.max(20, avgB) - 1) * 0.55;

  for (let i = 0; i < data.length; i += 4) {
    data[i] = clampByte(data[i] * gainR);
    data[i + 1] = clampByte(data[i + 1] * gainG);
    data[i + 2] = clampByte(data[i + 2] * gainB);
  }
}

/**
 * Photoshop Lab-Print portrait finishing:
 * - shadowRecover: lifts deep facial shadows / under-eye darkness while protecting black hair
 * - highlightRecover: softens shiny oil glare on forehead/nose while keeping natural skin hue
 * - whitenShirt: turns dingy gray/yellow white school uniform shirts into clean crisp studio white (never touches skin!)
 * - studioLight: softbox 3D studio key light centered on the face
 * - whitenTeethEyes: natural teeth & sclera brightening
 * - blushWarmth: subtle healthy Vietnamese portrait skin warmth
 */
function applyStudioPortraitFinish(
  imgData: ImageData,
  opts: {
    shadowRecover: number;
    highlightRecover: number;
    whitenShirt: boolean;
    studioLight: number;
    whitenTeethEyes: number;
    blushWarmth: number;
  }
): void {
  const {
    shadowRecover,
    highlightRecover,
    whitenShirt,
    studioLight,
    whitenTeethEyes,
    blushWarmth,
  } = opts;
  if (
    shadowRecover <= 0 &&
    highlightRecover <= 0 &&
    !whitenShirt &&
    studioLight <= 0 &&
    whitenTeethEyes <= 0 &&
    blushWarmth <= 0
  ) {
    return;
  }

  const { data, width, height } = imgData;
  const shadowNorm = shadowRecover / 100;
  const highNorm = highlightRecover / 100;
  const lightNorm = studioLight / 100;
  const whitenNorm = whitenTeethEyes / 100;
  const blushNorm = blushWarmth / 100;

  for (let y = 0; y < height; y++) {
    const ny = y / height - 0.42; // Centered on face region
    const inLowerTorso = y / height > 0.62;
    for (let x = 0; x < width; x++) {
      const nx = x / width - 0.5;
      const p = (y * width + x) * 4;
      let r = data[p];
      let g = data[p + 1];
      let b = data[p + 2];

      const skinW = skinProbability(r, g, b);
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;

      // 1. Photoshop Shadows Recovery (lifts dark under-eye / mid-shadow face without graying black hair)
      if (shadowNorm > 0 && lum > 18 && lum < 165) {
        const midShadowBell = Math.sin(((lum - 18) / 147) * Math.PI);
        const hairGuard = lum < 45 && skinW < 0.1 ? 0.3 : 1;
        const boost = 1 + shadowNorm * 0.44 * midShadowBell * hairGuard;
        r *= boost;
        g *= boost;
        b *= boost;
      }

      // 2. Photoshop Highlights / Forehead Oil Glare Recovery
      if (highNorm > 0 && lum > 180) {
        const excess = (lum - 180) / 75;
        const factor = 1 - highNorm * 0.24 * excess * excess;
        r *= factor;
        g *= factor;
        b *= factor;
      }

      // 3. Clean Crisp White School Uniform Shirt (lower torso neutral light tones, strictly excludes skin)
      if (whitenShirt && inLowerTorso && skinW < 0.08) {
        const mx = Math.max(r, g, b);
        const mn = Math.min(r, g, b);
        const sat = mx > 0 ? (mx - mn) / mx : 0;
        if (lum > 142 && sat < 0.24) {
          const w = ((lum - 142) / 113) * (1 - sat / 0.24) * 0.72;
          const cleanWhite = Math.min(252, lum + (250 - lum) * 0.55);
          r = r * (1 - w) + cleanWhite * w;
          g = g * (1 - w) + cleanWhite * w;
          b = b * (1 - w) + Math.min(255, cleanWhite + 3) * w;
        }
      }

      // 4. Studio softbox 3D lighting (gentle brighten face center, subtle depth near edges)
      if (lightNorm > 0) {
        const dist = Math.hypot(nx * 1.25, ny * 1.15);
        const keyBoost = Math.max(-0.07, 0.15 - dist * 0.22) * lightNorm;
        r *= 1 + keyBoost;
        g *= 1 + keyBoost;
        b *= 1 + keyBoost;
      }

      // 5. Natural teeth & eye sclera brightening
      if (whitenNorm > 0) {
        const mx = Math.max(r, g, b);
        const mn = Math.min(r, g, b);
        const sat = mx > 0 ? (mx - mn) / mx : 0;
        const curLum = 0.299 * r + 0.587 * g + 0.114 * b;
        if (curLum > 145 && sat < 0.26 && r >= b) {
          const w = ((curLum - 145) / 110) * (1 - sat / 0.26) * whitenNorm * 0.52;
          const target = Math.min(255, curLum + 16 * w);
          r = r * (1 - w) + target * w;
          g = g * (1 - w) + target * w;
          b = b * (1 - w) + Math.min(255, target + 3 * w) * w;
        }
      }

      // 6. Healthy natural rosy complexion on skin tones
      if (blushNorm > 0 && skinW > 0.05) {
        r += 9 * blushNorm * skinW;
        g += 2.5 * blushNorm * skinW;
        b += 1.5 * blushNorm * skinW;
      }

      data[p] = clampByte(r);
      data[p + 1] = clampByte(g);
      data[p + 2] = clampByte(b);
    }
  }
}

/**
 * Maps a normalized point (0..1, 0..1) on the ID photo viewport back to normalized (0..1, 0..1)
 * coordinates in the original source image so blemish & mask strokes align accurately at any zoom/pan/rotation.
 */
export function mapIdViewportToSource(
  normX: number,
  normY: number,
  state: IdPhotoState,
  outW: number,
  outH: number,
  srcW: number,
  srcH: number
): { x: number; y: number } {
  const totalAngleRad = ((state.rotation90 + state.fineRotation) * Math.PI) / 180;
  const isRotated90 = Math.abs(state.rotation90) % 180 === 90;
  const effW = isRotated90 ? srcH : srcW;
  const effH = isRotated90 ? srcW : srcH;
  const drawScale = Math.max(outW / effW, outH / effH) * state.zoom;

  // Invert transform: translate -> rotate -> flipH -> scale
  const dx = normX * outW - (outW / 2 + state.panX * outW);
  const dy = normY * outH - (outH / 2 + state.panY * outH);
  const cos = Math.cos(-totalAngleRad);
  const sin = Math.sin(-totalAngleRad);
  let rx = dx * cos - dy * sin;
  const ry = dx * sin + dy * cos;
  if (state.flipH) rx = -rx;

  const sx = rx / drawScale + srcW / 2;
  const sy = ry / drawScale + srcH / 2;
  return {
    x: Math.max(0, Math.min(1, sx / srcW)),
    y: Math.max(0, Math.min(1, sy / srcH)),
  };
}

/**
 * Removes old-background color fringe on semi-transparent hair/shoulder boundary pixels
 * by pulling boundary RGB toward nearby solid foreground pixels (true studio edge decontamination).
 */
function decontaminateForegroundEdges(fgCanvas: HTMLCanvasElement): void {
  const w = fgCanvas.width;
  const h = fgCanvas.height;
  const ctx = fgCanvas.getContext('2d', { willReadFrequently: true })!;
  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;
  const orig = new Uint8ClampedArray(data);
  const step = Math.max(2, Math.round(Math.min(w, h) * 0.005));

  for (let y = step; y < h - step; y++) {
    for (let x = step; x < w - step; x++) {
      const p = (y * w + x) * 4;
      const a = orig[p + 3];
      // Only process semi-transparent hair/shoulder fringe pixels
      if (a < 18 || a > 235) continue;

      let sr = 0,
        sg = 0,
        sb = 0,
        cnt = 0;
      const offsets = [
        [-step, 0],
        [step, 0],
        [0, -step],
        [0, step],
        [-step, -step],
        [step, -step],
        [-step, step],
        [step, step],
      ];
      for (let k = 0; k < offsets.length; k++) {
        const np = ((y + offsets[k][1]) * w + (x + offsets[k][0])) * 4;
        if (orig[np + 3] >= 242) {
          sr += orig[np];
          sg += orig[np + 1];
          sb += orig[np + 2];
          cnt++;
        }
      }
      if (cnt > 0) {
        const pull = (1 - a / 255) * 0.72;
        data[p] = clampByte(orig[p] * (1 - pull) + (sr / cnt) * pull);
        data[p + 1] = clampByte(orig[p + 1] * (1 - pull) + (sg / cnt) * pull);
        data[p + 2] = clampByte(orig[p + 2] * (1 - pull) + (sb / cnt) * pull);
      }
    }
  }
  ctx.putImageData(imgData, 0, 0);
}

/**
 * Composites foreground person over a solid studio ID background with hair edge decontamination
 * and subtle studio radial lighting.
 */
function buildCutoutCanvas(
  source: HTMLImageElement | HTMLCanvasElement,
  seg: SegmentationResult,
  hairSmooth: number,
  bgColor: string,
  manualStrokes?: MaskBrushStroke[]
): HTMLCanvasElement {
  const srcW = source instanceof HTMLImageElement ? source.naturalWidth : source.width;
  const srcH = source instanceof HTMLImageElement ? source.naturalHeight : source.height;

  const maskCanvas = refineAlphaMask(seg, hairSmooth, manualStrokes);

  // Foreground masked layer
  const fgCanvas = document.createElement('canvas');
  fgCanvas.width = srcW;
  fgCanvas.height = srcH;
  const fgCtx = fgCanvas.getContext('2d', { willReadFrequently: true })!;
  fgCtx.imageSmoothingEnabled = true;
  fgCtx.imageSmoothingQuality = 'high';
  fgCtx.drawImage(source, 0, 0, srcW, srcH);
  fgCtx.globalCompositeOperation = 'destination-in';
  fgCtx.drawImage(maskCanvas, 0, 0, srcW, srcH);
  fgCtx.globalCompositeOperation = 'source-over';

  // Decontaminate old background color halo along real hair & shoulder edges
  decontaminateForegroundEdges(fgCanvas);

  // Composite onto chosen studio background
  const out = document.createElement('canvas');
  out.width = srcW;
  out.height = srcH;
  const ctx = out.getContext('2d')!;
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, srcW, srcH);

  // Subtle natural studio backdrop gradient (brighter behind head, gentle depth at corners)
  if (bgColor.toUpperCase() !== '#FFFFFF') {
    const grad = ctx.createRadialGradient(
      srcW * 0.5,
      srcH * 0.38,
      Math.min(srcW, srcH) * 0.08,
      srcW * 0.5,
      srcH * 0.45,
      Math.max(srcW, srcH) * 0.72
    );
    grad.addColorStop(0, 'rgba(255,255,255,0.12)');
    grad.addColorStop(1, 'rgba(15,23,42,0.10)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, srcW, srcH);
  }

  ctx.drawImage(fgCanvas, 0, 0, srcW, srcH);
  return out;
}

/**
 * Renders Mode 1: ID Photo (Ảnh thẻ chuẩn kích thước VN/Quốc tế).
 * Works identically for live preview (e.g. height 640px) AND full 300 DPI export!
 */
export function renderIdPhotoCanvas(
  source: HTMLImageElement | HTMLCanvasElement,
  state: IdPhotoState,
  seg: SegmentationResult | null,
  outputWidth?: number,
  outputHeight?: number,
  blemishSpots?: BlemishSpot[],
  maskStrokes?: MaskBrushStroke[],
  customAttireImg?: HTMLImageElement | null
): HTMLCanvasElement {
  const spec = ID_SIZE_SPECS[state.sizeId];
  const outW = outputWidth ?? spec.pxWidth300;
  const outH = outputHeight ?? spec.pxHeight300;

  // Step 0: Apply spot blemish healing on a copy of source if spots exist
  let cleanSource: HTMLImageElement | HTMLCanvasElement = source;
  if (blemishSpots && blemishSpots.length > 0) {
    const sw = source instanceof HTMLImageElement ? source.naturalWidth : source.width;
    const sh = source instanceof HTMLImageElement ? source.naturalHeight : source.height;
    const c = document.createElement('canvas');
    c.width = sw;
    c.height = sh;
    const cCtx = c.getContext('2d', { willReadFrequently: true })!;
    cCtx.drawImage(source, 0, 0, sw, sh);
    const id = cCtx.getImageData(0, 0, sw, sh);
    applyBlemishSpots(id, blemishSpots);
    cCtx.putImageData(id, 0, 0);
    cleanSource = c;
  }

  // Step 1: Background replacement if enabled & mask exists
  const workingSource =
    state.bgRemoved && seg
      ? buildCutoutCanvas(cleanSource, seg, state.hairSmooth, state.bgColor, maskStrokes)
      : cleanSource;

  const srcW = workingSource instanceof HTMLImageElement ? workingSource.naturalWidth : workingSource.width;
  const srcH = workingSource instanceof HTMLImageElement ? workingSource.naturalHeight : workingSource.height;

  // Step 2: Frame into exact ID aspect ratio with 90° rotation, fine ±15° straightening, flip, pan & zoom
  const out = document.createElement('canvas');
  out.width = outW;
  out.height = outH;
  const ctx = out.getContext('2d', { willReadFrequently: true })!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  // Fill background color behind photo (in case user zooms out or tilts)
  ctx.fillStyle = state.bgRemoved ? state.bgColor : '#FFFFFF';
  ctx.fillRect(0, 0, outW, outH);

  const totalAngleRad = ((state.rotation90 + state.fineRotation) * Math.PI) / 180;
  const isRotated90 = Math.abs(state.rotation90) % 180 === 90;
  const effW = isRotated90 ? srcH : srcW;
  const effH = isRotated90 ? srcW : srcH;

  // Cover-fit scale so image fills the ID frame cleanly at zoom = 1
  const baseScale = Math.max(outW / effW, outH / effH);
  const drawScale = baseScale * state.zoom;

  ctx.save();
  ctx.translate(outW / 2 + state.panX * outW, outH / 2 + state.panY * outH);
  ctx.rotate(totalAngleRad);
  if (state.flipH) ctx.scale(-1, 1);
  ctx.scale(drawScale, drawScale);
  ctx.drawImage(workingSource, -srcW / 2, -srcH / 2, srcW, srcH);
  ctx.restore();

  // Step 3: Pro portrait retouching (white balance, skin retouch, shadows/highlights, uniform white, studio light)
  const needsPortraitPass =
    state.skinPreset !== 'original' ||
    state.removeYellowCast ||
    state.whitenShirt ||
    state.shadowRecover > 0 ||
    state.highlightRecover > 0 ||
    state.studioLight > 0 ||
    state.whitenTeethEyes > 0 ||
    state.blushWarmth > 0;

  if (needsPortraitPass) {
    const imgData = ctx.getImageData(0, 0, outW, outH);

    if (state.removeYellowCast) {
      applyRemoveYellowCast(imgData);
    }

    if (state.skinPreset !== 'original') {
      const params: Record<SkinPreset, { smooth: number; lift: number; sharpen: number }> = {
        original: { smooth: 0, lift: 0, sharpen: 0 },
        light: { smooth: 0.28, lift: 0.1, sharpen: 0.14 },
        natural: { smooth: 0.58, lift: 0.14, sharpen: 0.2 },
      };
      const p = params[state.skinPreset];
      applySkinRetouch(imgData, p.smooth, p.lift);
      applyUnsharpMask(imgData, p.sharpen);
    }

    applyStudioPortraitFinish(imgData, {
      shadowRecover: state.shadowRecover,
      highlightRecover: state.highlightRecover,
      whitenShirt: state.whitenShirt,
      studioLight: state.studioLight,
      whitenTeethEyes: state.whitenTeethEyes,
      blushWarmth: state.blushWarmth,
    });

    ctx.putImageData(imgData, 0, 0);
  }

  // Step 4: Real Uploaded Studio PNG Attire (Photoshop-grade!) OR Built-in Quick Attire
  if (state.customAttireId && customAttireImg) {
    ctx.save();
    const targetW = outW * 1.04 * state.attireScale;
    const aspect = customAttireImg.naturalHeight / Math.max(1, customAttireImg.naturalWidth);
    const targetH = targetW * aspect;
    const drawX = (outW - targetW) / 2;
    const drawY = outH * (0.64 + state.attireY * 0.7);
    if (state.attireBrightness !== 0) {
      ctx.filter = `brightness(${100 + state.attireBrightness}%)`;
    }
    ctx.drawImage(customAttireImg, drawX, drawY, targetW, targetH);
    ctx.restore();
  } else if (state.attireId !== 'none') {
    drawStudioAttire(ctx, outW, outH, state.attireId, state.attireY, state.attireScale);
  }

  return out;
}

/**
 * Draws customizable Vietnamese watermark / signature onto canvas.
 */
function drawWatermark(ctx: CanvasRenderingContext2D, w: number, h: number, wm: WatermarkConfig): void {
  if (!wm.enabled || !wm.text.trim()) return;

  const text = wm.text.trim();
  const baseScale = Math.min(w, h) / 720;
  const fontSize = Math.max(12, Math.round(wm.size * Math.max(0.55, baseScale)));

  ctx.save();
  ctx.globalAlpha = Math.max(0.1, Math.min(1, wm.opacity));
  ctx.font = `600 ${fontSize}px "Be Vietnam Pro", system-ui, sans-serif`;
  ctx.fillStyle = wm.color;
  ctx.shadowColor = wm.color === '#0F172A' ? 'rgba(255,255,255,0.65)' : 'rgba(15,23,42,0.55)';
  ctx.shadowBlur = Math.max(3, fontSize * 0.18);
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 1;

  const pad = Math.max(14, Math.round(Math.min(w, h) * 0.032));

  if (wm.position === 'bottom-right') {
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    ctx.fillText(text, w - pad, h - pad);
  } else if (wm.position === 'bottom-left') {
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillText(text, pad, h - pad);
  } else if (wm.position === 'center') {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, w / 2, h / 2);
  } else if (wm.position === 'tile') {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const stepX = Math.max(fontSize * 6, ctx.measureText(text).width + fontSize * 2.5);
    const stepY = fontSize * 4.5;
    ctx.translate(w / 2, h / 2);
    ctx.rotate(-Math.PI / 6);
    const diag = Math.hypot(w, h);
    for (let y = -diag / 2; y <= diag / 2; y += stepY) {
      for (let x = -diag / 2; x <= diag / 2; x += stepX) {
        ctx.fillText(text, x, y);
      }
    }
  }

  ctx.restore();
}

/**
 * Renders Mode 2: Quick Edit (Chỉnh ảnh nhanh).
 * Supports both preview canvas and full original resolution export.
 */
export function renderQuickEditCanvas(
  source: HTMLImageElement | HTMLCanvasElement,
  state: QuickEditState,
  seg: SegmentationResult | null,
  applyCrop = true,
  blemishSpots?: BlemishSpot[],
  maskStrokes?: MaskBrushStroke[]
): HTMLCanvasElement {
  const srcW = source instanceof HTMLImageElement ? source.naturalWidth : source.width;
  const srcH = source instanceof HTMLImageElement ? source.naturalHeight : source.height;

  // Step 0: Apply blemish spots on source if present
  let cleanSource: HTMLImageElement | HTMLCanvasElement = source;
  if (blemishSpots && blemishSpots.length > 0) {
    const c = document.createElement('canvas');
    c.width = srcW;
    c.height = srcH;
    const cCtx = c.getContext('2d', { willReadFrequently: true })!;
    cCtx.drawImage(source, 0, 0, srcW, srcH);
    const id = cCtx.getImageData(0, 0, srcW, srcH);
    applyBlemishSpots(id, blemishSpots);
    cCtx.putImageData(id, 0, 0);
    cleanSource = c;
  }

  // Step 1: Optional 1-click background blur (Xóa phông 1 chạm) on source before rotation/crop
  let baseLayer: HTMLImageElement | HTMLCanvasElement = cleanSource;
  if (state.bgBlurEnabled && seg && state.bgBlurAmount > 0) {
    const blurCanvas = document.createElement('canvas');
    blurCanvas.width = srcW;
    blurCanvas.height = srcH;
    const bCtx = blurCanvas.getContext('2d')!;
    const blurPx = Math.max(2, Math.round((state.bgBlurAmount / 100) * Math.min(srcW, srcH) * 0.028));
    bCtx.filter = `blur(${blurPx}px)`;
    // Draw slightly oversized to prevent transparent blur border artifacts
    const pad = blurPx * 2;
    bCtx.drawImage(cleanSource, -pad, -pad, srcW + pad * 2, srcH + pad * 2);
    bCtx.filter = 'none';

    // Crisp foreground person on top
    const maskCanvas = refineAlphaMask(seg, 55, maskStrokes);
    const fgCanvas = document.createElement('canvas');
    fgCanvas.width = srcW;
    fgCanvas.height = srcH;
    const fgCtx = fgCanvas.getContext('2d')!;
    fgCtx.drawImage(cleanSource, 0, 0, srcW, srcH);
    fgCtx.globalCompositeOperation = 'destination-in';
    fgCtx.drawImage(maskCanvas, 0, 0, srcW, srcH);

    bCtx.drawImage(fgCanvas, 0, 0, srcW, srcH);
    baseLayer = blurCanvas;
  }

  // Step 2: Apply 90° rotation + Horizontal/Vertical flips
  const isRotated90 = Math.abs(state.rotation90) % 180 === 90;
  const rotW = isRotated90 ? srcH : srcW;
  const rotH = isRotated90 ? srcW : srcH;

  const transformed = document.createElement('canvas');
  transformed.width = rotW;
  transformed.height = rotH;
  const tCtx = transformed.getContext('2d', { willReadFrequently: true })!;
  tCtx.imageSmoothingEnabled = true;
  tCtx.imageSmoothingQuality = 'high';
  tCtx.save();
  tCtx.translate(rotW / 2, rotH / 2);
  tCtx.rotate((state.rotation90 * Math.PI) / 180);
  tCtx.scale(state.flipH ? -1 : 1, state.flipV ? -1 : 1);
  tCtx.drawImage(baseLayer, -srcW / 2, -srcH / 2, srcW, srcH);
  tCtx.restore();

  // Step 3: Crop if enabled and not in interactive crop editing mode
  let out = transformed;
  const r = state.cropRect;
  const hasCrop = r.x > 0.001 || r.y > 0.001 || r.w < 0.999 || r.h < 0.999;
  if (applyCrop && hasCrop) {
    const cx = Math.max(0, Math.round(r.x * rotW));
    const cy = Math.max(0, Math.round(r.y * rotH));
    const cw = Math.max(16, Math.min(rotW - cx, Math.round(r.w * rotW)));
    const ch = Math.max(16, Math.min(rotH - cy, Math.round(r.h * rotH)));
    const cropped = document.createElement('canvas');
    cropped.width = cw;
    cropped.height = ch;
    const cCtx = cropped.getContext('2d', { willReadFrequently: true })!;
    cCtx.drawImage(transformed, cx, cy, cw, ch, 0, 0, cw, ch);
    out = cropped;
  }

  // Step 4: Pixel CV filters (Color, Fixes, White balance, Skin Smooth, Sharpen)
  const needsPixelPass =
    state.brightness !== 0 ||
    state.contrast !== 0 ||
    state.saturation !== 0 ||
    state.warmth !== 0 ||
    state.skinSmooth > 0 ||
    state.sharpen > 0 ||
    state.removeYellowCast ||
    state.fixPreset !== 'none' ||
    state.filter !== 'none';

  if (needsPixelPass) {
    const ctx = out.getContext('2d', { willReadFrequently: true })!;
    const imgData = ctx.getImageData(0, 0, out.width, out.height);

    if (state.removeYellowCast && state.fixPreset !== 'doc-bw') {
      applyRemoveYellowCast(imgData);
    }

    applyColorPipeline(imgData, {
      brightness: state.brightness,
      contrast: state.contrast,
      saturation: state.saturation,
      warmth: state.warmth,
      fixPreset: state.fixPreset,
      filter: state.filter,
    });

    if (state.skinSmooth > 0 && state.fixPreset !== 'doc-bw') {
      applySkinRetouch(imgData, state.skinSmooth / 100, (state.skinSmooth / 100) * 0.08);
    }

    const totalSharpen =
      state.sharpen / 100 +
      (state.fixPreset === 'sharpen' ? 0.58 : 0) +
      (state.filter === 'sharp-doc' ? 0.35 : 0);
    if (totalSharpen > 0 && state.fixPreset !== 'doc-bw') {
      applyUnsharpMask(imgData, Math.min(1.25, totalSharpen));
    }

    ctx.putImageData(imgData, 0, 0);
  }

  // Step 5: Optional signature / watermark
  if (state.watermark.enabled) {
    const ctx = out.getContext('2d')!;
    drawWatermark(ctx, out.width, out.height, state.watermark);
  }

  // Step 6: Optional crisp studio white print border
  if (state.whiteBorder) {
    const pad = Math.max(12, Math.round(Math.min(out.width, out.height) * 0.036));
    const framed = document.createElement('canvas');
    framed.width = out.width + pad * 2;
    framed.height = out.height + pad * 2;
    const fCtx = framed.getContext('2d')!;
    fCtx.fillStyle = '#FFFFFF';
    fCtx.fillRect(0, 0, framed.width, framed.height);
    fCtx.drawImage(out, pad, pad);
    out = framed;
  }

  return out;
}
