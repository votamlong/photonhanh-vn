import React, { useRef } from 'react';
import {
  Check,
  Eraser,
  FlipHorizontal2,
  Grid,
  Loader2,
  Paintbrush,
  Palette,
  Printer,
  RotateCcw,
  RotateCw,
  ScanFace,
  Scissors,
  Shirt,
  Sparkles,
  Sun,
  Trash2,
  Upload,
  Wand2,
  Zap,
} from 'lucide-react';
import type {
  BgEngineQuality,
  CanvasToolMode,
  CustomAttireTemplate,
  IdPhotoState,
  IdSizePreset,
  SkinPreset,
} from '../types/editor';
import { ID_BG_COLORS, ID_SIZE_SPECS, STUDIO_ATTIRES } from '../types/editor';
import { STUDIO_ATTIRE_URLS } from '../engines/attireRenderer';

interface IdPhotoPanelProps {
  hasImage: boolean;
  state: IdPhotoState;
  isSegmenting: boolean;
  segEngine: 'imgly-hd' | 'mediapipe-ai' | 'smart-fallback' | null;
  canvasTool: CanvasToolMode;
  brushSize: number;
  blemishCount: number;
  maskStrokeCount: number;
  customAttires: CustomAttireTemplate[];
  onUploadCustomAttire: (file: File) => void;
  onDeleteCustomAttire: (id: string) => void;
  onCanvasToolChange: (tool: CanvasToolMode) => void;
  onBrushSizeChange: (size: number) => void;
  onClearBlemishes: () => void;
  onClearMaskStrokes: () => void;
  onUpdate: (patch: Partial<IdPhotoState>, recordHistory?: boolean) => void;
  onTriggerBgRemove: (targetColor?: string, forceQuality?: BgEngineQuality) => void;
  onAutoCenterFace: () => void;
  onOpenPrintSheet: () => void;
  onOpenGeminiTab: () => void;
}

