import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import type { GeminiImageModelId, GeminiSettings } from '../types/editor';
import { GEMINI_IMAGE_MODELS } from '../types/editor';
import { testGeminiApiKey } from '../engines/geminiStudio';

interface GeminiKeyModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: GeminiSettings;
  onSave: (next: GeminiSettings) => void;
}

export const GeminiKeyModal: React.FC<GeminiKeyModalProps> = ({
  isOpen,
  onClose,
  settings,
  onSave,
}) => {
  const [apiKey, setApiKey] = useState(settings.apiKey);
  const [model, setModel] = useState<GeminiImageModelId>(settings.model);
  const [showKey, setShowKey] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);

  useEffect(() => {
    if (isOpen) {
      setApiKey(settings.apiKey);
      setModel(settings.model);
      setTestResult(null);
      setShowKey(false);
    }
  }, [isOpen, settings]);

  if (!isOpen) return null;

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    const res = await testGeminiApiKey(apiKey);
    setTestResult(res);
    setTesting(false);
  };

  const handleSave = () => {
    onSave({ apiKey: apiKey.trim(), model });
    onClose();
  };

  const handleClear = () => {
    setApiKey('');
    setTestResult(null);
    onSave({ apiKey: '', model });
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Cài đặt Gemini API Key"
    >
      <div className="bg-white rounded-2xl shadow-2xl max-w-xl w-full max-h-[92vh] flex flex-col overflow-hidden border border-slate-200">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-100 text-indigo-600 flex items-center justify-center">
              <KeyRound className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900">
                Cài đặt Gemini AI API Key (Chỉnh ảnh chuẩn tiệm)
              </h2>
              <p className="text-xs text-slate-500">
                Mở khóa thay áo vest/áo dài siêu thật, phục chế ảnh cũ, xóa bóng kính &amp; nâng nét 4K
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

        {/* Body */}
        <div className="p-5 overflow-y-auto studio-scroll space-y-5">
          {/* API Key Input */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label
                htmlFor="gemini-api-key-input"
                className="text-xs font-bold uppercase tracking-wide text-slate-600"
              >
                1. Nhập Gemini API Key của bạn
              </label>
              <a
                href="https://aistudio.google.com/apikey"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs font-bold text-[#2563EB] hover:underline"
              >
                <span>Lấy Key tại Google AI Studio</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <input
                  id="gemini-api-key-input"
                  data-testid="gemini-api-key-input"
                  type={showKey ? 'text' : 'password'}
                  value={apiKey}
                  onChange={(e) => {
                    setApiKey(e.target.value);
                    setTestResult(null);
                  }}
                  placeholder="Dán mã bắt đầu bằng AIza..."
                  autoComplete="off"
                  className="w-full pl-3.5 pr-10 py-2.5 rounded-xl border-2 border-slate-200 focus:border-[#2563EB] focus:outline-none text-sm font-mono text-slate-800"
                />
                <button
                  type="button"
                  onClick={() => setShowKey((s) => !s)}
                  aria-label={showKey ? 'Ẩn API Key' : 'Hiện API Key'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
                >
                  {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <button
                type="button"
                data-testid="btn-test-gemini-key"
                disabled={testing || !apiKey.trim()}
                onClick={handleTest}
                className="px-3.5 py-2.5 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 disabled:opacity-45 whitespace-nowrap flex items-center gap-1.5 transition"
              >
                {testing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4 text-[#2563EB]" />}
                <span>Kiểm tra Key</span>
              </button>
            </div>

            {testResult && (
              <div
                className={`p-2.5 rounded-xl text-xs font-semibold flex items-start gap-2 border ${
                  testResult.ok
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-red-50 border-red-200 text-red-700'
                }`}
              >
                {testResult.ok ? (
                  <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" />
                ) : (
                  <XCircle className="w-4 h-4 text-[#DC2626] shrink-0 mt-0.5" />
                )}
                <span>{testResult.message}</span>
              </div>
            )}
          </div>

          {/* Model Selector */}
          <div className="space-y-2">
            <label className="block text-xs font-bold uppercase tracking-wide text-slate-600">
              2. Chọn mô hình chỉnh ảnh Gemini (Nano Banana)
            </label>
            <div className="space-y-2">
              {GEMINI_IMAGE_MODELS.map((m) => {
                const active = model === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    data-testid={`gemini-model-${m.id}`}
                    onClick={() => setModel(m.id)}
                    className={`w-full text-left p-3 rounded-xl border-2 transition flex items-start justify-between gap-3 ${
                      active
                        ? 'border-[#2563EB] bg-blue-50/80'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className={`text-sm font-bold ${active ? 'text-[#1D4ED8]' : 'text-slate-800'}`}>
                          {m.label}
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600">
                          {m.badge}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">{m.desc}</p>
                    </div>
                    {active && <CheckCircle2 className="w-5 h-5 text-[#2563EB] shrink-0 mt-0.5" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Privacy Guarantee */}
          <div className="p-3.5 rounded-xl bg-emerald-50/80 border border-emerald-200 text-xs text-emerald-900 space-y-1">
            <div className="flex items-center gap-1.5 font-bold text-emerald-800">
              <ShieldCheck className="w-4 h-4" />
              <span>An toàn &amp; Minh bạch API Key</span>
            </div>
            <p className="leading-relaxed text-[11px] text-emerald-800/90">
              • API Key chỉ được lưu cục bộ trong trình duyệt máy bạn (<code className="bg-white/70 px-1 rounded">localStorage</code>), không bao giờ gửi về máy chủ trung gian.<br />
              • Các công cụ cơ bản (tách nền MediaPipe, ghép áo thẻ offline, tẩy mụn, dàn trang in 300 DPI) vẫn hoạt động <strong>100% không cần API Key</strong>.<br />
              • Chỉ khi bạn bấm nút xử lý trong tab <strong>Studio Gemini AI</strong>, ảnh mới được gửi trực tiếp từ trình duyệt tới máy chủ Google Gemini bằng Key của chính bạn.
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
          {settings.apiKey ? (
            <button
              type="button"
              onClick={handleClear}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-[#DC2626] bg-red-50 hover:bg-red-100 border border-red-200 transition"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Xóa Key khỏi máy</span>
            </button>
          ) : (
            <span className="text-xs text-slate-400">Chưa lưu API Key</span>
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-200 transition"
            >
              Đóng
            </button>
            <button
              type="button"
              data-testid="btn-save-gemini-key"
              onClick={handleSave}
              className="px-5 py-2 rounded-xl text-xs sm:text-sm font-bold text-white bg-[#2563EB] hover:bg-[#1D4ED8] shadow-sm transition"
            >
              Lưu cài đặt AI
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
