import { jsPDF } from 'jspdf';
import type {
  ExportFormat,
  IdSizePreset,
  PaperSizeId,
  SizeLimitPreset,
} from '../types/editor';
import { ID_SIZE_SPECS, PAPER_SIZES } from '../types/editor';

const MM_PER_INCH = 25.4;

/**
 * Patches a JPEG Blob's JFIF APP0 header to embed exact DPI (e.g. 300 DPI)
 * so photo print labs & desktop software read exact physical print dimensions.
 */
export async function injectJpegDpi(blob: Blob, dpi = 300): Promise<Blob> {
  const buf = await blob.arrayBuffer();
  const bytes = new Uint8Array(buf);

  // Standard Canvas JPEG starts with FF D8 FF E0 .. .. 'J' 'F' 'I' 'F' 00
  if (
    bytes.length > 18 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff &&
    bytes[3] === 0xe0 &&
    bytes[6] === 0x4a && // J
    bytes[7] === 0x46 && // F
    bytes[8] === 0x49 && // I
    bytes[9] === 0x46 && // F
    bytes[10] === 0x00
  ) {
    bytes[13] = 1; // units = dots per inch
    bytes[14] = (dpi >> 8) & 0xff;
    bytes[15] = dpi & 0xff;
    bytes[16] = (dpi >> 8) & 0xff;
    bytes[17] = dpi & 0xff;
    return new Blob([bytes], { type: 'image/jpeg' });
  }
  return blob;
}

export function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality?: number
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => {
        if (b) resolve(b);
        else reject(new Error('Không thể tạo dữ liệu ảnh từ Canvas.'));
      },
      mimeType,
      quality
    );
  });
}

export interface ExportResult {
  blob: Blob;
  filename: string;
  sizeBytes: number;
  width: number;
  height: number;
  qualityUsed?: number;
}

/**
 * Exports a canvas with optional target file-size limit (<500KB or <2MB)
 * using binary search over JPEG quality (and gentle resize only if needed).
 */
export async function exportCanvasFile(
  canvas: HTMLCanvasElement,
  opts: {
    format: ExportFormat;
    sizeLimit: SizeLimitPreset;
    filenameBase: string;
    dpi?: number;
    physicalWidthMm?: number;
    physicalHeightMm?: number;
  }
): Promise<ExportResult> {
  const { format, sizeLimit, filenameBase, dpi = 300, physicalWidthMm, physicalHeightMm } = opts;

  const limitBytes =
    sizeLimit === '500kb'
      ? 495 * 1024
      : sizeLimit === '2mb'
        ? 1980 * 1024
        : Infinity;

  if (format === 'pdf') {
    // Prepare high-quality JPEG inside PDF
    const jpegCanvas = canvas;
    let jpgBlob = await canvasToBlob(jpegCanvas, 'image/jpeg', 0.94);
    if (jpgBlob.size > limitBytes) {
      const compressed = await compressCanvasToLimit(jpegCanvas, limitBytes, dpi);
      jpgBlob = compressed.blob;
    }
    const dataUrl = await blobToDataUrl(jpgBlob);

    const wMm = physicalWidthMm ?? (canvas.width / dpi) * MM_PER_INCH;
    const hMm = physicalHeightMm ?? (canvas.height / dpi) * MM_PER_INCH;
    const orientation = wMm >= hMm ? 'landscape' : 'portrait';

    const doc = new jsPDF({
      orientation,
      unit: 'mm',
      format: [wMm, hMm],
      compress: true,
    });
    doc.addImage(dataUrl, 'JPEG', 0, 0, wMm, hMm, undefined, 'FAST');
    const pdfBlob = doc.output('blob');
    return {
      blob: pdfBlob,
      filename: `${filenameBase}.pdf`,
      sizeBytes: pdfBlob.size,
      width: canvas.width,
      height: canvas.height,
    };
  }

  if (format === 'png' && !Number.isFinite(limitBytes)) {
    const pngBlob = await canvasToBlob(canvas, 'image/png');
    return {
      blob: pngBlob,
      filename: `${filenameBase}.png`,
      sizeBytes: pngBlob.size,
      width: canvas.width,
      height: canvas.height,
    };
  }

  // If user requested PNG with strict size limit and PNG exceeds limit, try scaling down PNG or compressing JPG
  if (format === 'png' && Number.isFinite(limitBytes)) {
    let curCanvas = canvas;
    let blob = await canvasToBlob(curCanvas, 'image/png');
    let scale = 0.85;
    while (blob.size > limitBytes && curCanvas.width > 300 && scale > 0.25) {
      curCanvas = scaleCanvas(canvas, scale);
      blob = await canvasToBlob(curCanvas, 'image/png');
      scale *= 0.82;
    }
    return {
      blob,
      filename: `${filenameBase}.png`,
      sizeBytes: blob.size,
      width: curCanvas.width,
      height: curCanvas.height,
    };
  }

  // JPEG export (with 300 DPI metadata and optional <500KB / <2MB guarantee)
  if (!Number.isFinite(limitBytes)) {
    const raw = await canvasToBlob(canvas, 'image/jpeg', 0.94);
    const withDpi = await injectJpegDpi(raw, dpi);
    return {
      blob: withDpi,
      filename: `${filenameBase}.jpg`,
      sizeBytes: withDpi.size,
      width: canvas.width,
      height: canvas.height,
      qualityUsed: 0.94,
    };
  }

  const compressed = await compressCanvasToLimit(canvas, limitBytes, dpi);
  return {
    blob: compressed.blob,
    filename: `${filenameBase}.jpg`,
    sizeBytes: compressed.blob.size,
    width: compressed.width,
    height: compressed.height,
    qualityUsed: compressed.quality,
  };
}

