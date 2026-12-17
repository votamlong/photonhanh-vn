import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Eye,
  Grid,
  ImagePlus,
  Loader2,
  Maximize2,
  Move,
  ScanFace,
  UploadCloud,
  UserCheck,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  CanvasToolMode,
  EditorMode,
  IdPhotoState,
  NormalizedCropRect,
  QuickEditState,
} from '../types/editor';
import { ID_SIZE_SPECS } from '../types/editor';

interface CenterCanvasProps {
  mode: EditorMode;
  hasImage: boolean;
  renderedCanvas: HTMLCanvasElement | null;
  originalCanvas: HTMLCanvasElement | null;
  idState: IdPhotoState;
  quickState: QuickEditState;
  canvasTool: CanvasToolMode;
  brushSize: number;
  isProcessingAI: boolean;
  aiStatusMessage: string;
  onUploadFile: (file: File) => void;
  onUploadClick: () => void;
  onWebcamClick: () => void;
  onLoadSampleClick: () => void;
  onPanIdPhoto: (panX: number, panY: number) => void;
  onToggleGuide: () => void;
  onAutoCenterFace: () => void;
  onUpdateCropRect: (rect: NormalizedCropRect) => void;
  onCanvasToolChange: (tool: CanvasToolMode) => void;
  onTapBlemish: (normX: number, normY: number) => void;
  onMaskStrokeStart: (normX: number, normY: number) => void;
  onMaskStrokeMove: (normX: number, normY: number) => void;
  onMaskStrokeEnd: () => void;
}

