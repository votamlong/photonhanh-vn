import { GoogleGenAI } from '@google/genai';
import type { GeminiImageModelId, GeminiSettings } from '../types/editor';

const GEMINI_SETTINGS_KEY = 'photonhanh_vn_gemini_settings_v1';

export const DEFAULT_GEMINI_SETTINGS: GeminiSettings = {
  apiKey: '',
  model: 'gemini-nano-banana-2.1',
};

export function loadGeminiSettings(): GeminiSettings {
  try {
    const raw = localStorage.getItem(GEMINI_SETTINGS_KEY);
    if (!raw) return DEFAULT_GEMINI_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<GeminiSettings>;
    return {
      apiKey: typeof parsed.apiKey === 'string' ? parsed.apiKey.trim() : '',
      model: parsed.model ?? 'gemini-nano-banana-2.1',
    };
  } catch {
    return DEFAULT_GEMINI_SETTINGS;
  }
}

export function saveGeminiSettings(settings: GeminiSettings): void {
  try {
    localStorage.setItem(
      GEMINI_SETTINGS_KEY,
      JSON.stringify({
        apiKey: settings.apiKey.trim(),
        model: settings.model,
      })
    );
  } catch {
    // ignore storage errors
  }
}

export interface GeminiStudioPreset {
  id: string;
  category: 'id-outfit' | 'studio-pro';
  label: string;
  subtitle: string;
  prompt: string;
  isUpscaleTask?: boolean;
}

/**
 * Strict master-retoucher realism instruction for REAL human photographs.
 * Prevents plastic skin, AI beauty-filter distortion, face drift, or pasted-on clothing.
 */
const REAL_HUMAN_STUDIO_LOCK = [
  'STRICT PHOTO-STUDIO REALISM RULES FOR REAL HUMAN PHOTOGRAPHS:',
  '1. IDENTITY LOCK (100%): Preserve the exact real person — exact bone structure, eyes, eyelids, eyebrows, nose, lips, ears, jawline, hairline, distinctive facial features, and real age. Do NOT beautify-morph, slim the face, enlarge eyes, or alter who the person is.',
  '2. REAL SKIN TEXTURE: Keep natural fine skin pores, subtle natural creases, realistic skin undertone, and natural lip/eye moisture. NEVER produce smooth plastic/waxy/airbrushed AI skin or overly bleached teeth.',
  '3. OPTICAL AUTHENTICITY: Render with realistic 85mm DSLR studio photography physics — physically accurate light direction, soft contact shadows around the neck/collar/ears, realistic fabric weave and subtle natural wrinkles, and fine translucent hair strands with zero cutout sticker halo.',
].join(' ');

