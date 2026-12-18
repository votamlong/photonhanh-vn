import { FilesetResolver, ImageSegmenter } from '@mediapipe/tasks-vision';
import type { BgEngineQuality, MaskBrushStroke, SegmentationResult } from '../types/editor';

let segmenterPromise: Promise<ImageSegmenter | null> | null = null;
let lastLoadStatus: 'idle' | 'loading' | 'ready' | 'fallback' = 'idle';

export function getSegmentationEngineStatus() {
  return lastLoadStatus;
}

async function createMediaPipeSegmenter(
  onProgress?: (msg: string) => void
): Promise<ImageSegmenter | null> {
  if (segmenterPromise) return segmenterPromise;

  segmenterPromise = (async () => {
    lastLoadStatus = 'loading';
    try {
      onProgress?.('Đang tải bộ AI tách nền về trình duyệt (chỉ lần đầu)...');

      // Prefer local bundled WASM in ./mediapipe/wasm, fallback to jsDelivr CDN
      let vision;
      try {
        vision = await FilesetResolver.forVisionTasks('./mediapipe/wasm');
      } catch {
        vision = await FilesetResolver.forVisionTasks(
          'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22-rc.20250304/wasm'
        );
      }

      const modelCandidates = [
        './mediapipe/selfie_segmenter.tflite',
        'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite',
      ];

      for (const modelAssetPath of modelCandidates) {
        for (const delegate of ['GPU', 'CPU'] as const) {
          try {
            const segmenter = await ImageSegmenter.createFromOptions(vision, {
              baseOptions: {
                modelAssetPath,
                delegate,
              },
              runningMode: 'IMAGE',
              outputCategoryMask: false,
              outputConfidenceMasks: true,
            });
            lastLoadStatus = 'ready';
            return segmenter;
          } catch {
            // Try next delegate / candidate
          }
        }
      }

      lastLoadStatus = 'fallback';
      return null;
    } catch {
      lastLoadStatus = 'fallback';
      return null;
    }
  })();

  return segmenterPromise;
}

/**
 * Computes normalized bounding box of foreground pixels (mask >= 110)
 */
function computePersonBox(
  mask: Uint8ClampedArray,
  width: number,
  height: number
): { x: number; y: number; w: number; h: number } | null {
  let minX = width;
  let minY = height;
  let maxX = 0;
  let maxY = 0;
  let count = 0;

  for (let y = 0; y < height; y++) {
    const rowOffset = y * width;
    for (let x = 0; x < width; x++) {
      if (mask[rowOffset + x] >= 110) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
        count++;
      }
    }
  }

  if (count < width * height * 0.015) return null;

  return {
    x: minX / width,
    y: minY / height,
    w: (maxX - minX + 1) / width,
    h: (maxY - minY + 1) / height,
  };
}

/**
 * Smart client-side fallback portrait segmenter if WebAssembly/AI model is unavailable.
 * Uses border background color clustering + center portrait spatial prior + BFS flood-fill.
 */