export const CenterCanvas: React.FC<CenterCanvasProps> = ({
  mode,
  hasImage,
  renderedCanvas,
  originalCanvas,
  idState,
  quickState,
  canvasTool,
  brushSize,
  isProcessingAI,
  aiStatusMessage,
  onUploadFile,
  onUploadClick,
  onWebcamClick,
  onLoadSampleClick,
  onPanIdPhoto,
  onToggleGuide,
  onAutoCenterFace,
  onUpdateCropRect,
  onCanvasToolChange,
  onTapBlemish,
  onMaskStrokeStart,
  onMaskStrokeMove,
  onMaskStrokeEnd,
}) => {
  const displayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [viewZoom, setViewZoom] = useState(1);
  const [isComparing, setIsComparing] = useState(false);
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const maskPaintingRef = useRef(false);

  // Drag-to-pan state for ID photo positioning
  const dragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    origPanX: number;
    origPanY: number;
    boxW: number;
    boxH: number;
  } | null>(null);

  // Crop drag state for Quick Edit crop mode
  const cropDragRef = useRef<{
    mode: 'move' | 'nw' | 'ne' | 'sw' | 'se';
    startX: number;
    startY: number;
    origRect: NormalizedCropRect;
    boxW: number;
    boxH: number;
  } | null>(null);

  // Spacebar hold for quick Before/After comparison
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.code === 'Space' &&
        hasImage &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA'
      ) {
        e.preventDefault();
        setIsComparing(true);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        setIsComparing(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [hasImage]);

  // Paint either the processed canvas or original canvas onto the visible display canvas
  useEffect(() => {
    const target = displayCanvasRef.current;
    const source = isComparing && originalCanvas ? originalCanvas : renderedCanvas;
    if (!target || !source) return;

    target.width = source.width;
    target.height = source.height;
    const ctx = target.getContext('2d')!;
    ctx.clearRect(0, 0, target.width, target.height);
    ctx.drawImage(source, 0, 0);
  }, [renderedCanvas, originalCanvas, isComparing]);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith('image/')) {
      onUploadFile(file);
    }
  };

  // Canvas pointer handlers (handles Blemish Tap, Manual Mask Painting, or ID Photo Drag-to-Pan)
  const getNormalizedPoint = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width))),
      y: Math.max(0, Math.min(1, (e.clientY - rect.top) / Math.max(1, rect.height))),
      rect,
    };
  };

  const handleIdPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isComparing) return;
    const { x, y, rect } = getNormalizedPoint(e);

    if (canvasTool === 'blemish') {
      onTapBlemish(x, y);
      return;
    }

    if (canvasTool === 'mask-keep' || canvasTool === 'mask-erase') {
      e.currentTarget.setPointerCapture(e.pointerId);
      maskPaintingRef.current = true;
      onMaskStrokeStart(x, y);
      return;
    }

    if (mode !== 'id-photo') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origPanX: idState.panX,
      origPanY: idState.panY,
      boxW: rect.width,
      boxH: rect.height,
    };
  };

  const handleIdPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (maskPaintingRef.current) {
      const { x, y } = getNormalizedPoint(e);
      onMaskStrokeMove(x, y);
      return;
    }
    if (!dragRef.current?.active) return;
    const dx = (e.clientX - dragRef.current.startX) / Math.max(100, dragRef.current.boxW);
    const dy = (e.clientY - dragRef.current.startY) / Math.max(100, dragRef.current.boxH);
    const nextX = Math.max(-0.8, Math.min(0.8, dragRef.current.origPanX + dx));
    const nextY = Math.max(-0.8, Math.min(0.8, dragRef.current.origPanY + dy));
    onPanIdPhoto(Number(nextX.toFixed(3)), Number(nextY.toFixed(3)));
  };

  const handleIdPointerUp = () => {
    if (maskPaintingRef.current) {
      maskPaintingRef.current = false;
      onMaskStrokeEnd();
    }
    dragRef.current = null;
  };

  // Crop overlay pointer handlers (Quick Edit)
  const startCropDrag = (
    e: React.PointerEvent,
    dragMode: 'move' | 'nw' | 'ne' | 'sw' | 'se'
  ) => {
    e.stopPropagation();
    const container = displayCanvasRef.current?.parentElement;
    if (!container) return;
    const box = container.getBoundingClientRect();
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    cropDragRef.current = {
      mode: dragMode,
      startX: e.clientX,
      startY: e.clientY,
      origRect: { ...quickState.cropRect },
      boxW: box.width,
      boxH: box.height,
    };
  };

  const moveCropDrag = (e: React.PointerEvent) => {
    const drag = cropDragRef.current;
    if (!drag) return;
    const dx = (e.clientX - drag.startX) / Math.max(80, drag.boxW);
    const dy = (e.clientY - drag.startY) / Math.max(80, drag.boxH);
    const r = { ...drag.origRect };
    const minSize = 0.12;

    if (drag.mode === 'move') {
      r.x = Math.max(0, Math.min(1 - r.w, r.x + dx));
      r.y = Math.max(0, Math.min(1 - r.h, r.y + dy));
    } else {
      let x1 = r.x;
      let y1 = r.y;
      let x2 = r.x + r.w;
      let y2 = r.y + r.h;

      if (drag.mode === 'nw' || drag.mode === 'sw') x1 = Math.max(0, Math.min(x2 - minSize, x1 + dx));
      if (drag.mode === 'ne' || drag.mode === 'se') x2 = Math.min(1, Math.max(x1 + minSize, x2 + dx));
      if (drag.mode === 'nw' || drag.mode === 'ne') y1 = Math.max(0, Math.min(y2 - minSize, y1 + dy));
      if (drag.mode === 'sw' || drag.mode === 'se') y2 = Math.min(1, Math.max(y1 + minSize, y2 + dy));

      r.x = x1;
      r.y = y1;
      r.w = x2 - x1;
      r.h = y2 - y1;
    }

    onUpdateCropRect({
      x: Number(r.x.toFixed(4)),
      y: Number(r.y.toFixed(4)),
      w: Number(r.w.toFixed(4)),
      h: Number(r.h.toFixed(4)),
    });
  };

  const endCropDrag = () => {
    cropDragRef.current = null;
  };

  const idSpec = ID_SIZE_SPECS[idState.sizeId];

  return (
    <main
      className="flex-1 min-w-0 bg-[#F1F5F9] relative flex flex-col min-h-[420px] overflow-hidden select-none"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDraggingOver(true);
      }}
      onDragLeave={() => setIsDraggingOver(false)}
      onDrop={handleDrop}
    >
      {/* Drag & drop highlight overlay */}
      {isDraggingOver && (
        <div className="absolute inset-4 z-40 rounded-2xl border-4 border-dashed border-[#2563EB] bg-blue-50/90 backdrop-blur-sm flex flex-col items-center justify-center gap-3 pointer-events-none">
          <UploadCloud className="w-14 h-14 text-[#2563EB]" />
          <p className="text-xl font-bold text-[#1D4ED8]">Thả ảnh vào đây để bắt đầu chỉnh ngay!</p>
        </div>
      )}

      {/* Active Interactive Brush Banner */}
      {hasImage && canvasTool !== 'pan' && !isProcessingAI && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 z-30 flex items-center gap-3 px-4 py-2 rounded-full bg-blue-600 text-white text-xs font-bold shadow-lg">
          <span>
            {canvasTool === 'blemish'
              ? `Đang bật Cọ tẩy mụn (${brushSize}px) — Chấm trực tiếp lên nốt mụn / vết bẩn`
              : canvasTool === 'mask-keep'
                ? `Đang tô GIỮ LẠI phần bị cắt sót (${brushSize}px) — Kéo chuột lên ảnh`
                : `Đang tô XÓA NỀN THỪA (${brushSize}px) — Kéo chuột lên ảnh`}
          </span>
          <button
            type="button"
            onClick={() => onCanvasToolChange('pan')}
            className="px-2.5 py-0.5 rounded-full bg-white text-blue-700 font-extrabold hover:bg-blue-50"
          >
            Xong
          </button>
        </div>
      )}

      {/* AI Processing Banner Overlay */}
      {isProcessingAI && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2.5 px-4 py-2.5 rounded-full bg-slate-900/90 text-white text-sm font-medium shadow-lg backdrop-blur">
          <Loader2 className="w-4 h-4 animate-spin text-blue-400 shrink-0" />
          <span>{aiStatusMessage || 'AI đang xử lý trên trình duyệt của bạn...'}</span>
        </div>
      )}

      {/* Main Viewport */}
      <div className="flex-1 flex items-center justify-center p-4 sm:p-6 lg:p-8 overflow-auto">
        {!hasImage ? (
          <div className="max-w-xl w-full bg-white rounded-3xl border-2 border-dashed border-slate-300 p-7 sm:p-10 text-center shadow-studio">
            <div className="w-16 h-16 rounded-2xl bg-blue-50 text-[#2563EB] flex items-center justify-center mx-auto mb-4">
              <UploadCloud className="w-9 h-9" />
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900">
              Bắt đầu làm ảnh chỉ với 1 chạm
            </h2>
            <p className="text-sm text-slate-500 mt-2 leading-relaxed max-w-md mx-auto">
              Kéo thả ảnh chân dung hoặc ảnh cần sửa vào đây, nhấn <strong className="text-slate-700">Ctrl+V</strong> để dán từ bộ nhớ tạm, hoặc chụp trực tiếp bằng Camera.
            </p>

            <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-3">
              <button
                type="button"
                onClick={onUploadClick}
                data-testid="empty-upload-btn"
                className="w-full sm:w-auto flex items-center justify-center gap-2 px-6 py-3 rounded-xl text-sm font-bold text-white bg-[#2563EB] hover:bg-[#1D4ED8] shadow-sm transition"
              >
                <ImagePlus className="w-5 h-5" />
                <span>Chọn ảnh từ máy</span>
              </button>
              <button
                type="button"
                onClick={onWebcamClick}
                className="w-full sm:w-auto flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-sm font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 transition"
              >
                <Camera className="w-5 h-5 text-[#2563EB]" />
                <span>Chụp bằng Camera</span>
              </button>
            </div>

            <div className="mt-5 pt-5 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-center gap-3">
              <span className="text-xs text-slate-400">Chưa có sẵn ảnh trên máy?</span>
              <button
                type="button"
                onClick={onLoadSampleClick}
                data-testid="load-sample-btn"
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold text-[#2563EB] bg-blue-50 hover:bg-blue-100 transition"
              >
                <UserCheck className="w-4 h-4" />
                <span>Thử ngay với ảnh chân dung mẫu</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="relative flex items-center justify-center">
            {/* Canvas Frame Wrapper */}
            <div
              className={`relative rounded-xl overflow-hidden shadow-canvas bg-white studio-checker transition-transform duration-150 ${
                canvasTool !== 'pan' && !isComparing
                  ? 'cursor-crosshair'
                  : mode === 'id-photo' && !isComparing
                    ? 'cursor-grab active:cursor-grabbing'
                    : ''
              }`}
              style={{
                transform: `scale(${viewZoom})`,
                transformOrigin: 'center center',
              }}
              onPointerDown={handleIdPointerDown}
              onPointerMove={handleIdPointerMove}
              onPointerUp={handleIdPointerUp}
              onPointerCancel={handleIdPointerUp}
            >
              <canvas
                ref={displayCanvasRef}
                data-testid="studio-preview-canvas"
                className="block max-w-[min(82vw,680px)] max-h-[calc(100vh-230px)] w-auto h-auto object-contain"
              />

              {/* Before / After Live Badge */}
              {isComparing && (
                <div className="absolute top-3 left-3 px-3 py-1 rounded-full bg-slate-900/85 text-white text-xs font-bold tracking-wide shadow">
                  Ảnh gốc (Trước)
                </div>
              )}

              {/* ID Photo Eye / Chin / Shoulder Alignment Guide Overlay */}
              {mode === 'id-photo' && idState.showGuide && !isComparing && (
                <svg
                  className="absolute inset-0 w-full h-full pointer-events-none"
                  viewBox="0 0 300 400"
                  preserveAspectRatio="none"
                  aria-label="Lưới căn mắt và vai ảnh thẻ"
                >
                  {/* Vertical center line */}
                  <line
                    x1="150"
                    y1="0"
                    x2="150"
                    y2="400"
                    stroke="rgba(37, 99, 235, 0.55)"
                    strokeWidth="1.2"
                    strokeDasharray="5 5"
                  />
                  {/* Head oval silhouette guide */}
                  <ellipse
                    cx="150"
                    cy="176"
                    rx="74"
                    ry="98"
                    fill="none"
                    stroke="rgba(255, 255, 255, 0.85)"
                    strokeWidth="1.6"
                    strokeDasharray="6 4"
                  />
                  {/* Top of head line (~10-12%) */}
                  <line
                    x1="36"
                    y1="52"
                    x2="264"
                    y2="52"
                    stroke="rgba(250, 204, 21, 0.9)"
                    strokeWidth="1.2"
                    strokeDasharray="4 4"
                  />
                  <text
                    x="40"
                    y="46"
                    fill="#FEF08A"
                    fontSize="11"
                    fontWeight="700"
                    style={{ textShadow: '0 1px 3px rgba(0,0,0,0.8)' }}
                  >
                    Đỉnh tóc
                  </text>

                  {/* Eye level line (~43%) */}
                  <line
                    x1="20"
                    y1="172"
                    x2="280"
                    y2="172"
                    stroke="rgba(56, 189, 248, 0.95)"
                    strokeWidth="1.6"
                    strokeDasharray="6 3"
                  />
                  <text
                    x="24"
                    y="165"
                    fill="#BAE6FD"
                    fontSize="11"
                    fontWeight="700"
                    style={{ textShadow: '0 1px 3px rgba(0,0,0,0.85)' }}
                  >
                    Đường ngang mắt
                  </text>

                  {/* Chin line (~70%) */}
                  <line
                    x1="60"
                    y1="274"
                    x2="240"
                    y2="274"
                    stroke="rgba(250, 204, 21, 0.85)"
                    strokeWidth="1.2"
                    strokeDasharray="4 4"
                  />
                  <text
                    x="64"
                    y="268"
                    fill="#FEF08A"
                    fontSize="11"
                    fontWeight="700"
                    style={{ textShadow: '0 1px 3px rgba(0,0,0,0.85)' }}
                  >
                    Cằm
                  </text>

                  {/* Shoulder balance line (~83%) */}
                  <line
                    x1="16"
                    y1="332"
                    x2="284"
                    y2="332"
                    stroke="rgba(74, 222, 128, 0.9)"
                    strokeWidth="1.4"
                    strokeDasharray="5 4"
                  />
                  <text
                    x="20"
                    y="326"
                    fill="#BBF7D0"
                    fontSize="11"
                    fontWeight="700"
                    style={{ textShadow: '0 1px 3px rgba(0,0,0,0.85)' }}
                  >
                    Căn thẳng vai
                  </text>
                </svg>
              )}

              {/* Interactive Crop Box in Quick Edit mode */}
              {mode === 'quick-edit' && quickState.cropMode && !isComparing && (
                <div
                  className="absolute inset-0"
                  onPointerMove={moveCropDrag}
                  onPointerUp={endCropDrag}
                  onPointerCancel={endCropDrag}
                >
                  {/* Dimmed exterior via box-shadow on crop frame */}
                  <div
                    className="absolute border-2 border-white shadow-[0_0_0_9999px_rgba(15,23,42,0.52)] cursor-move"
                    style={{
                      left: `${quickState.cropRect.x * 100}%`,
                      top: `${quickState.cropRect.y * 100}%`,
                      width: `${quickState.cropRect.w * 100}%`,
                      height: `${quickState.cropRect.h * 100}%`,
                    }}
                    onPointerDown={(e) => startCropDrag(e, 'move')}
                  >
                    {/* Rule of thirds grid */}
                    <div className="absolute inset-0 grid grid-cols-3 grid-rows-3 pointer-events-none">
                      {Array.from({ length: 9 }).map((_, idx) => (
                        <div key={idx} className="border border-white/30" />
                      ))}
                    </div>

                    {/* 4 Corner Handles */}
                    {(['nw', 'ne', 'sw', 'se'] as const).map((corner) => (
                      <div
                        key={corner}
                        onPointerDown={(e) => startCropDrag(e, corner)}
                        className={`absolute w-4 h-4 bg-[#2563EB] border-2 border-white rounded-full shadow ${
                          corner === 'nw'
                            ? '-top-2 -left-2 cursor-nwse-resize'
                            : corner === 'ne'
                              ? '-top-2 -right-2 cursor-nesw-resize'
                              : corner === 'sw'
                                ? '-bottom-2 -left-2 cursor-nesw-resize'
                                : '-bottom-2 -right-2 cursor-nwse-resize'
                        }`}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Floating Studio Control Bar */}
      {hasImage && (
        <div className="px-4 pb-3 pt-1 flex flex-wrap items-center justify-between gap-2 z-20">
          {/* Left: Info badge */}
          <div className="flex items-center gap-2 text-xs text-slate-600 bg-white/95 backdrop-blur px-3 py-1.5 rounded-xl border border-slate-200 shadow-sm">
            {mode === 'id-photo' ? (
              <>
                <Move className="w-3.5 h-3.5 text-[#2563EB]" />
                <span className="font-semibold text-slate-800">Khổ {idSpec.label}</span>
                <span className="text-slate-400">•</span>
                <span className="hidden sm:inline">
                  Xuất 300 DPI ({idSpec.pxWidth300}×{idSpec.pxHeight300} px) — Kéo ảnh để căn mặt
                </span>
              </>
            ) : (
              <>
                <span className="font-semibold text-slate-800">
                  {renderedCanvas ? `${renderedCanvas.width} × ${renderedCanvas.height} px` : 'Đang hiển thị'}
                </span>
                {quickState.cropMode && (
                  <span className="text-[#2563EB] font-semibold">• Đang chọn vùng cắt</span>
                )}
              </>
            )}
          </div>

          {/* Center: Hold to Compare Before/After */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="compare-before-after-btn"
              onMouseDown={() => setIsComparing(true)}
              onMouseUp={() => setIsComparing(false)}
              onMouseLeave={() => setIsComparing(false)}
              onTouchStart={() => setIsComparing(true)}
              onTouchEnd={() => setIsComparing(false)}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold border shadow-sm transition ${
                isComparing
                  ? 'bg-slate-900 text-white border-slate-900 scale-95'
                  : 'bg-white text-slate-800 border-slate-300 hover:bg-slate-50'
              }`}
            >
              <Eye className="w-4 h-4 text-[#2563EB]" />
              <span>{isComparing ? 'Đang xem ảnh gốc' : 'Giữ để so sánh Trước / Sau'}</span>
            </button>
          </div>

          {/* Right: Zoom & ID Guides */}
          <div className="flex items-center gap-1.5 bg-white/95 backdrop-blur px-2 py-1 rounded-xl border border-slate-200 shadow-sm">
            {mode === 'id-photo' && (
              <>
                <button
                  type="button"
                  onClick={onToggleGuide}
                  title="Bật/tắt lưới căn mắt và vai"
                  className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                    idState.showGuide
                      ? 'bg-blue-50 text-[#2563EB]'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <Grid className="w-3.5 h-3.5" />
                  <span className="hidden xl:inline">Lưới căn mắt</span>
                </button>
                <button
                  type="button"
                  onClick={onAutoCenterFace}
                  title="Tự động căn giữa khuôn mặt vào khung"
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100 transition"
                >
                  <ScanFace className="w-3.5 h-3.5 text-[#2563EB]" />
                  <span className="hidden xl:inline">Căn mặt</span>
                </button>
                <div className="w-px h-4 bg-slate-200 mx-0.5" />
              </>
            )}

            <button
              type="button"
              onClick={() => setViewZoom((z) => Math.max(0.5, Number((z - 0.15).toFixed(2))))}
              title="Thu nhỏ khung xem"
              aria-label="Thu nhỏ"
              className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 transition"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <span className="text-xs font-bold text-slate-700 w-10 text-center">
              {Math.round(viewZoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setViewZoom((z) => Math.min(2.2, Number((z + 0.15).toFixed(2))))}
              title="Phóng to khung xem"
              aria-label="Phóng to"
              className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 transition"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewZoom(1)}
              title="Xem vừa khung (100%)"
              aria-label="Vừa khung"
              className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 transition"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </main>
  );
};
