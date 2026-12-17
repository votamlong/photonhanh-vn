import React from 'react';
import {
  Aperture,
  Check,
  Crop,
  FileText,
  FlipHorizontal2,
  FlipVertical2,
  Focus,
  Loader2,
  RotateCw,
  Sliders,
  Sparkles,
  Stamp,
  Sun,
  SunDim,
  Wand2,
} from 'lucide-react';
import type {
  CanvasToolMode,
  CropAspectId,
  QuickEditState,
  QuickFixId,
  WatermarkConfig,
} from '../types/editor';
import { QUICK_FILTERS } from '../types/editor';

interface QuickEditPanelProps {
  hasImage: boolean;
  state: QuickEditState;
  isSegmenting: boolean;
  canvasTool: CanvasToolMode;
  brushSize: number;
  blemishCount: number;
  onCanvasToolChange: (tool: CanvasToolMode) => void;
  onBrushSizeChange: (size: number) => void;
  onClearBlemishes: () => void;
  onUpdate: (patch: Partial<QuickEditState>, recordHistory?: boolean) => void;
  onAutoEnhance: () => void;
  onToggleBgBlur: () => void;
  onSelectCropAspect: (aspect: CropAspectId) => void;
}

const CROP_OPTIONS: Array<{ id: CropAspectId; label: string }> = [
  { id: 'free', label: 'Tự do' },
  { id: '1:1', label: '1:1 (Avatar)' },
  { id: '4:3', label: '4:3' },
  { id: '16:9', label: '16:9' },
  { id: '3:4', label: '3:4' },
];

