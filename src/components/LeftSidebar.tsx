import React from 'react';
import {
  Camera,
  ClipboardPaste,
  IdCard,
  ImagePlus,
  Lock,
  Sparkles,
  UserCheck,
  Wand2,
} from 'lucide-react';
import type { EditorMode } from '../types/editor';

interface LeftSidebarProps {
  mode: EditorMode;
  hasGeminiKey: boolean;
  onModeChange: (mode: EditorMode) => void;
  onUploadClick: () => void;
  onWebcamClick: () => void;
  onLoadSampleClick: () => void;
  imageName: string | null;
  imageDimensions: { w: number; h: number } | null;
}

export const LeftSidebar: React.FC<LeftSidebarProps> = ({
  mode,
  hasGeminiKey,
  onModeChange,
  onUploadClick,
  onWebcamClick,
  onLoadSampleClick,
  imageName,
  imageDimensions,
}) => {
  return (
    <aside className="w-full lg:w-64 xl:w-72 bg-white border-b lg:border-b-0 lg:border-r border-slate-200 flex flex-col shrink-0 z-10">
      {/* Mode Selector Tabs */}
      <div className="p-3 lg:p-4">
        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2.5 hidden lg:block">
          Chọn chế độ làm việc
        </p>
        <div className="grid grid-cols-3 lg:grid-cols-1 gap-2">
          <button
            type="button"
            onClick={() => onModeChange('id-photo')}
            data-testid="tab-id-photo"
            className={`group text-left p-2.5 lg:p-3 rounded-xl border-2 transition-all flex items-start gap-2.5 ${
              mode === 'id-photo'
                ? 'border-[#2563EB] bg-blue-50/80 shadow-sm'
                : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
            }`}
          >
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition ${
                mode === 'id-photo'
                  ? 'bg-[#2563EB] text-white'
                  : 'bg-slate-100 text-slate-600 group-hover:bg-blue-100 group-hover:text-[#2563EB]'
              }`}
            >
              <IdCard className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span
                  className={`font-bold text-xs lg:text-sm leading-tight ${
                    mode === 'id-photo' ? 'text-[#1D4ED8]' : 'text-slate-800'
                  }`}
                >
                  Làm ảnh thẻ 1 chạm
                </span>
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5 leading-snug hidden lg:block">
                Tách nền, ghép áo sơ mi/vest, cắt 3×4, dàn trang in 300 DPI.
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onModeChange('quick-edit')}
            data-testid="tab-quick-edit"
            className={`group text-left p-2.5 lg:p-3 rounded-xl border-2 transition-all flex items-start gap-2.5 ${
              mode === 'quick-edit'
                ? 'border-[#2563EB] bg-blue-50/80 shadow-sm'
                : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
            }`}
          >
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition ${
                mode === 'quick-edit'
                  ? 'bg-[#2563EB] text-white'
                  : 'bg-slate-100 text-slate-600 group-hover:bg-blue-100 group-hover:text-[#2563EB]'
              }`}
            >
              <Wand2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span
                  className={`font-bold text-xs lg:text-sm leading-tight ${
                    mode === 'quick-edit' ? 'text-[#1D4ED8]' : 'text-slate-800'
                  }`}
                >
                  Chỉnh ảnh nhanh
                </span>
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5 leading-snug hidden lg:block">
                Tự làm đẹp, tẩy mụn, cứu ảnh tối, lọc màu, xóa phông.
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onModeChange('gemini-ai')}
            data-testid="tab-gemini-ai"
            className={`group text-left p-2.5 lg:p-3 rounded-xl border-2 transition-all flex items-start gap-2.5 ${
              mode === 'gemini-ai'
                ? 'border-indigo-600 bg-indigo-50/80 shadow-sm'
                : 'border-slate-200 bg-white hover:border-indigo-300 hover:bg-indigo-50/30'
            }`}
          >
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition ${
                mode === 'gemini-ai'
                  ? 'bg-indigo-600 text-white'
                  : 'bg-indigo-50 text-indigo-600 group-hover:bg-indigo-100'
              }`}
            >
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span
                  className={`font-bold text-xs lg:text-sm leading-tight ${
                    mode === 'gemini-ai' ? 'text-indigo-700' : 'text-slate-800'
                  }`}
                >
                  Studio Gemini AI
                </span>
                <span
                  className={`hidden sm:inline-block px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase ${
                    hasGeminiKey
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-indigo-100 text-indigo-700'
                  }`}
                >
                  {hasGeminiKey ? 'Sẵn sàng' : 'Pro'}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5 leading-snug hidden lg:block">
                Thay vest/áo dài siêu thật, phục chế ảnh cũ, xóa bóng kính.
              </p>
            </div>
          </button>
        </div>
      </div>

      {/* Quick Import Shortcuts (Desktop) */}
      <div className="hidden lg:flex flex-col gap-2 px-4 pt-2 pb-4 border-t border-slate-100">
        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mt-2 mb-1">
          Nguồn ảnh nhanh
        </p>
        <button
          type="button"
          onClick={onUploadClick}
          className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-semibold text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 transition"
        >
          <ImagePlus className="w-4 h-4 text-[#2563EB]" />
          <span>Tải ảnh từ máy tính</span>
        </button>
        <button
          type="button"
          onClick={onWebcamClick}
          className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-semibold text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 transition"
        >
          <Camera className="w-4 h-4 text-[#2563EB]" />
          <span>Chụp trực tiếp Camera</span>
        </button>
        <button
          type="button"
          onClick={onLoadSampleClick}
          className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-semibold text-blue-700 bg-blue-50/70 hover:bg-blue-100/80 border border-blue-200 transition"
        >
          <UserCheck className="w-4 h-4 text-[#2563EB]" />
          <span>Dùng ảnh chân dung mẫu</span>
        </button>

        <div className="mt-1 flex items-center gap-2 text-xs text-slate-500 px-2 py-1.5 rounded-lg bg-slate-50">
          <ClipboardPaste className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <span>
            Mẹo: Nhấn <kbd className="px-1.5 py-0.5 bg-white border border-slate-300 rounded text-[11px] font-bold text-slate-700">Ctrl+V</kbd> để dán ảnh
          </span>
        </div>
      </div>

      {/* Current File Info + Privacy Badge */}
      <div className="hidden lg:flex flex-col gap-3 mt-auto p-4 border-t border-slate-100 bg-slate-50/60">
        {imageName && imageDimensions && (
          <div className="p-2.5 rounded-xl bg-white border border-slate-200 text-xs">
            <div className="flex items-center gap-1.5 text-slate-400 font-semibold mb-0.5">
              <Sparkles className="w-3.5 h-3.5 text-[#2563EB]" />
              <span>Ảnh đang chỉnh sửa</span>
            </div>
            <p className="font-semibold text-slate-800 truncate" title={imageName}>
              {imageName}
            </p>
            <p className="text-slate-500 mt-0.5">
              Gốc: {imageDimensions.w} × {imageDimensions.h} px
            </p>
          </div>
        )}

        <div className="p-3 rounded-xl bg-emerald-50/80 border border-emerald-200/80 text-xs text-emerald-900">
          <div className="flex items-center gap-1.5 font-bold text-emerald-800 mb-1">
            <Lock className="w-3.5 h-3.5" />
            <span>Quyền riêng tư tuyệt đối</span>
          </div>
          <p className="text-[11px] leading-relaxed text-emerald-800/90">
            Mọi bước tách nền và chỉnh ảnh đều chạy trực tiếp trên trình duyệt của bạn. Không tải ảnh lên máy chủ bên thứ ba.
          </p>
        </div>
      </div>
    </aside>
  );
};
