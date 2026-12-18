export type EditorMode = 'id-photo' | 'quick-edit' | 'gemini-ai';

export type IdSizePreset = '2x3' | '3x4' | '4x6' | '3.5x4.5';

export interface IdSizeSpec {
  id: IdSizePreset;
  label: string;
  subtitle: string;
  widthMm: number;
  heightMm: number;
  /** Exact 300 DPI pixel width */
  pxWidth300: number;
  /** Exact 300 DPI pixel height */
  pxHeight300: number;
}

export const ID_SIZE_SPECS: Record<IdSizePreset, IdSizeSpec> = {
  '2x3': {
    id: '2x3',
    label: '2×3 cm',
    subtitle: 'Thẻ học sinh, hồ sơ nhỏ',
    widthMm: 20,
    heightMm: 30,
    pxWidth300: Math.round((20 / 25.4) * 300), // 236
    pxHeight300: Math.round((30 / 25.4) * 300), // 354
  },
  '3x4': {
    id: '3x4',
    label: '3×4 cm',
    subtitle: 'Phổ biến nhất VN (Hồ sơ, GPLX)',
    widthMm: 30,
    heightMm: 40,
    pxWidth300: Math.round((30 / 25.4) * 300), // 354
    pxHeight300: Math.round((40 / 25.4) * 300), // 472
  },
  '4x6': {
    id: '4x6',
    label: '4×6 cm',
    subtitle: 'Xin việc, hộ chiếu VN, bằng cấp',
    widthMm: 40,
    heightMm: 60,
    pxWidth300: Math.round((40 / 25.4) * 300), // 472
    pxHeight300: Math.round((60 / 25.4) * 300), // 709
  },
  '3.5x4.5': {
    id: '3.5x4.5',
    label: '3.5×4.5 cm',
    subtitle: 'Hộ chiếu / Visa quốc tế',
    widthMm: 35,
    heightMm: 45,
    pxWidth300: Math.round((35 / 25.4) * 300), // 413
    pxHeight300: Math.round((45 / 25.4) * 300), // 531
  },
};

export interface BgColorPreset {
  id: string;
  label: string;
  hex: string;
  border?: string;
}

export const ID_BG_COLORS: BgColorPreset[] = [
  { id: 'blue-std', label: 'Xanh chuẩn', hex: '#0066CC' },
  { id: 'blue-bright', label: 'Xanh tươi', hex: '#3B82F6' },
  { id: 'white', label: 'Trắng', hex: '#FFFFFF', border: '#CBD5E1' },
  { id: 'red', label: 'Đỏ', hex: '#DC2626' },
  { id: 'gray', label: 'Xám nhạt', hex: '#E5E7EB', border: '#CBD5E1' },
];

export type SkinPreset = 'original' | 'light' | 'natural';

export type BgEngineQuality = 'studio-hd' | 'fast';

export interface CustomAttireTemplate {
  id: string;
  name: string;
  blob: Blob;
  previewUrl: string;
}

export type AttireId =
  | 'none'
  | 'shirt-male'
  | 'vest-male'
  | 'vest-female'
  | 'shirt-female'
  | 'aodai-female';

export interface AttireSpec {
  id: AttireId;
  label: string;
  subtitle: string;
}

export const STUDIO_ATTIRES: AttireSpec[] = [
  { id: 'none', label: 'Giữ áo gốc', subtitle: 'Không ghép' },
  { id: 'shirt-male', label: 'Sơ mi Nam', subtitle: 'Trắng cổ bẻ' },
  { id: 'vest-male', label: 'Vest Nam', subtitle: 'Vest đen + Cà vạt' },
  { id: 'vest-female', label: 'Vest Nữ', subtitle: 'Thanh lịch' },
  { id: 'shirt-female', label: 'Sơ mi Nữ', subtitle: 'Trắng công sở' },
  { id: 'aodai-female', label: 'Áo dài trắng', subtitle: 'Học sinh / SV' },
];

export type CanvasToolMode = 'pan' | 'blemish' | 'mask-keep' | 'mask-erase';

export interface BlemishSpot {
  /** Normalized 0..1 on rendered ID / source frame */
  x: number;
  y: number;
  /** Normalized radius relative to min(width, height) */
  r: number;
}

export interface MaskBrushStroke {
  mode: 'keep' | 'erase';
  /** Normalized radius relative to min(width, height) */
  radius: number;
  /** Points in normalized 0..1 coordinates of the segmentation mask */
  points: Array<{ x: number; y: number }>;
}

export type PaperSizeId = '10x15' | 'A5' | 'A4';

export interface PaperSizeSpec {
  id: PaperSizeId;
  label: string;
  subtitle: string;
  widthMm: number;
  heightMm: number;
}