export const GEMINI_STUDIO_PRESETS: GeminiStudioPreset[] = [
  // Category 1: Ảnh thẻ & Phòng thay đồ Studio AI
  {
    id: 'ai-id-studio-blue',
    category: 'id-outfit',
    label: 'Ảnh thẻ Studio nền xanh',
    subtitle: 'Tách tóc từng sợi, ánh sáng thật chuẩn tiệm',
    prompt: `${REAL_HUMAN_STUDIO_LOCK} Convert this real portrait into an authentic Vietnamese studio ID photograph against a clean, smooth studio royal blue backdrop (#0066CC) with subtle natural softbox falloff. Keep every fine hair strand crisp against the blue background with zero old-background fringe. Gently clean only temporary minor skin blemishes and reduce greasy shine while preserving real natural pores. Even out lighting across the face and keep shoulders balanced.`,
  },
  {
    id: 'ai-id-studio-white',
    category: 'id-outfit',
    label: 'Ảnh hộ chiếu / Visa nền trắng',
    subtitle: 'Nền trắng thật, bóng mềm chuẩn quốc tế',
    prompt: `${REAL_HUMAN_STUDIO_LOCK} Convert this real portrait into an official international passport and visa studio photograph against a clean, even pure white backdrop (#FFFFFF) with balanced shadow-free studio lighting. Preserve fine natural hair strands, remove harsh glare or minor blemishes gently while keeping authentic skin texture, neutral natural expression, and clear unobstructed eyes.`,
  },
  {
    id: 'ai-outfit-vest-male',
    category: 'id-outfit',
    label: 'Thay áo Vest đen + Cà vạt (Nam)',
    subtitle: 'Vải thật, khớp cổ & ánh sáng như chụp tại tiệm',
    prompt: `${REAL_HUMAN_STUDIO_LOCK} Replace only the person's clothing below the neck with a realistic, tailored dark charcoal-black wool suit jacket, crisp white cotton dress shirt, and neatly knotted dark navy silk necktie. Match the real neck skin tone, collar contact shadow, shoulder width, fabric texture, subtle natural folds, and ambient light direction seamlessly so it looks 100% photographed in person, never pasted on.`,
  },
  {
    id: 'ai-outfit-shirt',
    category: 'id-outfit',
    label: 'Thay áo Sơ mi trắng công sở',
    subtitle: 'Chất vải cotton thật, cổ áo tự nhiên (Nam/Nữ)',
    prompt: `${REAL_HUMAN_STUDIO_LOCK} Replace only the person's clothing below the neck with a realistic, neatly pressed white cotton collared dress shirt suitable for an official ID photo or job resume. Match the person's real neck, collarbone shadows, shoulder proportions, natural shirt creases, and existing lighting direction seamlessly.`,
  },
  {
    id: 'ai-outfit-vest-female',
    category: 'id-outfit',
    label: 'Thay áo Vest công sở (Nữ)',
    subtitle: 'Blazer đen + sơ mi trắng thanh lịch như thật',
    prompt: `${REAL_HUMAN_STUDIO_LOCK} Replace only the person's clothing below the neck with a realistic, well-fitted dark charcoal/black tailored women's blazer over a clean white cotton blouse. Match the person's real neck skin, soft collar shadow, natural shoulder drape, fabric weave, and existing lighting seamlessly.`,
  },
  {
    id: 'ai-outfit-aodai',
    category: 'id-outfit',
    label: 'Thay Áo dài trắng Việt Nam',
    subtitle: 'Lụa trắng mềm mại, cổ áo thật chuẩn học sinh/SV',
    prompt: `${REAL_HUMAN_STUDIO_LOCK} Replace only the person's clothing below the neck with an authentic traditional white Vietnamese silk Áo Dài with a well-fitted mandarin collar and subtle natural silk drape. Seamlessly match neck contact shadows, shoulder line, soft sheen, and natural lighting of the original photo.`,
  },

  // Category 2: Chuyên gia Phục chế & Xử lý lỗi khó
  {
    id: 'ai-restore-old',
    category: 'studio-pro',
    label: 'Phục chế ảnh cũ / Mờ / Rách',
    subtitle: 'Vá vết xước, khử nhiễu, giữ đúng thần thái thật',
    prompt: `${REAL_HUMAN_STUDIO_LOCK} Professionally restore this old, blurry, faded, noisy, or physically scratched photograph to sharp, authentic photographic clarity. Repair creases, stains, tears, and blur; recover natural detail in eyes, hair, and clothing while staying 100% faithful to the real person's face and authentic photographic grain — never make it look synthetic or AI-generated.`,
  },
  {
    id: 'ai-colorize-bw',
    category: 'studio-pro',
    label: 'Tô màu ảnh đen trắng xưa',
    subtitle: 'Tông màu da & trang phục đời thực, không lòe loẹt',
    prompt: `${REAL_HUMAN_STUDIO_LOCK} Professionally restore and naturally colorize this black-and-white or sepia photograph using understated, true-to-life real-world colors: realistic Vietnamese/human skin undertones with natural variation, natural hair and eye color, historically believable fabric colors, and balanced film-like contrast without oversaturation.`,
  },
  {
    id: 'ai-upscale-hd',
    category: 'studio-pro',
    label: 'Tăng nét siêu phân giải HD/4K',
    subtitle: 'Cứu ảnh vỡ hạt Zalo/Facebook, nét tự nhiên',
    isUpscaleTask: true,
    prompt: `${REAL_HUMAN_STUDIO_LOCK} Perform natural photographic super-resolution enhancement on this real photo. Clean up JPEG compression blocks, blur, and low-light noise while reconstructing crisp, lifelike micro-detail in eyes, eyelashes, fine hair, skin pores, and clothing weave without artificial sharpening halos.`,
  },
  {
    id: 'ai-remove-glare-glasses',
    category: 'studio-pro',
    label: 'Xóa bóng kính cận & Chói flash',
    subtitle: 'Sạch phản quang tròng kính, lộ rõ đôi mắt thật',
    prompt: `${REAL_HUMAN_STUDIO_LOCK} Cleanly remove white light reflections, window glare, and flash hotspots from eyeglass lenses and oily skin glare on the forehead/nose so the person's real eyes and eyelids are clearly and naturally visible behind the lenses. Keep the exact eyeglass frame, subtle realistic lens presence, and authentic expression unchanged.`,
  },
  {
    id: 'ai-remove-clutter',
    category: 'studio-pro',
    label: 'Dọn người & Vật thừa hậu cảnh',
    subtitle: 'Xóa sạch nền rối sau lưng, giữ nguyên ánh sáng thật',
    prompt: `${REAL_HUMAN_STUDIO_LOCK} Keep the main subject in the foreground 100% untouched. Seamlessly remove distracting bystanders, messy background clutter, poles, wires, or stray objects, reconstructing a coherent, natural-looking background that matches the exact depth of field, focus blur, grain, and ambient lighting of the original photo.`,
  },
  {
    id: 'ai-studio-relight',
    category: 'studio-pro',
    label: 'Đánh đèn Studio tự nhiên',
    subtitle: 'Sáng mặt đều, giảm quầng mắt, giữ nét da thật',
    prompt: `${REAL_HUMAN_STUDIO_LOCK} Gently relight this real portrait as if photographed with a soft professional studio key light and subtle fill card: remove harsh uneven shadows and dark under-eye cast, add natural pinpoint eye catchlights, balance skin color temperature cleanly, and retain authentic natural skin texture and pores.`,
  },
  {
    id: 'ai-tidy-hair-smile',
    category: 'studio-pro',
    label: 'Chỉnh tóc gọn & Tươi tắn nhẹ',
    subtitle: 'Gọn tóc bay rối, mắt sáng tự nhiên không giả',
    prompt: `${REAL_HUMAN_STUDIO_LOCK} Subtly tidy messy stray flyaway hairs around the head and forehead, soften tired under-eye shadows slightly, and make the gaze clear and naturally refreshed without changing the person's real expression, mouth shape, or facial identity.`,
  },
];

