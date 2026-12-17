import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { TopBar } from './components/TopBar';
import { LeftSidebar } from './components/LeftSidebar';
import { CenterCanvas } from './components/CenterCanvas';
import { IdPhotoPanel } from './components/IdPhotoPanel';
import { QuickEditPanel } from './components/QuickEditPanel';
import { PrintSheetModal } from './components/PrintSheetModal';
import { ExportModal } from './components/ExportModal';
import { WebcamModal } from './components/WebcamModal';
import type {
  CropAspectId,
  EditorMode,
  EditorState,
  IdPhotoState,
  NormalizedCropRect,
  QuickEditState,
  SegmentationResult,
} from './types/editor';
import {
  DEFAULT_EDITOR_STATE,
  DEFAULT_ID_PHOTO_STATE,
  DEFAULT_QUICK_EDIT_STATE,
  ID_SIZE_SPECS,
} from './types/editor';
import {
  computeAutoEnhanceValues,
  createPreviewCanvas,
  renderIdPhotoCanvas,
  renderQuickEditCanvas,
} from './engines/imageProcessor';
import { computeAutoIdFraming, segmentPortrait } from './engines/segmentation';
import {
  createSamplePortraitBlob,
  loadEditorState,
  loadSessionImage,
  saveEditorState,
  saveSessionImage,
} from './engines/storage';

const MAX_HISTORY = 40;

function loadImageFromBlob(blob: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = (err) => {
      URL.revokeObjectURL(url);
      reject(err);
    };
    img.src = url;
  });
}

function getAspectRatio(aspect: CropAspectId): number | null {
  switch (aspect) {
    case '1:1':
      return 1;
    case '4:3':
      return 4 / 3;
    case '16:9':
      return 16 / 9;
    case '3:4':
      return 3 / 4;
    default:
      return null;
  }
}

