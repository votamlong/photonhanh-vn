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

const IDENTITY_LOCK =
  'CRITICAL: Preserve the exact identity, facial features, face geometry, eyes, nose, mouth, skin tone, and age of the person in the input photo with 100% fidelity. Do not alter who the person is. Output a photorealistic studio photograph, never artificial or plastic.';

export const GEMINI_STUDIO_PRESETS: GeminiStudioPreset[] = [
  // Category 1: Ảnh thẻ & Phòng thay đồ Studio AI
  {
    id: 'ai-id-studio-blue',
    category: 'id-outfit',
    label: 'Ảnh thẻ Studio nền xanh',
    subtitle: 'Tách tóc siêu mịn, sáng đều chuẩn tiệm',
    prompt: `${IDENTITY_LOCK} Transform this portrait into a crisp, official Vietnamese ID / passport studio photo against a clean, solid royal studio blue background (#0066CC) with subtle natural softbox lighting. Keep every strand of hair clean with zero halo, gently smooth minor skin blemishes while retaining natural skin texture, tidy stray hairs, level the shoulders, and center the face looking straight ahead.`,
  },
  {
    id: 'ai-id-studio-white',
    category: 'id-outfit',
    label: 'Ảnh hộ chiếu / Visa nền trắng',
    subtitle: 'Nền trắng tinh, chuẩn quốc tế',
    prompt: `${IDENTITY_LOCK} Transform this portrait into an official international passport / visa studio photograph against a pure, even white background (#FFFFFF) with balanced shadow-free studio lighting. Keep hair edges razor clean, remove harsh reflections or blemishes naturally, keep eyes clear and shoulders level.`,
  },
  {
    id: 'ai-outfit-vest-male',
    category: 'id-outfit',
    label: 'Thay áo Vest đen + Cà vạt (Nam)',
    subtitle: 'Khớp cổ, ánh sáng & vai như chụp thật',
    prompt: `${IDENTITY_LOCK} Dress the person naturally in a tailored charcoal-black formal business suit jacket, crisp white dress shirt, and a neat dark navy silk necktie. Match the neck, collar shadow, fabric folds, and studio lighting seamlessly to the original head and shoulders. Keep the background clean and professional.`,
  },
  {
    id: 'ai-outfit-shirt',
    category: 'id-outfit',
    label: 'Thay áo Sơ mi trắng công sở',
    subtitle: 'Lịch sự cho hồ sơ, bằng cấp (Nam/Nữ)',
    prompt: `${IDENTITY_LOCK} Dress the person naturally in a crisp, neatly ironed white collared dress shirt suitable for an official ID photo and job application. Match the collar fit, neck shadows, and lighting seamlessly to the person's head and shoulders.`,
  },
  {
    id: 'ai-outfit-vest-female',
    category: 'id-outfit',
    label: 'Thay áo Vest công sở (Nữ)',
    subtitle: 'Blazer đen + sơ mi trắng thanh lịch',
    prompt: `${IDENTITY_LOCK} Dress the person naturally in an elegant tailored black women's business blazer over a clean white blouse, ideal for an official corporate or ID photo. Seamlessly match collar shadows, shoulder posture, and soft studio lighting.`,
  },
  {
    id: 'ai-outfit-aodai',
    category: 'id-outfit',
    label: 'Thay Áo dài trắng Việt Nam',
    subtitle: 'Chuẩn học sinh, sinh viên, chụp kỷ yếu',
    prompt: `${IDENTITY_LOCK} Dress the person naturally in a graceful traditional white Vietnamese silk Áo Dài with a neat mandarin collar. Match the neck, shoulder contours, subtle silk sheen, and studio lighting seamlessly.`,
  },

  // Category 2: Chuyên gia Phục chế & Xử lý lỗi khó
  {
    id: 'ai-restore-old',
    category: 'studio-pro',
    label: 'Phục chế ảnh cũ / Mờ / Rách',
    subtitle: 'Khử nhiễu, vá xước, tái tạo nét rõ',
    prompt: `${IDENTITY_LOCK} Professionally restore this old, blurry, noisy, or damaged photograph to crystal-clear modern studio clarity. Repair scratches, creases, dust, and compression artifacts; recover crisp eyes, hair texture, and clothing details while keeping the authentic vintage character and 100% original likeness.`,
  },
  {
    id: 'ai-colorize-bw',
    category: 'studio-pro',
    label: 'Tô màu ảnh đen trắng xưa',
    subtitle: 'Lên màu da, áo, cảnh vật sống động',
    prompt: `${IDENTITY_LOCK} Professionally restore and naturally colorize this black-and-white or faded sepia photograph. Apply historically plausible, lifelike skin tones, hair color, clothing hues, and subtle ambient colors with balanced studio contrast, while preserving every original facial detail.`,
  },
  {
    id: 'ai-upscale-hd',
    category: 'studio-pro',
    label: 'Tăng nét siêu phân giải HD/4K',
    subtitle: 'Cứu ảnh vỡ hạt, ảnh tải từ Zalo/Facebook',
    isUpscaleTask: true,
    prompt: `${IDENTITY_LOCK} Perform ultra-clean photographic super-resolution enhancement on this image. Remove JPEG blur, pixelation, and low-light grain, and restore sharp fine textures in eyes, eyelashes, hair strands, and fabrics without over-sharpening halos or changing any details.`,
  },
  {
    id: 'ai-remove-glare-glasses',
    category: 'studio-pro',
    label: 'Xóa bóng kính cận & Chói flash',
    subtitle: 'Loại bỏ phản quang trên tròng kính & da',
    prompt: `${IDENTITY_LOCK} Remove harsh white glare, reflections, and flash reflections from eyeglasses lenses and shiny forehead/nose areas so the person's eyes are clearly and naturally visible behind the glasses. Keep the exact eyeglasses frame and eye expression intact.`,
  },
  {
    id: 'ai-remove-clutter',
    category: 'studio-pro',
    label: 'Dọn người & Vật thừa hậu cảnh',
    subtitle: 'Xóa sạch nền rối sau lưng, giữ nguyên chủ thể',
    prompt: `${IDENTITY_LOCK} Keep the main subject in the foreground 100% intact and untouched, while cleanly removing distracting passersby, clutter, messy objects, cables, and trash from the background and filling the background naturally to match the scene's lighting and depth of field.`,
  },
  {
    id: 'ai-studio-relight',
    category: 'studio-pro',
    label: 'Đánh đèn Studio 3D cao cấp',
    subtitle: 'Ánh sáng mềm mịn như chụp tại tiệm lớn',
    prompt: `${IDENTITY_LOCK} Relight this portrait with flattering professional studio softbox lighting: even soft key light on the face, subtle catchlights in the eyes, balanced fill light removing harsh under-eye shadows, natural skin retouching preserving pores, and rich cinema-grade color balance.`,
  },
  {
    id: 'ai-tidy-hair-smile',
    category: 'studio-pro',
    label: 'Chỉnh tóc gọn & Thần thái tươi tắn',
    subtitle: 'Gọn tóc con, mắt sáng, mỉm cười nhẹ tự nhiên',
    prompt: `${IDENTITY_LOCK} Neatly tidy stray flyaway hairs around the head and forehead, brighten the eyes gently, remove under-eye fatigue shadows, and give a very subtle, calm, confident natural studio expression while keeping the person 100% recognizable.`,
  },
];