const SUPPORTED_ASPECT_RATIOS: Array<{ label: string; ratio: number }> = [
  { label: '1:1', ratio: 1 },
  { label: '2:3', ratio: 2 / 3 },
  { label: '3:2', ratio: 3 / 2 },
  { label: '3:4', ratio: 3 / 4 },
  { label: '4:3', ratio: 4 / 3 },
  { label: '4:5', ratio: 4 / 5 },
  { label: '5:4', ratio: 5 / 4 },
  { label: '9:16', ratio: 9 / 16 },
  { label: '16:9', ratio: 16 / 9 },
];

function getClosestAspectRatio(width: number, height: number): string {
  const actual = width / Math.max(1, height);
  let best = SUPPORTED_ASPECT_RATIOS[0];
  let bestDiff = Math.abs(actual - best.ratio);
  for (const item of SUPPORTED_ASPECT_RATIOS) {
    const diff = Math.abs(actual - item.ratio);
    if (diff < bestDiff) {
      bestDiff = diff;
      best = item;
    }
  }
  return best.label;
}

function canvasToBase64Jpeg(
  canvas: HTMLCanvasElement,
  maxDim = 1600
): { base64: string; mimeType: 'image/jpeg'; aspectRatio: string } {
  const scale = Math.min(1, maxDim / Math.max(canvas.width, canvas.height));
  const w = Math.max(1, Math.round(canvas.width * scale));
  const h = Math.max(1, Math.round(canvas.height * scale));
  const work = document.createElement('canvas');
  work.width = w;
  work.height = h;
  const ctx = work.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(canvas, 0, 0, w, h);
  const dataUrl = work.toDataURL('image/jpeg', 0.93);
  const base64 = dataUrl.split(',')[1] ?? '';
  return { base64, mimeType: 'image/jpeg', aspectRatio: getClosestAspectRatio(w, h) };
}

function base64ToBlob(base64: string, mimeType: string): Blob {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType });
}