export const PAPER_SIZES: Record<PaperSizeId, PaperSizeSpec> = {
  '10x15': {
    id: '10x15',
    label: '10×15 cm (4R)',
    subtitle: 'Khổ giấy in ảnh tiệm phổ biến',
    widthMm: 150,
    heightMm: 100,
  },
  A5: {
    id: 'A5',
    label: 'Khổ A5',
    subtitle: '14.8 × 21 cm',
    widthMm: 148,
    heightMm: 210,
  },
  A4: {
    id: 'A4',
    label: 'Khổ A4',
    subtitle: '21 × 29.7 cm (In văn phòng)',
    widthMm: 210,
    heightMm: 297,
  },
};

export type QuickFilterId =
  | 'none'
  | 'bright-clear'
  | 'vibrant'
  | 'soft-portrait'
  | 'sharp-doc'
  | 'light-vintage'
  | 'bw';

export interface QuickFilterSpec {
  id: QuickFilterId;
  label: string;
  desc: string;
  swatch: string;
}

export const QUICK_FILTERS: QuickFilterSpec[] = [
  { id: 'none', label: 'Ảnh gốc', desc: 'Không áp bộ lọc', swatch: 'linear-gradient(135deg,#e2e8f0,#cbd5e1)' },
  { id: 'bright-clear', label: 'Sáng trong trẻo', desc: 'Tươi sáng, sạch màu', swatch: 'linear-gradient(135deg,#e0f2fe,#ffffff)' },
  { id: 'vibrant', label: 'Tươi tắn', desc: 'Màu sắc rực rỡ hơn', swatch: 'linear-gradient(135deg,#fde68a,#f97316)' },
  { id: 'soft-portrait', label: 'Chân dung dịu', desc: 'Tông da hồng nhẹ nhàng', swatch: 'linear-gradient(135deg,#fce7f3,#fed7aa)' },
  { id: 'sharp-doc', label: 'Tài liệu sắc nét', desc: 'Chữ rõ, nền sáng sạch', swatch: 'linear-gradient(135deg,#f8fafc,#334155)' },
  { id: 'light-vintage', label: 'Cổ điển nhẹ', desc: 'Ấm áp hoài niệm', swatch: 'linear-gradient(135deg,#fef3c7,#d97706)' },
  { id: 'bw', label: 'Đen trắng', desc: 'Tương phản hài hòa', swatch: 'linear-gradient(135deg,#f1f5f9,#0f172a)' },
];

export type QuickFixId = 'none' | 'backlight' | 'sharpen' | 'reduce-glare' | 'doc-bw';

export type CropAspectId = 'free' | '1:1' | '4:3' | '16:9' | '3:4';

export interface NormalizedCropRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface WatermarkConfig {
  enabled: boolean;
  text: string;
  position: 'bottom-right' | 'bottom-left' | 'center' | 'tile';
  opacity: number;
  size: number;
  color: '#FFFFFF' | '#0F172A' | '#2563EB';
}

export interface IdPhotoState {
  sizeId: IdSizePreset;
  bgRemoved: boolean;
  bgQuality: BgEngineQuality;
  bgColor: string;
  hairSmooth: number;
  skinPreset: SkinPreset;
  /** Pro studio portrait controls (Photoshop Lab-Print grade) */
  removeYellowCast: boolean;
  whitenShirt: boolean;
  shadowRecover: number;
  highlightRecover: number;
  studioLight: number;
  whitenTeethEyes: number;
  blushWarmth: number;
  /** Instant studio attire overlay or real uploaded PNG attire */
  attireId: AttireId;
  customAttireId: string | null;
  attireX: number;
  attireY: number;
  attireScale: number;
  attireTilt: number;
  attireBrightness: number;
  hideOldClothes: boolean;
  /** Orientation & framing */
  rotation90: number;
  fineRotation: number;
  flipH: boolean;
  panX: number;
  panY: number;
  zoom: number;
  showGuide: boolean;
}

export interface QuickEditState {
  autoEnhanced: boolean;
  fixPreset: QuickFixId;
  removeYellowCast: boolean;
  brightness: number;
  contrast: number;
  saturation: number;
  warmth: number;
  skinSmooth: number;
  sharpen: number;
  whiteBorder: boolean;
  filter: QuickFilterId;
  bgBlurEnabled: boolean;
  bgBlurAmount: number;
  rotation90: number;
  flipH: boolean;
  flipV: boolean;
  cropMode: boolean;
  cropAspect: CropAspectId;
  cropRect: NormalizedCropRect;
  watermark: WatermarkConfig;
}

export interface EditorState {
  mode: EditorMode;
  idPhoto: IdPhotoState;
  quickEdit: QuickEditState;
  blemishSpots: BlemishSpot[];
  maskStrokes: MaskBrushStroke[];
}