export const IdPhotoPanel: React.FC<IdPhotoPanelProps> = ({
  hasImage,
  state,
  isSegmenting,
  segEngine,
  canvasTool,
  brushSize,
  blemishCount,
  maskStrokeCount,
  customAttires,
  onUploadCustomAttire,
  onDeleteCustomAttire,
  onCanvasToolChange,
  onBrushSizeChange,
  onClearBlemishes,
  onClearMaskStrokes,
  onUpdate,
  onTriggerBgRemove,
  onAutoCenterFace,
  onOpenPrintSheet,
  onOpenGeminiTab,
}) => {
  const disabled = !hasImage;
  const attireInputRef = useRef<HTMLInputElement | null>(null);

  const hasAnyAttire = Boolean(state.customAttireId || state.attireId !== 'none');

  return (
    <aside className="w-full lg:w-80 xl:w-[368px] min-w-0 bg-white border-t lg:border-t-0 lg:border-l border-slate-200 flex flex-col shrink-0 overflow-hidden">
      <input
        ref={attireInputRef}
        type="file"
        accept="image/png,image/webp"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onUploadCustomAttire(f);
          e.target.value = '';
        }}
      />

      <div className="px-4 py-3.5 border-b border-slate-100 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-sm font-extrabold text-slate-900 truncate">Công cụ Ảnh thẻ Chuẩn In</h2>
          <p className="text-xs text-slate-500 truncate">Tách tóc siêu nét &amp; chỉnh tự nhiên</p>
        </div>
        <span className="px-2 py-0.5 rounded-md bg-blue-50 text-[#2563EB] text-[11px] font-bold shrink-0">
          Chuẩn tiệm
        </span>
      </div>

      <div className={`flex-1 overflow-y-auto overflow-x-hidden studio-scroll p-4 space-y-5 ${disabled ? 'opacity-50 pointer-events-none' : ''}`}>
        {/* SECTION 1: Tách nền & Đổi màu nền 1 chạm (HD ONNX Studio + Fast MediaPipe) */}
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500 flex items-center gap-1.5">
              <Palette className="w-3.5 h-3.5 text-[#2563EB]" />
              1. Tách nền &amp; Đổi màu nền
            </h3>
            {state.bgRemoved && segEngine && (
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                {segEngine === 'imgly-hd'
                  ? 'Studio HD 1024px'
                  : segEngine === 'mediapipe-ai'
                    ? 'AI Nhanh'
                    : 'Tách nền nhanh'}
              </span>
            )}
          </div>

          {/* Quality Mode Switcher */}
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 border border-slate-200">
            <button
              type="button"
              data-testid="bg-quality-studio-hd"
              onClick={() => {
                onUpdate({ bgQuality: 'studio-hd' }, false);
                if (state.bgRemoved && segEngine !== 'imgly-hd') {
                  onTriggerBgRemove(state.bgColor, 'studio-hd');
                }
              }}
              className={`py-1.5 px-2 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 transition ${
                state.bgQuality === 'studio-hd'
                  ? 'bg-white text-[#1D4ED8] shadow-sm'
                  : 'text-slate-600 hover:text-slate-800'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-[#2563EB] shrink-0" />
              <span>Siêu nét (Chuẩn in)</span>
            </button>
            <button
              type="button"
              data-testid="bg-quality-fast"
              onClick={() => {
                onUpdate({ bgQuality: 'fast' }, false);
                if (state.bgRemoved && segEngine !== 'mediapipe-ai') {
                  onTriggerBgRemove(state.bgColor, 'fast');
                }
              }}
              className={`py-1.5 px-2 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 transition ${
                state.bgQuality === 'fast'
                  ? 'bg-white text-[#1D4ED8] shadow-sm'
                  : 'text-slate-600 hover:text-slate-800'
              }`}
            >
              <Zap className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              <span>Nhanh (0.3 giây)</span>
            </button>
          </div>

          <button
            type="button"
            data-testid="btn-remove-bg"
            disabled={isSegmenting}
            onClick={() => {
              if (state.bgRemoved) {
                onUpdate({ bgRemoved: false }, true);
                if (canvasTool === 'mask-keep' || canvasTool === 'mask-erase') {
                  onCanvasToolChange('pan');
                }
              } else {
                onTriggerBgRemove(state.bgColor, state.bgQuality);
              }
            }}
            className={`w-full py-3 px-4 rounded-xl font-bold text-sm flex items-center justify-center gap-2 shadow-sm transition ${
              state.bgRemoved
                ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                : 'bg-[#2563EB] hover:bg-[#1D4ED8] text-white'
            }`}
          >
            {isSegmenting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Đang tách tóc AI...</span>
              </>
            ) : state.bgRemoved ? (
              <>
                <Check className="w-4 h-4" />
                <span>Đã tách nền (Bấm để quay lại nền gốc)</span>
              </>
            ) : (
              <>
                <Wand2 className="w-4 h-4" />
                <span>
                  {state.bgQuality === 'studio-hd'
                    ? 'Tách tóc Siêu Nét 1 chạm (Miễn phí)'
                    : 'Tách nền Nhanh 1 chạm'}
                </span>
              </>
            )}
          </button>

          {state.bgQuality === 'studio-hd' && !state.bgRemoved && (
            <p className="text-[11px] text-slate-500 leading-snug">
              Chế độ <strong>Siêu nét</strong> dùng AI ONNX 1024px tách từng sợi tóc mượt như Photoshop (miễn phí 100%, lần đầu tải model ~40MB rồi lưu vĩnh viễn trên máy).
            </p>
          )}

          {/* Quick Background Color Swatches */}
          <div>
            <p className="text-xs font-semibold text-slate-600 mb-2">Chọn màu nền ảnh thẻ:</p>
            <div className="grid grid-cols-5 gap-2">
              {ID_BG_COLORS.map((c) => {
                const active = state.bgRemoved && state.bgColor.toUpperCase() === c.hex.toUpperCase();
                return (
                  <button
                    key={c.id}
                    type="button"
                    data-testid={`bg-color-${c.id}`}
                    onClick={() => onTriggerBgRemove(c.hex, state.bgQuality)}
                    title={`Đổi sang nền ${c.label}`}
                    className={`flex flex-col items-center gap-1 p-1.5 rounded-xl border-2 transition ${
                      active
                        ? 'border-[#2563EB] bg-blue-50/70'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <span
                      className="w-7 h-7 rounded-full flex items-center justify-center shadow-inner"
                      style={{
                        backgroundColor: c.hex,
                        border: c.border ? `1px solid ${c.border}` : '1px solid rgba(0,0,0,0.08)',
                      }}
                    >
                      {active && (
                        <Check
                          className={`w-4 h-4 ${
                            c.hex === '#FFFFFF' || c.hex === '#E5E7EB' ? 'text-[#2563EB]' : 'text-white'
                          }`}
                        />
                      )}
                    </span>
                    <span className="text-[10px] font-semibold text-slate-700 leading-tight text-center">
                      {c.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Hair Edge Smoothing + Manual Refine Brush */}
          {state.bgRemoved && (
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-700">Làm mượt viền tóc</span>
                  <span className="font-bold text-[#2563EB]">{state.hairSmooth}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={state.hairSmooth}
                  onChange={(e) => onUpdate({ hairSmooth: Number(e.target.value) }, false)}
                  onMouseUp={() => onUpdate({}, true)}
                  onTouchEnd={() => onUpdate({}, true)}
                  className="studio-slider"
                />
              </div>

              <div className="pt-2 border-t border-slate-200/80 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-slate-600">Chỉnh tay viền AI (nếu cắt sót):</span>
                  {maskStrokeCount > 0 && (
                    <button
                      type="button"
                      onClick={onClearMaskStrokes}
                      className="text-[11px] font-semibold text-[#DC2626] hover:underline flex items-center gap-0.5"
                    >
                      <Trash2 className="w-3 h-3" />
                      Xóa nét ({maskStrokeCount})
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    data-testid="btn-mask-keep"
                    onClick={() =>
                      onCanvasToolChange(canvasTool === 'mask-keep' ? 'pan' : 'mask-keep')
                    }
                    className={`py-1.5 px-2 rounded-lg text-[11px] font-bold border flex items-center justify-center gap-1 transition ${
                      canvasTool === 'mask-keep'
                        ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <Paintbrush className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Giữ lại phần mất</span>
                  </button>
                  <button
                    type="button"
                    data-testid="btn-mask-erase"
                    onClick={() =>
                      onCanvasToolChange(canvasTool === 'mask-erase' ? 'pan' : 'mask-erase')
                    }
                    className={`py-1.5 px-2 rounded-lg text-[11px] font-bold border flex items-center justify-center gap-1 transition ${
                      canvasTool === 'mask-erase'
                        ? 'border-[#DC2626] bg-red-50 text-[#DC2626]'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <Eraser className="w-3.5 h-3.5 text-[#DC2626]" />
                    <span>Xóa nền thừa</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </section>

        <hr className="border-slate-100" />

        {/* SECTION 2: Ghép áo thẻ & Nạp áo PNG thật của tiệm */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500 flex items-center gap-1.5">
              <Shirt className="w-3.5 h-3.5 text-[#2563EB]" />
              2. Ghép áo thẻ (Hoặc áo PNG thật)
            </h3>
            <button
              type="button"
              onClick={onOpenGeminiTab}
              className="text-[11px] font-bold text-indigo-600 hover:underline flex items-center gap-1 shrink-0"
            >
              <Sparkles className="w-3 h-3" />
              Dùng Gemini Pro
            </button>
          </div>

          {/* Upload Real Photographed PNG Shirt (Saved in Browser forever!) */}
          <button
            type="button"
            data-testid="btn-upload-real-attire"
            onClick={() => attireInputRef.current?.click()}
            className="w-full py-2 px-3 rounded-xl border-2 border-dashed border-blue-300 bg-blue-50/50 hover:bg-blue-50 text-xs font-bold text-[#1D4ED8] flex items-center justify-center gap-2 transition"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>+ Nạp mẫu áo PNG thật từ tiệm (lưu dùng mãi)</span>
          </button>

          {customAttires.length > 0 && (
            <div className="grid grid-cols-3 gap-1.5">
              {customAttires.map((item) => {
                const active = state.customAttireId === item.id;
                return (
                  <div
                    key={item.id}
                    className={`relative rounded-xl border-2 overflow-hidden bg-slate-50 transition ${
                      active ? 'border-[#2563EB] bg-blue-50' : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        onUpdate(
                          {
                            customAttireId: active ? null : item.id,
                            attireId: 'none',
                          },
                          true
                        )
                      }
                      className="w-full p-1.5 text-center"
                    >
                      <img
                        src={item.previewUrl}
                        alt={item.name}
                        className="w-full h-12 object-contain mx-auto"
                      />
                      <div className="text-[10px] font-bold text-slate-700 truncate mt-1">
                        {item.name}
                      </div>
                    </button>
                    <button
                      type="button"
                      title="Xóa mẫu áo này"
                      onClick={() => onDeleteCustomAttire(item.id)}
                      className="absolute top-1 right-1 p-0.5 rounded bg-white/90 text-slate-400 hover:text-[#DC2626]"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          <div className="grid grid-cols-3 gap-1.5">
            {STUDIO_ATTIRES.map((a) => {
              const active = !state.customAttireId && state.attireId === a.id;
              const thumbUrl = a.id !== 'none' ? STUDIO_ATTIRE_URLS[a.id] : null;
              return (
                <button
                  key={a.id}
                  type="button"
                  data-testid={`attire-${a.id}`}
                  onClick={() => onUpdate({ attireId: a.id, customAttireId: null }, true)}
                  className={`p-1.5 rounded-xl border-2 text-center transition flex flex-col items-center justify-center ${
                    active
                      ? 'border-[#2563EB] bg-blue-50/80 text-[#1D4ED8]'
                      : 'border-slate-200 bg-white hover:border-slate-300 text-slate-700'
                  }`}
                >
                  {thumbUrl ? (
                    <img
                      src={thumbUrl}
                      alt={a.label}
                      className="w-full h-11 object-contain mb-1 rounded bg-slate-100/70"
                    />
                  ) : (
                    <div className="w-full h-11 mb-1 rounded bg-slate-100 flex items-center justify-center text-slate-400">
                      <Shirt className="w-4 h-4" />
                    </div>
                  )}
                  <div className="text-[11px] font-extrabold leading-tight">{a.label}</div>
                  <div className="text-[9px] text-slate-500 mt-0.5 leading-tight">{a.subtitle}</div>
                </button>
              );
            })}
          </div>

          {hasAnyAttire && (
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
              {/* Toggle Auto-Hide Old Clothes & Blend Neck */}
              <label className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200 cursor-pointer">
                <div>
                  <div className="text-xs font-bold text-slate-800">Tự che áo cũ &amp; nối da cổ thật</div>
                  <div className="text-[10px] text-slate-500">Xóa vai áo cũ phía sau để cổ áo khớp tự nhiên</div>
                </div>
                <input
                  type="checkbox"
                  data-testid="toggle-hide-old-clothes"
                  checked={state.hideOldClothes}
                  onChange={(e) => onUpdate({ hideOldClothes: e.target.checked }, true)}
                  className="w-4 h-4 accent-[#2563EB]"
                />
              </label>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-700">Chỉnh cổ áo lên / xuống</span>
                  <span className="font-bold text-[#2563EB]">{Math.round(state.attireY * 100)}</span>
                </div>
                <input
                  type="range"
                  min={-25}
                  max={25}
                  value={Math.round(state.attireY * 100)}
                  onChange={(e) => onUpdate({ attireY: Number(e.target.value) / 100 }, false)}
                  onMouseUp={() => onUpdate({}, true)}
                  onTouchEnd={() => onUpdate({}, true)}
                  className="studio-slider"
                />
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-700">Dịch cổ áo trái / phải</span>
                  <span className="font-bold text-[#2563EB]">{Math.round(state.attireX * 100)}</span>
                </div>
                <input
                  type="range"
                  min={-18}
                  max={18}
                  value={Math.round(state.attireX * 100)}
                  onChange={(e) => onUpdate({ attireX: Number(e.target.value) / 100 }, false)}
                  onMouseUp={() => onUpdate({}, true)}
                  onTouchEnd={() => onUpdate({}, true)}
                  className="studio-slider"
                />
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-700">Độ rộng vai áo</span>
                  <span className="font-bold text-[#2563EB]">{Math.round(state.attireScale * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={75}
                  max={135}
                  value={Math.round(state.attireScale * 100)}
                  onChange={(e) => onUpdate({ attireScale: Number(e.target.value) / 100 }, false)}
                  onMouseUp={() => onUpdate({}, true)}
                  onTouchEnd={() => onUpdate({}, true)}
                  className="studio-slider"
                />
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-700">Nghiêng áo khớp vai (±10°)</span>
                  <span className="font-bold text-[#2563EB]">
                    {state.attireTilt > 0 ? `+${state.attireTilt}°` : `${state.attireTilt}°`}
                  </span>
                </div>
                <input
                  type="range"
                  min={-10}
                  max={10}
                  step={0.5}
                  value={state.attireTilt}
                  onChange={(e) => onUpdate({ attireTilt: Number(e.target.value) }, false)}
                  onMouseUp={() => onUpdate({}, true)}
                  onTouchEnd={() => onUpdate({}, true)}
                  className="studio-slider"
                />
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-700">Khớp độ sáng áo với da cổ</span>
                  <span className="font-bold text-[#2563EB]">
                    {state.attireBrightness > 0 ? `+${state.attireBrightness}%` : `${state.attireBrightness}%`}
                  </span>
                </div>
                <input
                  type="range"
                  min={-30}
                  max={30}
                  value={state.attireBrightness}
                  onChange={(e) => onUpdate({ attireBrightness: Number(e.target.value) }, false)}
                  onMouseUp={() => onUpdate({}, true)}
                  onTouchEnd={() => onUpdate({}, true)}
                  className="studio-slider"
                />
              </div>
            </div>
          )}
        </section>

        <hr className="border-slate-100" />

        {/* SECTION 3: Cắt khung chuẩn kích thước VN & Quốc tế */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500 flex items-center gap-1.5">
              <Scissors className="w-3.5 h-3.5 text-[#2563EB]" />
              3. Kích thước ảnh thẻ chuẩn
            </h3>
            <button
              type="button"
              onClick={onAutoCenterFace}
              className="inline-flex items-center gap-1 text-xs font-bold text-[#2563EB] hover:underline"
            >
              <ScanFace className="w-3.5 h-3.5" />
              Tự căn mặt
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {(Object.keys(ID_SIZE_SPECS) as IdSizePreset[]).map((key) => {
              const spec = ID_SIZE_SPECS[key];
              const active = state.sizeId === key;
              return (
                <button
                  key={key}
                  type="button"
                  data-testid={`id-size-${key}`}
                  onClick={() => onUpdate({ sizeId: key }, true)}
                  className={`text-left p-2.5 rounded-xl border-2 transition ${
                    active
                      ? 'border-[#2563EB] bg-blue-50/80'
                      : 'border-slate-200 hover:border-slate-300 bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className={`text-sm font-extrabold ${active ? 'text-[#1D4ED8]' : 'text-slate-800'}`}>
                      {spec.label}
                    </span>
                    {key === '3x4' && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-100 text-[#1D4ED8]">
                        Phổ biến
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">{spec.subtitle}</p>
                </button>
              );
            })}
          </div>

          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700">Thu phóng mặt trong khung</span>
                <span className="font-bold text-[#2563EB]">{Math.round(state.zoom * 100)}%</span>
              </div>
              <input
                type="range"
                min={60}
                max={240}
                value={Math.round(state.zoom * 100)}
                onChange={(e) => onUpdate({ zoom: Number(e.target.value) / 100 }, false)}
                onMouseUp={() => onUpdate({}, true)}
                onTouchEnd={() => onUpdate({}, true)}
                className="studio-slider"
              />
            </div>

            <div className="flex items-center justify-between pt-1">
              <span className="text-[11px] text-slate-500">Kéo trực tiếp trên ảnh để chỉnh mắt &amp; cằm</span>
              <button
                type="button"
                onClick={() => onUpdate({ showGuide: !state.showGuide }, false)}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold transition ${
                  state.showGuide
                    ? 'bg-blue-100 text-[#1D4ED8]'
                    : 'bg-white border border-slate-200 text-slate-600'
                }`}
              >
                <Grid className="w-3 h-3" />
                {state.showGuide ? 'Đang bật lưới' : 'Bật lưới căn'}
              </button>
            </div>
          </div>
        </section>

        <hr className="border-slate-100" />

        {/* SECTION 4: Làm đẹp chân dung & Ánh sáng chuẩn Lab Photoshop */}
        <section className="space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[#2563EB]" />
            4. Chỉnh da &amp; Ánh sáng chuẩn Lab in
          </h3>

          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: 'original', label: 'Gốc', desc: 'Giữ nguyên' },
                { id: 'light', label: 'Sáng nhẹ', desc: 'Đều màu da' },
                { id: 'natural', label: 'Đẹp tự nhiên', desc: 'Giữ lỗ chân lông' },
              ] as Array<{ id: SkinPreset; label: string; desc: string }>
            ).map((opt) => {
              const active = state.skinPreset === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  data-testid={`skin-preset-${opt.id}`}
                  onClick={() => onUpdate({ skinPreset: opt.id }, true)}
                  className={`p-2 rounded-xl border-2 text-center transition ${
                    active
                      ? 'border-[#2563EB] bg-blue-50/80 text-[#1D4ED8]'
                      : 'border-slate-200 bg-white hover:border-slate-300 text-slate-700'
                  }`}
                >
                  <div className="text-xs font-extrabold">{opt.label}</div>
                  <div className="text-[10px] text-slate-500 mt-0.5">{opt.desc}</div>
                </button>
              );
            })}
          </div>

          {/* 3 Master Photo-Lab Toggles */}
          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              data-testid="btn-blemish-brush"
              onClick={() =>
                onCanvasToolChange(canvasTool === 'blemish' ? 'pan' : 'blemish')
              }
              className={`p-2 rounded-xl border-2 text-[11px] font-bold flex flex-col items-center justify-center gap-1 transition ${
                canvasTool === 'blemish'
                  ? 'border-[#2563EB] bg-blue-50 text-[#1D4ED8]'
                  : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-[#2563EB]" />
              <span>{canvasTool === 'blemish' ? 'Tắt tẩy mụn' : 'Cọ tẩy mụn'}</span>
            </button>

            <button
              type="button"
              data-testid="btn-remove-yellow"
              onClick={() => onUpdate({ removeYellowCast: !state.removeYellowCast }, true)}
              className={`p-2 rounded-xl border-2 text-[11px] font-bold flex flex-col items-center justify-center gap-1 transition ${
                state.removeYellowCast
                  ? 'border-[#2563EB] bg-blue-50 text-[#1D4ED8]'
                  : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
              }`}
            >
              <Sun className="w-3.5 h-3.5 text-amber-500" />
              <span>Khử ám vàng</span>
            </button>

            <button
              type="button"
              data-testid="btn-whiten-shirt"
              onClick={() => onUpdate({ whitenShirt: !state.whitenShirt }, true)}
              className={`p-2 rounded-xl border-2 text-[11px] font-bold flex flex-col items-center justify-center gap-1 transition ${
                state.whitenShirt
                  ? 'border-[#2563EB] bg-blue-50 text-[#1D4ED8]'
                  : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
              }`}
            >
              <Shirt className="w-3.5 h-3.5 text-sky-600" />
              <span>Trắng áo HS</span>
            </button>
          </div>

          {(canvasTool === 'blemish' || canvasTool === 'mask-keep' || canvasTool === 'mask-erase') && (
            <div className="p-2.5 rounded-xl bg-blue-50/70 border border-blue-200 space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-blue-900">
                  Cỡ cọ ({canvasTool === 'blemish' ? 'chấm lên mụn' : 'tô viền ảnh'}):
                </span>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-[#2563EB]">{brushSize}px</span>
                  {canvasTool === 'blemish' && blemishCount > 0 && (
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

          {/* Photoshop Lab Shadows / Highlights / Studio Light Sliders */}
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
            {(
              [
                { key: 'shadowRecover', label: 'Cứu tối mặt / Giảm quầng mắt' },
                { key: 'highlightRecover', label: 'Giảm bóng dầu / Chói trán' },
                { key: 'studioLight', label: 'Đánh đèn Studio 3D (Sáng đều)' },
                { key: 'whitenTeethEyes', label: 'Sáng mắt & Trắng răng' },
                { key: 'blushWarmth', label: 'Hồng hào tự nhiên' },
              ] as const
            ).map((s) => (
              <div key={s.key} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-700">{s.label}</span>
                  <span className="font-bold text-[#2563EB]">{state[s.key]}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={state[s.key]}
                  onChange={(e) => onUpdate({ [s.key]: Number(e.target.value) }, false)}
                  onMouseUp={() => onUpdate({}, true)}
                  onTouchEnd={() => onUpdate({}, true)}
                  className="studio-slider"
                />
              </div>
            ))}
          </div>
        </section>

        <hr className="border-slate-100" />

        {/* SECTION 5: Xoay thẳng mặt & Căn vai */}
        <section className="space-y-2.5">
          <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">
            5. Xoay thẳng mặt &amp; Căn vai
          </h3>

          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => onUpdate({ rotation90: (state.rotation90 - 90 + 360) % 360 }, true)}
              className="flex flex-col items-center justify-center gap-1 py-2.5 px-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-semibold transition"
            >
              <RotateCcw className="w-4 h-4 text-[#2563EB]" />
              <span>Xoay trái 90°</span>
            </button>
            <button
              type="button"
              onClick={() => onUpdate({ rotation90: (state.rotation90 + 90) % 360 }, true)}
              className="flex flex-col items-center justify-center gap-1 py-2.5 px-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-semibold transition"
            >
              <RotateCw className="w-4 h-4 text-[#2563EB]" />
              <span>Xoay phải 90°</span>
            </button>
            <button
              type="button"
              onClick={() => onUpdate({ flipH: !state.flipH }, true)}
              className={`flex flex-col items-center justify-center gap-1 py-2.5 px-2 rounded-xl border text-xs font-semibold transition ${
                state.flipH
                  ? 'border-[#2563EB] bg-blue-50 text-[#1D4ED8]'
                  : 'border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700'
              }`}
            >
              <FlipHorizontal2 className="w-4 h-4 text-[#2563EB]" />
              <span>Lật ngang</span>
            </button>
          </div>

          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-700">Chỉnh nghiêng mặt (±15°)</span>
              <div className="flex items-center gap-2">
                <span className="font-bold text-[#2563EB]">
                  {state.fineRotation > 0 ? `+${state.fineRotation}°` : `${state.fineRotation}°`}
                </span>
                {state.fineRotation !== 0 && (
                  <button
                    type="button"
                    onClick={() => onUpdate({ fineRotation: 0 }, true)}
                    className="text-[11px] font-semibold text-slate-500 hover:text-[#DC2626]"
                  >
                    Về 0°
                  </button>
                )}
              </div>
            </div>
            <input
              type="range"
              min={-15}
              max={15}
              step={0.5}
              value={state.fineRotation}
              onChange={(e) => onUpdate({ fineRotation: Number(e.target.value) }, false)}
              onMouseUp={() => onUpdate({}, true)}
              onTouchEnd={() => onUpdate({}, true)}
              className="studio-slider"
            />
          </div>
        </section>

        <hr className="border-slate-100" />

        {/* SECTION 6: Ghép trang in tiệm ảnh tự động */}
        <section className="space-y-2.5 pb-2">
          <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500 flex items-center gap-1.5">
            <Printer className="w-3.5 h-3.5 text-[#16A34A]" />
            6. Ghép trang in tiệm ảnh (300 DPI)
          </h3>

          <button
            type="button"
            data-testid="open-print-sheet-btn"
            onClick={onOpenPrintSheet}
            className="w-full p-3.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border-2 border-emerald-500/70 text-left flex items-center gap-3 transition group"
          >
            <div className="w-11 h-11 rounded-xl bg-[#16A34A] text-white flex items-center justify-center shrink-0 shadow-sm group-hover:scale-105 transition">
              <Printer className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-extrabold text-emerald-900">
                Dàn trang in 4 / 6 / 8 / 12 ảnh
              </div>
              <p className="text-xs text-emerald-700 mt-0.5 leading-snug">
                Khổ 10×15 cm, A5, A4 kèm đường cắt mảnh &amp; ghi tên Học sinh / Lớp — 300 DPI!
              </p>
            </div>
          </button>
        </section>
      </div>
    </aside>
  );
};
