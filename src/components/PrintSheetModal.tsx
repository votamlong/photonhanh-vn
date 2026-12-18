import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Download, FileText, Loader2, Printer, Scissors, X } from 'lucide-react';
import type { IdSizePreset, PaperSizeId } from '../types/editor';
import { ID_SIZE_SPECS, PAPER_SIZES } from '../types/editor';
import {
  exportCanvasFile,
  formatBytes,
  renderPrintSheetCanvas,
  triggerBlobDownload,
} from '../engines/exportEngine';

interface PrintSheetModalProps {
  isOpen: boolean;
  onClose: () => void;
  sizeId: IdSizePreset;
  /** Renders full 300-DPI single ID photo canvas on demand */
  renderHighResIdPhoto: () => HTMLCanvasElement | null;
}

const PHOTO_COUNTS = [4, 6, 8, 12] as const;

export const PrintSheetModal: React.FC<PrintSheetModalProps> = ({
  isOpen,
  onClose,
  sizeId,
  renderHighResIdPhoto,
}) => {
  const [paperId, setPaperId] = useState<PaperSizeId>('10x15');
  const [count, setCount] = useState<number>(8);
  const [showCropMarks, setShowCropMarks] = useState(true);
  const [studentLabel, setStudentLabel] = useState('');
  const [exporting, setExporting] = useState<'jpg' | 'pdf' | null>(null);
  const [lastExportInfo, setLastExportInfo] = useState<string | null>(null);
  const [planInfo, setPlanInfo] = useState<{ actualCount: number; maxCapacity: number; paperWmm: number; paperHmm: number } | null>(null);

  const previewRef = useRef<HTMLCanvasElement | null>(null);
  const idPhotoCacheRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!isOpen) {
      idPhotoCacheRef.current = null;
      setLastExportInfo(null);
      return;
    }
    idPhotoCacheRef.current = renderHighResIdPhoto();
  }, [isOpen, renderHighResIdPhoto]);

  useEffect(() => {
    if (!isOpen || !idPhotoCacheRef.current || !previewRef.current) return;
    // Render crisp 110-DPI preview inside modal for instant feedback
    const { canvas, plan } = renderPrintSheetCanvas(
      idPhotoCacheRef.current,
      paperId,
      sizeId,
      count,
      110,
      showCropMarks,
      studentLabel
    );
    setPlanInfo({
      actualCount: plan.actualCount,
      maxCapacity: plan.maxCapacity,
      paperWmm: plan.paperWmm,
      paperHmm: plan.paperHmm,
    });

    const target = previewRef.current;
    target.width = canvas.width;
    target.height = canvas.height;
    const ctx = target.getContext('2d')!;
    ctx.clearRect(0, 0, target.width, target.height);
    ctx.drawImage(canvas, 0, 0);
  }, [isOpen, paperId, sizeId, count, showCropMarks, studentLabel]);

  if (!isOpen) return null;

  const spec = ID_SIZE_SPECS[sizeId];

  const handleExport = async (format: 'jpg' | 'pdf') => {
    const idCanvas = idPhotoCacheRef.current ?? renderHighResIdPhoto();
    if (!idCanvas) return;

    setExporting(format);
    setLastExportInfo(null);

    try {
      // Allow UI spinner to paint before synchronous 300-DPI rendering
      await new Promise((r) => setTimeout(r, 30));
      const { canvas: sheet300, plan } = renderPrintSheetCanvas(
        idCanvas,
        paperId,
        sizeId,
        count,
        300,
        showCropMarks,
        studentLabel
      );

      const safeSlug = studentLabel
        .trim()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-zA-Z0-9_-]+/g, '-')
        .slice(0, 28);

      const res = await exportCanvasFile(sheet300, {
        format,
        sizeLimit: 'none',
        filenameBase: safeSlug
          ? `AnhThe-${safeSlug}-${sizeId}-${plan.actualCount}anh-300DPI`
          : `PhotoNhanhVN-TrangIn-${sizeId}-${plan.actualCount}anh-${paperId}-300DPI`,
        dpi: 300,
        physicalWidthMm: plan.paperWmm,
        physicalHeightMm: plan.paperHmm,
      });

      triggerBlobDownload(res.blob, res.filename);
      setLastExportInfo(
        `Đã tải xong ${res.filename} (${formatBytes(res.sizeBytes)} • ${res.width}×${res.height} px • 300 DPI)`
      );
    } finally {
      setExporting(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Dàn trang in ảnh thẻ 300 DPI"
    >
      <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[92vh] flex flex-col overflow-hidden border border-slate-200">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-100 text-[#16A34A] flex items-center justify-center">
              <Printer className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                Dàn trang in tiệm ảnh tự động (300 DPI)
              </h2>
              <p className="text-xs text-slate-500">
                Ảnh thẻ khổ <strong>{spec.label}</strong> — Xuất file nét cao mang ra tiệm in hoặc in trực tiếp
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto grid grid-cols-1 md:grid-cols-12">
          {/* Preview Area */}
          <div className="md:col-span-7 bg-[#F1F5F9] p-5 flex flex-col items-center justify-center border-b md:border-b-0 md:border-r border-slate-200">
            <div className="bg-white p-2 rounded-xl shadow-canvas max-w-full">
              <canvas
                ref={previewRef}
                data-testid="print-sheet-preview-canvas"
                className="block max-w-full max-h-[420px] w-auto h-auto rounded"
              />
            </div>
            {planInfo && (
              <p className="mt-3 text-xs text-slate-600 text-center">
                Khổ giấy thực: <strong>{planInfo.paperWmm} × {planInfo.paperHmm} mm</strong> • Đã xếp{' '}
                <strong>{planInfo.actualCount} ảnh {spec.label}</strong> (Tối đa {planInfo.maxCapacity} ảnh trên khổ này)
              </p>
            )}
            {planInfo && planInfo.actualCount < count && (
              <p className="mt-1.5 text-xs font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-3 py-1.5 rounded-lg text-center">
                Khổ {PAPER_SIZES[paperId].label} chỉ xếp vừa tối đa {planInfo.maxCapacity} ảnh {spec.label}. Chọn khổ A5 hoặc A4 để xếp đủ {count} ảnh!
              </p>
            )}
          </div>

          {/* Options Column */}
          <div className="md:col-span-5 p-5 flex flex-col justify-between gap-5">
            <div className="space-y-5">
              {/* Paper Size */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wide text-slate-500 mb-2">
                  1. Chọn khổ giấy in
                </label>
                <div className="space-y-2">
                  {(Object.keys(PAPER_SIZES) as PaperSizeId[]).map((pid) => {
                    const p = PAPER_SIZES[pid];
                    const active = paperId === pid;
                    return (
                      <button
                        key={pid}
                        type="button"
                        data-testid={`paper-${pid}`}
                        onClick={() => setPaperId(pid)}
                        className={`w-full text-left px-3.5 py-2.5 rounded-xl border-2 transition flex items-center justify-between ${
                          active
                            ? 'border-[#2563EB] bg-blue-50/80'
                            : 'border-slate-200 hover:border-slate-300 bg-white'
                        }`}
                      >
                        <div>
                          <div className={`text-sm font-bold ${active ? 'text-[#1D4ED8]' : 'text-slate-800'}`}>
                            {p.label}
                          </div>
                          <div className="text-[11px] text-slate-500">{p.subtitle}</div>
                        </div>
                        {active && <CheckCircle2 className="w-5 h-5 text-[#2563EB] shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Photo Count */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wide text-slate-500 mb-2">
                  2. Số lượng ảnh trên 1 trang
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {PHOTO_COUNTS.map((n) => (
                    <button
                      key={n}
                      type="button"
                      data-testid={`print-count-${n}`}
                      onClick={() => setCount(n)}
                      className={`py-2.5 rounded-xl border-2 text-sm font-extrabold transition ${
                        count === n
                          ? 'border-[#2563EB] bg-blue-50 text-[#1D4ED8]'
                          : 'border-slate-200 bg-white hover:border-slate-300 text-slate-700'
                      }`}
                    >
                      {n} ảnh
                    </button>
                  ))}
                </div>
              </div>

              {/* Optional Student Name / Class Margin Label */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wide text-slate-500 mb-1.5">
                  3. Ghi tên Học sinh / Lớp ở mép dưới (không che ảnh)
                </label>
                <input
                  type="text"
                  data-testid="student-print-label-input"
                  value={studentLabel}
                  onChange={(e) => setStudentLabel(e.target.value)}
                  placeholder="VD: Nguyễn Minh Anh - Lớp 5A (để tránh nhầm tờ in)"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-medium text-slate-800 focus:outline-none focus:border-[#2563EB]"
                />
              </div>

              {/* Crop Marks Toggle */}
              <label className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
                <div className="flex items-center gap-2.5">
                  <Scissors className="w-4 h-4 text-[#2563EB]" />
                  <div>
                    <div className="text-xs font-bold text-slate-800">Đường cắt mảnh (Crop marks)</div>
                    <div className="text-[11px] text-slate-500">Giúp thợ in hoặc bạn cắt thẳng đẹp</div>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={showCropMarks}
                  onChange={(e) => setShowCropMarks(e.target.checked)}
                  className="w-4 h-4 accent-[#2563EB]"
                />
              </label>
            </div>

            {/* Export Buttons */}
            <div className="space-y-2.5 pt-2 border-t border-slate-100">
              {lastExportInfo && (
                <div
                  data-testid="print-export-success"
                  className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800 flex items-start gap-2"
                >
                  <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" />
                  <span>{lastExportInfo}</span>
                </div>
              )}

              <button
                type="button"
                data-testid="btn-export-sheet-pdf"
                disabled={exporting !== null}
                onClick={() => handleExport('pdf')}
                className="w-full py-3 px-4 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-sm disabled:opacity-60 transition"
              >
                {exporting === 'pdf' ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <FileText className="w-4 h-4" />
                )}
                <span>Tải PDF chuẩn in tiệm (Đúng kích thước mm)</span>
              </button>

              <button
                type="button"
                data-testid="btn-export-sheet-jpg"
                disabled={exporting !== null}
                onClick={() => handleExport('jpg')}
                className="w-full py-3 px-4 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-sm disabled:opacity-60 transition"
              >
                {exporting === 'jpg' ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Download className="w-4 h-4" />
                )}
                <span>Tải JPG nét cao 300 DPI</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