function extractImageFromInteraction(interaction: unknown): { data: string; mimeType: string } | null {
  const obj = interaction as {
    output_image?: { data?: string; mime_type?: string } | null;
    steps?: Array<{
      type?: string;
      content?: Array<{ type?: string; data?: string; mime_type?: string }>;
    }>;
    outputs?: Array<{ type?: string; data?: string; mime_type?: string }>;
  };

  if (obj?.output_image?.data) {
    return {
      data: obj.output_image.data,
      mimeType: obj.output_image.mime_type || 'image/png',
    };
  }

  if (Array.isArray(obj?.steps)) {
    for (let i = obj.steps.length - 1; i >= 0; i--) {
      const step = obj.steps[i];
      if (Array.isArray(step?.content)) {
        for (const item of step.content) {
          if (item.type === 'image' && item.data) {
            return { data: item.data, mimeType: item.mime_type || 'image/png' };
          }
        }
      }
    }
  }

  if (Array.isArray(obj?.outputs)) {
    for (let i = obj.outputs.length - 1; i >= 0; i--) {
      const item = obj.outputs[i];
      if (item.type === 'image' && item.data) {
        return { data: item.data, mimeType: item.mime_type || 'image/png' };
      }
    }
  }

  return null;
}

function formatGeminiErrorVi(err: unknown, model: string): string {
  const raw = err instanceof Error ? err.message : String(err);
  const lower = raw.toLowerCase();

  if (lower.includes('api key') || lower.includes('401') || lower.includes('403') || lower.includes('unauthenticated')) {
    return 'API Key Gemini không hợp lệ hoặc chưa bật quyền. Vui lòng kiểm tra lại Key tại Google AI Studio.';
  }
  if (
    lower.includes('limit: 0') ||
    lower.includes('free_tier') ||
    (lower.includes('429') && lower.includes('quota')) ||
    lower.includes('resource_exhausted')
  ) {
    return `Model tạo/sửa ảnh "${model}" hiện yêu cầu API Key đã bật thanh toán (Billing / Pay-as-you-go trên Google AI Studio) hoặc Key miễn phí đã hết hạn mức (429). Mẹo: Bạn vẫn dùng được ngay nút "AI Chuyên Gia Cân Chỉnh Ảnh (Hỗ trợ Key Miễn Phí)" ở ngay mục 1 phía trên mà không cần bật Billing!`;
  }
  if (lower.includes('429') || lower.includes('rate limit')) {
    return `Đang gửi yêu cầu quá nhanh tới model "${model}" (429). Vui lòng đợi 30–60 giây rồi bấm lại.`;
  }
  if (lower.includes('paid') || lower.includes('billing') || lower.includes('not found') || lower.includes('404')) {
    return `Model "${model}" yêu cầu gói trả phí (Billing) hoặc chưa mở trên tài khoản này. Hãy thử đổi sang "Nano Banana 2.1" hoặc dùng nút "AI Chuyên Gia Cân Chỉnh Ảnh (Key Miễn Phí)".`;
  }
  if (lower.includes('safety') || lower.includes('prohibited') || lower.includes('blocked')) {
    return 'Gemini từ chối xử lý yêu cầu này theo chính sách an toàn nội dung. Hãy thử câu lệnh khác nhẹ nhàng hơn.';
  }
  return `Lỗi kết nối Gemini AI (${model}): ${raw.slice(0, 220)}`;
}

export interface GeminiVisionRetouchPlan {
  adviceVi: string;
  brightness: number; // -30..30
  contrast: number; // -20..30
  saturation: number; // -25..25
  warmth: number; // -25..25
  skinSmooth: number; // 0..60
  sharpen: number; // 0..45
  removeYellowCast: boolean;
  studioLight: number; // 0..70
  whitenTeethEyes: number; // 0..55
  blushWarmth: number; // 0..40
  fineRotation: number; // -10..10
  fixPreset: 'none' | 'backlight' | 'sharpen' | 'reduce-glare';
}

/**
 * Uses Gemini Vision (gemini-3.5-flash-lite / gemini-4-hydrogen — WORKS ON FREE TIER API KEYS!)
 * to inspect a REAL human photograph like a master Vietnamese studio retoucher and compute
 * calibrated, ultra-natural retouching parameters applied cleanly on the original photo in Canvas.
 */
