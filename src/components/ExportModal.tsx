import React, { useEffect, useState } from 'react';
import { CheckCircle2, Download, FileImage, FileText, Gauge, Loader2, X } from 'lucide-react';
import type { EditorMode, ExportFormat, IdSizePreset, SizeLimitPreset } from '../types/editor';
import { ID_SIZE_SPECS } from '../types/editor';
import {
  exportCanvasFile,
  formatBytes,
  triggerBlobDownload,
} from '../engines/exportEngine';

interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  mode: EditorMode;
  idSizeId: IdSizePreset;
  renderFullResCanvas: () => HTMLCanvasElement | null;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  isOpen,
  onClose,
  mode,
  idSizeId,
  renderFullResCanvas,
}) => {
  const [format, setFormat] = useState<ExportFormat>('jpg');
  const [sizeLimit, setSizeLimit] = useState<SizeLimitPreset>('none');
  const [isEstimating, setIsEstimating] = useState(false);
  const [previewInfo, setPreviewInfo] = useState<{
    sizeBytes: number;
    width: number;
    height: number;
    blob: Blob;
    filename: string;
  } | null>(null);
  const [downloadedMsg, setDownloadedMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setPreviewInfo(null);
      setDownloadedMsg(null);
      return;
    }

    let cancelled = false;
    const compute = async () => {
      setIsEstimating(true);
      setDownloadedMsg(null);
      await new Promise((r) => setTimeout(r, 20));
      const fullCanvas = renderFullResCanvas();
      if (!fullCanvas || cancelled) {
        setIsEstimating(false);
        return;
      }

      const idSpec = ID_SIZE_SPECS[idSizeId];
      const filenameBase =
        mode === 'id-photo'
          ? `PhotoNhanhVN-AnhThe-${idSizeId}-300DPI`
          : `PhotoNhanhVN-ChinhSua`;

      const res = await exportCanvasFile(fullCanvas, {
        format,
        sizeLimit,
        filenameBase,
        dpi: 300,
        physicalWidthMm: mode === 'id-photo' ? idSpec.widthMm : undefined,
        physicalHeightMm: mode === 'id-photo' ? idSpec.heightMm : undefined,
      });

      if (!cancelled) {
        setPreviewInfo({
          sizeBytes: res.sizeBytes,
          width: res.width,
          height: res.height,
          blob: res.blob,
          filename: res.filename,
        });
        setIsEstimating(false);
      }
    };

    compute();
    return () => {
      cancelled = true;
    };
  }, [isOpen, format, sizeLimit, mode, idSizeId, renderFullResCanvas]);

  if (!isOpen) return null;

  const handleDownload = () => {
    if (!previewInfo) return;
    triggerBlobDownload(previewInfo.blob, previewInfo.filename);
    setDownloadedMsg(`Đã tải về máy: ${previewInfo.filename} (${formatBytes(previewInfo.sizeBytes)})`);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Tải ảnh xuống"
    >
      <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden border border-slate-200">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-100 text-[#16A34A] flex items-center justify-center">
              <Download className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900">Tải ảnh chất lượng cao</h2>
              <p className="text-xs text-slate-500">
                Xuất lại trên độ phân giải gốc • Không giảm nét
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {/* Format Selection */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wide text-slate-500 mb-2">
              1. Chọn định dạng file
            </label>
            <div className="grid grid-cols-3 gap-2.5">
              {(
                [
                  { id: 'jpg', label: 'JPG', desc: 'Nhẹ, nộp hồ sơ & in', icon: FileImage },
                  { id: 'png', label: 'PNG', desc: 'Siêu nét, không nén', icon: FileImage },
                  { id: 'pdf', label: 'PDF', desc: 'Tiện gửi in & lưu trữ', icon: FileText },
                ] as const
              ).map((item) => {
                const Icon = item.icon;
                const active = format === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-testid={`export-format-${item.id}`}
                    onClick={() => setFormat(item.id)}
                    className={`p-3 rounded-xl border-2 text-center transition ${
                      active
                        ? 'border-[#2563EB] bg-blue-50/80 text-[#1D4ED8]'
                        : 'border-slate-200 bg-white hover:border-slate-300 text-slate-700'
                    }`}
                  >
                    <Icon className={`w-5 h-5 mx-auto mb-1 ${active ? 'text-[#2563EB]' : 'text-slate-400'}`} />
                    <div className="text-sm font-extrabold">{item.label}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">{item.desc}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* File Size Target for Online Portals */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wide text-slate-500 mb-2 flex items-center gap-1.5">
              <Gauge className="w-3.5 h-3.5 text-[#2563EB]" />
              2. Giảm dung lượng nộp hồ sơ online
            </label>
            <div className="space-y-2">
              {(
                [
                  {
                    id: 'none',
                    label: 'Chất lượng gốc (Nét cao nhất)',
                    desc: 'Phù hợp để in ấn hoặc lưu giữ lâu dài',
                  },
                  {
                    id: '2mb',
                    label: 'Tự nén dưới 2 MB',
                    desc: 'Phù hợp gửi Zalo, Email, cổng dịch vụ công',
                  },
                  {
                    id: '500kb',
                    label: 'Tự nén dưới 500 KB',
                    desc: 'Phù hợp nộp hồ sơ thi, đăng ký nhập học, xin việc online',
                  },
                ] as const
              ).map((opt) => {
                const active = sizeLimit === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    data-testid={`size-limit-${opt.id}`}
                    onClick={() => setSizeLimit(opt.id)}
                    className={`w-full text-left px-3.5 py-2.5 rounded-xl border-2 flex items-center justify-between transition ${
                      active
                        ? 'border-[#2563EB] bg-blue-50/80'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <div>
                      <div className={`text-sm font-bold ${active ? 'text-[#1D4ED8]' : 'text-slate-800'}`}>
                        {opt.label}
                      </div>
                      <div className="text-[11px] text-slate-500">{opt.desc}</div>
                    </div>
                    {active && <CheckCircle2 className="w-5 h-5 text-[#2563EB] shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Live Computed Output Summary */}
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs">
            {isEstimating ? (
              <div className="flex items-center gap-2 text-slate-600 font-medium">
                <Loader2 className="w-4 h-4 animate-spin text-[#2563EB]" />
                <span>Đang xử lý ảnh độ phân giải gốc...</span>
              </div>
            ) : previewInfo ? (
              <>
                <div>
                  <div className="font-bold text-slate-800">
                    Kích thước xuất: {previewInfo.width} × {previewInfo.height} px
                    {mode === 'id-photo' && ' (300 DPI)'}
                  </div>
                  <div className="text-slate-500 mt-0.5 truncate max-w-[260px]">
                    {previewInfo.filename}
                  </div>
                </div>
                <div className="text-right">
                  <div
                    data-testid="export-computed-size"
                    className="text-sm font-extrabold text-[#16A34A]"
                  >
                    {formatBytes(previewInfo.sizeBytes)}
                  </div>
                  {sizeLimit === '500kb' && previewInfo.sizeBytes <= 500 * 1024 && (
                    <div className="text-[10px] font-bold text-emerald-700">Đạt &lt; 500 KB</div>
                  )}
                  {sizeLimit === '2mb' && previewInfo.sizeBytes <= 2 * 1024 * 1024 && (
                    <div className="text-[10px] font-bold text-emerald-700">Đạt &lt; 2 MB</div>
                  )}
                </div>
              </>
            ) : null}
          </div>

          {downloadedMsg && (
            <div
              data-testid="export-success-banner"
              className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800 flex items-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0" />
              <span>{downloadedMsg}</span>
            </div>
          )}

          {/* Download CTA */}
          <button
            type="button"
            data-testid="confirm-download-btn"
            disabled={isEstimating || !previewInfo}
            onClick={handleDownload}
            className="w-full py-3.5 px-4 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-sm disabled:opacity-50 transition"
          >
            <Download className="w-5 h-5" />
            <span>Tải file về máy ngay</span>
          </button>
        </div>
      </div>
    </div>
  );
};
