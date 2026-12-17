import React from 'react';
import {
  Camera,
  Download,
  ImagePlus,
  KeyRound,
  Printer,
  Redo2,
  RotateCcw,
  ShieldCheck,
  Undo2,
} from 'lucide-react';
import type { EditorMode } from '../types/editor';

interface TopBarProps {
  mode: EditorMode;
  hasImage: boolean;
  canUndo: boolean;
  canRedo: boolean;
  hasGeminiKey: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onReset: () => void;
  onUploadClick: () => void;
  onWebcamClick: () => void;
  onOpenGeminiKey: () => void;
  onExportClick: () => void;
  onPrintSheetClick: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  mode,
  hasImage,
  canUndo,
  canRedo,
  hasGeminiKey,
  onUndo,
  onRedo,
  onReset,
  onUploadClick,
  onWebcamClick,
  onOpenGeminiKey,
  onExportClick,
  onPrintSheetClick,
}) => {
  return (
    <header className="h-16 bg-white border-b border-slate-200 px-4 lg:px-5 flex items-center justify-between gap-3 shrink-0 z-20 shadow-studio">
      {/* Brand */}
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-10 h-10 rounded-xl bg-[#2563EB] flex items-center justify-center text-white shadow-sm shrink-0">
          <Camera className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="text-base sm:text-lg font-extrabold tracking-tight text-slate-900 truncate">
              PhotoNhanh <span className="text-[#2563EB]">VN</span>
            </h1>
            <span className="hidden md:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
              <ShieldCheck className="w-3.5 h-3.5" />
              100% trên máy bạn
            </span>
          </div>
          <p className="text-xs text-slate-500 truncate hidden sm:block">
            Tiệm Photoshop 1 Chạm • Làm ảnh thẻ chuẩn &amp; Chỉnh ảnh nhanh
          </p>
        </div>
      </div>

      {/* Center / Right Controls */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        {hasImage && (
          <>
            <div className="flex items-center bg-slate-100 rounded-lg p-0.5 border border-slate-200 shrink-0">
              <button
                type="button"
                onClick={onUndo}
                disabled={!canUndo}
                title="Hoàn tác (Ctrl+Z)"
                aria-label="Hoàn tác"
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium text-slate-700 hover:bg-white hover:shadow-sm disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:shadow-none transition whitespace-nowrap"
              >
                <Undo2 className="w-4 h-4 shrink-0" />
                <span className="hidden 2xl:inline">Hoàn tác</span>
              </button>
              <button
                type="button"
                onClick={onRedo}
                disabled={!canRedo}
                title="Làm lại (Ctrl+Y)"
                aria-label="Làm lại"
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium text-slate-700 hover:bg-white hover:shadow-sm disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:shadow-none transition whitespace-nowrap"
              >
                <Redo2 className="w-4 h-4 shrink-0" />
                <span className="hidden 2xl:inline">Làm lại</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onReset}
              title="Đặt lại về ảnh gốc ban đầu"
              className="flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold text-[#DC2626] bg-red-50 hover:bg-red-100 border border-red-200 transition whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-4 h-4 shrink-0" />
              <span className="hidden xl:inline">Đặt lại gốc</span>
            </button>

            <div className="hidden sm:block w-px h-6 bg-slate-200 mx-0.5 shrink-0" />
          </>
        )}

        <button
          type="button"
          onClick={onUploadClick}
          className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 transition whitespace-nowrap shrink-0"
        >
          <ImagePlus className="w-4 h-4 text-[#2563EB] shrink-0" />
          <span className="hidden sm:inline">{hasImage ? 'Đổi ảnh' : 'Chọn ảnh'}</span>
        </button>

        <button
          type="button"
          onClick={onWebcamClick}
          title="Chụp ảnh trực tiếp từ Webcam / Camera"
          className="hidden sm:flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-xs sm:text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 transition whitespace-nowrap shrink-0"
        >
          <Camera className="w-4 h-4 text-[#2563EB] shrink-0" />
          <span className="hidden 2xl:inline">Chụp Camera</span>
        </button>

        <button
          type="button"
          data-testid="topbar-gemini-key-btn"
          onClick={onOpenGeminiKey}
          title="Cài đặt Gemini AI API Key để chỉnh ảnh chuẩn tiệm"
          className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-lg text-xs sm:text-sm font-bold border transition whitespace-nowrap shrink-0 ${
            hasGeminiKey
              ? 'bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-100'
              : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'
          }`}
        >
          <KeyRound className="w-4 h-4 text-indigo-600 shrink-0" />
          <span className="hidden md:inline">{hasGeminiKey ? 'Gemini AI' : 'API Key'}</span>
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${
              hasGeminiKey ? 'bg-[#16A34A]' : 'bg-slate-300'
            }`}
          />
        </button>

        {hasImage && mode === 'id-photo' && (
          <button
            type="button"
            onClick={onPrintSheetClick}
            className="hidden md:flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] shadow-sm transition whitespace-nowrap shrink-0"
          >
            <Printer className="w-4 h-4 shrink-0" />
            <span>Dàn trang in</span>
          </button>
        )}

        <button
          type="button"
          onClick={onExportClick}
          disabled={!hasImage}
          className="flex items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-bold text-white bg-[#16A34A] hover:bg-[#15803D] disabled:opacity-45 disabled:cursor-not-allowed shadow-sm transition whitespace-nowrap shrink-0"
        >
          <Download className="w-4 h-4 shrink-0" />
          <span>Tải ảnh xuống</span>
        </button>
      </div>
    </header>
  );
};