function canvasToBase64Jpeg(canvas: HTMLCanvasElement, maxDim = 1536): { base64: string; mimeType: 'image/jpeg' } {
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
  const dataUrl = work.toDataURL('image/jpeg', 0.92);
  const base64 = dataUrl.split(',')[1] ?? '';
  return { base64, mimeType: 'image/jpeg' };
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

  // Fallback scan through steps / outputs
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
  if (lower.includes('429') || lower.includes('quota') || lower.includes('rate limit') || lower.includes('resource_exhausted')) {
    return `API Key đã hết hạn mức miễn phí hoặc đang gọi quá nhanh với model ${model}. Thử đổi sang Nano Banana 2 Lite hoặc đợi 1 phút.`;
  }
  if (lower.includes('paid') || lower.includes('billing') || lower.includes('not found') || lower.includes('404')) {
    return `Model "${model}" có thể yêu cầu gói trả phí (Billing) trên Google AI Studio. Hãy thử chuyển sang "Nano Banana 2.1" hoặc "Nano Banana 2 Lite".`;
  }
  if (lower.includes('safety') || lower.includes('prohibited') || lower.includes('blocked')) {
    return 'Gemini từ chối xử lý yêu cầu này theo chính sách an toàn nội dung. Hãy thử câu lệnh khác nhẹ nhàng hơn.';
  }
  return `Lỗi kết nối Gemini AI: ${raw.slice(0, 180)}`;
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
 * Uses the modern @google/genai Interactions API.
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
    throw new Error('Bạn chưa nhập Gemini API Key. Hãy bấm nút "Cài đặt API Key" ở góc trên để thêm.');
  }

  const useV1Beta = model === 'gemini-nano-banana-3';
  const ai = new GoogleGenAI({
    apiKey: key,
    httpOptions: {
      ...(useV1Beta ? { apiVersion: 'v1beta' } : {}),
      timeout: 180_000,
    },
  });

  const { base64, mimeType } = canvasToBase64Jpeg(sourceCanvas, 1536);

  try {
    let interaction;

    // Dedicated native upscale task for Nano Banana 3 (paid tier v1beta)
    if (isUpscaleTask && model === 'gemini-nano-banana-3' && !previousInteractionId) {
      interaction = await ai.interactions.create({
        model,
        input: [{ type: 'image', mime_type: mimeType, data: base64 }],
        response_modalities: ['image'],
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
      // Multi-turn follow-up refinement on previous Gemini edit
      interaction = await ai.interactions.create({
        model,
        previous_interaction_id: previousInteractionId,
        input: `${IDENTITY_LOCK} ${prompt}`,
        response_modalities: ['text', 'image'],
      } as Parameters<typeof ai.interactions.create>[0]);
    } else {
      // Standard text + image-to-image studio edit
      interaction = await ai.interactions.create({
        model,
        input: [
          { type: 'text', text: prompt },
          { type: 'image', mime_type: mimeType, data: base64 },
        ],
        response_modalities: ['text', 'image'],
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
