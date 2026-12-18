import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { TopBar } from './components/TopBar';
import { LeftSidebar } from './components/LeftSidebar';
import { CenterCanvas } from './components/CenterCanvas';
import { IdPhotoPanel } from './components/IdPhotoPanel';
import { QuickEditPanel } from './components/QuickEditPanel';
import { GeminiStudioPanel } from './components/GeminiStudioPanel';
import { GeminiKeyModal } from './components/GeminiKeyModal';
import { PrintSheetModal } from './components/PrintSheetModal';
import { ExportModal } from './components/ExportModal';
import { WebcamModal } from './components/WebcamModal';
import type {
  AiHistoryVersion,
  BgEngineQuality,
  CanvasToolMode,
  CropAspectId,
  CustomAttireTemplate,
  EditorMode,
  EditorState,
  GeminiSettings,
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
  mapIdViewportToSource,
  renderIdPhotoCanvas,
  renderQuickEditCanvas,
} from './engines/imageProcessor';
import { getCachedStudioAttire, loadStudioAttire } from './engines/attireRenderer';
import { computeAutoIdFraming, segmentPortrait } from './engines/segmentation';
import {
  GEMINI_STUDIO_PRESETS,
  loadGeminiSettings,
  runGeminiImageEdit,
  runGeminiVisionStudioAnalyze,
  saveGeminiSettings,
} from './engines/geminiStudio';
import {
  createSamplePortraitBlob,
  deleteCustomAttire,
  loadCustomAttires,
  loadEditorState,
  loadSessionImage,
  saveCustomAttire,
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
  /** Original uploaded image before any Gemini AI generations, used for Before/After comparison */
  const firstOriginalProxyRef = useRef<HTMLCanvasElement | null>(null);
  const previewProxyRef = useRef<HTMLCanvasElement | null>(null);
  const segCacheRef = useRef<SegmentationResult | null>(null);
  const customAttireImgsRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const [customAttires, setCustomAttires] = useState<CustomAttireTemplate[]>([]);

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
        blemishSpots: Array.isArray(saved.blemishSpots) ? saved.blemishSpots : [],
        maskStrokes: Array.isArray(saved.maskStrokes) ? saved.maskStrokes : [],
      };
    }
    return DEFAULT_EDITOR_STATE;
  });

  // Interactive brush state
  const [canvasTool, setCanvasTool] = useState<CanvasToolMode>('pan');
  const [brushSize, setBrushSize] = useState<number>(18);

  // Gemini AI Studio state (BYOK)
  const [geminiSettings, setGeminiSettings] = useState<GeminiSettings>(() => loadGeminiSettings());
  const [showGeminiKeyModal, setShowGeminiKeyModal] = useState(false);
  const [isRunningGemini, setIsRunningGemini] = useState(false);
  const [geminiError, setGeminiError] = useState<string | null>(null);
  const [visionAdvice, setVisionAdvice] = useState<string | null>(null);
  const [aiHistory, setAiHistory] = useState<AiHistoryVersion[]>([]);
  const [activeInteractionId, setActiveInteractionId] = useState<string | undefined>(undefined);

  // Undo/Redo history stack
  const [history, setHistory] = useState<EditorState[]>([]);
  const [historyIdx, setHistoryIdx] = useState(-1);

  const [renderedCanvas, setRenderedCanvas] = useState<HTMLCanvasElement | null>(null);
  const [originalCompareCanvas, setOriginalCompareCanvas] = useState<HTMLCanvasElement | null>(null);

  const [isSegmenting, setIsSegmenting] = useState(false);
  const [aiStatusMsg, setAiStatusMsg] = useState('');
  const [segEngine, setSegEngine] = useState<'imgly-hd' | 'mediapipe-ai' | 'smart-fallback' | null>(null);

  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const [showPrintModal, setShowPrintModal] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);
  const [showWebcamModal, setShowWebcamModal] = useState(false);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3500);
  }, []);

  // Sync HashRouter route with editor mode (#/anh-the, #/chinh-anh, #/gemini-ai)
  useEffect(() => {
    if (location.pathname === '/chinh-anh' && state.mode !== 'quick-edit') {
      setState((prev) => ({ ...prev, mode: 'quick-edit' }));
    } else if (location.pathname === '/gemini-ai' && state.mode !== 'gemini-ai') {
      setState((prev) => ({ ...prev, mode: 'gemini-ai' }));
    } else if (location.pathname === '/anh-the' && state.mode !== 'id-photo') {
      setState((prev) => ({ ...prev, mode: 'id-photo' }));
    }
  }, [location.pathname]);

  const handleModeChange = useCallback(
    (nextMode: EditorMode) => {
      setCanvasTool('pan');
      setState((prev) => ({ ...prev, mode: nextMode }));
      const targetPath =
        nextMode === 'id-photo'
          ? '/anh-the'
          : nextMode === 'quick-edit'
            ? '/chinh-anh'
            : '/gemini-ai';
      navigate(targetPath, { replace: true });
    },
    [navigate]
  );

  // Persist editor state to localStorage
  useEffect(() => {
    saveEditorState(state);
  }, [state]);

  const pushHistory = useCallback(
    (nextState: EditorState) => {
      setHistory((prev) => {
        const sliced = prev.slice(0, historyIdx + 1);
        const updated = [...sliced, nextState].slice(-MAX_HISTORY);
        setHistoryIdx(updated.length - 1);
        return updated;
      });
    },
    [historyIdx]
  );

  // Apply a brand new image (upload, drop, paste, webcam, sample, session restore, or AI output)
  const applyNewImageBlob = useCallback(
    async (
      blob: Blob,
      name: string,
      opts?: { isRestored?: boolean; isAiOutput?: boolean }
    ) => {
      const isRestored = opts?.isRestored ?? false;
      const isAiOutput = opts?.isAiOutput ?? false;
      try {
        const img = await loadImageFromBlob(blob);
        fullImageRef.current = img;
        const newProxy = createPreviewCanvas(img, 960);
        previewProxyRef.current = newProxy;
        if (!isAiOutput) {
          firstOriginalProxyRef.current = newProxy;
          setAiHistory([]);
          setActiveInteractionId(undefined);
        }
        segCacheRef.current = null;
        setSegEngine(null);
        setCanvasTool('pan');
        setImageName(name);
        setImageDims({ w: img.naturalWidth, h: img.naturalHeight });

        if (!isRestored) {
          await saveSessionImage(blob, name);
          const freshState: EditorState = {
            mode: state.mode,
            idPhoto: { ...DEFAULT_ID_PHOTO_STATE },
            quickEdit: { ...DEFAULT_QUICK_EDIT_STATE },
            blemishSpots: [],
            maskStrokes: [],
          };
          setState(freshState);
          setHistory([freshState]);
          setHistoryIdx(0);
          if (!isAiOutput) {
            showToast(`Đã tải ảnh "${name}" (${img.naturalWidth}×${img.naturalHeight} px)`);
          }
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

  // Restore last photo + saved real PNG attires from IndexedDB on initial mount
  useEffect(() => {
    let mounted = true;
    loadSessionImage().then((rec) => {
      if (mounted && rec?.blob) {
        applyNewImageBlob(rec.blob, rec.name, { isRestored: true });
      }
    });
    loadCustomAttires().then(async (records) => {
      if (!mounted || records.length === 0) return;
      const loaded: CustomAttireTemplate[] = [];
      for (const r of records) {
        try {
          const img = await loadImageFromBlob(r.blob);
          customAttireImgsRef.current.set(r.id, img);
          loaded.push({
            id: r.id,
            name: r.name,
            blob: r.blob,
            previewUrl: URL.createObjectURL(r.blob),
          });
        } catch {
          // skip corrupt record
        }
      }
      if (mounted) {
        setCustomAttires(loaded);
        setImageVersion((v) => v + 1);
      }
    });
    return () => {
      mounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleUploadCustomAttire = useCallback(
    async (file: File) => {
      try {
        const img = await loadImageFromBlob(file);
        const id = `attire-${Date.now()}`;
        const cleanName = file.name.replace(/\.[^.]+$/, '').slice(0, 18);
        await saveCustomAttire({ id, name: cleanName, blob: file });
        customAttireImgsRef.current.set(id, img);
        const item: CustomAttireTemplate = {
          id,
          name: cleanName,
          blob: file,
          previewUrl: URL.createObjectURL(file),
        };
        setCustomAttires((prev) => [...prev, item]);
        setState((prev) => {
          const next: EditorState = {
            ...prev,
            idPhoto: {
              ...prev.idPhoto,
              customAttireId: id,
              attireId: 'none',
            },
          };
          pushHistory(next);
          return next;
        });
        showToast(`Đã lưu mẫu áo PNG "${cleanName}" vào kho tiệm của bạn!`);
      } catch {
        showToast('Không đọc được file áo PNG. Vui lòng chọn file PNG nền trong suốt.');
      }
    },
    [pushHistory, showToast]
  );

  const handleDeleteCustomAttire = useCallback(
    async (id: string) => {
      await deleteCustomAttire(id);
      customAttireImgsRef.current.delete(id);
      setCustomAttires((prev) => prev.filter((a) => a.id !== id));
      setState((prev) =>
        prev.idPhoto.customAttireId === id
          ? { ...prev, idPhoto: { ...prev.idPhoto, customAttireId: null } }
          : prev
      );
      showToast('Đã xóa mẫu áo khỏi kho.');
    },
    [showToast]
  );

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

  // Run or retrieve cached AI person segmentation (supports Studio HD ONNX 1024px & Fast MediaPipe)
  const ensureSegmentation = useCallback(
    async (quality?: BgEngineQuality): Promise<SegmentationResult | null> => {
      const targetQuality = quality ?? state.idPhoto.bgQuality;
      const cached = segCacheRef.current;
      if (cached) {
        const matchesQuality =
          (targetQuality === 'studio-hd' && cached.engine === 'imgly-hd') ||
          (targetQuality === 'fast' && cached.engine !== 'imgly-hd');
        if (matchesQuality) return cached;
      }

      const src =
        targetQuality === 'studio-hd'
          ? fullImageRef.current ?? previewProxyRef.current
          : previewProxyRef.current ?? fullImageRef.current;
      if (!src) return null;

      setIsSegmenting(true);
      setAiStatusMsg(
        targetQuality === 'studio-hd'
          ? 'Đang chạy AI tách tóc Siêu Nét 1024px (ONNX Studio)...'
          : 'Đang chạy AI tách nền nhanh (MediaPipe)...'
      );
      try {
        const result = await segmentPortrait(src, (msg) => setAiStatusMsg(msg), targetQuality);
        segCacheRef.current = result;
        setSegEngine(result.engine);
        return result;
      } finally {
        setIsSegmenting(false);
        setAiStatusMsg('');
      }
    },
    [state.idPhoto.bgQuality]
  );

  // Re-run segmentation automatically if a restored session had bgRemoved or bgBlurEnabled active
  useEffect(() => {
    if (!previewProxyRef.current) return;
    const needsMask =
      (state.mode === 'id-photo' && state.idPhoto.bgRemoved) ||
      (state.mode === 'quick-edit' && state.quickEdit.bgBlurEnabled);
    if (needsMask && !segCacheRef.current && !isSegmenting) {
      ensureSegmentation().then(() => setImageVersion((v) => v + 1));
    }
  }, [
    state.mode,
    state.idPhoto.bgRemoved,
    state.quickEdit.bgBlurEnabled,
    imageVersion,
    isSegmenting,
    ensureSegmentation,
  ]);

  // Preload selected real studio garment PNG cleanly and re-render canvas as soon as ready
  useEffect(() => {
    const aid = state.idPhoto.attireId;
    if (aid === 'none' || getCachedStudioAttire(aid)) return;
    let active = true;
    loadStudioAttire(aid).then((img) => {
      if (active && img) {
        setImageVersion((v) => v + 1);
      }
    });
    return () => {
      active = false;
    };
  }, [state.idPhoto.attireId]);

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
        const previewH = 640;
        const previewW = Math.round(previewH * (spec.widthMm / spec.heightMm));

        const customAttireImg = state.idPhoto.customAttireId
          ? customAttireImgsRef.current.get(state.idPhoto.customAttireId) ?? null
          : null;

        const processed = renderIdPhotoCanvas(
          proxy,
          state.idPhoto,
          segCacheRef.current,
          previewW,
          previewH,
          state.blemishSpots,
          state.maskStrokes,
          customAttireImg
        );
        const origFramed = renderIdPhotoCanvas(
          firstOriginalProxyRef.current ?? proxy,
          {
            ...state.idPhoto,
            bgRemoved: false,
            skinPreset: 'original',
            attireId: 'none',
            customAttireId: null,
            removeYellowCast: false,
            whitenShirt: false,
            shadowRecover: 0,
            highlightRecover: 0,
            studioLight: 0,
            whitenTeethEyes: 0,
            blushWarmth: 0,
          },
          null,
          previewW,
          previewH
        );
        setRenderedCanvas(processed);
        setOriginalCompareCanvas(origFramed);
      } else if (state.mode === 'quick-edit') {
        const processed = renderQuickEditCanvas(
          proxy,
          state.quickEdit,
          segCacheRef.current,
          !state.quickEdit.cropMode,
          state.blemishSpots,
          state.maskStrokes
        );
        const origPreview = renderQuickEditCanvas(
          firstOriginalProxyRef.current ?? proxy,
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
      } else {
        // Gemini AI Studio mode: show QuickEdit retouched preview so Free Vision Auto-Retouch displays live immediately
        const processed = renderQuickEditCanvas(
          proxy,
          state.quickEdit,
          segCacheRef.current,
          false,
          state.blemishSpots,
          state.maskStrokes
        );
        setRenderedCanvas(processed);
        setOriginalCompareCanvas(firstOriginalProxyRef.current ?? proxy);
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

  // Interactive Blemish Spot Tap handler
  const handleTapBlemish = useCallback(
    (normX: number, normY: number) => {
      const proxy = previewProxyRef.current;
      const curCanvas = renderedCanvas;
      if (!proxy || !curCanvas) return;

      let srcPt = { x: normX, y: normY };
      if (state.mode === 'id-photo') {
        srcPt = mapIdViewportToSource(
          normX,
          normY,
          state.idPhoto,
          curCanvas.width,
          curCanvas.height,
          proxy.width,
          proxy.height
        );
      }

      const normRadius = brushSize / Math.max(240, Math.min(curCanvas.width, curCanvas.height));
      setState((prev) => {
        const next: EditorState = {
          ...prev,
          blemishSpots: [...prev.blemishSpots, { x: srcPt.x, y: srcPt.y, r: normRadius }],
        };
        pushHistory(next);
        return next;
      });
    },
    [renderedCanvas, state.mode, state.idPhoto, brushSize, pushHistory]
  );

  // Interactive Manual Mask Refine Stroke handlers
  const mapPointForMask = useCallback(
    (normX: number, normY: number) => {
      const proxy = previewProxyRef.current;
      const curCanvas = renderedCanvas;
      if (!proxy || !curCanvas) return { x: normX, y: normY };
      if (state.mode === 'id-photo') {
        return mapIdViewportToSource(
          normX,
          normY,
          state.idPhoto,
          curCanvas.width,
          curCanvas.height,
          proxy.width,
          proxy.height
        );
      }
      return { x: normX, y: normY };
    },
    [renderedCanvas, state.mode, state.idPhoto]
  );

  const handleMaskStrokeStart = useCallback(
    (normX: number, normY: number) => {
      if (canvasTool !== 'mask-keep' && canvasTool !== 'mask-erase') return;
      const curCanvas = renderedCanvas;
      if (!curCanvas) return;
      const pt = mapPointForMask(normX, normY);
      const normRadius = brushSize / Math.max(240, Math.min(curCanvas.width, curCanvas.height));
      setState((prev) => ({
        ...prev,
        maskStrokes: [
          ...prev.maskStrokes,
          {
            mode: canvasTool === 'mask-keep' ? 'keep' : 'erase',
            radius: normRadius,
            points: [pt],
          },
        ],
      }));
    },
    [canvasTool, renderedCanvas, mapPointForMask, brushSize]
  );

  const handleMaskStrokeMove = useCallback(
    (normX: number, normY: number) => {
      const pt = mapPointForMask(normX, normY);
      setState((prev) => {
        if (prev.maskStrokes.length === 0) return prev;
        const updated = [...prev.maskStrokes];
        const last = updated[updated.length - 1];
        updated[updated.length - 1] = {
          ...last,
          points: [...last.points, pt],
        };
        return { ...prev, maskStrokes: updated };
      });
    },
    [mapPointForMask]
  );

  const handleMaskStrokeEnd = useCallback(() => {
    setState((prev) => {
      pushHistory(prev);
      return prev;
    });
  }, [pushHistory]);

  // Trigger 1-click AI background removal + auto-framing in ID photo mode
  const handleTriggerBgRemove = useCallback(
    async (targetColor?: string, forceQuality?: BgEngineQuality) => {
      const q = forceQuality ?? state.idPhoto.bgQuality;
      const seg = await ensureSegmentation(q);
      if (!seg) return;

      const colorToUse = targetColor ?? state.idPhoto.bgColor;
      const spec = ID_SIZE_SPECS[state.idPhoto.sizeId];
      const proxy = previewProxyRef.current;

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
          bgQuality: q,
          bgColor: colorToUse,
          ...autoFramePatch,
        },
        true
      );
      showToast(
        seg.engine === 'imgly-hd'
          ? 'Đã tách tóc Siêu Nét 1024px (AI Studio HD) thành công!'
          : seg.engine === 'mediapipe-ai'
            ? 'Đã tách nền nhanh bằng AI & đổi màu nền!'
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

  // Gemini AI Studio: Save settings
  const handleSaveGeminiSettings = useCallback(
    (next: GeminiSettings) => {
      setGeminiSettings(next);
      saveGeminiSettings(next);
      setGeminiError(null);
      showToast(
        next.apiKey
          ? `Đã lưu Gemini API Key (Model: ${next.model})`
          : 'Đã xóa Gemini API Key khỏi trình duyệt.'
      );
    },
    [showToast]
  );

  // Copy active photo directly to OS clipboard so user can Ctrl+V straight into gemini.google.com!
  const handleCopyPhotoForGeminiWeb = useCallback(async () => {
    const img = fullImageRef.current;
    if (!img) return;
    try {
      const c = document.createElement('canvas');
      c.width = img.naturalWidth;
      c.height = img.naturalHeight;
      c.getContext('2d')!.drawImage(img, 0, 0);
      const pngBlob = await new Promise<Blob | null>((resolve) =>
        c.toBlob((b) => resolve(b), 'image/png')
      );
      if (pngBlob && navigator.clipboard && 'ClipboardItem' in window) {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': pngBlob })]);
        showToast('Đã copy ảnh gốc! Sang Gemini Pro bấm Ctrl+V để dán ảnh ngay.');
        return;
      }
      showToast('Trình duyệt chặn copy ảnh trực tiếp — bạn kéo file ảnh thả vào Gemini Pro nhé.');
    } catch {
      showToast('Không thể copy ảnh tự động — bạn có thể kéo thả ảnh trực tiếp vào Gemini Pro.');
    }
  }, [showToast]);

  // 1-Click Bridge for users with Google One Gemini Pro Family subscription (0đ extra cost!)
  const handleLaunchGeminiProBridge = useCallback(
    async (label: string, prompt: string) => {
      try {
        await navigator.clipboard.writeText(prompt);
        showToast(
          `Đã copy lệnh chuẩn "${label}"! Đang mở Gemini Pro — bạn dán ảnh + Ctrl+V lệnh rồi copy ảnh về đây nhé!`
        );
      } catch {
        showToast(`Đang mở Gemini Pro (${label})...`);
      }
      window.open('https://gemini.google.com/app', '_blank', 'noopener,noreferrer');
    },
    [showToast]
  );

  // Gemini Vision Studio Auto-Retouch (WORKS ON FREE TIER API KEYS — applies real natural calibration!)
  const handleRunFreeVisionRetouch = useCallback(async () => {
    if (!geminiSettings.apiKey.trim()) {
      setShowGeminiKeyModal(true);
      return;
    }
    const src = previewProxyRef.current;
    if (!src) return;

    setIsRunningGemini(true);
    setGeminiError(null);
    setVisionAdvice(null);
    setAiStatusMsg('Gemini Vision đang phân tích ánh sáng, màu da & độ nghiêng ảnh thật...');

    try {
      const plan = await runGeminiVisionStudioAnalyze({
        apiKey: geminiSettings.apiKey,
        sourceCanvas: src,
      });

      setVisionAdvice(plan.adviceVi);
      setState((prev) => {
        const next: EditorState = {
          ...prev,
          idPhoto: {
            ...prev.idPhoto,
            skinPreset: plan.skinSmooth >= 26 ? 'natural' : 'light',
            removeYellowCast: plan.removeYellowCast,
            studioLight: plan.studioLight,
            whitenTeethEyes: plan.whitenTeethEyes,
            blushWarmth: plan.blushWarmth,
            fineRotation: plan.fineRotation,
          },
          quickEdit: {
            ...prev.quickEdit,
            autoEnhanced: true,
            fixPreset: plan.fixPreset,
            removeYellowCast: plan.removeYellowCast,
            brightness: plan.brightness,
            contrast: plan.contrast,
            saturation: plan.saturation,
            warmth: plan.warmth,
            skinSmooth: plan.skinSmooth,
            sharpen: plan.sharpen,
          },
        };
        pushHistory(next);
        return next;
      });
      showToast('Gemini Vision đã tự cân chỉnh ánh sáng & màu da tự nhiên!');
    } catch (err) {
      setGeminiError(err instanceof Error ? err.message : 'Không thể phân tích ảnh bằng Gemini.');
    } finally {
      setIsRunningGemini(false);
      setAiStatusMsg('');
    }
  }, [geminiSettings.apiKey, pushHistory, showToast]);

  // Gemini AI Studio: Execute Preset or Custom Prompt
  const executeGeminiEdit = useCallback(
    async (opts: {
      label: string;
      prompt: string;
      isUpscaleTask?: boolean;
      continueConversation?: boolean;
    }) => {
      if (!geminiSettings.apiKey.trim()) {
        setShowGeminiKeyModal(true);
        return;
      }
      const img = fullImageRef.current;
      if (!img) return;

      setIsRunningGemini(true);
      setGeminiError(null);
      setAiStatusMsg(`Gemini AI (${geminiSettings.model}) đang xử lý: ${opts.label}...`);

      try {
        // Prepare source canvas from the current full-res active image
        const srcCanvas = document.createElement('canvas');
        srcCanvas.width = img.naturalWidth;
        srcCanvas.height = img.naturalHeight;
        srcCanvas.getContext('2d')!.drawImage(img, 0, 0);

        // Save initial original version into AI History the first time AI runs
        if (aiHistory.length === 0) {
          const origBlob = await new Promise<Blob>((resolve) =>
            srcCanvas.toBlob((b) => resolve(b!), 'image/jpeg', 0.92)
          );
          setAiHistory([
            {
              id: 'orig',
              label: 'Ảnh gốc ban đầu',
              blob: origBlob,
              previewUrl: URL.createObjectURL(origBlob),
              model: 'original',
              createdAt: Date.now() - 1000,
            },
          ]);
        }

        const result = await runGeminiImageEdit({
          apiKey: geminiSettings.apiKey,
          model: geminiSettings.model,
          sourceCanvas: srcCanvas,
          prompt: opts.prompt,
          isUpscaleTask: opts.isUpscaleTask,
          previousInteractionId: opts.continueConversation ? activeInteractionId : undefined,
        });

        const previewUrl = URL.createObjectURL(result.blob);
        const versionItem: AiHistoryVersion = {
          id: `ai-${Date.now()}`,
          label: opts.label,
          blob: result.blob,
          previewUrl,
          interactionId: result.interactionId,
          model: result.modelUsed,
          createdAt: Date.now(),
        };

        setAiHistory((prev) => [...prev, versionItem]);
        setActiveInteractionId(result.interactionId);

        await applyNewImageBlob(result.blob, `GeminiAI-${opts.label.slice(0, 22)}.png`, {
          isAiOutput: true,
        });
        showToast(`Gemini AI đã hoàn tất: ${opts.label}!`);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Có lỗi xảy ra khi gọi Gemini AI.';
        setGeminiError(msg);
      } finally {
        setIsRunningGemini(false);
        setAiStatusMsg('');
      }
    },
    [geminiSettings, aiHistory.length, activeInteractionId, applyNewImageBlob, showToast]
  );

  const handleRunGeminiPreset = useCallback(
    (presetId: string) => {
      const preset = GEMINI_STUDIO_PRESETS.find((p) => p.id === presetId);
      if (!preset) return;
      executeGeminiEdit({
        label: preset.label,
        prompt: preset.prompt,
        isUpscaleTask: preset.isUpscaleTask,
        continueConversation: false,
      });
    },
    [executeGeminiEdit]
  );

  const handleRunGeminiCustom = useCallback(
    (promptText: string, continueConversation: boolean) => {
      executeGeminiEdit({
        label: promptText.slice(0, 26),
        prompt: `STRICT REAL-HUMAN PHOTO STUDIO REALISM: Preserve 100% of the real person's exact facial identity, bone structure, real skin pores, natural texture, and optical DSLR realism — NEVER produce artificial, waxy, plastic, or beauty-filter distortion. Apply this exact Vietnamese editing request naturally and seamlessly: "${promptText}"`,
        continueConversation,
      });
    },
    [executeGeminiEdit]
  );

  const handleSelectAiVersion = useCallback(
    async (ver: AiHistoryVersion) => {
      setActiveInteractionId(ver.interactionId);
      await applyNewImageBlob(ver.blob, `${ver.label}.png`, { isAiOutput: true });
      showToast(`Đã chuyển về phiên bản: ${ver.label}`);
    },
    [applyNewImageBlob, showToast]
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
    setCanvasTool('pan');
    const resetState: EditorState = {
      mode: state.mode,
      idPhoto: state.mode === 'id-photo' ? { ...DEFAULT_ID_PHOTO_STATE } : state.idPhoto,
      quickEdit: state.mode === 'quick-edit' ? { ...DEFAULT_QUICK_EDIT_STATE } : state.quickEdit,
      blemishSpots: [],
      maskStrokes: [],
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
    const customAttireImg = state.idPhoto.customAttireId
      ? customAttireImgsRef.current.get(state.idPhoto.customAttireId) ?? null
      : null;
    return renderIdPhotoCanvas(
      img,
      state.idPhoto,
      segCacheRef.current,
      spec.pxWidth300,
      spec.pxHeight300,
      state.blemishSpots,
      state.maskStrokes,
      customAttireImg
    );
  }, [state.idPhoto, state.blemishSpots, state.maskStrokes]);

  const renderFullResActiveCanvas = useCallback((): HTMLCanvasElement | null => {
    const img = fullImageRef.current;
    if (!img) return null;
    if (state.mode === 'id-photo') {
      return renderFullResIdPhoto();
    }
    if (state.mode === 'quick-edit') {
      return renderQuickEditCanvas(
        img,
        state.quickEdit,
        segCacheRef.current,
        true,
        state.blemishSpots,
        state.maskStrokes
      );
    }
    // Gemini AI mode: export current crisp AI/active image with any Vision auto-retouch applied at full resolution
    return renderQuickEditCanvas(
      img,
      state.quickEdit,
      segCacheRef.current,
      false,
      state.blemishSpots,
      state.maskStrokes
    );
  }, [state.mode, state.quickEdit, state.blemishSpots, state.maskStrokes, renderFullResIdPhoto]);

  const handleLoadSample = useCallback(async () => {
    const blob = await createSamplePortraitBlob();
    await applyNewImageBlob(blob, 'anh-chan-dung-mau.jpg');
  }, [applyNewImageBlob]);

  const hasImage = Boolean(fullImageRef.current && imageDims);
  const hasGeminiKey = Boolean(geminiSettings.apiKey.trim());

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
        hasGeminiKey={hasGeminiKey}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onReset={handleReset}
        onUploadClick={() => fileInputRef.current?.click()}
        onWebcamClick={() => setShowWebcamModal(true)}
        onOpenGeminiKey={() => setShowGeminiKeyModal(true)}
        onExportClick={() => setShowExportModal(true)}
        onPrintSheetClick={() => setShowPrintModal(true)}
      />

      {/* 3-Region Studio Layout */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-y-auto lg:overflow-hidden">
        {/* Left: Mode Tabs & Quick Sources */}
        <LeftSidebar
          mode={state.mode}
          hasGeminiKey={hasGeminiKey}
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
          canvasTool={canvasTool}
          brushSize={brushSize}
          isProcessingAI={isSegmenting || isRunningGemini}
          aiStatusMessage={aiStatusMsg}
          onUploadFile={(file) => applyNewImageBlob(file, file.name)}
          onUploadClick={() => fileInputRef.current?.click()}
          onWebcamClick={() => setShowWebcamModal(true)}
          onLoadSampleClick={handleLoadSample}
          onPanIdPhoto={(panX, panY) => updateIdPhoto({ panX, panY }, false)}
          onToggleGuide={() => updateIdPhoto({ showGuide: !state.idPhoto.showGuide }, false)}
          onAutoCenterFace={handleAutoCenterFace}
          onUpdateCropRect={(cropRect) => updateQuickEdit({ cropRect }, false)}
          onCanvasToolChange={setCanvasTool}
          onTapBlemish={handleTapBlemish}
          onMaskStrokeStart={handleMaskStrokeStart}
          onMaskStrokeMove={handleMaskStrokeMove}
          onMaskStrokeEnd={handleMaskStrokeEnd}
        />

        {/* Right: Mode-Specific Friendly Controls */}
        {state.mode === 'id-photo' ? (
          <IdPhotoPanel
            hasImage={hasImage}
            state={state.idPhoto}
            isSegmenting={isSegmenting}
            segEngine={segEngine}
            canvasTool={canvasTool}
            brushSize={brushSize}
            blemishCount={state.blemishSpots.length}
            maskStrokeCount={state.maskStrokes.length}
            customAttires={customAttires}
            onUploadCustomAttire={handleUploadCustomAttire}
            onDeleteCustomAttire={handleDeleteCustomAttire}
            onCanvasToolChange={setCanvasTool}
            onBrushSizeChange={setBrushSize}
            onClearBlemishes={() => {
              setState((prev) => {
                const next = { ...prev, blemishSpots: [] };
                pushHistory(next);
                return next;
              });
            }}
            onClearMaskStrokes={() => {
              setState((prev) => {
                const next = { ...prev, maskStrokes: [] };
                pushHistory(next);
                return next;
              });
            }}
            onUpdate={updateIdPhoto}
            onTriggerBgRemove={handleTriggerBgRemove}
            onAutoCenterFace={handleAutoCenterFace}
            onOpenPrintSheet={() => setShowPrintModal(true)}
            onOpenGeminiTab={() => handleModeChange('gemini-ai')}
          />
        ) : state.mode === 'quick-edit' ? (
          <QuickEditPanel
            hasImage={hasImage}
            state={state.quickEdit}
            isSegmenting={isSegmenting}
            canvasTool={canvasTool}
            brushSize={brushSize}
            blemishCount={state.blemishSpots.length}
            onCanvasToolChange={setCanvasTool}
            onBrushSizeChange={setBrushSize}
            onClearBlemishes={() => {
              setState((prev) => {
                const next = { ...prev, blemishSpots: [] };
                pushHistory(next);
                return next;
              });
            }}
            onUpdate={updateQuickEdit}
            onAutoEnhance={handleAutoEnhance}
            onToggleBgBlur={handleToggleBgBlur}
            onSelectCropAspect={handleSelectCropAspect}
          />
        ) : (
          <GeminiStudioPanel
            hasImage={hasImage}
            settings={geminiSettings}
            isRunningAI={isRunningGemini}
            aiError={geminiError}
            visionAdvice={visionAdvice}
            aiHistory={aiHistory}
            activeInteractionId={activeInteractionId}
            onOpenKeyModal={() => setShowGeminiKeyModal(true)}
            onCopyPhotoForGeminiWeb={handleCopyPhotoForGeminiWeb}
            onLaunchGeminiProBridge={handleLaunchGeminiProBridge}
            onRunFreeVisionRetouch={handleRunFreeVisionRetouch}
            onRunPreset={handleRunGeminiPreset}
            onRunCustomPrompt={handleRunGeminiCustom}
            onSelectHistoryVersion={handleSelectAiVersion}
            onSendToIdPhotoMode={() => handleModeChange('id-photo')}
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

      {/* Gemini API Key Settings Modal */}
      <GeminiKeyModal
        isOpen={showGeminiKeyModal}
        onClose={() => setShowGeminiKeyModal(false)}
        settings={geminiSettings}
        onSave={handleSaveGeminiSettings}
      />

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