export async function runGeminiVisionStudioAnalyze(params: {
  apiKey: string;
  sourceCanvas: HTMLCanvasElement;
}): Promise<GeminiVisionRetouchPlan> {
  const key = params.apiKey.trim();
  if (!key) {
    throw new Error('Bạn chưa nhập Gemini API Key. Hãy bấm nút "API Key" ở góc trên để thêm.');
  }

  const ai = new GoogleGenAI({ apiKey: key });
  const { base64, mimeType } = canvasToBase64Jpeg(params.sourceCanvas, 1024);

  const prompt = `You are a master Vietnamese photo studio retoucher inspecting a REAL human photograph.
Analyze lighting, exposure, color cast (yellow indoor/fluorescent tint), face tilt angle, skin texture, glare, and sharpness.
Return ONLY valid JSON (no markdown fences) with conservative, ultra-natural adjustments that keep the person 100% authentic and real (NEVER plastic or over-processed):
{
  "adviceVi": "1-2 câu tiếng Việt ngắn gọn nhận xét ảnh hiện tại và những gì đã cân chỉnh tự nhiên",
  "brightness": integer from -20 to 24,
  "contrast": integer from -10 to 22,
  "saturation": integer from -15 to 18,
  "warmth": integer from -18 to 18,
  "skinSmooth": integer from 10 to 45,
  "sharpen": integer from 10 to 35,
  "removeYellowCast": boolean (true if photo has indoor yellow/green tint),
  "studioLight": integer from 15 to 55,
  "whitenTeethEyes": integer from 10 to 35,
  "blushWarmth": integer from 5 to 28,
  "fineRotation": number from -6 to 6 (degrees needed to level the eyes/shoulders, 0 if already straight),
  "fixPreset": one of "none", "backlight", "sharpen", "reduce-glare"
}`;

  const visionModels = ['gemini-3.5-flash-lite', 'gemini-4-hydrogen'];
  let lastErr: unknown = null;

  for (const vModel of visionModels) {
    try {
      const interaction = await ai.interactions.create({
        model: vModel,
        input: [
          { type: 'text', text: prompt },
          { type: 'image', mime_type: mimeType, data: base64 },
        ],
      });

      const rawText = (interaction.output_text ?? '').trim();
      const jsonMatch = rawText.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error('Không đọc được thông số cân chỉnh từ Gemini.');
      }
      const p = JSON.parse(jsonMatch[0]) as Partial<GeminiVisionRetouchPlan>;
      const clamp = (v: unknown, lo: number, hi: number, fallback: number) => {
        const n = typeof v === 'number' && Number.isFinite(v) ? v : fallback;
        return Math.max(lo, Math.min(hi, n));
      };

      const validFixes = ['none', 'backlight', 'sharpen', 'reduce-glare'] as const;
      const fixPreset = validFixes.includes(p.fixPreset as (typeof validFixes)[number])
        ? (p.fixPreset as GeminiVisionRetouchPlan['fixPreset'])
        : 'none';

      return {
        adviceVi:
          typeof p.adviceVi === 'string' && p.adviceVi.trim()
            ? p.adviceVi.trim()
            : 'Đã cân bằng ánh sáng studio, khử ám màu và giữ nét da tự nhiên.',
        brightness: Math.round(clamp(p.brightness, -20, 24, 6)),
        contrast: Math.round(clamp(p.contrast, -10, 22, 8)),
        saturation: Math.round(clamp(p.saturation, -15, 18, 6)),
        warmth: Math.round(clamp(p.warmth, -18, 18, 0)),
        skinSmooth: Math.round(clamp(p.skinSmooth, 0, 50, 24)),
        sharpen: Math.round(clamp(p.sharpen, 0, 40, 18)),
        removeYellowCast: Boolean(p.removeYellowCast),
        studioLight: Math.round(clamp(p.studioLight, 0, 60, 32)),
        whitenTeethEyes: Math.round(clamp(p.whitenTeethEyes, 0, 40, 20)),
        blushWarmth: Math.round(clamp(p.blushWarmth, 0, 32, 14)),
        fineRotation: Number(clamp(p.fineRotation, -8, 8, 0).toFixed(1)),
        fixPreset,
      };
    } catch (err) {
      lastErr = err;
    }
  }

  throw new Error(formatGeminiErrorVi(lastErr, 'gemini-3.5-flash-lite'));
}

/**
 * Verifies the user's Gemini API key directly from the browser using a tiny lightweight call.
 */
export async function testGeminiApiKey(apiKey: string): Promise<{ ok: boolean; message: string }> {
  const key = apiKey.trim();
  if (!key) {
    return { ok: false, message: 'Vui lòng dán Gemini API Key trước khi kiểm tra.' };
  }
  try {
    const ai = new GoogleGenAI({ apiKey: key });
    await ai.interactions.create({
      model: 'gemini-3.5-flash-lite',
      input: 'Reply with OK',
    });
    return { ok: true, message: 'Kết nối Gemini API thành công! Key hoạt động tốt.' };
  } catch (err) {
    return { ok: false, message: formatGeminiErrorVi(err, 'gemini-3.5-flash-lite') };
  }
}

