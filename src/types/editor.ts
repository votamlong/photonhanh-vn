export type EditorMode = 'id-photo' | 'quick-edit';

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
  bgColor: string;
  hairSmooth: number;
  skinPreset: SkinPreset;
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
  brightness: number;
  contrast: number;
  saturation: number;
  warmth: number;
  skinSmooth: number;
  sharpen: number;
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
}

export const DEFAULT_ID_PHOTO_STATE: IdPhotoState = {
  sizeId: '3x4',
  bgRemoved: false,
  bgColor: '#0066CC',
  hairSmooth: 45,
  skinPreset: 'original',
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
  brightness: 0,
  contrast: 0,
  saturation: 0,
  warmth: 0,
  skinSmooth: 0,
  sharpen: 0,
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
};

export interface SegmentationResult {
  /** Alpha matte values 0..255 in dimensions width x height */
  mask: Uint8ClampedArray;
  width: number;
  height: number;
  /** Bounding box of detected person (normalized 0..1) */
  personBox: { x: number; y: number; w: number; h: number } | null;
  engine: 'mediapipe-ai' | 'smart-fallback';
}

export type ExportFormat = 'jpg' | 'png' | 'pdf';
export type SizeLimitPreset = 'none' | '2mb' | '500kb';