async function compressCanvasToLimit(
  source: HTMLCanvasElement,
  targetBytes: number,
  dpi: number
): Promise<{ blob: Blob; width: number; height: number; quality: number }> {
  let working = source;

  for (let pass = 0; pass < 5; pass++) {
    // Quick check at 0.93
    const high = await injectJpegDpi(await canvasToBlob(working, 'image/jpeg', 0.93), dpi);
    if (high.size <= targetBytes) {
      return { blob: high, width: working.width, height: working.height, quality: 0.93 };
    }

    // Binary search quality in [0.35 .. 0.92]
    let lo = 0.35;
    let hi = 0.92;
    let bestBlob: Blob | null = null;
    let bestQ = lo;

    for (let iter = 0; iter < 7; iter++) {
      const mid = (lo + hi) / 2;
      const b = await injectJpegDpi(await canvasToBlob(working, 'image/jpeg', mid), dpi);
      if (b.size <= targetBytes) {
        bestBlob = b;
        bestQ = mid;
        lo = mid;
      } else {
        hi = mid;
      }
    }

    if (bestBlob) {
      return {
        blob: bestBlob,
        width: working.width,
        height: working.height,
        quality: Number(bestQ.toFixed(2)),
      };
    }

    // Still too big even at q=0.35 -> gently scale down dimensions
    working = scaleCanvas(working, 0.78);
  }

  const fallback = await injectJpegDpi(await canvasToBlob(working, 'image/jpeg', 0.32), dpi);
  return { blob: fallback, width: working.width, height: working.height, quality: 0.32 };
}