export default function App() {
  const location = useLocation();
  const navigate = useNavigate();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const fullImageRef = useRef<HTMLImageElement | null>(null);
  const previewProxyRef = useRef<HTMLCanvasElement | null>(null);
  const segCacheRef = useRef<SegmentationResult | null>(null);

  const [imageName, setImageName] = useState<string | null>(null);
  const [imageDims, setImageDims] = useState<{ w: number; h: number } | null>(null);
  const [imageVersion, setImageVersion] = useState(0);

  const [state, setState] = useState<EditorState>(() => {
    const saved = loadEditorState();
    if (saved) {
      return {
        mode: saved.mode ?? 'id-photo',
        idPhoto: { ...DEFAULT_ID_PHOTO_STATE, ...saved.idPhoto },
        quickEdit: {
          ...DEFAULT_QUICK_EDIT_STATE,
          ...saved.quickEdit,
          watermark: {
            ...DEFAULT_QUICK_EDIT_STATE.watermark,
            ...(saved.quickEdit?.watermark ?? {}),
          },
        },
      };
    }
    return DEFAULT_EDITOR_STATE;
  });

  // Undo/Redo history stack
  const [history, setHistory] = useState<EditorState[]>([]);
  const [historyIdx, setHistoryIdx] = useState(-1);

  const [renderedCanvas, setRenderedCanvas] = useState<HTMLCanvasElement | null>(null);
  const [originalCompareCanvas, setOriginalCompareCanvas] = useState<HTMLCanvasElement | null>(null);

  const [isSegmenting, setIsSegmenting] = useState(false);
  const [aiStatusMsg, setAiStatusMsg] = useState('');
  const [segEngine, setSegEngine] = useState<'mediapipe-ai' | 'smart-fallback' | null>(null);

  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const [showPrintModal, setShowPrintModal] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);
  const [showWebcamModal, setShowWebcamModal] = useState(false);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  // Sync HashRouter route with editor mode (#/anh-the and #/chinh-anh)
  useEffect(() => {
    if (location.pathname === '/chinh-anh' && state.mode !== 'quick-edit') {
      setState((prev) => ({ ...prev, mode: 'quick-edit' }));
    } else if (location.pathname === '/anh-the' && state.mode !== 'id-photo') {
      setState((prev) => ({ ...prev, mode: 'id-photo' }));
    }
  }, [location.pathname]);

  const handleModeChange = useCallback(
    (nextMode: EditorMode) => {
      setState((prev) => ({ ...prev, mode: nextMode }));
      navigate(nextMode === 'id-photo' ? '/anh-the' : '/chinh-anh', { replace: true });
    },
    [navigate]
  );

  // Persist editor state to localStorage
  useEffect(() => {
    saveEditorState(state);
  }, [state]);

  const pushHistory = useCallback((nextState: EditorState) => {
    setHistory((prev) => {
      const sliced = prev.slice(0, historyIdx + 1);
      const updated = [...sliced, nextState].slice(-MAX_HISTORY);
      setHistoryIdx(updated.length - 1);
      return updated;
    });
  }, [historyIdx]);

  // Apply a brand new image (from upload, drop, paste, webcam, sample, or session restore)
  const applyNewImageBlob = useCallback(
    async (blob: Blob, name: string, isRestored = false) => {
      try {
        const img = await loadImageFromBlob(blob);
        fullImageRef.current = img;
        previewProxyRef.current = createPreviewCanvas(img, 960);
        segCacheRef.current = null;
        setSegEngine(null);
        setImageName(name);
        setImageDims({ w: img.naturalWidth, h: img.naturalHeight });

        if (!isRestored) {
          await saveSessionImage(blob, name);
          const freshState: EditorState = {
            mode: state.mode,
            idPhoto: { ...DEFAULT_ID_PHOTO_STATE },
            quickEdit: { ...DEFAULT_QUICK_EDIT_STATE },
          };
          setState(freshState);
          setHistory([freshState]);
          setHistoryIdx(0);
          showToast(`Đã tải ảnh "${name}" (${img.naturalWidth}×${img.naturalHeight} px)`);
        } else {
          setHistory([state]);
          setHistoryIdx(0);
          showToast(`Đã khôi phục phiên làm việc gần nhất: ${name}`);
        }

        setImageVersion((v) => v + 1);
      } catch {
        showToast('Không đọc được định dạng ảnh này. Vui lòng chọn file JPG hoặc PNG.');
      }
    },
    [state, showToast]
  );

  // Restore last photo from IndexedDB on initial mount (protects against accidental F5)
  useEffect(() => {
    let mounted = true;
    loadSessionImage().then((rec) => {
      if (mounted && rec?.blob) {
        applyNewImageBlob(rec.blob, rec.name, true);
      }
    });
    return () => {
      mounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Global Ctrl+V clipboard image paste & Ctrl+Z / Ctrl+Y undo/redo shortcuts
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of Array.from(items)) {
        if (item.type.startsWith('image/')) {
          const blob = item.getAsFile();
          if (blob) {
            e.preventDefault();
            applyNewImageBlob(blob, `anh-dan-${Date.now().toString().slice(-4)}.png`);
            return;
          }
        }
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (document.activeElement?.tagName === 'INPUT' || document.activeElement?.tagName === 'TEXTAREA') {
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        if (historyIdx > 0) {
          e.preventDefault();
          const prevState = history[historyIdx - 1];
          setHistoryIdx(historyIdx - 1);
          setState(prevState);
        }
      } else if (
        (e.ctrlKey || e.metaKey) &&
        (e.key.toLowerCase() === 'y' || (e.shiftKey && e.key.toLowerCase() === 'z'))
      ) {
        if (historyIdx < history.length - 1) {
          e.preventDefault();
          const nextState = history[historyIdx + 1];
          setHistoryIdx(historyIdx + 1);
          setState(nextState);
        }
      }
    };

    window.addEventListener('paste', onPaste);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('paste', onPaste);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [applyNewImageBlob, history, historyIdx]);

  // Run or retrieve cached AI person segmentation
  const ensureSegmentation = useCallback(async (): Promise<SegmentationResult | null> => {
    if (segCacheRef.current) return segCacheRef.current;
    const src = previewProxyRef.current ?? fullImageRef.current;
    if (!src) return null;

    setIsSegmenting(true);
    setAiStatusMsg('Đang khởi chạy AI tách nền trên trình duyệt...');
    try {
      const result = await segmentPortrait(src, (msg) => setAiStatusMsg(msg));
      segCacheRef.current = result;
      setSegEngine(result.engine);
      return result;
    } finally {
      setIsSegmenting(false);
      setAiStatusMsg('');
    }
  }, []);

  // Re-run segmentation automatically if a restored session had bgRemoved or bgBlurEnabled active
  useEffect(() => {
    if (!previewProxyRef.current) return;
    const needsMask =
      (state.mode === 'id-photo' && state.idPhoto.bgRemoved) ||
      (state.mode === 'quick-edit' && state.quickEdit.bgBlurEnabled);
    if (needsMask && !segCacheRef.current && !isSegmenting) {
      ensureSegmentation().then(() => setImageVersion((v) => v + 1));
    }
  }, [state.mode, state.idPhoto.bgRemoved, state.quickEdit.bgBlurEnabled, imageVersion, isSegmenting, ensureSegmentation]);

  // Live Preview Render Loop (runs on lightweight previewProxyRef for instant zero-lag slider updates!)
  useEffect(() => {
    const proxy = previewProxyRef.current;
    if (!proxy) {
      setRenderedCanvas(null);
      setOriginalCompareCanvas(null);
      return;
    }

    const frameId = window.requestAnimationFrame(() => {
      if (state.mode === 'id-photo') {
        const spec = ID_SIZE_SPECS[state.idPhoto.sizeId];
        // Preview at crisp height ~640px preserving exact ID aspect ratio
        const previewH = 640;
        const previewW = Math.round(previewH * (spec.widthMm / spec.heightMm));

        const processed = renderIdPhotoCanvas(
          proxy,
          state.idPhoto,
          segCacheRef.current,
          previewW,
          previewH
        );
        const origFramed = renderIdPhotoCanvas(
          proxy,
          {
            ...state.idPhoto,
            bgRemoved: false,
            skinPreset: 'original',
          },
          null,
          previewW,
          previewH
        );
        setRenderedCanvas(processed);
        setOriginalCompareCanvas(origFramed);
      } else {
        const processed = renderQuickEditCanvas(
          proxy,
          state.quickEdit,
          segCacheRef.current,
          !state.quickEdit.cropMode
        );
        const origPreview = renderQuickEditCanvas(
          proxy,
          {
            ...DEFAULT_QUICK_EDIT_STATE,
            rotation90: state.quickEdit.rotation90,
            flipH: state.quickEdit.flipH,
            flipV: state.quickEdit.flipV,
            cropRect: state.quickEdit.cropRect,
            cropMode: state.quickEdit.cropMode,
          },
          null,
          !state.quickEdit.cropMode
        );
        setRenderedCanvas(processed);
        setOriginalCompareCanvas(origPreview);
      }
    });

    return () => window.cancelAnimationFrame(frameId);
  }, [state, imageVersion]);

  // Update helpers
  const updateIdPhoto = useCallback(
    (patch: Partial<IdPhotoState>, recordHistory = false) => {
      setState((prev) => {
        const next: EditorState = {
          ...prev,
          idPhoto: { ...prev.idPhoto, ...patch },
        };
        if (recordHistory) pushHistory(next);
        return next;
      });
    },
    [pushHistory]
  );

  const updateQuickEdit = useCallback(
    (patch: Partial<QuickEditState>, recordHistory = false) => {
      setState((prev) => {
        const next: EditorState = {
          ...prev,
          quickEdit: { ...prev.quickEdit, ...patch },
        };
        if (recordHistory) pushHistory(next);
        return next;
      });
    },
    [pushHistory]
  );

  // Trigger 1-click AI background removal + auto-framing in ID photo mode
  const handleTriggerBgRemove = useCallback(
    async (targetColor?: string) => {
      const seg = await ensureSegmentation();
      if (!seg) return;

      const colorToUse = targetColor ?? state.idPhoto.bgColor;
      const spec = ID_SIZE_SPECS[state.idPhoto.sizeId];
      const proxy = previewProxyRef.current;

      // Auto-center face the very first time background is removed if user hasn't moved pan/zoom yet
      let autoFramePatch: Partial<IdPhotoState> = {};
      if (
        !state.idPhoto.bgRemoved &&
        state.idPhoto.panX === 0 &&
        state.idPhoto.panY === 0 &&
        state.idPhoto.zoom === 1 &&
        proxy
      ) {
        autoFramePatch = computeAutoIdFraming(
          seg.personBox,
          proxy.width,
          proxy.height,
          spec.widthMm / spec.heightMm
        );
      }

      updateIdPhoto(
        {
          bgRemoved: true,
          bgColor: colorToUse,
          ...autoFramePatch,
        },
        true
      );
      showToast(
        seg.engine === 'mediapipe-ai'
          ? 'Đã tách nền bằng AI & đổi màu nền thành công!'
          : 'Đã tách nền nhanh trên trình duyệt!'
      );
    },
    [ensureSegmentation, state.idPhoto, updateIdPhoto, showToast]
  );

  // Auto-center face inside ID photo guide
  const handleAutoCenterFace = useCallback(async () => {
    const proxy = previewProxyRef.current;
    if (!proxy) return;
    const seg = await ensureSegmentation();
    const spec = ID_SIZE_SPECS[state.idPhoto.sizeId];
    const framing = computeAutoIdFraming(
      seg?.personBox ?? null,
      proxy.width,
      proxy.height,
      spec.widthMm / spec.heightMm
    );
    updateIdPhoto(framing, true);
    showToast('Đã tự động căn giữa khuôn mặt vào lưới chuẩn!');
  }, [ensureSegmentation, state.idPhoto.sizeId, updateIdPhoto, showToast]);

  // Quick Edit: 1-click Auto Enhance
  const handleAutoEnhance = useCallback(() => {
    const proxy = previewProxyRef.current;
    if (!proxy) return;
    const auto = computeAutoEnhanceValues(proxy);
    updateQuickEdit(
      {
        autoEnhanced: true,
        brightness: auto.brightness,
        contrast: auto.contrast,
        saturation: auto.saturation,
        warmth: auto.warmth,
        sharpen: Math.max(state.quickEdit.sharpen, 18),
      },
      true
    );
    showToast('Đã tự động cân bằng sáng, tương phản & màu sắc!');
  }, [state.quickEdit.sharpen, updateQuickEdit, showToast]);

  // Quick Edit: 1-click Background Blur (Xóa phông)
  const handleToggleBgBlur = useCallback(async () => {
    if (state.quickEdit.bgBlurEnabled) {
      updateQuickEdit({ bgBlurEnabled: false }, true);
      return;
    }
    const seg = await ensureSegmentation();
    if (!seg) return;
    updateQuickEdit({ bgBlurEnabled: true }, true);
    showToast('Đã bật xóa phông hậu cảnh 1 chạm!');
  }, [state.quickEdit.bgBlurEnabled, ensureSegmentation, updateQuickEdit, showToast]);

  // Quick Edit: Select Crop Aspect Ratio
  const handleSelectCropAspect = useCallback(
    (aspect: CropAspectId) => {
      const proxy = previewProxyRef.current;
      if (!proxy) return;

      const isRot90 = Math.abs(state.quickEdit.rotation90) % 180 === 90;
      const imgW = isRot90 ? proxy.height : proxy.width;
      const imgH = isRot90 ? proxy.width : proxy.height;
      const imgAspect = imgW / imgH;
      const targetAspect = getAspectRatio(aspect);

      let rect: NormalizedCropRect = { x: 0.08, y: 0.08, w: 0.84, h: 0.84 };
      if (targetAspect) {
        if (imgAspect > targetAspect) {
          const h = 0.88;
          const w = Math.min(0.95, (h * targetAspect) / imgAspect);
          rect = { x: (1 - w) / 2, y: (1 - h) / 2, w, h };
        } else {
          const w = 0.88;
          const h = Math.min(0.95, (w * imgAspect) / targetAspect);
          rect = { x: (1 - w) / 2, y: (1 - h) / 2, w, h };
        }
      }

      updateQuickEdit({ cropMode: true, cropAspect: aspect, cropRect: rect }, false);
    },
    [state.quickEdit.rotation90, updateQuickEdit]
  );

  // Undo / Redo / Reset
  const handleUndo = useCallback(() => {
    if (historyIdx > 0) {
      const target = history[historyIdx - 1];
      setHistoryIdx(historyIdx - 1);
      setState(target);
    }
  }, [history, historyIdx]);

  const handleRedo = useCallback(() => {
    if (historyIdx < history.length - 1) {
      const target = history[historyIdx + 1];
      setHistoryIdx(historyIdx + 1);
      setState(target);
    }
  }, [history, historyIdx]);

  const handleReset = useCallback(() => {
    const resetState: EditorState = {
      mode: state.mode,
      idPhoto: state.mode === 'id-photo' ? { ...DEFAULT_ID_PHOTO_STATE } : state.idPhoto,
      quickEdit: state.mode === 'quick-edit' ? { ...DEFAULT_QUICK_EDIT_STATE } : state.quickEdit,
    };
    setState(resetState);
    pushHistory(resetState);
    showToast('Đã đặt lại ảnh về trạng thái gốc.');
  }, [state, pushHistory, showToast]);

  // High-resolution renderers called ONLY on export / print sheet generation!
  const renderFullResIdPhoto = useCallback((): HTMLCanvasElement | null => {
    const img = fullImageRef.current;
    if (!img) return null;
    const spec = ID_SIZE_SPECS[state.idPhoto.sizeId];
    return renderIdPhotoCanvas(
      img,
      state.idPhoto,
      segCacheRef.current,
      spec.pxWidth300,
      spec.pxHeight300
    );
  }, [state.idPhoto]);

  const renderFullResActiveCanvas = useCallback((): HTMLCanvasElement | null => {
    const img = fullImageRef.current;
    if (!img) return null;
    if (state.mode === 'id-photo') {
      return renderFullResIdPhoto();
    }
    return renderQuickEditCanvas(img, state.quickEdit, segCacheRef.current, true);
  }, [state.mode, state.quickEdit, renderFullResIdPhoto]);

  const handleLoadSample = useCallback(async () => {
    const blob = await createSamplePortraitBlob();
    await applyNewImageBlob(blob, 'anh-chan-dung-mau.jpg');
  }, [applyNewImageBlob]);

  const hasImage = Boolean(fullImageRef.current && imageDims);

  return (
    <div className="h-screen flex flex-col bg-[#F1F5F9] overflow-hidden">
      {/* Hidden File Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        data-testid="file-upload-input"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) applyNewImageBlob(f, f.name);
          e.target.value = '';
        }}
      />

      {/* Top Studio Bar */}
      <TopBar
        mode={state.mode}
        hasImage={hasImage}
        canUndo={historyIdx > 0}
        canRedo={historyIdx < history.length - 1}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onReset={handleReset}
        onUploadClick={() => fileInputRef.current?.click()}
        onWebcamClick={() => setShowWebcamModal(true)}
        onExportClick={() => setShowExportModal(true)}
        onPrintSheetClick={() => setShowPrintModal(true)}
      />

      {/* 3-Region Studio Layout */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-y-auto lg:overflow-hidden">
        {/* Left: Mode Tabs & Quick Sources */}
        <LeftSidebar
          mode={state.mode}
          onModeChange={handleModeChange}
          onUploadClick={() => fileInputRef.current?.click()}
          onWebcamClick={() => setShowWebcamModal(true)}
          onLoadSampleClick={handleLoadSample}
          imageName={imageName}
          imageDimensions={imageDims}
        />

        {/* Center: Large Studio Preview Canvas */}
        <CenterCanvas
          mode={state.mode}
          hasImage={hasImage}
          renderedCanvas={renderedCanvas}
          originalCanvas={originalCompareCanvas}
          idState={state.idPhoto}
          quickState={state.quickEdit}
          isProcessingAI={isSegmenting}
          aiStatusMessage={aiStatusMsg}
          onUploadFile={(file) => applyNewImageBlob(file, file.name)}
          onUploadClick={() => fileInputRef.current?.click()}
          onWebcamClick={() => setShowWebcamModal(true)}
          onLoadSampleClick={handleLoadSample}
          onPanIdPhoto={(panX, panY) => updateIdPhoto({ panX, panY }, false)}
          onToggleGuide={() => updateIdPhoto({ showGuide: !state.idPhoto.showGuide }, false)}
          onAutoCenterFace={handleAutoCenterFace}
          onUpdateCropRect={(cropRect) => updateQuickEdit({ cropRect }, false)}
        />

        {/* Right: Mode-Specific Friendly Controls */}
        {state.mode === 'id-photo' ? (
          <IdPhotoPanel
            hasImage={hasImage}
            state={state.idPhoto}
            isSegmenting={isSegmenting}
            segEngine={segEngine}
            onUpdate={updateIdPhoto}
            onTriggerBgRemove={handleTriggerBgRemove}
            onAutoCenterFace={handleAutoCenterFace}
            onOpenPrintSheet={() => setShowPrintModal(true)}
          />
        ) : (
          <QuickEditPanel
            hasImage={hasImage}
            state={state.quickEdit}
            isSegmenting={isSegmenting}
            onUpdate={updateQuickEdit}
            onAutoEnhance={handleAutoEnhance}
            onToggleBgBlur={handleToggleBgBlur}
            onSelectCropAspect={handleSelectCropAspect}
          />
        )}
      </div>

      {/* Toast Feedback Banner */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-slate-900/92 text-white text-xs sm:text-sm font-semibold shadow-xl backdrop-blur pointer-events-none"
        >
          {toast}
        </div>
      )}

      {/* Print Sheet Modal (300 DPI JPG / PDF) */}
      <PrintSheetModal
        isOpen={showPrintModal}
        onClose={() => setShowPrintModal(false)}
        sizeId={state.idPhoto.sizeId}
        renderHighResIdPhoto={renderFullResIdPhoto}
      />

      {/* Export Single Photo Modal (JPG / PNG / PDF + <500KB / <2MB Compression) */}
      <ExportModal
        isOpen={showExportModal}
        onClose={() => setShowExportModal(false)}
        mode={state.mode}
        idSizeId={state.idPhoto.sizeId}
        renderFullResCanvas={renderFullResActiveCanvas}
      />

      {/* Webcam Capture Modal */}
      <WebcamModal
        isOpen={showWebcamModal}
        onClose={() => setShowWebcamModal(false)}
        onCapture={(blob) => applyNewImageBlob(blob, `camera-${Date.now().toString().slice(-4)}.jpg`)}
      />
    </div>
  );
}
