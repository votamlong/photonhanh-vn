import type { EditorState } from '../types/editor';

const DB_NAME = 'photonhanh_vn_session';
const DB_VERSION = 2;
const STORE_NAME = 'images';
const ATTIRE_STORE_NAME = 'custom_attires';
const IMAGE_KEY = 'latest_photo';
const STATE_KEY = 'photonhanh_vn_editor_state_v1';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
      if (!db.objectStoreNames.contains(ATTIRE_STORE_NAME)) {
        db.createObjectStore(ATTIRE_STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveCustomAttire(record: { id: string; name: string; blob: Blob }): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(ATTIRE_STORE_NAME, 'readwrite');
      tx.objectStore(ATTIRE_STORE_NAME).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // ignore
  }
}

export async function loadCustomAttires(): Promise<Array<{ id: string; name: string; blob: Blob }>> {
  try {
    const db = await openDb();
    const list = await new Promise<Array<{ id: string; name: string; blob: Blob }>>((resolve, reject) => {
      const tx = db.transaction(ATTIRE_STORE_NAME, 'readonly');
      const req = tx.objectStore(ATTIRE_STORE_NAME).getAll();
      req.onsuccess = () => resolve((req.result as Array<{ id: string; name: string; blob: Blob }>) ?? []);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return list;
  } catch {
    return [];
  }
}

export async function deleteCustomAttire(id: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(ATTIRE_STORE_NAME, 'readwrite');
      tx.objectStore(ATTIRE_STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // ignore
  }
}

export async function saveSessionImage(blob: Blob, name: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put({ blob, name, savedAt: Date.now() }, IMAGE_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Gracefully ignore in private browsing modes with restricted IndexedDB
  }
}

export async function loadSessionImage(): Promise<{ blob: Blob; name: string } | null> {
  try {
    const db = await openDb();
    const record = await new Promise<{ blob: Blob; name: string } | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(IMAGE_KEY);
      req.onsuccess = () => resolve(req.result ?? null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return record;
  } catch {
    return null;
  }
}

export async function clearSessionStorage(): Promise<void> {
  try {
    localStorage.removeItem(STATE_KEY);
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(IMAGE_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // ignore
  }
}

export function saveEditorState(state: EditorState): void {
  try {
    localStorage.setItem(STATE_KEY, JSON.stringify(state));
  } catch {
    // ignore
  }
}

export function loadEditorState(): EditorState | null {
  try {
    const raw = localStorage.getItem(STATE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as EditorState;
  } catch {
    return null;
  }
}

/**
 * Generates a realistic studio-proportioned sample portrait image completely offline
 * so users can immediately explore 1-click ID photo, background replacement, retouching, and print layout.
 */
export function createSamplePortraitBlob(): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const w = 900;
    const h = 1120;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d')!;

    // Warm indoor room background (so background replacement to blue/white is dramatic and obvious)
    const bgGrad = ctx.createLinearGradient(0, 0, w, h);
    bgGrad.addColorStop(0, '#D6C7B2');
    bgGrad.addColorStop(0.55, '#C4B39A');
    bgGrad.addColorStop(1, '#A9967D');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // Subtle indoor window/wall detail in background
    ctx.fillStyle = 'rgba(255, 250, 240, 0.28)';
    ctx.fillRect(50, 80, 220, 420);
    ctx.fillStyle = 'rgba(120, 95, 70, 0.14)';
    ctx.fillRect(670, 120, 180, 520);

    // Shoulders & formal white/navy shirt
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(120, h);
    ctx.quadraticCurveTo(165, 760, 340, 715);
    ctx.lineTo(560, 715);
    ctx.quadraticCurveTo(735, 760, 780, h);
    ctx.closePath();
    const jacketGrad = ctx.createLinearGradient(180, 720, 720, h);
    jacketGrad.addColorStop(0, '#1E293B');
    jacketGrad.addColorStop(0.5, '#0F172A');
    jacketGrad.addColorStop(1, '#1E293B');
    ctx.fillStyle = jacketGrad;
    ctx.fill();

    // White shirt V-collar
    ctx.beginPath();
    ctx.moveTo(368, 705);
    ctx.lineTo(450, 875);
    ctx.lineTo(532, 705);
    ctx.closePath();
    ctx.fillStyle = '#F8FAFC';
    ctx.fill();

    // Subtle collar lines
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(350, 712);
    ctx.lineTo(450, 868);
    ctx.lineTo(550, 712);
    ctx.stroke();

    // Neck
    const neckGrad = ctx.createLinearGradient(390, 580, 510, 730);
    neckGrad.addColorStop(0, '#D9A78B');
    neckGrad.addColorStop(0.5, '#E4B89B');
    neckGrad.addColorStop(1, '#CE9A7C');
    ctx.fillStyle = neckGrad;
    ctx.beginPath();
    ctx.roundRect(392, 575, 116, 165, 36);
    ctx.fill();

    // Chin shadow on neck
    ctx.fillStyle = 'rgba(135, 82, 58, 0.25)';
    ctx.beginPath();
    ctx.ellipse(450, 622, 68, 34, 0, 0, Math.PI * 2);
    ctx.fill();

    // Back hair volume
    ctx.fillStyle = '#1C1917';
    ctx.beginPath();
    ctx.ellipse(450, 395, 174, 215, 0, 0, Math.PI * 2);
    ctx.fill();

    // Ears
    ctx.fillStyle = '#DDA98B';
    ctx.beginPath();
    ctx.ellipse(302, 438, 22, 40, -0.1, 0, Math.PI * 2);
    ctx.ellipse(598, 438, 22, 40, 0.1, 0, Math.PI * 2);
    ctx.fill();

    // Face oval with natural lighting gradient
    const faceGrad = ctx.createRadialGradient(425, 385, 35, 450, 440, 210);
    faceGrad.addColorStop(0, '#F5D0B8');
    faceGrad.addColorStop(0.6, '#E8BA9C');
    faceGrad.addColorStop(1, '#D19B7B');
    ctx.fillStyle = faceGrad;
    ctx.beginPath();
    ctx.ellipse(450, 428, 146, 192, 0, 0, Math.PI * 2);
    ctx.fill();

    // Subtle natural cheek warmth
    ctx.fillStyle = 'rgba(225, 130, 115, 0.16)';
    ctx.beginPath();
    ctx.ellipse(372, 472, 34, 22, 0, 0, Math.PI * 2);
    ctx.ellipse(528, 472, 34, 22, 0, 0, Math.PI * 2);
    ctx.fill();

    // Hair bangs & top styling
    ctx.fillStyle = '#18181B';
    ctx.beginPath();
    ctx.moveTo(290, 410);
    ctx.quadraticCurveTo(285, 215, 450, 198);
    ctx.quadraticCurveTo(615, 215, 610, 410);
    ctx.quadraticCurveTo(585, 305, 520, 282);
    ctx.quadraticCurveTo(445, 298, 370, 282);
    ctx.quadraticCurveTo(315, 310, 290, 410);
    ctx.closePath();
    ctx.fill();

    // Hair highlight sheen
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(450, 330, 118, Math.PI * 1.18, Math.PI * 1.82);
    ctx.stroke();

    // Eyebrows
    ctx.strokeStyle = '#292524';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(352, 388);
    ctx.quadraticCurveTo(388, 374, 424, 386);
    ctx.moveTo(476, 386);
    ctx.quadraticCurveTo(512, 374, 548, 388);
    ctx.stroke();

    // Eyes (aligned symmetrically)
    for (const ex of [388, 512]) {
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.ellipse(ex, 424, 27, 13, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#291D16';
      ctx.beginPath();
      ctx.arc(ex, 424, 11.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#09090B';
      ctx.beginPath();
      ctx.arc(ex, 424, 5.5, 0, Math.PI * 2);
      ctx.fill();

      // Catchlight
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(ex - 4, 420, 3, 0, Math.PI * 2);
      ctx.fill();

      // Upper eyelid crease
      ctx.strokeStyle = '#3F2A1E';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(ex, 434, 28, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    }

    // Nose bridge & tip
    ctx.strokeStyle = 'rgba(145, 92, 68, 0.45)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(450, 426);
    ctx.lineTo(445, 488);
    ctx.quadraticCurveTo(450, 498, 463, 491);
    ctx.stroke();

    // Natural calm ID smile
    ctx.fillStyle = '#C97A6D';
    ctx.beginPath();
    ctx.moveTo(408, 536);
    ctx.quadraticCurveTo(450, 524, 492, 536);
    ctx.quadraticCurveTo(450, 560, 408, 536);
    ctx.fill();

    ctx.strokeStyle = 'rgba(130, 62, 54, 0.65)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(408, 536);
    ctx.quadraticCurveTo(450, 544, 492, 536);
    ctx.stroke();
    ctx.restore();

    c.toBlob(
      (b) => {
        if (b) resolve(b);
        else reject(new Error('Không thể tạo ảnh mẫu'));
      },
      'image/jpeg',
      0.94
    );
  });
}