function runSmartFallbackSegmentation(
  sourceCanvas: HTMLCanvasElement
): SegmentationResult {
  const maxDim = 320;
  const scale = Math.min(1, maxDim / Math.max(sourceCanvas.width, sourceCanvas.height));
  const w = Math.max(32, Math.round(sourceCanvas.width * scale));
  const h = Math.max(32, Math.round(sourceCanvas.height * scale));

  const work = document.createElement('canvas');
  work.width = w;
  work.height = h;
  const ctx = work.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(sourceCanvas, 0, 0, w, h);
  const { data } = ctx.getImageData(0, 0, w, h);

  // Sample border pixels (top, left, right edges) to estimate background colors
  const samples: Array<[number, number, number]> = [];
  const sampleStep = Math.max(2, Math.floor(Math.min(w, h) / 28));
  for (let x = 0; x < w; x += sampleStep) {
    for (let y = 0; y < Math.min(6, h); y += 2) {
      const i = (y * w + x) * 4;
      samples.push([data[i], data[i + 1], data[i + 2]]);
    }
  }
  for (let y = 0; y < Math.floor(h * 0.72); y += sampleStep) {
    for (const x of [0, 2, w - 3, w - 1]) {
      const cx = Math.max(0, Math.min(w - 1, x));
      const i = (y * w + cx) * 4;
      samples.push([data[i], data[i + 1], data[i + 2]]);
    }
  }

  // Compute mean & variance of background samples
  let avgR = 0;
  let avgG = 0;
  let avgB = 0;
  for (const [r, g, b] of samples) {
    avgR += r;
    avgG += g;
    avgB += b;
  }
  const n = Math.max(1, samples.length);
  avgR /= n;
  avgG /= n;
  avgB /= n;

  // Color distance to nearest border color (simplified k-sample distance)
  const stride = Math.max(1, Math.floor(samples.length / 24));
  const reps: Array<[number, number, number]> = [];
  for (let i = 0; i < samples.length; i += stride) {
    reps.push(samples[i]);
  }

  const isBg = new Uint8Array(w * h);
  const visited = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;

  const bgDistance = (idx: number): number => {
    const p = idx * 4;
    const r = data[p];
    const g = data[p + 1];
    const b = data[p + 2];
    let minD = Math.hypot(r - avgR, g - avgG, b - avgB);
    for (let k = 0; k < reps.length; k++) {
      const rep = reps[k];
      const d = Math.hypot(r - rep[0], g - rep[1], b - rep[2]);
      if (d < minD) minD = d;
    }
    return minD;
  };

  // Seed flood fill from top, left, and right edges
  const pushSeed = (x: number, y: number) => {
    const idx = y * w + x;
    if (visited[idx]) return;
    const d = bgDistance(idx);
    if (d < 62) {
      visited[idx] = 1;
      isBg[idx] = 1;
      queue[tail++] = idx;
    }
  };

  for (let x = 0; x < w; x++) {
    pushSeed(x, 0);
  }
  for (let y = 0; y < Math.floor(h * 0.85); y++) {
    pushSeed(0, y);
    pushSeed(w - 1, y);
  }

  // Edge-aware flood fill with portrait center protection
  while (head < tail) {
    const cur = queue[head++];
    const cx = cur % w;
    const cy = (cur - cx) / w;
    const cp = cur * 4;
    const cr = data[cp];
    const cg = data[cp + 1];
    const cb = data[cp + 2];

    const neighbors = [
      cx > 0 ? cur - 1 : -1,
      cx < w - 1 ? cur + 1 : -1,
      cy > 0 ? cur - w : -1,
      cy < h - 1 ? cur + w : -1,
    ];

    for (let k = 0; k < 4; k++) {
      const nb = neighbors[k];
      if (nb < 0 || visited[nb]) continue;

      const nx = nb % w;
      const ny = (nb - nx) / w;
      const np = nb * 4;
      const nr = data[np];
      const ng = data[np + 1];
      const nbVal = data[np + 2];

      // Center ellipse portrait protection (head & torso core)
      const dx = (nx / w - 0.5) / 0.22;
      const dy = (ny / h - 0.55) / 0.34;
      const inCore = dx * dx + dy * dy < 0.72;

      const localDiff = Math.hypot(nr - cr, ng - cg, nbVal - cb);
      const globalDiff = bgDistance(nb);
      const thresh = inCore ? 26 : 56;

      if (globalDiff < thresh && localDiff < 38) {
        visited[nb] = 1;
        isBg[nb] = 1;
        queue[tail++] = nb;
      }
    }
  }

  const mask = new Uint8ClampedArray(w * h);
  for (let i = 0; i < w * h; i++) {
    mask[i] = isBg[i] ? 0 : 255;
  }

  const smoothed = boxBlurAlpha(mask, w, h, 2);
  return {
    mask: smoothed,
    width: w,
    height: h,
    personBox: computePersonBox(smoothed, w, h),
    engine: 'smart-fallback',
  };
}

/**
 * High-definition 1024px Studio Hair Matting via @imgly/background-removal (ONNX ISNet FP16).
 * Runs 100% FREE inside the user's browser (cached permanently after first download) —
 * delivers Remove.bg / Photoshop Select Subject hair-strand precision with ZERO API key!
 */
