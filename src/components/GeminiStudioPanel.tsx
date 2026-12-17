import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  History,
  IdCard,
  KeyRound,
  Loader2,
  Send,
  Shirt,
  Sparkles,
  Wand2,
} from 'lucide-react';
import type { AiHistoryVersion, GeminiSettings } from '../types/editor';
import { GEMINI_IMAGE_MODELS } from '../types/editor';
import { GEMINI_STUDIO_PRESETS } from '../engines/geminiStudio';

interface GeminiStudioPanelProps {
  hasImage: boolean;
  settings: GeminiSettings;
  isRunningAI: boolean;
  aiError: string | null;
  visionAdvice: string | null;
  aiHistory: AiHistoryVersion[];
  activeInteractionId?: string;
  onOpenKeyModal: () => void;
  onRunFreeVisionRetouch: () => void;
  onRunPreset: (presetId: string) => void;
  onRunCustomPrompt: (prompt: string, continueConversation: boolean) => void;
  onSelectHistoryVersion: (version: AiHistoryVersion) => void;
  onSendToIdPhotoMode: () => void;
}

export const GeminiStudioPanel: React.FC<GeminiStudioPanelProps> = ({
  hasImage,
  settings,
  isRunningAI,
  aiError,
  visionAdvice,
  aiHistory,
  activeInteractionId,
  onOpenKeyModal,
  onRunFreeVisionRetouch,
  onRunPreset,
  onRunCustomPrompt,
  onSelectHistoryVersion,
  onSendToIdPhotoMode,
}) => {
  const [customPrompt, setCustomPrompt] = useState('');
  const [continueTurn, setContinueTurn] = useState(true);

  const hasKey = Boolean(settings.apiKey.trim());
  const currentModelInfo =
    GEMINI_IMAGE_MODELS.find((m) => m.id === settings.model) ?? GEMINI_IMAGE_MODELS[0];

  const outfitPresets = GEMINI_STUDIO_PRESETS.filter((p) => p.category === 'id-outfit');
  const proPresets = GEMINI_STUDIO_PRESETS.filter((p) => p.category === 'studio-pro');

  const handleSubmitCustom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customPrompt.trim() || !hasImage || isRunningAI) return;
    onRunCustomPrompt(customPrompt.trim(), Boolean(continueTurn && activeInteractionId));
  };

  return (
    <aside className="w-full lg:w-80 xl:w-[360px] min-w-0 bg-white border-t lg:border-t-0 lg:border-l border-slate-200 flex flex-col shrink-0 overflow-hidden">
      <div className="px-4 py-3.5 border-b border-slate-100 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5 truncate">
            <Sparkles className="w-4 h-4 text-indigo-600 shrink-0" />
            <span className="truncate">Studio Gemini AI Pro</span>
          </h2>
          <p className="text-xs text-slate-500 truncate">Chỉnh ảnh tự nhiên chuẩn tiệm</p>
        </div>
        <button
          type="button"
          data-testid="panel-open-gemini-key"
          onClick={onOpenKeyModal}
          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 border whitespace-nowrap shrink-0 transition ${
            hasKey
              ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
              : 'bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-100'
          }`}
        >
          <KeyRound className="w-3 h-3 shrink-0" />
          <span>{hasKey ? 'Đổi Key' : 'Nhập Key'}</span>
        </button>
      </div>

      <div className="flex-1 overflow-y-auto overflow-x-hidden studio-scroll p-4 space-y-5">
        {/* API Key Status Card */}
        {!hasKey ? (
          <div className="p-3.5 rounded-xl bg-gradient-to-br from-indigo-50 to-blue-50 border-2 border-indigo-200 space-y-2.5">
            <div className="flex items-start gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-indigo-600 text-white flex items-center justify-center shrink-0">
                <KeyRound className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-xs font-extrabold text-indigo-950">
                  Cần nhập Gemini API Key để kích hoạt AI Pro
                </h3>
                <p className="text-[11px] text-indigo-800/90 mt-0.5 leading-relaxed">
                  Lấy Key tại Google AI Studio, lưu riêng trên máy bạn để thay áo vest/áo dài thật, phục chế ảnh cũ và xóa bóng kính.
                </p>
              </div>
            </div>
            <button
              type="button"
              data-testid="cta-setup-gemini-key"
              onClick={onOpenKeyModal}
              className="w-full py-2.5 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm transition"
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>Nhập Gemini API Key ngay</span>
            </button>
          </div>
        ) : (
          <div className="px-3 py-2 rounded-xl bg-emerald-50/80 border border-emerald-200 flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0" />
              <div className="min-w-0">
                <div className="font-bold text-emerald-900 truncate">{currentModelInfo.label}</div>
                <div className="text-[10px] text-emerald-700">Đã sẵn sàng • Chạy trực tiếp từ trình duyệt</div>
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenKeyModal}
              className="text-[11px] font-bold text-[#2563EB] hover:underline shrink-0"
            >
              Đổi model
            </button>
          </div>
        )}

        {/* Error Banner */}
        {aiError && (
          <div
            role="alert"
            className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-700 flex items-start gap-2"
          >
            <AlertCircle className="w-4 h-4 text-[#DC2626] shrink-0 mt-0.5" />
            <span>{aiError}</span>
          </div>
        )}

        {/* Loading Banner */}
        {isRunningAI && (
          <div className="p-3.5 rounded-xl bg-indigo-600 text-white text-xs font-bold flex items-center gap-2.5 shadow-sm">
            <Loader2 className="w-4 h-4 animate-spin shrink-0" />
            <span>Gemini AI đang xử lý ảnh chuẩn studio (khoảng 6–15 giây)...</span>
          </div>
        )}

        {/* FREE-TIER READY: Gemini Vision Studio Auto-Retouch (100% Real Person, No Billing Needed!) */}
        <section className={`p-3.5 rounded-xl bg-emerald-50/90 border-2 border-emerald-300 space-y-2.5 ${!hasImage ? 'opacity-55 pointer-events-none' : ''}`}>
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-xs font-extrabold text-emerald-950">
                  AI Chuyên Gia Cân Chỉnh Ảnh Thật
                </span>
                <span className="px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[9px] font-extrabold uppercase">
                  Dùng được Key Miễn Phí
                </span>
              </div>
              <p className="text-[11px] text-emerald-800 mt-1 leading-relaxed">
                Gemini Vision soi ảnh thật của bạn rồi tự cân sáng studio, khử ám vàng, giữ lỗ chân lông thật và căn thẳng vai ngay trên ảnh gốc — <strong>không cần bật Billing</strong>!
              </p>
            </div>
          </div>

          <button
            type="button"
            data-testid="btn-gemini-free-vision"
            disabled={isRunningAI || !hasImage}
            onClick={onRunFreeVisionRetouch}
            className="w-full py-2.5 px-3 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-extrabold flex items-center justify-center gap-2 shadow-sm disabled:opacity-50 transition"
          >
            {isRunningAI ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            <span>Phân tích &amp; Chỉnh ảnh chuẩn tiệm ngay</span>
          </button>

          {visionAdvice && (
            <div className="p-2.5 rounded-lg bg-white border border-emerald-200 text-[11px] text-slate-700 leading-relaxed space-y-2">
              <div>
                <strong className="text-emerald-700">Nhận xét từ Gemini Studio:</strong> {visionAdvice}
              </div>
              <button
                type="button"
                onClick={onSendToIdPhotoMode}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-[#2563EB] hover:underline"
              >
                <IdCard className="w-3.5 h-3.5" />
                <span>Xem kết quả ở tab Làm ảnh thẻ 3×4 →</span>
              </button>
            </div>
          )}
        </section>

        {/* 1. Custom Vietnamese AI Prompt Box (Generative Image Editing - Nano Banana) */}
        <section className={`space-y-2.5 ${!hasImage ? 'opacity-50 pointer-events-none' : ''}`}>
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500 flex items-center gap-1.5">
              <Wand2 className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
              <span>1. Tạo / Sửa ảnh AI theo lệnh</span>
            </h3>
            <span className="text-[10px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded shrink-0">
              Cần Key có Billing
            </span>
          </div>

          <form onSubmit={handleSubmitCustom} className="space-y-2">
            <textarea
              rows={3}
              data-testid="gemini-custom-prompt-input"
              value={customPrompt}
              onChange={(e) => setCustomPrompt(e.target.value)}
              placeholder="VD: Thay áo sơ mi trắng, làm tóc gọn lại, đổi nền xanh studio sáng đều và xóa bóng kính cận..."
              className="w-full p-3 rounded-xl border-2 border-slate-200 focus:border-indigo-500 focus:outline-none text-xs text-slate-800 leading-relaxed resize-none"
            />

            {activeInteractionId && (
              <label className="flex items-center gap-2 text-[11px] font-semibold text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={continueTurn}
                  onChange={(e) => setContinueTurn(e.target.checked)}
                  className="accent-indigo-600"
                />
                <span>Chỉnh nối tiếp từ kết quả AI vừa tạo (nhiều lượt)</span>
              </label>
            )}

            <button
              type="submit"
              data-testid="btn-run-custom-gemini"
              disabled={isRunningAI || !customPrompt.trim() || !hasImage}
              className="w-full py-2.5 px-4 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-bold flex items-center justify-center gap-2 shadow-sm disabled:opacity-45 transition"
            >
              {isRunningAI ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
              <span>Thực hiện lệnh bằng Gemini AI</span>
            </button>
          </form>
        </section>

        <hr className="border-slate-100" />

        {/* 2. Phòng thay đồ & Ảnh thẻ AI 1 chạm */}
        <section className={`space-y-2.5 ${!hasImage || isRunningAI ? 'opacity-55 pointer-events-none' : ''}`}>
          <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500 flex items-center gap-1.5">
            <Shirt className="w-3.5 h-3.5 text-[#2563EB]" />
            2. Phòng thay đồ &amp; Ảnh thẻ AI (Giữ 100% mặt thật)
          </h3>

          <div className="grid grid-cols-2 gap-2">
            {outfitPresets.map((p) => (
              <button
                key={p.id}
                type="button"
                data-testid={`gemini-preset-${p.id}`}
                onClick={() => onRunPreset(p.id)}
                className="p-2.5 rounded-xl border border-slate-200 hover:border-[#2563EB] hover:bg-blue-50/60 bg-white text-left transition group"
              >
                <div className="text-xs font-extrabold text-slate-800 group-hover:text-[#1D4ED8] leading-snug">
                  {p.label}
                </div>
                <div className="text-[10px] text-slate-500 mt-0.5 leading-snug">{p.subtitle}</div>
              </button>
            ))}
          </div>
        </section>

        <hr className="border-slate-100" />

        {/* 3. Chuyên gia Phục chế & Xử lý lỗi khó */}
        <section className={`space-y-2.5 ${!hasImage || isRunningAI ? 'opacity-55 pointer-events-none' : ''}`}>
          <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
            3. Chuyên gia Tiệm Ảnh (Phục chế &amp; Sửa lỗi khó)
          </h3>

          <div className="space-y-2">
            {proPresets.map((p) => (
              <button
                key={p.id}
                type="button"
                data-testid={`gemini-preset-${p.id}`}
                onClick={() => onRunPreset(p.id)}
                className="w-full p-2.5 rounded-xl border border-slate-200 hover:border-indigo-500 hover:bg-indigo-50/50 bg-white text-left flex items-center justify-between gap-2 transition group"
              >
                <div>
                  <div className="text-xs font-extrabold text-slate-800 group-hover:text-indigo-700">
                    {p.label}
                  </div>
                  <div className="text-[11px] text-slate-500">{p.subtitle}</div>
                </div>
                <Sparkles className="w-4 h-4 text-slate-300 group-hover:text-indigo-600 shrink-0" />
              </button>
            ))}
          </div>
        </section>

        {/* 4. AI Version History & Send straight to ID Photo / Print Sheet */}
        {aiHistory.length > 0 && (
          <>
            <hr className="border-slate-100" />
            <section className="space-y-2.5 pb-2">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500 flex items-center gap-1.5">
                  <History className="w-3.5 h-3.5 text-[#16A34A]" />
                  4. Các phiên bản AI đã tạo ({aiHistory.length})
                </h3>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {aiHistory.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectHistoryVersion(item)}
                    title={`Chọn lại: ${item.label}`}
                    className="group rounded-xl overflow-hidden border-2 border-slate-200 hover:border-[#2563EB] bg-slate-50 text-left transition"
                  >
                    <img
                      src={item.previewUrl}
                      alt={item.label}
                      className="w-full h-20 object-cover"
                    />
                    <div className="p-1 text-[10px] font-semibold text-slate-700 truncate">
                      {item.label}
                    </div>
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={onSendToIdPhotoMode}
                className="w-full py-2.5 px-3 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-emerald-800 text-xs font-extrabold flex items-center justify-center gap-2 transition"
              >
                <IdCard className="w-4 h-4 text-[#16A34A]" />
                <span>Cắt khổ 3×4 / 4×6 &amp; Dàn trang in 300 DPI ngay</span>
              </button>
            </section>
          </>
        )}
      </div>
    </aside>
  );
};