export const DEFAULT_ID_PHOTO_STATE: IdPhotoState = {
  sizeId: '3x4',
  bgRemoved: false,
  bgQuality: 'studio-hd',
  bgColor: '#0066CC',
  hairSmooth: 38,
  skinPreset: 'original',
  removeYellowCast: false,
  whitenShirt: false,
  shadowRecover: 0,
  highlightRecover: 0,
  studioLight: 0,
  whitenTeethEyes: 0,
  blushWarmth: 0,
  attireId: 'none',
  customAttireId: null,
  attireX: 0,
  attireY: 0,
  attireScale: 1,
  attireTilt: 0,
  attireBrightness: 0,
  hideOldClothes: true,
  rotation90: 0,
  fineRotation: 0,
  flipH: false,
  panX: 0,
  panY: 0,
  zoom: 1,
  showGuide: true,
};

export const DEFAULT_QUICK_EDIT_STATE: QuickEditState = {
  autoEnhanced: false,
  fixPreset: 'none',
  removeYellowCast: false,
  brightness: 0,
  contrast: 0,
  saturation: 0,
  warmth: 0,
  skinSmooth: 0,
  sharpen: 0,
  whiteBorder: false,
  filter: 'none',
  bgBlurEnabled: false,
  bgBlurAmount: 55,
  rotation90: 0,
  flipH: false,
  flipV: false,
  cropMode: false,
  cropAspect: 'free',
  cropRect: { x: 0, y: 0, w: 1, h: 1 },
  watermark: {
    enabled: false,
    text: 'PhotoNhanh VN',
    position: 'bottom-right',
    opacity: 0.7,
    size: 28,
    color: '#FFFFFF',
  },
};

export const DEFAULT_EDITOR_STATE: EditorState = {
  mode: 'id-photo',
  idPhoto: DEFAULT_ID_PHOTO_STATE,
  quickEdit: DEFAULT_QUICK_EDIT_STATE,
  blemishSpots: [],
  maskStrokes: [],
};

export interface SegmentationResult {
  /** Alpha matte values 0..255 in dimensions width x height */
  mask: Uint8ClampedArray;
  width: number;
  height: number;
  /** Bounding box of detected person (normalized 0..1) */
  personBox: { x: number; y: number; w: number; h: number } | null;
  engine: 'imgly-hd' | 'mediapipe-ai' | 'smart-fallback';
}

export type ExportFormat = 'jpg' | 'png' | 'pdf';
export type SizeLimitPreset = 'none' | '2mb' | '500kb';

export type GeminiImageModelId =
  | 'gemini-nano-banana-2.1'
  | 'gemini-3.1-flash-image'
  | 'gemini-3.1-flash-lite-image'
  | 'gemini-nano-banana-3'
  | 'gemini-3-pro-image';

export interface GeminiModelOption {
  id: GeminiImageModelId;
  label: string;
  badge: string;
  desc: string;
  supportsUpscaleTask?: boolean;
}

export const GEMINI_IMAGE_MODELS: GeminiModelOption[] = [
  {
    id: 'gemini-nano-banana-2.1',
    label: 'Nano Banana 2.1 (Khuyên dùng)',
    badge: 'Cân bằng',
    desc: 'Chỉnh ảnh chân dung, thay áo, phục chế cực tự nhiên & thật',
  },
  {
    id: 'gemini-3.1-flash-image',
    label: 'Gemini 3.1 Flash Image',
    badge: 'Ổn định',
    desc: 'Tạo & sửa ảnh tốc độ nhanh, chất lượng ảnh người thật tốt',
  },
  {
    id: 'gemini-3.1-flash-lite-image',
    label: 'Nano Banana 2 Lite',
    badge: 'Tiết kiệm',
    desc: 'Tốc độ nhanh nhất, chi phí thấp nhất mỗi ảnh',
  },
  {
    id: 'gemini-nano-banana-3',
    label: 'Nano Banana 3 (Cao cấp)',
    badge: 'Pro 2K/4K',
    desc: 'Độ nét cao nhất, hỗ trợ Upscale 2K/4K trực tiếp (cần Billing)',
    supportsUpscaleTask: true,
  },
  {
    id: 'gemini-3-pro-image',
    label: 'Nano Banana Pro',
    badge: 'Studio',
    desc: 'Xử lý ánh sáng, phục chế ảnh cũ & chi tiết khó chuyên sâu',
  },
];

export interface GeminiSettings {
  apiKey: string;
  model: GeminiImageModelId;
}

export interface AiHistoryVersion {
  id: string;
  label: string;
  blob: Blob;
  previewUrl: string;
  interactionId?: string;
  model: string;
  createdAt: number;
}