async function runImglyStudioHDSegmentation(
  source: HTMLImageElement | HTMLCanvasElement,
  onProgress?: (msg: string) => void
): Promise<SegmentationResult | null> {
  try {
    onProgress?.('Đang nạp bộ AI tách tóc siêu nét chuẩn tiệm (ONNX Studio)...');
    const { removeBackground } = await import('@imgly/background-removal');

    // Prepare balanced 1024px input canvas for crisp hair matting & fast ONNX inference
    const srcW = source instanceof HTMLImageElement ? source.naturalWidth : source.width;
    const srcH = source instanceof HTMLImageElement ? source.naturalHeight : source.height;
    const maxDim = 1024;
    const scale = Math.min(1, maxDim / Math.max(srcW, srcH));
    const w = Math.max(64, Math.round(srcW * scale));
    const h = Math.max(64, Math.round(srcH * scale));

    const inputCanvas = document.createElement('canvas');
    inputCanvas.width = w;
    inputCanvas.height = h;
    const iCtx = inputCanvas.getContext('2d')!;
    iCtx.imageSmoothingEnabled = true;
    iCtx.imageSmoothingQuality = 'high';
    iCtx.drawImage(source, 0, 0, w, h);

    const inputBlob = await new Promise<Blob>((resolve, reject) =>
      inputCanvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Blob fail'))), 'image/png')
    );

    const resultBlob = await removeBackground(inputBlob, {
      model: 'isnet_fp16',
      output: { format: 'image/png', quality: 1 },
      progress: (key: string, current: number, total: number) => {
        if (total > 0) {
          const pct = Math.min(99, Math.round((current / total) * 100));
          if (key.includes('fetch')) {
            onProgress?.(`Đang tải mô hình AI tách tóc siêu nét (chỉ lần đầu): ${pct}%...`);
          } else {
            onProgress?.(`AI Studio đang tách từng sợi tóc siêu nét: ${pct}%...`);
          }
        }
      },
    });

    // Extract full-resolution alpha channel from returned transparent PNG
    const url = URL.createObjectURL(resultBlob);
    const outImg = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        resolve(img);
      };
      img.onerror = (e) => {
        URL.revokeObjectURL(url);
        reject(e);
      };
      img.src = url;
    });

    const mw = outImg.naturalWidth;
    const mh = outImg.naturalHeight;
    const outCanvas = document.createElement('canvas');
    outCanvas.width = mw;
    outCanvas.height = mh;
    const oCtx = outCanvas.getContext('2d', { willReadFrequently: true })!;
    oCtx.drawImage(outImg, 0, 0, mw, mh);
    const rgba = oCtx.getImageData(0, 0, mw, mh).data;

    const mask = new Uint8ClampedArray(mw * mh);
    let fgPixels = 0;
    for (let i = 0; i < mw * mh; i++) {
      const a = rgba[i * 4 + 3];
      mask[i] = a;
      if (a >= 110) fgPixels++;
    }

    const ratio = fgPixels / (mw * mh);
    if (ratio > 0.03 && ratio < 0.96) {
      return {
        mask,
        width: mw,
        height: mh,
        personBox: computePersonBox(mask, mw, mh),
        engine: 'imgly-hd',
      };
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Runs person segmentation entirely on the client browser.
 * - 'studio-hd': @imgly/background-removal (ONNX ISNet FP16 1024px) with MediaPipe fallback
 * - 'fast': MediaPipe Selfie Segmentation (~0.3s) with smart Canvas fallback
 */
export async function segmentPortrait(
  source: HTMLImageElement | HTMLCanvasElement,
  onProgress?: (msg: string) => void,
  quality: BgEngineQuality = 'fast'
): Promise<SegmentationResult> {
  if (quality === 'studio-hd') {
    const hd = await runImglyStudioHDSegmentation(source, onProgress);
    if (hd) return hd;
    onProgress?.('Chuyển sang chế độ tách nền nhanh (MediaPipe)...');
  }

  // Prepare a balanced working canvas (max 640px) for fast high-quality segmentation
  const srcW = source instanceof HTMLImageElement ? source.naturalWidth : source.width;
  const srcH = source instanceof HTMLImageElement ? source.naturalHeight : source.height;
  const maxDim = 640;
  const scale = Math.min(1, maxDim / Math.max(srcW, srcH));
  const w = Math.max(32, Math.round(srcW * scale));
  const h = Math.max(32, Math.round(srcH * scale));

  const workCanvas = document.createElement('canvas');
  workCanvas.width = w;
  workCanvas.height = h;
  const ctx = workCanvas.getContext('2d')!;
  ctx.drawImage(source, 0, 0, w, h);

  const segmenter = await createMediaPipeSegmenter(onProgress);
  if (segmenter) {
    try {
      onProgress?.('AI đang tách người khỏi nền...');
      const result = segmenter.segment(workCanvas);
      const masks = result.confidenceMasks;
      if (masks && masks.length > 0) {
        // Select person mask: if 2 masks exist, index 1 is person; if 1 mask, index 0 is person
        const personMaskObj = masks.length >= 2 ? masks[1] : masks[0];
        const mw = personMaskObj.width;
        const mh = personMaskObj.height;
        const rawFloat = personMaskObj.getAsFloat32Array();

        // Sanity-check orientation: corners should usually be background, center should be foreground
        let cornerSum = 0;
        let cornerCount = 0;
        const marginX = Math.max(2, Math.floor(mw * 0.08));
        const marginY = Math.max(2, Math.floor(mh * 0.08));
        for (let y = 0; y < marginY; y++) {
          for (let x = 0; x < marginX; x++) {
            cornerSum += rawFloat[y * mw + x];
            cornerSum += rawFloat[y * mw + (mw - 1 - x)];
            cornerCount += 2;
          }
        }
        let centerSum = 0;
        let centerCount = 0;
        for (let y = Math.floor(mh * 0.35); y < Math.floor(mh * 0.65); y++) {
          for (let x = Math.floor(mw * 0.38); x < Math.floor(mw * 0.62); x++) {
            centerSum += rawFloat[y * mw + x];
            centerCount++;
          }
        }
        const cornerAvg = cornerSum / Math.max(1, cornerCount);
        const centerAvg = centerSum / Math.max(1, centerCount);
        const shouldInvert = masks.length === 1 && cornerAvg > 0.72 && centerAvg < 0.35;

        const mask = new Uint8ClampedArray(mw * mh);
        let fgPixels = 0;
        for (let i = 0; i < rawFloat.length; i++) {
          const prob = shouldInvert ? 1 - rawFloat[i] : rawFloat[i];
          const val = Math.max(0, Math.min(255, Math.round(prob * 255)));
          mask[i] = val;
          if (val >= 110) fgPixels++;
        }

        result.close();

        // If AI found a clean person separation (between 4% and 88% foreground, and top corners are mostly background), return it
        const ratio = fgPixels / (mw * mh);
        let topCornerFg = 0;
        for (let y = 0; y < marginY; y++) {
          for (let x = 0; x < marginX; x++) {
            if (mask[y * mw + x] >= 110) topCornerFg++;
            if (mask[y * mw + (mw - 1 - x)] >= 110) topCornerFg++;
          }
        }
        const topCornerFgRatio = topCornerFg / Math.max(1, cornerCount);

        if (ratio > 0.04 && ratio < 0.88 && topCornerFgRatio < 0.55) {
          return {
            mask,
            width: mw,
            height: mh,
            personBox: computePersonBox(mask, mw, mh),
            engine: 'mediapipe-ai',
          };
        }
      } else {
        result.close();
      }
    } catch {
      // Fall through to smart fallback
    }
  }

  onProgress?.('Đang tách nền thông minh trên trình duyệt...');
  return runSmartFallbackSegmentation(workCanvas);
}

/**
 * Separable fast box blur on single-channel alpha mask
 */
export function boxBlurAlpha(
  src: Uint8ClampedArray,
  width: number,
  height: number,
  radius: number
): Uint8ClampedArray {
  if (radius <= 0) return new Uint8ClampedArray(src);
  const r = Math.min(12, Math.round(radius));
  const tmp = new Uint8ClampedArray(width * height);
  const dst = new Uint8ClampedArray(width * height);
  const windowSize = r * 2 + 1;

  // Horizontal pass
  for (let y = 0; y < height; y++) {
    const row = y * width;
    let sum = 0;
    for (let x = -r; x <= r; x++) {
      const cx = Math.max(0, Math.min(width - 1, x));
      sum += src[row + cx];
    }
    for (let x = 0; x < width; x++) {
      tmp[row + x] = Math.round(sum / windowSize);
      const removeIdx = Math.max(0, x - r);
      const addIdx = Math.min(width - 1, x + r + 1);
      sum += src[row + addIdx] - src[row + removeIdx];
    }
  }

  // Vertical pass
  for (let x = 0; x < width; x++) {
    let sum = 0;
    for (let y = -r; y <= r; y++) {
      const cy = Math.max(0, Math.min(height - 1, y));
      sum += tmp[cy * width + x];
    }
    for (let y = 0; y < height; y++) {
      dst[y * width + x] = Math.round(sum / windowSize);
      const removeIdx = Math.max(0, y - r);
      const addIdx = Math.min(height - 1, y + r + 1);
      sum += tmp[addIdx * width + x] - tmp[removeIdx * width + x];
    }
  }

  return dst;
}

/**
 * Refines segmentation mask according to hairSmooth (0..100) and optional manual brush strokes.
 * Higher hairSmooth increases edge feathering + gentle choke to eliminate colored fringe halos.
 */
export function refineAlphaMask(
  seg: SegmentationResult,
  hairSmooth: number,
  manualStrokes?: MaskBrushStroke[]
): HTMLCanvasElement {
  const { width, height, mask } = seg;
  const smoothNorm = Math.max(0, Math.min(1, hairSmooth / 100));
  const radius = Math.round(1 + smoothNorm * 4);
  const blurred = radius > 0 ? boxBlurAlpha(mask, width, height, radius) : mask;

  // Smooth S-curve contrast around hair edge to remove semi-transparent background fringe
  const lowCut = 0.12 + smoothNorm * 0.16; // 0.12 -> 0.28
  const highCut = 0.88 - smoothNorm * 0.10; // 0.88 -> 0.78
  const span = Math.max(0.08, highCut - lowCut);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const imgData = ctx.createImageData(width, height);
  const out = imgData.data;

  for (let i = 0; i < width * height; i++) {
    const t = blurred[i] / 255;
    let a = (t - lowCut) / span;
    if (a <= 0) a = 0;
    else if (a >= 1) a = 1;
    else {
      // Smoothstep for natural hair transition
      a = a * a * (3 - 2 * a);
    }
    const alphaByte = Math.round(a * 255);
    const p = i * 4;
    out[p] = 255;
    out[p + 1] = 255;
    out[p + 2] = 255;
    out[p + 3] = alphaByte;
  }

  ctx.putImageData(imgData, 0, 0);

  // Apply user's manual keep/erase touch-up brush strokes directly on the alpha mask
  if (manualStrokes && manualStrokes.length > 0) {
    const minSide = Math.min(width, height);
    for (const stroke of manualStrokes) {
      if (stroke.points.length === 0) continue;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = Math.max(4, stroke.radius * 2 * minSide);
      ctx.filter = `blur(${Math.max(1, Math.round(stroke.radius * minSide * 0.25))}px)`;
      if (stroke.mode === 'keep') {
        ctx.globalCompositeOperation = 'source-over';
        ctx.strokeStyle = 'rgba(255,255,255,1)';
        ctx.fillStyle = 'rgba(255,255,255,1)';
      } else {
        ctx.globalCompositeOperation = 'destination-out';
        ctx.strokeStyle = 'rgba(0,0,0,1)';
        ctx.fillStyle = 'rgba(0,0,0,1)';
      }

      if (stroke.points.length === 1) {
        const pt = stroke.points[0];
        ctx.beginPath();
        ctx.arc(pt.x * width, pt.y * height, Math.max(2, stroke.radius * minSide), 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.moveTo(stroke.points[0].x * width, stroke.points[0].y * height);
        for (let k = 1; k < stroke.points.length; k++) {
          ctx.lineTo(stroke.points[k].x * width, stroke.points[k].y * height);
        }
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  return canvas;
}

/**
 * Given a person bounding box in the source image, calculates optimal panX, panY, and zoom
 * so the person's head & eyes align with the standard ID photo guide lines.
 */
export function computeAutoIdFraming(
  personBox: { x: number; y: number; w: number; h: number } | null,
  srcW: number,
  srcH: number,
  targetAspect: number
): { panX: number; panY: number; zoom: number } {
  if (!personBox) {
    return { panX: 0, panY: 0, zoom: 1 };
  }

  const srcAspect = srcW / srcH;
  // Estimate cover-fit base scale
  const coverW = srcAspect > targetAspect ? targetAspect / srcAspect : 1;
  const coverH = srcAspect > targetAspect ? 1 : srcAspect / targetAspect;

  // Target: head top around 11% from top of ID frame; always cover full frame (zoom >= 1.0)
  const desiredPersonWidthInFrame = 0.78;
  const rawZoomW = (desiredPersonWidthInFrame * coverW) / Math.max(0.18, personBox.w);
  const rawZoomH = (0.86 * coverH) / Math.max(0.25, personBox.h);
  const zoom = Math.max(1.0, Math.min(2.1, Math.min(rawZoomW, rawZoomH * 1.15)));

  // Center horizontally on person box center, clamped so sides never expose empty gaps
  const maxPanX = Math.max(0, (zoom / coverW - 1) * 0.5);
  const personCenterX = personBox.x + personBox.w * 0.5;
  const panX = Math.max(-maxPanX, Math.min(maxPanX, (0.5 - personCenterX) * zoom));

  // Position top of head near y = 0.11 of frame, clamped so bottom torso stays flush to bottom edge
  const maxPanY = Math.max(0, (zoom / coverH - 1) * 0.5);
  const headTopY = personBox.y;
  const desiredTopInSrc = 0.5 - 0.39 * (coverH / zoom);
  const panY = Math.max(-maxPanY, Math.min(maxPanY, (desiredTopInSrc - headTopY) * zoom));

  return {
    panX: Number(panX.toFixed(3)),
    panY: Number(panY.toFixed(3)),
    zoom: Number(zoom.toFixed(2)),
  };
}
