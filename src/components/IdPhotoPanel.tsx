import React from 'react';
import {
  Check,
  FlipHorizontal2,
  Grid,
  Loader2,
  Palette,
  Printer,
  RotateCcw,
  RotateCw,
  ScanFace,
  Scissors,
  Sparkles,
  Wand2,
} from 'lucide-react';
import type { IdPhotoState, IdSizePreset, SkinPreset } from '../types/editor';
import { ID_BG_COLORS, ID_SIZE_SPECS } from '../types/editor';

interface IdPhotoPanelProps {
  hasImage: boolean;
  state: IdPhotoState;
  isSegmenting: boolean;
  segEngine: 'mediapipe-ai' | 'smart-fallback' | null;
  onUpdate: (patch: Partial<IdPhotoState>, recordHistory?: boolean) => void;
  onTriggerBgRemove: (targetColor?: string) => void;
  onAutoCenterFace: () => void;
  onOpenPrintSheet: () => void;
}

export const IdPhotoPanel: React.FC<IdPhotoPanelProps> = ({
  hasImage,
  state,
  isSegmenting,
  segEngine,
  onUpdate,
  onTriggerBgRemove,
  onAutoCenterFace,
  onOpenPrintSheet,
}) => {
  const disabled = !hasImage;

  return (
    <aside className="w-full lg:w-80 xl:w-[356px] bg-white border-t lg:border-t-0 lg:border-l border-slate-200 flex flex-col shrink-0 overflow-hidden">
      <div className="px-4 py-3.5 border-b border-slate-100 flex items-center justify-between">
        <div>
          <h2 className="text-sm font-extrabold text-slate-900">Công cụ Ảnh thẻ 1 chạm</h2>
          <p className="text-xs text-slate-500">Bấm chọn từng bước từ trên xuống dưới</p>
        </div>
        <span className="px-2 py-0.5 rounded-md bg-blue-50 text-[#2563EB] text-[11px] font-bold">
          Chuẩn tiệm
        </span>
      </div>

      <div className={`flex-1 overflow-y-auto studio-scroll p-4 space-y-5 ${disabled ? 'opacity-50 pointer-events-none' : ''}`}>
        {/* SECTION 1: Tách nền & Đổi màu nền 1 chạm */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500 flex items-center gap-1.5">
              <Palette className="w-3.5 h-3.5 text-[#2563EB]" />
              1. Tách nền &amp; Đổi màu nền
            </h3>
            {state.bgRemoved && segEngine && (
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                {segEngine === 'mediapipe-ai' ? 'AI MediaPipe' : 'Tách nền nhanh'}
              </span>
            )}
          </div>

          <button
            type="button"
            data-testid="btn-remove-bg"
            disabled={isSegmenting}
            onClick={() => {
              if (state.bgRemoved) {
                onUpdate({ bgRemoved: false }, true);
              } else {
                onTriggerBgRemove(state.bgColor);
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
                <span>Đang tách nền AI...</span>
              </>
            ) : state.bgRemoved ? (
              <>
                <Check className="w-4 h-4" />
                <span>Đã tách nền (Bấm để quay lại nền gốc)</span>
              </>
            ) : (
              <>
                <Wand2 className="w-4 h-4" />
                <span>Tách nền &amp; Đổi màu 1 chạm</span>
              </>
            )}
          </button>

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
                    onClick={() => onTriggerBgRemove(c.hex)}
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

          {/* Hair Edge Smoothing Slider */}
          {state.bgRemoved && (
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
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
          )}
        </section>

        <hr className="border-slate-100" />

        {/* SECTION 2: Cắt khung chuẩn kích thước VN & Quốc tế */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500 flex items-center gap-1.5">
              <Scissors className="w-3.5 h-3.5 text-[#2563EB]" />
              2. Kích thước ảnh thẻ chuẩn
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

          {/* Frame Zoom & Guide Toggle */}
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

        {/* SECTION 3: Làm đẹp da tự nhiên 1 chạm */}
        <section className="space-y-2.5">
          <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[#2563EB]" />
            3. Làm đẹp da tự nhiên 1 chạm
          </h3>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: 'original', label: 'Gốc', desc: 'Giữ nguyên' },
                { id: 'light', label: 'Sáng nhẹ', desc: 'Đều màu da' },
                { id: 'natural', label: 'Đẹp tự nhiên', desc: 'Mịn, giữ nét' },
              ] as Array<{ id: SkinPreset; label: string; desc: string }>
            ).map((opt) => {
              const active = state.skinPreset === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  data-testid={`skin-preset-${opt.id}`}
                  onClick={() => onUpdate({ skinPreset: opt.id }, true)}
                  className={`p-2.5 rounded-xl border-2 text-center transition ${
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
        </section>

        <hr className="border-slate-100" />

        {/* SECTION 4: Xoay thẳng mặt & Căn vai */}
        <section className="space-y-2.5">
          <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">
            4. Xoay thẳng mặt &amp; Căn vai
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

        {/* SECTION 5: Ghép trang in tiệm ảnh tự động */}
        <section className="space-y-2.5 pb-2">
          <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500 flex items-center gap-1.5">
            <Printer className="w-3.5 h-3.5 text-[#16A34A]" />
            5. Ghép trang in tiệm ảnh (300 DPI)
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
                Khổ 10×15 cm, A5, A4 kèm đường cắt mảnh — Xuất JPG 300 DPI hoặc PDF in ngay!
              </p>
            </div>
          </button>
        </section>
      </div>
    </aside>
  );
};