export const QuickEditPanel: React.FC<QuickEditPanelProps> = ({
  hasImage,
  state,
  isSegmenting,
  canvasTool,
  brushSize,
  blemishCount,
  onCanvasToolChange,
  onBrushSizeChange,
  onClearBlemishes,
  onUpdate,
  onAutoEnhance,
  onToggleBgBlur,
  onSelectCropAspect,
}) => {
  const disabled = !hasImage;

  const updateWatermark = (patch: Partial<WatermarkConfig>, record = false) => {
    onUpdate({ watermark: { ...state.watermark, ...patch } }, record);
  };

  const toggleFix = (fixId: QuickFixId) => {
    onUpdate({ fixPreset: state.fixPreset === fixId ? 'none' : fixId }, true);
  };

  return (
    <aside className="w-full lg:w-80 xl:w-[356px] bg-white border-t lg:border-t-0 lg:border-l border-slate-200 flex flex-col shrink-0 overflow-hidden">
      <div className="px-4 py-3.5 border-b border-slate-100 flex items-center justify-between">
        <div>
          <h2 className="text-sm font-extrabold text-slate-900">Chỉnh ảnh nhanh 1 chạm</h2>
          <p className="text-xs text-slate-500">Bấm nút là đẹp, không cần biết Photoshop</p>
        </div>
        <span className="px-2 py-0.5 rounded-md bg-blue-50 text-[#2563EB] text-[11px] font-bold">
          Siêu dễ
        </span>
      </div>

      <div className={`flex-1 overflow-y-auto studio-scroll p-4 space-y-5 ${disabled ? 'opacity-50 pointer-events-none' : ''}`}>
        {/* 1. Tự động làm đẹp 1 chạm */}
        <section className="space-y-2.5">
          <button
            type="button"
            data-testid="btn-auto-enhance"
            onClick={onAutoEnhance}
            className={`w-full py-3.5 px-4 rounded-xl font-extrabold text-sm flex items-center justify-center gap-2 shadow-sm transition ${
              state.autoEnhanced
                ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                : 'bg-[#2563EB] hover:bg-[#1D4ED8] text-white'
            }`}
          >
            <Wand2 className="w-4 h-4" />
            <span>
              {state.autoEnhanced
                ? 'Đã tự động làm đẹp (Bấm lại để cân chỉnh)'
                : 'Tự động làm đẹp (Auto Enhance)'}
            </span>
          </button>
        </section>

        {/* 2. Cải thiện ảnh bị lỗi thường gặp */}
        <section className="space-y-2.5">
          <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[#2563EB]" />
            Cứu ảnh lỗi nhanh (1 chạm)
          </h3>

          <div className="grid grid-cols-2 gap-2">
            {(
              [
                {
                  id: 'backlight',
                  label: 'Cứu ảnh ngược sáng / tối',
                  icon: Sun,
                },
                {
                  id: 'sharpen',
                  label: 'Làm nét ảnh mờ',
                  icon: Focus,
                },
                {
                  id: 'reduce-glare',
                  label: 'Giảm chói sáng',
                  icon: SunDim,
                },
                {
                  id: 'doc-bw',
                  label: 'Trắng đen rõ nét (In giấy tờ)',
                  icon: FileText,
                },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = state.fixPreset === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-testid={`fix-${item.id}`}
                  onClick={() => toggleFix(item.id)}
                  className={`p-2.5 rounded-xl border-2 text-left flex flex-col gap-1.5 transition ${
                    active
                      ? 'border-[#2563EB] bg-blue-50 text-[#1D4ED8]'
                      : 'border-slate-200 bg-white hover:border-slate-300 text-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between w-full">
                    <Icon className={`w-4 h-4 ${active ? 'text-[#2563EB]' : 'text-slate-500'}`} />
                    {active && <Check className="w-3.5 h-3.5 text-[#2563EB]" />}
                  </div>
                  <span className="text-xs font-bold leading-snug">{item.label}</span>
                </button>
              );
            })}
          </div>

          {/* Extra Studio Quick Tools: Spot Blemish Brush, Remove Yellow Cast, White Border */}
          <div className="grid grid-cols-3 gap-1.5 pt-1">
            <button
              type="button"
              onClick={() => onCanvasToolChange(canvasTool === 'blemish' ? 'pan' : 'blemish')}
              className={`py-2 px-1.5 rounded-xl border-2 text-[11px] font-bold text-center transition ${
                canvasTool === 'blemish'
                  ? 'border-[#2563EB] bg-blue-50 text-[#1D4ED8]'
                  : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
              }`}
            >
              {canvasTool === 'blemish' ? 'Tắt tẩy mụn' : 'Cọ tẩy mụn'}
            </button>
            <button
              type="button"
              onClick={() => onUpdate({ removeYellowCast: !state.removeYellowCast }, true)}
              className={`py-2 px-1.5 rounded-xl border-2 text-[11px] font-bold text-center transition ${
                state.removeYellowCast
                  ? 'border-[#2563EB] bg-blue-50 text-[#1D4ED8]'
                  : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
              }`}
            >
              Khử ám vàng
            </button>
            <button
              type="button"
              onClick={() => onUpdate({ whiteBorder: !state.whiteBorder }, true)}
              className={`py-2 px-1.5 rounded-xl border-2 text-[11px] font-bold text-center transition ${
                state.whiteBorder
                  ? 'border-[#2563EB] bg-blue-50 text-[#1D4ED8]'
                  : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
              }`}
            >
              Viền trắng in
            </button>
          </div>

          {canvasTool === 'blemish' && (
            <div className="p-2.5 rounded-xl bg-blue-50/70 border border-blue-200 space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-blue-900">Cỡ cọ tẩy mụn (chấm lên ảnh):</span>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-[#2563EB]">{brushSize}px</span>
                  {blemishCount > 0 && (
                    <button
                      type="button"
                      onClick={onClearBlemishes}
                      className="text-[11px] font-bold text-[#DC2626] hover:underline"
                    >
                      Xóa ({blemishCount})
                    </button>
                  )}
                </div>
              </div>
              <input
                type="range"
                min={8}
                max={44}
                value={brushSize}
                onChange={(e) => onBrushSizeChange(Number(e.target.value))}
                className="studio-slider"
              />
            </div>
          )}
        </section>

        <hr className="border-slate-100" />

        {/* 3. Thanh trượt chỉnh màu & chân dung */}
        <section className="space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500 flex items-center gap-1.5">
            <Sliders className="w-3.5 h-3.5 text-[#2563EB]" />
            Chỉnh màu &amp; Chân dung
          </h3>

          <div className="space-y-3 p-3 rounded-xl bg-slate-50 border border-slate-200">
            {(
              [
                { key: 'brightness', label: 'Độ sáng', min: -50, max: 50, suffix: '' },
                { key: 'contrast', label: 'Tương phản', min: -50, max: 50, suffix: '' },
                { key: 'saturation', label: 'Tươi màu', min: -100, max: 100, suffix: '' },
                { key: 'warmth', label: 'Ấm / Lạnh', min: -50, max: 50, suffix: '' },
                { key: 'skinSmooth', label: 'Mịn da tự nhiên', min: 0, max: 100, suffix: '%' },
                { key: 'sharpen', label: 'Làm nét', min: 0, max: 100, suffix: '%' },
              ] as const
            ).map((sl) => {
              const val = state[sl.key];
              return (
                <div key={sl.key} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-700">{sl.label}</span>
                    <button
                      type="button"
                      title="Bấm để đặt về 0"
                      onClick={() => onUpdate({ [sl.key]: 0 }, true)}
                      className={`font-bold tabular-nums ${
                        val !== 0 ? 'text-[#2563EB]' : 'text-slate-400'
                      }`}
                    >
                      {val > 0 && sl.min < 0 ? `+${val}` : val}
                      {sl.suffix}
                    </button>
                  </div>
                  <input
                    type="range"
                    min={sl.min}
                    max={sl.max}
                    value={val}
                    onChange={(e) => onUpdate({ [sl.key]: Number(e.target.value) }, false)}
                    onMouseUp={() => onUpdate({}, true)}
                    onTouchEnd={() => onUpdate({}, true)}
                    className="studio-slider"
                  />
                </div>
              );
            })}
          </div>
        </section>

        <hr className="border-slate-100" />

        {/* 4. Bộ lọc màu đời thường */}
        <section className="space-y-2.5">
          <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">
            Bộ lọc màu đẹp nhanh
          </h3>
          <div className="grid grid-cols-2 gap-2">
            {QUICK_FILTERS.map((f) => {
              const active = state.filter === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  data-testid={`filter-${f.id}`}
                  onClick={() => onUpdate({ filter: f.id }, true)}
                  className={`flex items-center gap-2.5 p-2 rounded-xl border-2 text-left transition ${
                    active
                      ? 'border-[#2563EB] bg-blue-50/80'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <span
                    className="w-7 h-7 rounded-lg shrink-0 border border-black/10"
                    style={{ background: f.swatch }}
                  />
                  <div className="min-w-0">
                    <div className={`text-xs font-bold truncate ${active ? 'text-[#1D4ED8]' : 'text-slate-800'}`}>
                      {f.label}
                    </div>
                    <div className="text-[10px] text-slate-500 truncate">{f.desc}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        <hr className="border-slate-100" />

        {/* 5. Xóa phông nền 1 chạm (AI Bokeh) */}
        <section className="space-y-2.5">
          <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500 flex items-center gap-1.5">
            <Aperture className="w-3.5 h-3.5 text-[#2563EB]" />
            Xóa phông hậu cảnh 1 chạm
          </h3>

          <button
            type="button"
            data-testid="btn-bg-blur"
            disabled={isSegmenting}
            onClick={onToggleBgBlur}
            className={`w-full py-2.5 px-3.5 rounded-xl border-2 font-bold text-xs flex items-center justify-center gap-2 transition ${
              state.bgBlurEnabled
                ? 'border-[#2563EB] bg-blue-50 text-[#1D4ED8]'
                : 'border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700'
            }`}
          >
            {isSegmenting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin text-[#2563EB]" />
                <span>AI đang tách chủ thể...</span>
              </>
            ) : (
              <>
                <Aperture className="w-4 h-4 text-[#2563EB]" />
                <span>{state.bgBlurEnabled ? 'Đang bật xóa phông nền (Bấm để tắt)' : 'Làm mờ nền hậu cảnh (Xóa phông)'}</span>
              </>
            )}
          </button>

          {state.bgBlurEnabled && (
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700">Độ mờ hậu cảnh</span>
                <span className="font-bold text-[#2563EB]">{state.bgBlurAmount}%</span>
              </div>
              <input
                type="range"
                min={10}
                max={100}
                value={state.bgBlurAmount}
                onChange={(e) => onUpdate({ bgBlurAmount: Number(e.target.value) }, false)}
                onMouseUp={() => onUpdate({}, true)}
                onTouchEnd={() => onUpdate({}, true)}
                className="studio-slider"
              />
            </div>
          )}
        </section>

        <hr className="border-slate-100" />

        {/* 6. Cắt khung & Xoay lật nhanh */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500 flex items-center gap-1.5">
              <Crop className="w-3.5 h-3.5 text-[#2563EB]" />
              Cắt ảnh &amp; Xoay / Lật
            </h3>
            {state.cropMode && (
              <button
                type="button"
                onClick={() => onUpdate({ cropMode: false }, true)}
                className="px-2.5 py-1 rounded-lg bg-[#16A34A] text-white text-xs font-bold shadow-sm hover:bg-[#15803D]"
              >
                Áp dụng cắt
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-1.5">
            {CROP_OPTIONS.map((opt) => {
              const active = state.cropMode && state.cropAspect === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onSelectCropAspect(opt.id)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition ${
                    active
                      ? 'border-[#2563EB] bg-blue-50 text-[#1D4ED8]'
                      : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
            {(state.cropRect.w < 0.999 || state.cropRect.h < 0.999) && (
              <button
                type="button"
                onClick={() =>
                  onUpdate({ cropMode: false, cropRect: { x: 0, y: 0, w: 1, h: 1 } }, true)
                }
                className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[#DC2626] bg-red-50 hover:bg-red-100 border border-red-200"
              >
                Bỏ cắt
              </button>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => onUpdate({ rotation90: (state.rotation90 + 90) % 360 }, true)}
              className="flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700"
            >
              <RotateCw className="w-3.5 h-3.5 text-[#2563EB]" />
              <span>Xoay 90°</span>
            </button>
            <button
              type="button"
              onClick={() => onUpdate({ flipH: !state.flipH }, true)}
              className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl border text-xs font-semibold ${
                state.flipH
                  ? 'border-[#2563EB] bg-blue-50 text-[#1D4ED8]'
                  : 'border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700'
              }`}
            >
              <FlipHorizontal2 className="w-3.5 h-3.5 text-[#2563EB]" />
              <span>Lật ngang</span>
            </button>
            <button
              type="button"
              onClick={() => onUpdate({ flipV: !state.flipV }, true)}
              className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl border text-xs font-semibold ${
                state.flipV
                  ? 'border-[#2563EB] bg-blue-50 text-[#1D4ED8]'
                  : 'border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700'
              }`}
            >
              <FlipVertical2 className="w-3.5 h-3.5 text-[#2563EB]" />
              <span>Lật dọc</span>
            </button>
          </div>
        </section>

        <hr className="border-slate-100" />

        {/* 7. Thêm chữ ký / Watermark nhanh */}
        <section className="space-y-2.5 pb-2">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500 flex items-center gap-1.5">
              <Stamp className="w-3.5 h-3.5 text-[#2563EB]" />
              Thêm chữ ký / Đóng dấu ảnh
            </h3>
            <button
              type="button"
              onClick={() => updateWatermark({ enabled: !state.watermark.enabled }, true)}
              className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition ${
                state.watermark.enabled
                  ? 'bg-[#2563EB] text-white'
                  : 'bg-slate-200 text-slate-600'
              }`}
            >
              {state.watermark.enabled ? 'Đang bật' : 'Đang tắt'}
            </button>
          </div>

          {state.watermark.enabled && (
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
              <input
                type="text"
                value={state.watermark.text}
                onChange={(e) => updateWatermark({ text: e.target.value })}
                placeholder="Nhập tên, SĐT hoặc chữ ký..."
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-800 focus:outline-none focus:border-[#2563EB]"
              />

              <div className="grid grid-cols-4 gap-1.5">
                {(
                  [
                    { id: 'bottom-right', label: 'Góc phải' },
                    { id: 'bottom-left', label: 'Góc trái' },
                    { id: 'center', label: 'Giữa ảnh' },
                    { id: 'tile', label: 'Lặp chéo' },
                  ] as const
                ).map((pos) => (
                  <button
                    key={pos.id}
                    type="button"
                    onClick={() => updateWatermark({ position: pos.id }, true)}
                    className={`py-1.5 px-1 rounded-lg text-[11px] font-semibold border transition ${
                      state.watermark.position === pos.id
                        ? 'border-[#2563EB] bg-blue-50 text-[#1D4ED8]'
                        : 'border-slate-200 bg-white text-slate-600'
                    }`}
                  >
                    {pos.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-600">Màu chữ:</span>
                <div className="flex items-center gap-2">
                  {(
                    [
                      { hex: '#FFFFFF', label: 'Trắng' },
                      { hex: '#0F172A', label: 'Đen' },
                      { hex: '#2563EB', label: 'Xanh' },
                    ] as const
                  ).map((c) => (
                    <button
                      key={c.hex}
                      type="button"
                      onClick={() => updateWatermark({ color: c.hex }, true)}
                      className={`px-2 py-1 rounded-lg text-[11px] font-semibold border flex items-center gap-1 ${
                        state.watermark.color === c.hex
                          ? 'border-[#2563EB] bg-blue-50 text-[#1D4ED8]'
                          : 'border-slate-200 bg-white text-slate-600'
                      }`}
                    >
                      <span
                        className="w-3 h-3 rounded-full border border-slate-300"
                        style={{ backgroundColor: c.hex }}
                      />
                      {c.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-700">Độ rõ chữ ký</span>
                  <span className="font-bold text-[#2563EB]">{Math.round(state.watermark.opacity * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={15}
                  max={100}
                  value={Math.round(state.watermark.opacity * 100)}
                  onChange={(e) => updateWatermark({ opacity: Number(e.target.value) / 100 })}
                  className="studio-slider"
                />
              </div>
            </div>
          )}
        </section>
      </div>
    </aside>
  );
};
