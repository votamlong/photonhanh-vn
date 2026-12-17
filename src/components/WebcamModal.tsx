import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, Camera, FlipHorizontal2, Timer, X } from 'lucide-react';

interface WebcamModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCapture: (blob: Blob) => void;
}

export const WebcamModal: React.FC<WebcamModalProps> = ({ isOpen, onClose, onCapture }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [mirror, setMirror] = useState(true);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!isOpen) return;

    let active = true;
    setError(null);
    setReady(false);

    const startCamera = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setError('Trình duyệt hiện tại không hỗ trợ truy cập Camera.');
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: 'user',
            width: { ideal: 1280 },
            height: { ideal: 960 },
          },
          audio: false,
        });
        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
          setReady(true);
        }
      } catch {
        setError(
          'Không mở được Camera. Hãy kiểm tra quyền truy cập Camera của trình duyệt hoặc cắm Webcam.'
        );
      }
    };

    startCamera();

    return () => {
      active = false;
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      setCountdown(null);
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const snapNow = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d')!;
    if (mirror) {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (blob) {
          onCapture(blob);
          onClose();
        }
      },
      'image/jpeg',
      0.94
    );
  };

  const triggerTimerSnap = () => {
    if (countdown !== null) return;
    let sec = 3;
    setCountdown(sec);
    const id = window.setInterval(() => {
      sec -= 1;
      if (sec <= 0) {
        window.clearInterval(id);
        setCountdown(null);
        snapNow();
      } else {
        setCountdown(sec);
      }
    }, 1000);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Chụp ảnh bằng Camera"
    >
      <div className="bg-white rounded-2xl shadow-2xl max-w-xl w-full overflow-hidden border border-slate-200">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Camera className="w-5 h-5 text-[#2563EB]" />
            <h2 className="text-base font-extrabold text-slate-900">Chụp ảnh trực tiếp từ Camera</h2>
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

        <div className="p-4 bg-slate-950 relative aspect-[4/3] flex items-center justify-center overflow-hidden">
          {error ? (
            <div className="text-center p-6 max-w-sm">
              <AlertCircle className="w-10 h-10 text-red-400 mx-auto mb-2" />
              <p className="text-sm font-medium text-white">{error}</p>
            </div>
          ) : (
            <>
              <video
                ref={videoRef}
                playsInline
                muted
                className={`w-full h-full object-cover ${mirror ? '-scale-x-100' : ''}`}
              />
              {/* Subtle face alignment oval guide */}
              <svg
                className="absolute inset-0 w-full h-full pointer-events-none"
                viewBox="0 0 400 300"
              >
                <ellipse
                  cx="200"
                  cy="132"
                  rx="62"
                  ry="82"
                  fill="none"
                  stroke="rgba(255,255,255,0.75)"
                  strokeWidth="2"
                  strokeDasharray="6 6"
                />
                <text
                  x="200"
                  y="245"
                  textAnchor="middle"
                  fill="rgba(255,255,255,0.9)"
                  fontSize="12"
                  fontWeight="600"
                >
                  Đặt khuôn mặt vào giữa khung và nhìn thẳng
                </text>
              </svg>

              {countdown !== null && (
                <div className="absolute inset-0 bg-black/35 flex items-center justify-center">
                  <span className="text-7xl font-extrabold text-white drop-shadow-lg">
                    {countdown}
                  </span>
                </div>
              )}
            </>
          )}
        </div>

        <div className="p-4 flex flex-wrap items-center justify-between gap-2 bg-white">
          <button
            type="button"
            onClick={() => setMirror((m) => !m)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700"
          >
            <FlipHorizontal2 className="w-4 h-4 text-[#2563EB]" />
            <span>{mirror ? 'Đang lật gương' : 'Không lật gương'}</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={!ready || countdown !== null}
              onClick={triggerTimerSnap}
              className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-bold border border-slate-200 bg-slate-100 hover:bg-slate-200 text-slate-700 disabled:opacity-40"
            >
              <Timer className="w-4 h-4 text-[#2563EB]" />
              <span>Hẹn giờ 3 giây</span>
            </button>
            <button
              type="button"
              disabled={!ready || countdown !== null}
              onClick={snapNow}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-40 shadow-sm"
            >
              <Camera className="w-4 h-4" />
              <span>Chụp ngay</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