export interface GeminiEditResult {
  blob: Blob;
  interactionId?: string;
  modelUsed: GeminiImageModelId;
  noteText?: string;
}

/**
 * Executes a Gemini AI image edit directly from the user's browser using their own API key.
 * Uses the modern @google/genai v1 Interactions API with `response_format` (no deprecated `response_modalities`),
 * opting into `v1beta` only for Nano Banana 3 `v1beta`-exclusive upscale fields.
 */
export async function runGeminiImageEdit(params: {
  apiKey: string;
  model: GeminiImageModelId;
  sourceCanvas: HTMLCanvasElement;
  prompt: string;
  isUpscaleTask?: boolean;
  previousInteractionId?: string;
}): Promise<GeminiEditResult> {
  const { apiKey, model, sourceCanvas, prompt, isUpscaleTask, previousInteractionId } = params;
  const key = apiKey.trim();
  if (!key) {
    throw new Error('Bạn chưa nhập Gemini API Key. Hãy bấm nút "API Key" ở góc trên để thêm.');
  }

  const useNativeUpscaleV1Beta = Boolean(
    isUpscaleTask && model === 'gemini-nano-banana-3' && !previousInteractionId
  );

  const ai = new GoogleGenAI({
    apiKey: key,
    httpOptions: {
      ...(useNativeUpscaleV1Beta ? { apiVersion: 'v1beta' } : {}),
      timeout: 240_000,
    },
  });

  const { base64, mimeType, aspectRatio } = canvasToBase64Jpeg(sourceCanvas, 1600);
  const imageSize = model === 'gemini-3.1-flash-lite-image' ? '1K' : '2K';

  try {
    let interaction;

    if (useNativeUpscaleV1Beta) {
      // Dedicated native 2K/4K upscale task for Nano Banana 3 (v1beta)
      interaction = await ai.interactions.create({
        model,
        input: [{ type: 'image', mime_type: mimeType, data: base64 }],
        generation_config: {
          image_config: { task: 'upscale' },
        } as Record<string, unknown>,
        response_format: {
          type: 'image',
          image_size: '2K',
          mime_type: 'image/png',
        } as Record<string, unknown>,
      } as Parameters<typeof ai.interactions.create>[0]);
    } else if (previousInteractionId) {
      // Multi-turn follow-up refinement on previous Gemini edit (stable v1)
      interaction = await ai.interactions.create({
        model,
        previous_interaction_id: previousInteractionId,
        input: `${REAL_HUMAN_STUDIO_LOCK} ${prompt}`,
        response_format: {
          type: 'image',
          aspect_ratio: aspectRatio,
          image_size: imageSize,
        },
      } as Parameters<typeof ai.interactions.create>[0]);
    } else {
      // Standard text + image-to-image studio edit (stable v1 — no v1beta-only response_modalities!)
      interaction = await ai.interactions.create({
        model,
        input: [
          { type: 'text', text: prompt },
          { type: 'image', mime_type: mimeType, data: base64 },
        ],
        response_format: {
          type: 'image',
          aspect_ratio: aspectRatio,
          image_size: imageSize,
        },
      } as Parameters<typeof ai.interactions.create>[0]);
    }

    const extracted = extractImageFromInteraction(interaction);
    if (!extracted) {
      const note = (interaction as { output_text?: string | null })?.output_text;
      throw new Error(
        note
          ? `Gemini trả lời văn bản thay vì ảnh: "${note.slice(0, 140)}". Hãy mô tả rõ hơn yêu cầu chỉnh sửa ảnh.`
          : 'Gemini không trả về dữ liệu ảnh. Vui lòng thử lại hoặc đổi câu lệnh ngắn gọn hơn.'
      );
    }

    const blob = base64ToBlob(extracted.data, extracted.mimeType);
    return {
      blob,
      interactionId: (interaction as { id?: string })?.id,
      modelUsed: model,
      noteText: (interaction as { output_text?: string | null })?.output_text ?? undefined,
    };
  } catch (err) {
    throw new Error(formatGeminiErrorVi(err, model));
  }
}