function scaleCanvas(src: HTMLCanvasElement, factor: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(120, Math.round(src.width * factor));
  c.height = Math.max(120, Math.round(src.height * factor));
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(src, 0, 0, c.width, c.height);
  return c;
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export interface PrintSheetPlan {
  paperWmm: number;
  paperHmm: number;
  cols: number;
  rows: number;
  actualCount: number;
  maxCapacity: number;
  cellWmm: number;
  cellHmm: number;
  rotatePhoto: boolean;
  gapMm: number;
}

/**
 * Computes optimal print sheet grid layout (maximizing capacity & crisp crop mark space).
 */
export function computePrintSheetPlan(
  paperId: PaperSizeId,
  sizeId: IdSizePreset,
  desiredCount: number
): PrintSheetPlan {
  const paper = PAPER_SIZES[paperId];
  const photo = ID_SIZE_SPECS[sizeId];
  const marginMm = 4.5;
  const gapMm = 3.0;

  const paperOrientations: Array<[number, number]> = [
    [paper.widthMm, paper.heightMm],
    [paper.heightMm, paper.widthMm],
  ];

  let best: PrintSheetPlan | null = null;

  for (const [pw, ph] of paperOrientations) {
    const usableW = pw - marginMm * 2;
    const usableH = ph - marginMm * 2 - 4; // extra 4mm bottom for subtle info line

    for (const rotatePhoto of [false, true]) {
      const cw = rotatePhoto ? photo.heightMm : photo.widthMm;
      const ch = rotatePhoto ? photo.widthMm : photo.heightMm;

      const maxCols = Math.floor((usableW + gapMm) / (cw + gapMm));
      const maxRows = Math.floor((usableH + gapMm) / (ch + gapMm));
      const cap = maxCols * maxRows;
      if (cap <= 0) continue;

      const actualCount = Math.min(desiredCount, cap);
      // Choose balanced cols/rows for actualCount
      let cols = Math.min(maxCols, actualCount);
      let rows = Math.ceil(actualCount / cols);
      if (rows > maxRows) {
        rows = maxRows;
        cols = Math.ceil(actualCount / rows);
      }

      const candidate: PrintSheetPlan = {
        paperWmm: pw,
        paperHmm: ph,
        cols,
        rows,
        actualCount,
        maxCapacity: cap,
        cellWmm: cw,
        cellHmm: ch,
        rotatePhoto,
        gapMm,
      };

      if (!best) {
        best = candidate;
      } else {
        // Prefer fitting full desiredCount first, then non-rotated photos, then natural paper orientation
        const candFits = candidate.actualCount >= desiredCount;
        const bestFits = best.actualCount >= desiredCount;
        if (candFits && !bestFits) {
          best = candidate;
        } else if (candFits === bestFits) {
          if (candidate.actualCount > best.actualCount) {
            best = candidate;
          } else if (
            candidate.actualCount === best.actualCount &&
            !candidate.rotatePhoto &&
            best.rotatePhoto
          ) {
            best = candidate;
          }
        }
      }
    }
  }

  return (
    best ?? {
      paperWmm: paper.widthMm,
      paperHmm: paper.heightMm,
      cols: 1,
      rows: 1,
      actualCount: 1,
      maxCapacity: 1,
      cellWmm: photo.widthMm,
      cellHmm: photo.heightMm,
      rotatePhoto: false,
      gapMm,
    }
  );
}

/**
 * Renders an exact 300 DPI (or lower DPI for fast modal preview) print sheet with thin crop marks.
 */
export function renderPrintSheetCanvas(
  idPhotoCanvas: HTMLCanvasElement,
  paperId: PaperSizeId,
  sizeId: IdSizePreset,
  desiredCount: number,
  dpi = 300,
  showCropMarks = true,
  studentLabel?: string
): { canvas: HTMLCanvasElement; plan: PrintSheetPlan } {
  const plan = computePrintSheetPlan(paperId, sizeId, desiredCount);
  const mmToPx = (mm: number) => (mm / MM_PER_INCH) * dpi;

  const sheetW = Math.round(mmToPx(plan.paperWmm));
  const sheetH = Math.round(mmToPx(plan.paperHmm));

  const canvas = document.createElement('canvas');
  canvas.width = sheetW;
  canvas.height = sheetH;
  const ctx = canvas.getContext('2d')!;

  // Pure white photo paper background
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, sheetW, sheetH);

  const cellWpx = mmToPx(plan.cellWmm);
  const cellHpx = mmToPx(plan.cellHmm);
  const gapPx = mmToPx(plan.gapMm);

  const gridWpx = plan.cols * cellWpx + (plan.cols - 1) * gapPx;
  const gridHpx = plan.rows * cellHpx + (plan.rows - 1) * gapPx;

  const startX = (sheetW - gridWpx) / 2;
  const startY = (sheetH - gridHpx - mmToPx(3)) / 2;

  // Prepare rotated copy if needed
  let tileCanvas = idPhotoCanvas;
  if (plan.rotatePhoto) {
    tileCanvas = document.createElement('canvas');
    tileCanvas.width = idPhotoCanvas.height;
    tileCanvas.height = idPhotoCanvas.width;
    const tCtx = tileCanvas.getContext('2d')!;
    tCtx.translate(tileCanvas.width / 2, tileCanvas.height / 2);
    tCtx.rotate(Math.PI / 2);
    tCtx.drawImage(idPhotoCanvas, -idPhotoCanvas.width / 2, -idPhotoCanvas.height / 2);
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  const markLen = mmToPx(1.8);
  const markOffset = mmToPx(0.35);

  let placed = 0;
  for (let r = 0; r < plan.rows; r++) {
    for (let c = 0; c < plan.cols; c++) {
      if (placed >= plan.actualCount) break;
      const x = startX + c * (cellWpx + gapPx);
      const y = startY + r * (cellHpx + gapPx);

      ctx.drawImage(tileCanvas, x, y, cellWpx, cellHpx);

      // Subtle hairline border for white-background ID photos
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
      ctx.lineWidth = Math.max(1, dpi / 300);
      ctx.strokeRect(x, y, cellWpx, cellHpx);

      if (showCropMarks) {
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = Math.max(1, (dpi / 300) * 1.1);
        ctx.beginPath();

        // Top-left
        ctx.moveTo(x - markOffset - markLen, y);
        ctx.lineTo(x - markOffset, y);
        ctx.moveTo(x, y - markOffset - markLen);
        ctx.lineTo(x, y - markOffset);

        // Top-right
        ctx.moveTo(x + cellWpx + markOffset, y);
        ctx.lineTo(x + cellWpx + markOffset + markLen, y);
        ctx.moveTo(x + cellWpx, y - markOffset - markLen);
        ctx.lineTo(x + cellWpx, y - markOffset);

        // Bottom-left
        ctx.moveTo(x - markOffset - markLen, y + cellHpx);
        ctx.lineTo(x - markOffset, y + cellHpx);
        ctx.moveTo(x, y + cellHpx + markOffset);
        ctx.lineTo(x, y + cellHpx + markOffset + markLen);

        // Bottom-right
        ctx.moveTo(x + cellWpx + markOffset, y + cellHpx);
        ctx.lineTo(x + cellWpx + markOffset + markLen, y + cellHpx);
        ctx.moveTo(x + cellWpx, y + cellHpx + markOffset);
        ctx.lineTo(x + cellWpx, y + cellHpx + markOffset + markLen);

        ctx.stroke();
      }

      placed++;
    }
  }

  // Subtle studio print footer (includes optional Student Name / Class label so sheets never get mixed up!)
  const spec = ID_SIZE_SPECS[sizeId];
  const paper = PAPER_SIZES[paperId];
  const fontPx = Math.max(9, Math.round(mmToPx(2.3)));
  ctx.fillStyle = '#475569';
  ctx.font = `600 ${fontPx}px "Be Vietnam Pro", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  const labelPrefix = studentLabel?.trim() ? `${studentLabel.trim()} • ` : '';
  ctx.fillText(
    `${labelPrefix}Khổ ảnh ${spec.label} • ${plan.actualCount} ảnh (${paper.label}) • Chuẩn in 300 DPI`,
    sheetW / 2,
    sheetH - mmToPx(1.5)
  );

  return { canvas, plan };
}
