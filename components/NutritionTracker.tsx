import React, { useState, useMemo, useRef, useEffect } from 'react';
import { 
  Plus, 
  Search, 
  Trash2, 
  Clock, 
  Flame, 
  PlusCircle, 
  X,
  Utensils,
  Loader2,
  Camera,
  Scan,
  FileText,
  Globe,
  ChevronLeft,
  ChevronRight,
  Sun,
  Sunrise,
  Moon,
  Coffee,
  Edit2,
  Save,
  BookmarkPlus,
  AlertTriangle,
  Check,
  Image as ImageIcon,
  ChevronDown,
  History as HistoryIcon,
  Sparkles
} from 'lucide-react';
import { FoodLogEntry, FoodItem, UserProfile, MealType, DailyGoal, WorkoutSession, GoalCycleConfig, resolveEffectiveDailyGoal } from '../types';
import {
  estimateFromPhoto,
  lookupNutritionLabel,
  refineFoodEstimate,
  sumBreakdownItems,
  detectAiProvider,
  readFittrackerGate,
  saveFittrackerGate,
  googleNutritionSearchUrl,
  caloriesFromMacros,
  type LabelLookup,
  type FoodBreakdownItem,
} from '../services/aiNutrition';
import { COMMON_FOOD_DATABASE } from '../commonFoods';
import {
  HK_OCCASION_PRESETS,
  ALCOHOL_ADDONS,
  AlcoholAddonId,
  HkOccasionPreset,
  OccasionLevel,
} from '../hkOccasionPresets';
import { hapticLight, hapticSuccess, isNativeIos } from '../services/nativeIos';
import { bytesToDataUrl, extractJpegPreview, sniffImageType, tiffJpegLocation } from '../photoPrepare.mjs';

// Extend the entry to have a guaranteed unique ID for the specific log instance
interface PreciseLogEntry extends FoodLogEntry {
  logInstanceId: string;
}

interface NutritionTrackerProps {
  foodLogs: FoodLogEntry[];
  setFoodLogs: React.Dispatch<React.SetStateAction<FoodLogEntry[]>>;
  profile: UserProfile;
  dailyGoals?: Record<string, DailyGoal>;
  workouts?: WorkoutSession[];
  goalCycle?: GoalCycleConfig;
  favorites: FoodItem[];
  setFavorites: React.Dispatch<React.SetStateAction<FoodItem[]>>;
  selectedDate: string;
  setSelectedDate: React.Dispatch<React.SetStateAction<string>>;
}

const MEAL_TYPES: MealType[] = ['Breakfast', 'Lunch', 'Dinner', 'Snack'];
const COMMON_UNITS = ['g', 'ml', 'pcs', 'portion', 'bowl', 'cup', 'oz', 'box', 'plate', 'can', 'pack'];

const MEAL_ICONS: Record<MealType, React.ReactNode> = {
  Breakfast: <Sunrise className="w-4 h-4" />,
  Lunch: <Sun className="w-4 h-4" />,
  Dinner: <Moon className="w-4 h-4" />,
  Snack: <Coffee className="w-4 h-4" />
};

const getLocalDateString = (date: Date | number) => {
  const d = new Date(date);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

/** iOS Safari kills the tab (A problem repeatedly occurred) on full-res HEIC → huge canvas / base64. Keep everything compact yet sharp enough for labels & food textures. */
const PHOTO_MAX_EDGE = 1280;
const PHOTO_MAX_PIXELS = 1280 * 1280;
const PHOTO_MAX_DATA_CHARS = 5_500_000;
const PHOTO_MAX_FILE_BYTES = 12_000_000;
const PHOTO_MAX_RAW_FALLBACK_BYTES = 4_000_000;

const ALLOWED_UPLOAD_MIME = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
]);

const yieldToUi = () => new Promise<void>((resolve) => {
  setTimeout(resolve, 0);
});

const normalizeImageMime = (raw: string): string => {
  const mime = raw.toLowerCase().split(';')[0].trim();
  if (mime === 'image/jpg' || mime === 'image/pjpeg') return 'image/jpeg';
  if (mime === 'image/heic' || mime === 'image/heic-sequence') return 'image/heic';
  if (mime === 'image/heif' || mime === 'image/heif-sequence') return 'image/heif';
  return mime;
};

const mimeFromNameOrType = (file: File): string => {
  const fromFile = normalizeImageMime(file.type || '');
  if (ALLOWED_UPLOAD_MIME.has(fromFile)) return fromFile;
  const name = file.name.toLowerCase();
  if (name.endsWith('.png')) return 'image/png';
  if (name.endsWith('.webp')) return 'image/webp';
  if (name.endsWith('.heic')) return 'image/heic';
  if (name.endsWith('.heif')) return 'image/heif';
  return 'image/jpeg';
};

const fitDimensions = (srcW: number, srcH: number, maxEdge: number) => {
  const w0 = Math.max(1, srcW || 1);
  const h0 = Math.max(1, srcH || 1);
  let scale = Math.min(1, maxEdge / Math.max(w0, h0));
  if (w0 * h0 * scale * scale > PHOTO_MAX_PIXELS) {
    scale = Math.sqrt(PHOTO_MAX_PIXELS / (w0 * h0));
  }
  return {
    width: Math.max(1, Math.round(w0 * scale)),
    height: Math.max(1, Math.round(h0 * scale)),
  };
};

const canvasToJpeg = (source: CanvasImageSource, srcW: number, srcH: number, maxEdge: number, quality: number): string => {
  const { width, height } = fitDimensions(srcW, srcH, maxEdge);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) return '';
  try {
    ctx.drawImage(source, 0, 0, width, height);
  } catch {
    canvas.width = 1;
    canvas.height = 1;
    return '';
  }
  for (const q of [quality, 0.62, 0.48, 0.36]) {
    try {
      const jpeg = canvas.toDataURL('image/jpeg', q);
      if (jpeg.startsWith('data:image/jpeg') && jpeg.length > 64 && jpeg.length <= PHOTO_MAX_DATA_CHARS) {
        canvas.width = 1;
        canvas.height = 1;
        return jpeg;
      }
    } catch {
      // try lower quality
    }
  }
  canvas.width = 1;
  canvas.height = 1;
  return '';
};

const loadImage = (src: string) => new Promise<HTMLImageElement>((resolve, reject) => {
  const img = new Image();
  const done = () => {
    if ((img.naturalWidth || img.width) >= 2 && (img.naturalHeight || img.height) >= 2) resolve(img);
    else reject(new Error('decode'));
  };
  img.onload = () => {
    if (typeof img.decode === 'function') img.decode().then(done).catch(() => done());
    else done();
  };
  img.onerror = () => reject(new Error('decode'));
  img.src = src;
});

/** iOS Safari jetsams the tab if we decode a library HEIC or a full-res photo.
 *  That is not a JS exception. Safari then shows "A problem repeatedly occurred".
 *  createImageBitmap({resizeWidth}) is the usual killer. Do not call it on iOS. */
const isIosWebKit = (): boolean => {
  const ua = navigator.userAgent || '';
  if (/iPad|iPhone|iPod/.test(ua)) return true;
  return navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
};

const looksLikeHeic = (file: File): boolean => {
  const type = (file.type || '').toLowerCase();
  const name = file.name.toLowerCase();
  return type.includes('heic') || type.includes('heif') || name.endsWith('.heic') || name.endsWith('.heif') || (isIosWebKit() && type === '');
};

const SAFE_CLIENT_DECODE_BYTES = 900_000;

const bitmapFromFile = async (file: File, maxEdge: number): Promise<ImageBitmap | null> => {
  if (isIosWebKit()) return null;
  if (typeof createImageBitmap !== 'function') return null;
  if (file.size > 8_000_000) return null;
  try {
    const bitmap = await createImageBitmap(file, {
      resizeWidth: maxEdge,
      resizeQuality: 'low',
    } as ImageBitmapOptions);
    if (bitmap.width >= 2 && bitmap.height >= 2) return bitmap;
    bitmap.close?.();
  } catch {
    // options unsupported
  }
  if (file.size > 1_800_000) return null;
  try {
    const bitmap = await createImageBitmap(file);
    if (bitmap.width >= 2 && bitmap.height >= 2) return bitmap;
    bitmap.close?.();
  } catch {
    return null;
  }
  return null;
};

/** Downscale on device to a small JPEG. Empty string = could not shrink it.
 *  A normal iPhone photo is 12MP and a few MB. Draw that to a 1024 canvas.
 *  Do not use createImageBitmap on iOS. Do not decode a 48MP frame. */
const readHead = (file: File, max = 262144) => new Promise<Uint8Array>((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(new Uint8Array(reader.result as ArrayBuffer));
  reader.onerror = () => reject(reader.error || new Error('read'));
  reader.readAsArrayBuffer(file.slice(0, Math.min(max, file.size)));
});

const sniffJpeg = async (file: File): Promise<boolean> => {
  try {
    const head = await readHead(file, 3);
    return head[0] === 0xFF && head[1] === 0xD8;
  } catch {
    return false;
  }
};

const jpegPixels = async (file: File): Promise<number | null> => {
  let bytes: Uint8Array;
  try { bytes = await readHead(file); } catch { return null; }
  if (bytes[0] !== 0xFF || bytes[1] !== 0xD8) return null;
  let i = 2;
  while (i + 9 < bytes.length) {
    if (bytes[i] !== 0xFF) { i += 1; continue; }
    const marker = bytes[i + 1];
    if (marker === 0xD8 || marker === 0xD9 || marker === 0x01 || (marker >= 0xD0 && marker <= 0xD7)) {
      i += 2;
      continue;
    }
    const len = (bytes[i + 2] << 8) | bytes[i + 3];
    if (len < 2) return null;
    if (marker === 0xC0 || marker === 0xC1 || marker === 0xC2) {
      const h = (bytes[i + 5] << 8) | bytes[i + 6];
      const w = (bytes[i + 7] << 8) | bytes[i + 8];
      return w > 0 && h > 0 ? w * h : null;
    }
    i += 2 + len;
  }
  return null;
};

const fileToJpeg = async (file: File, maxEdge = PHOTO_MAX_EDGE, quality = 0.7): Promise<string> => {
  await yieldToUi();
  if (file.size > 20_000_000) return '';
  const ios = isIosWebKit();

  if (!ios) {
    const bitmap = await bitmapFromFile(file, maxEdge);
    if (bitmap) {
      try {
        const url = canvasToJpeg(bitmap, bitmap.width, bitmap.height, maxEdge, quality);
        if (url) return url;
      } finally {
        bitmap.close?.();
      }
    }
  }

  let source: Blob = file;
  const declared = (file.type || '').toLowerCase();
  if (!declared || declared === 'application/octet-stream') {
    try {
      const head = await readHead(file, 32);
      const sniffed = sniffImageType(head, file.name);
      if (sniffed) source = new Blob([file], { type: sniffed });
    } catch {
      source = file;
    }
  }
  const objectUrl = URL.createObjectURL(source);
  try {
    const img = await loadImage(objectUrl);
    await yieldToUi();
    return canvasToJpeg(img, img.naturalWidth || img.width, img.naturalHeight || img.height, maxEdge, quality);
  } catch {
    return '';
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
};

const readFileDataUrlCapped = (file: File, maxBytes: number) => new Promise<string>((resolve, reject) => {
  if (file.size > maxBytes) {
    reject(new Error('too_large'));
    return;
  }
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result || ''));
  reader.onerror = () => reject(reader.error || new Error('read'));
  reader.readAsDataURL(file);
});

/** iPhone HEIC stores a JPEG preview. Pull that instead of decoding the 48MP frame, which jetsams Safari. */
const extractEmbeddedJpeg = async (file: File): Promise<File | null> => {
  if (file.size < 8_000 || file.size > 40_000_000) return null;
  const bytes = new Uint8Array(await file.arrayBuffer());
  let bestStart = -1;
  let bestEnd = -1;
  let bestLen = 0;
  for (let i = 0; i < bytes.length - 3; i++) {
    if (bytes[i] !== 0xFF || bytes[i + 1] !== 0xD8 || bytes[i + 2] !== 0xFF) continue;
    const marker = bytes[i + 3];
    if (marker !== 0xE0 && marker !== 0xE1 && marker !== 0xDB && marker !== 0xC0 && marker !== 0xC2) continue;
    const limit = Math.min(bytes.length - 1, i + 1_600_000);
    for (let j = i + 4; j < limit; j++) {
      if (bytes[j] !== 0xFF || bytes[j + 1] !== 0xD9) continue;
      const len = j + 2 - i;
      if (len >= 2_000 && len > bestLen) {
        bestStart = i;
        bestEnd = j + 2;
        bestLen = len;
      }
      i = j;
      break;
    }
  }
  if (bestStart < 0) return null;
  return new File([bytes.slice(bestStart, bestEnd)], 'preview.jpg', { type: 'image/jpeg' });
};

const previewDataUrl = async (file: File): Promise<string> => {
  const jpeg = await fileToJpeg(file, PHOTO_MAX_EDGE, 0.72);
  if (jpeg.startsWith('data:image/')) return jpeg;
  if (file.size > 2_800_000 || file.type !== 'image/jpeg') return '';
  try {
    return await readFileDataUrlCapped(file, 2_800_000);
  } catch {
    return '';
  }
};

const thumbnailFromDataUrl = async (dataUrl: string): Promise<string> => {
  if (!dataUrl.startsWith('data:image/jpeg') && !dataUrl.startsWith('data:image/png') && !dataUrl.startsWith('data:image/webp')) {
    return '';
  }
  try {
    const img = await loadImage(dataUrl);
    return canvasToJpeg(img, img.naturalWidth || img.width, img.naturalHeight || img.height, 240, 0.6);
  } catch {
    return '';
  }
};

/** FileReader first. iOS home-screen file inputs often fail arrayBuffer() or return a blank buffer. */
const readPhotoBytes = (file: File, max: number) => new Promise<Uint8Array | null>((resolve) => {
  const cap = Math.min(file.size, max);
  const finish = (buf: ArrayBuffer | null) => {
    if (!buf || buf.byteLength < 16) {
      resolve(null);
      return;
    }
    resolve(new Uint8Array(buf));
  };
  const viaReader = () => {
    const reader = new FileReader();
    reader.onload = () => finish(reader.result as ArrayBuffer);
    reader.onerror = () => {
      file.slice(0, cap).arrayBuffer().then((buf) => finish(buf)).catch(() => resolve(null));
    };
    reader.readAsArrayBuffer(file.slice(0, cap));
  };
  try {
    viaReader();
  } catch {
    file.slice(0, cap).arrayBuffer().then((buf) => finish(buf)).catch(() => resolve(null));
  }
});

const shrinkDataUrl = async (dataUrl: string): Promise<string> => {
  try {
    const img = await loadImage(dataUrl);
    return canvasToJpeg(img, img.naturalWidth || img.width, img.naturalHeight || img.height, PHOTO_MAX_EDGE, 0.68);
  } catch {
    return '';
  }
};

const isProRaw = (file: File) => {
  const t = (file.type || '').toLowerCase();
  const n = file.name.toLowerCase();
  return t.includes('dng') || t.includes('adobe') || t.includes('tiff') || n.endsWith('.dng') || n.endsWith('.tif');
};

const readSlice = (file: File, start: number, end: number) => new Promise<Uint8Array | null>((resolve) => {
  const reader = new FileReader();
  reader.onload = () => resolve(new Uint8Array(reader.result as ArrayBuffer));
  reader.onerror = () => resolve(null);
  try {
    reader.readAsArrayBuffer(file.slice(start, Math.min(file.size, end)));
  } catch {
    resolve(null);
  }
});

const jpegDataUrlFromBytes = async (jpeg: Uint8Array): Promise<string> => {
  if (jpeg.length < 800 || jpeg[0] !== 0xFF || jpeg[1] !== 0xD8) return '';
  if (jpeg.length > 900_000) {
    const shrunk = await fileToJpeg(new File([jpeg], 'preview.jpg', { type: 'image/jpeg' }), PHOTO_MAX_EDGE, 0.68);
    if (shrunk.startsWith('data:image/')) return shrunk;
  }
  if (jpeg.length <= PHOTO_MAX_RAW_FALLBACK_BYTES) return bytesToDataUrl(jpeg, 'image/jpeg');
  return '';
};

/** Read only the embedded JPEG. Never load a 58MB ProRAW into memory. */
const previewFromContainer = async (file: File): Promise<string> => {
  const head = await readSlice(file, 0, 524288);
  if (head) {
    const loc = tiffJpegLocation(head);
    if (loc && loc.offset + loc.length <= file.size) {
      const jpeg = await readSlice(file, loc.offset, loc.offset + loc.length);
      if (jpeg) {
        const url = await jpegDataUrlFromBytes(jpeg);
        if (url.startsWith('data:image/')) return url;
      }
    }
    const inHead = extractJpegPreview(head);
    if (inHead) {
      const url = await jpegDataUrlFromBytes(inHead);
      if (url.startsWith('data:image/')) return url;
    }
  }
  const windows: Array<[number, number]> = [[0, Math.min(file.size, 8_000_000)]];
  if (file.size > 10_000_000) windows.push([Math.max(0, file.size - 4_000_000), file.size]);
  let best: Uint8Array | null = null;
  for (const [from, to] of windows) {
    const chunk = await readSlice(file, from, to);
    if (!chunk) continue;
    const found = extractJpegPreview(chunk);
    if (found && (!best || found.length > best.length)) best = found;
    await yieldToUi();
  }
  return best ? jpegDataUrlFromBytes(best) : '';
};

/** Always produce web-standard JPEG/PNG/WebP (never raw image/heic) so direct browser Vision APIs (OpenRouter) work reliably on iPhone photos. */
const WEB_VISION_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);

const rawWebSafeDataUrl = async (file: File): Promise<string> => {
  try {
    const head = await readHead(file, 32);
    const sniffed = sniffImageType(head, file.name);
    const fallbackMime = normalizeImageMime(file.type || '');
    const mime = WEB_VISION_MIMES.has(sniffed)
      ? sniffed
      : WEB_VISION_MIMES.has(fallbackMime)
        ? fallbackMime
        : '';
    if (!mime) return '';
    const original = await readFileDataUrlCapped(file, PHOTO_MAX_RAW_FALLBACK_BYTES);
    const payload = original.includes(',')
      ? original.slice(original.indexOf(',') + 1).replace(/\s/g, '')
      : original.replace(/\s/g, '');
    if (payload.length < 80 || payload.length > PHOTO_MAX_DATA_CHARS) return '';
    return `data:${mime};base64,${payload}`;
  } catch {
    return '';
  }
};

export const preparePhotoUpload = async (file: File): Promise<string> => {
  if (file.size < 800 || file.size > 80_000_000) return '';
  await yieldToUi();

  // 1. ProRAW DNG / huge files (>12MB): slice embedded JPEG preview without decoding full frame
  if (isProRaw(file) || file.size > 12_000_000) {
    const preview = await previewFromContainer(file);
    if (preview.startsWith('data:image/jpeg')) return preview;
    if (file.size > 12_000_000) return '';
  }

  let sniffed = '';
  try {
    const head = await readHead(file, 32);
    sniffed = sniffImageType(head, file.name);
  } catch {
    sniffed = '';
  }
  const isHeic = sniffed === 'image/heic' || sniffed === 'image/avif' || sniffMightBeHeic(file) || (!sniffed && looksLikeHeic(file));

  // 2. Standard JPEG / PNG / WebP: downscale to <=1024px JPEG first; fallback to raw web-safe data URL
  if (!isHeic) {
    const drawn = await fileToJpeg(file, PHOTO_MAX_EDGE, 0.72);
    if (drawn.startsWith('data:image/jpeg') && drawn.length > 1_000 && drawn.length <= PHOTO_MAX_DATA_CHARS) {
      return drawn;
    }
    if (file.size <= PHOTO_MAX_RAW_FALLBACK_BYTES) {
      const raw = await rawWebSafeDataUrl(file);
      if (raw.startsWith('data:image/') && raw.length <= PHOTO_MAX_DATA_CHARS) return raw;
    }
  }

  // 3. iPhone HEIC / HEIF (or fallback): try native Image->Canvas 1024px JPEG first
  if (file.size <= 12_000_000) {
    const drawn = await fileToJpeg(file, PHOTO_MAX_EDGE, 0.72);
    if (drawn.startsWith('data:image/jpeg') && drawn.length > 1_000 && drawn.length <= PHOTO_MAX_DATA_CHARS) {
      return drawn;
    }
  }

  // 4. Convert HEIC -> 1024px JPEG via heic2any
  if (file.size <= 9_000_000) {
    try {
      const heic2any = (await import('heic2any')).default;
      const out = await Promise.race([
        heic2any({ blob: file, toType: 'image/jpeg', quality: 0.68 }),
        new Promise<Blob>((_, reject) => setTimeout(() => reject(new Error('timeout')), 12000)),
      ]);
      const blob = Array.isArray(out) ? out[0] : out;
      if (blob && blob.size > 1_000) {
        const convertedFile = new File([blob], 'photo.jpg', { type: 'image/jpeg' });
        const shrunk = await fileToJpeg(convertedFile, PHOTO_MAX_EDGE, 0.72);
        if (shrunk.startsWith('data:image/jpeg') && shrunk.length <= PHOTO_MAX_DATA_CHARS) return shrunk;
        if (blob.size <= PHOTO_MAX_RAW_FALLBACK_BYTES) {
          const dataUrl = await readFileDataUrlCapped(convertedFile, PHOTO_MAX_RAW_FALLBACK_BYTES);
          if (dataUrl.startsWith('data:image/jpeg') && dataUrl.length <= PHOTO_MAX_DATA_CHARS) return dataUrl;
        }
      }
    } catch {
      // fall through to embedded JPEG preview extractor
    }
  }

  // 5. Byte-level embedded EXIF / HEIC JPEG preview fallback
  const bytes = await readPhotoBytes(file, 12_000_000);
  if (bytes) {
    const preview = extractJpegPreview(bytes);
    if (preview && preview.length >= 800 && preview.length <= PHOTO_MAX_RAW_FALLBACK_BYTES) {
      const previewUrl = await jpegDataUrlFromBytes(preview);
      if (previewUrl.startsWith('data:image/jpeg') && previewUrl.length <= PHOTO_MAX_DATA_CHARS) return previewUrl;
    }
  }

  return '';
};

const sniffMightBeHeic = (file: File) => {
  const name = file.name.toLowerCase();
  return name.endsWith('.heic') || name.endsWith('.heif') || (file.type || '').toLowerCase().includes('hei');
};

const MEAL_LABELS_ZH: Record<MealType, string> = {
  Breakfast: '早餐',
  Lunch: '午餐',
  Dinner: '晚餐',
  Snack: '小食',
};

const WEEKDAY_ZH = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];

const InputWrapper: React.FC<{ label: string; value: any; onChange: (val: any) => void; type?: string; placeholder?: string }> = ({
  label,
  value,
  onChange,
  type = 'number',
  placeholder,
}) => (
  <div>
    <label className="block text-xs text-[#57534E] mb-1">{label}</label>
    <input
      type={type}
      placeholder={placeholder}
      className={`w-full px-2.5 py-1.5 bg-[#FAF9F6] border border-[#CFCBC0] rounded focus:border-[#171717] focus:outline-none text-sm font-semibold ${
        type === 'number' ? 'font-mono' : ''
      }`}
      value={value === 0 && type === 'number' ? '' : value}
      onFocus={(e) => type === 'number' && e.target.select()}
      onChange={(e) => onChange(type === 'number' ? (e.target.value === '' ? 0 : Number(e.target.value)) : e.target.value)}
    />
  </div>
);

const UnitSelector: React.FC<{ value: string; onChange: (val: string) => void }> = ({ value, onChange }) => {
  const isCustom = !COMMON_UNITS.includes(value);
  const [customValue, setCustomValue] = useState(isCustom ? value : '');

  return (
    <div className="space-y-1.5">
      <label className="block text-xs text-[#57534E]">單位</label>
      <div className="grid grid-cols-4 gap-1.5">
        {COMMON_UNITS.slice(0, 8).map((u) => (
          <button
            key={u}
            type="button"
            onClick={() => {
              onChange(u);
              setCustomValue('');
            }}
            className={`py-1 px-1 rounded font-mono text-xs font-medium border transition-colors ${
              value === u ? 'bg-[#171717] border-[#171717] text-[#F5F5F1]' : 'bg-[#FAF9F6] border-[#CFCBC0] text-[#57534E] hover:border-[#171717]'
            }`}
          >
            {u}
          </button>
        ))}
      </div>
      <div className="relative">
        <input
          type="text"
          placeholder="或自訂單位（例如 碗、件、盒）"
          className={`w-full px-2.5 py-1.5 bg-[#FAF9F6] border rounded text-xs font-medium outline-none ${
            isCustom ? 'border-[#171717]' : 'border-[#CFCBC0]'
          }`}
          value={customValue}
          onChange={(e) => {
            const v = e.target.value;
            setCustomValue(v);
            onChange(v || 'g');
          }}
        />
        {isCustom && customValue && <Check className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#171717]" />}
      </div>
    </div>
  );
};

export const NutritionTracker: React.FC<NutritionTrackerProps> = ({ foodLogs, setFoodLogs, profile, dailyGoals = {}, workouts = [], goalCycle, favorites, setFavorites, selectedDate, setSelectedDate }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [searchSource, setSearchSource] = useState<'Database' | 'History'>('Database');
  const [showAddModal, setShowAddModal] = useState(false);
  const [showOccasionModal, setShowOccasionModal] = useState(false);
  const [occasionId, setOccasionId] = useState<string>(HK_OCCASION_PRESETS[0].id);
  const [occasionLevel, setOccasionLevel] = useState<OccasionLevel>('normal');
  const [occasionAlcohol, setOccasionAlcohol] = useState<AlcoholAddonId>('none');
  const [occasionMultiplier, setOccasionMultiplier] = useState<number>(1);
  const [occasionMeal, setOccasionMeal] = useState<MealType>('Dinner');
  const [occasionDate, setOccasionDate] = useState<string>(selectedDate);

  const openOccasionModal = (preset?: HkOccasionPreset) => {
    hapticLight();
    const target = preset || HK_OCCASION_PRESETS[0];
    setOccasionId(target.id);
    setOccasionLevel('normal');
    setOccasionAlcohol('none');
    setOccasionMultiplier(1);
    setOccasionMeal(target.defaultMeal || selectedMeal);
    setOccasionDate(selectedDate);
    setShowOccasionModal(true);
  };
  const [editingLog, setEditingLog] = useState<PreciseLogEntry | null>(null);
  const [isDeletingLog, setIsDeletingLog] = useState(false);
  const [deletingLibraryId, setDeletingLibraryId] = useState<string | null>(null);
  const [selectedPreviewFood, setSelectedPreviewFood] = useState<FoodItem | null>(null);
  const [logAmount, setLogAmount] = useState<number>(100);
  const [selectedMeal, setSelectedMeal] = useState<MealType>('Breakfast');
  const [foodPane, setFoodPane] = useState<'day' | 'grid'>('day');
  const [photoOpen, setPhotoOpen] = useState(false);
  const [logDate, setLogDate] = useState(selectedDate);
  const [isAiScanning, setIsAiScanning] = useState(false);
  const [aiFoodQuery, setAiFoodQuery] = useState('');
  const [isAiTextLoading, setIsAiTextLoading] = useState(false);
  const [labelHint, setLabelHint] = useState<LabelLookup | null>(null);
  const [breakdownItems, setBreakdownItems] = useState<FoodBreakdownItem[]>([]);
  const [refineQuery, setRefineQuery] = useState('');
  const [isAiRefining, setIsAiRefining] = useState(false);
  const [refineError, setRefineError] = useState<string | null>(null);
  const lastScanImageRef = useRef<string | null>(null);
  const [gate, setGate] = useState(readFittrackerGate);
  const nativeIos = isNativeIos();
  const [showKeyInput, setShowKeyInput] = useState(() => !isNativeIos() && !readFittrackerGate());
  const [quickMacros, setQuickMacros] = useState({ name: 'Quick macros', protein: 0, carbs: 0, fats: 0 });
  
  const scanInputRef = useRef<HTMLInputElement>(null);
  const libraryInputRef = useRef<HTMLInputElement>(null);
  const [scanMode, setScanMode] = useState<'none' | 'label' | 'dish'>('none');
  const scanModeRef = useRef<'label' | 'dish'>('dish');
  const [photoNote, setPhotoNote] = useState('');
  const photoNoteRef = useRef('');

  const [newFood, setNewFood] = useState<Partial<FoodItem>>({
    name: '', calories: 0, protein: 0, carbs: 0, fats: 0, isFavorite: false, baseAmount: 100, unit: 'g', category: 'Other'
  });

  useEffect(() => {
    setDeletingLibraryId(null);
  }, [searchTerm]);

  useEffect(() => {
    const latest = readFittrackerGate();
    if (latest !== gate) {
      setGate(latest);
      if (latest) setShowKeyInput(false);
    }
  }, [photoOpen, foodPane]);

  const changeDate = (days: number) => {
    const [y, m, d] = selectedDate.split('-').map(Number);
    const date = new Date(y, m - 1, d);
    date.setDate(date.getDate() + days);
    setSelectedDate(getLocalDateString(date));
  };

  const dayLogs = useMemo(() => 
    foodLogs.filter(log => getLocalDateString(log.timestamp) === selectedDate),
    [foodLogs, selectedDate]
  );

  const dayTotals = useMemo(() => {
    return dayLogs.reduce(
      (acc, b) => {
        const ratio = b.loggedAmount / (b.baseAmount || 100);
        acc.calories += b.calories * ratio;
        acc.protein += b.protein * ratio;
        acc.carbs += b.carbs * ratio;
        acc.fats += b.fats * ratio;
        return acc;
      },
      { calories: 0, protein: 0, carbs: 0, fats: 0 }
    );
  }, [dayLogs]);

  const resolvedGoal = useMemo(
    () => resolveEffectiveDailyGoal(selectedDate, profile, dailyGoals, workouts, goalCycle),
    [selectedDate, profile, dailyGoals, workouts, goalCycle]
  );
  const activeGoal = resolvedGoal.goal;

  const remaining = useMemo(
    () => ({
      calories: Math.round(activeGoal.calories - dayTotals.calories),
      protein: Math.round((activeGoal.protein - dayTotals.protein) * 10) / 10,
      carbs: Math.round((activeGoal.carbs - dayTotals.carbs) * 10) / 10,
      fats: Math.round((activeGoal.fats - dayTotals.fats) * 10) / 10,
    }),
    [activeGoal, dayTotals]
  );

  const groupedLogs = useMemo(() => {
    return MEAL_TYPES.reduce((acc, meal) => {
      acc[meal] = dayLogs.filter(log => log.mealType === meal);
      return acc;
    }, {} as Record<MealType, FoodLogEntry[]>);
  }, [dayLogs]);

  // Logic to unique and search through historical logs
  const historicalLibrary = useMemo(() => {
    const uniqueHistoryMap = new Map<string, FoodLogEntry>();
    
    // Process backwards to get the most recent entries first
    [...foodLogs].reverse().forEach(log => {
      const key = `${log.name}_${log.calories}_${log.protein}`;
      if (!uniqueHistoryMap.has(key)) {
        uniqueHistoryMap.set(key, log);
      }
    });

    const items = Array.from(uniqueHistoryMap.values());
    
    if (!searchTerm) return items.slice(0, 50);
    
    return items.filter(food => 
      food.name.toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [foodLogs, searchTerm]);

  const combinedLibrary = useMemo(() => {
    if (searchSource === 'History') return historicalLibrary;

    const items = [...favorites, ...COMMON_FOOD_DATABASE];
    if (!searchTerm && selectedCategory === 'All') return items.slice(0, 50); 
    
    return items.filter(food => {
      const matchesSearch = food.name.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesCategory = selectedCategory === 'All' || food.category === selectedCategory;
      return matchesSearch && matchesCategory;
    });
  }, [favorites, searchTerm, selectedCategory, searchSource, historicalLibrary]);

  const adjustedPreviewNutrition = useMemo(() => {
    if (!selectedPreviewFood) return null;
    const baseAmount = selectedPreviewFood.baseAmount || 1;
    const ratio = logAmount / baseAmount;
    return {
      ...selectedPreviewFood,
      calories: Math.round(selectedPreviewFood.calories * ratio),
      protein: Math.round(selectedPreviewFood.protein * ratio * 10) / 10,
      carbs: Math.round(selectedPreviewFood.carbs * ratio * 10) / 10,
      fats: Math.round(selectedPreviewFood.fats * ratio * 10) / 10,
    };
  }, [selectedPreviewFood, logAmount]);

  const handleLogFood = (food: FoodItem, amount: number, meal: MealType, dateStr?: string) => {
    const targetDateStr = dateStr || selectedDate;
    const [y, m, d] = targetDateStr.split('-').map(Number);
    const targetDate = new Date(y, m-1, d);
    const now = new Date();
    targetDate.setHours(now.getHours(), now.getMinutes(), now.getSeconds());

    const log: PreciseLogEntry = {
      ...food, // Stores base nutritional data
      timestamp: targetDate.getTime(),
      logInstanceId: Math.random().toString(36).substr(2, 9) + Date.now(),
      loggedAmount: amount,
      mealType: meal
    };
    setFoodLogs(prev => [...prev, log]);
    if (dateStr) setSelectedDate(dateStr); // Sync global date if changed in modal
  };

  const editingOriginalRef = useRef<FoodLogEntry | null>(null);

  const startEditing = (log: PreciseLogEntry) => {
    editingOriginalRef.current = log;
    const ensuredId = log.logInstanceId || `${log.id || 'food'}_${log.timestamp}_${Math.random().toString(36).slice(2, 8)}`;
    setEditingLog({ ...log, logInstanceId: ensuredId }); // Deep copy to prevent live updates until save
    setIsDeletingLog(false);
  };

  const matchesEditingTarget = (log: FoodLogEntry, target: PreciseLogEntry) => {
    const logInstId = (log as PreciseLogEntry).logInstanceId;
    if (logInstId && target.logInstanceId && logInstId === target.logInstanceId) return true;
    return editingOriginalRef.current === log;
  };

  const handleUpdateLog = () => {
    if (!editingLog) return;
    setFoodLogs(prev => prev.map(log => 
      matchesEditingTarget(log, editingLog)
      ? editingLog : log
    ));
    editingOriginalRef.current = null;
    setEditingLog(null);
    setIsDeletingLog(false);
  };

  const withRecalculatedCalories = <T extends { protein?: number; carbs?: number; fats?: number; calories?: number }>(
    current: T,
    patch: Partial<T>
  ): T => {
    const next = { ...current, ...patch };
    if ('protein' in patch || 'carbs' in patch || 'fats' in patch) {
      next.calories = caloriesFromMacros(Number(next.protein) || 0, Number(next.carbs) || 0, Number(next.fats) || 0);
    }
    return next;
  };

  const handleEditAmountChange = (newAmount: number) => {
    if (!editingLog) return;
    setEditingLog({
      ...editingLog,
      loggedAmount: newAmount
    });
  };

  const deleteLocalRecord = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (deletingLibraryId === id) {
      setFavorites(prev => prev.filter(f => f.id !== id));
      setDeletingLibraryId(null);
    } else {
      setDeletingLibraryId(id);
    }
  };

  const finalizeRemoval = () => {
    if (!editingLog) return;
    setFoodLogs(prev => prev.filter(log => !matchesEditingTarget(log, editingLog)));
    editingOriginalRef.current = null;
    setEditingLog(null);
    setIsDeletingLog(false);
  };

  const handleSaveToLibraryFromEdit = () => {
    if (!editingLog) return;
    const food: FoodItem = {
      id: Math.random().toString(36).substr(2, 9),
      name: editingLog.name,
      calories: editingLog.calories,
      protein: editingLog.protein,
      carbs: editingLog.carbs,
      fats: editingLog.fats,
      baseAmount: editingLog.baseAmount || 100,
      unit: editingLog.unit,
      isFavorite: true,
      category: editingLog.category || 'Other'
    };
    setFavorites(prev => [...prev, food]);
  };

  const closeAddModal = () => {
    setShowAddModal(false);
    setBreakdownItems([]);
    setRefineQuery('');
    setRefineError(null);
    lastScanImageRef.current = null;
  };

  const handleItemMultiplier = (itemId: string, multiplier: number) => {
    hapticLight();
    setBreakdownItems((prev) => {
      const next = prev.map((it) => (it.id === itemId ? { ...it, multiplier } : it));
      const totals = sumBreakdownItems(next);
      setNewFood((curr) => ({
        ...curr,
        calories: totals.calories,
        protein: totals.protein,
        carbs: totals.carbs,
        fats: totals.fats,
      }));
      return next;
    });
  };

  const handleRefineEstimate = async () => {
    const correction = refineQuery.trim();
    if (!correction || !labelHint) return;
    if (!gate.trim()) {
      setShowKeyInput(true);
      setRefineError('請先貼入 Gemini API Key（AIza...）或 OpenRouter Key。');
      return;
    }
    setIsAiRefining(true);
    setRefineError(null);
    try {
      const currentSnapshot: LabelLookup = {
        ...labelHint,
        name: newFood.name || labelHint.name,
        calories: Number(newFood.calories) || labelHint.calories,
        protein: Number(newFood.protein) || labelHint.protein,
        carbs: Number(newFood.carbs) || labelHint.carbs,
        fats: Number(newFood.fats) || labelHint.fats,
        items: breakdownItems.length > 0 ? breakdownItems.filter((it) => (it.multiplier ?? 1) > 0) : labelHint.items,
      };
      const updated = await refineFoodEstimate(
        currentSnapshot,
        correction,
        lastScanImageRef.current || undefined,
        gate
      );
      setLabelHint(updated);
      setBreakdownItems(updated.items || []);
      setNewFood((curr) => ({
        ...curr,
        name: updated.name || curr.name,
        calories: updated.calories,
        protein: updated.protein,
        carbs: updated.carbs,
        fats: updated.fats,
        baseAmount: updated.baseAmount || 1,
        unit: updated.unit || 'serving',
      }));
      setRefineQuery('');
      hapticSuccess();
    } catch (err: any) {
      const raw = String(err?.message || err);
      setRefineError(
        raw.includes('INVALID_KEY')
          ? 'API Key 無效或已過期，請檢查再試。'
          : raw || '重新估算失敗，請再試一次。'
      );
    } finally {
      setIsAiRefining(false);
    }
  };

  const handleSaveFavorite = async () => {
    if (!newFood.name) return;
    const food: FoodItem = {
      id: Math.random().toString(36).substr(2, 9),
      name: newFood.name,
      calories: Number(newFood.calories) || 0,
      protein: Number(newFood.protein) || 0,
      carbs: Number(newFood.carbs) || 0,
      fats: Number(newFood.fats) || 0,
      baseAmount: Number(newFood.baseAmount) || 100,
      unit: newFood.unit || 'g',
      isFavorite: true,
      category: newFood.category || 'Other',
    };
    setFavorites(prev => [...prev, food]);
    handleLogFood(food, food.baseAmount || 100, selectedMeal, logDate);
    closeAddModal();
    setNewFood({ name: '', calories: 0, protein: 0, carbs: 0, fats: 0, isFavorite: false, baseAmount: 100, unit: 'g', category: 'Other' });
  };

  const handleSelectFood = (food: FoodItem) => {
    if (deletingLibraryId) return;
    setSelectedPreviewFood(food);
    setLogDate(selectedDate);
    
    // If it's from history, default to the amount logged then, otherwise use baseAmount
    if ('loggedAmount' in food) {
      setLogAmount((food as any).loggedAmount);
      setSelectedMeal((food as any).mealType);
    } else {
      setLogAmount(food.baseAmount || 100);
      const hour = new Date().getHours();
      if (hour < 11) setSelectedMeal('Breakfast');
      else if (hour < 15) setSelectedMeal('Lunch');
      else if (hour < 19) setSelectedMeal('Dinner');
      else setSelectedMeal('Snack');
    }
  };

  const handleScanImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const file = input.files?.[0];
    const mode = scanModeRef.current;
    if (!file) return;
    if (!gate.trim()) {
      alert('請先貼入 Google Gemini API Key（AIza...）或 OpenRouter Key。');
      setShowKeyInput(true);
      setScanMode('none');
      input.value = '';
      return;
    }
    setIsAiScanning(true);
    const blank = {
      found: false,
      name: mode === 'label' ? 'Label photo' : 'Food photo',
      calories: 0,
      protein: 0,
      carbs: 0,
      fats: 0,
      baseAmount: 1,
      unit: 'serving',
      portionNote: '',
      sourceUrl: '',
      sourceTitle: '',
      message: '相片估算失敗。數字留空，可以自己填。',
    };
    const failModal = (message: string) => {
      setLabelHint({ ...blank, message });
      setBreakdownItems([]);
      setRefineQuery('');
      setRefineError(null);
      lastScanImageRef.current = null;
      setNewFood({
        name: blank.name,
        calories: 0,
        protein: 0,
        carbs: 0,
        fats: 0,
        baseAmount: 1,
        unit: 'serving',
        category: 'Other',
        isFavorite: false,
      });
      setShowAddModal(true);
    };
    try {
      const prepared = await preparePhotoUpload(file);
      if (!prepared.startsWith('data:image/')) {
        const mb = Math.round(file.size / 100_000) / 10;
        const kind = (file.type || file.name || 'notype').slice(0, 24);
        failModal(kind.includes('dng') || kind.includes('adobe')
          ? `ProRAW 抽唔到 preview (v7 ${mb}MB)。用相機影一張。`
          : `呢張相送唔到 (v7 ${mb}MB ${kind})。用相機影一張近啲。`);
        return;
      }
      const head = prepared.slice(0, 40);
      const mimeType = head.includes('image/png')
        ? 'image/png'
        : head.includes('image/webp')
          ? 'image/webp'
          : head.includes('image/heic')
            ? 'image/heic'
            : head.includes('image/heif')
              ? 'image/heif'
              : 'image/jpeg';
      const uploadImage = prepared;
      if (!uploadImage || uploadImage.length > PHOTO_MAX_DATA_CHARS) {
        failModal('壓縮之後仍然太大。影近啲再試。');
        return;
      }
      const note = photoNoteRef.current.trim().slice(0, 180);
      lastScanImageRef.current = uploadImage;
      const result = await estimateFromPhoto(uploadImage, mode, gate, mimeType, note);
      const tagged = note
        ? { ...result, portionNote: [result.portionNote, `你寫：${note}`].filter(Boolean).join(' ') }
        : result;
      const usable = tagged.found || tagged.estimated || tagged.calories > 0 || tagged.protein > 0 || tagged.carbs > 0 || tagged.fats > 0;
      setLabelHint(tagged);
      setBreakdownItems(tagged.items || []);
      setRefineQuery('');
      setRefineError(null);
      setNewFood({
        name: usable ? tagged.name : blank.name,
        calories: usable ? tagged.calories : 0,
        protein: usable ? tagged.protein : 0,
        carbs: usable ? tagged.carbs : 0,
        fats: usable ? tagged.fats : 0,
        baseAmount: usable ? tagged.baseAmount : 1,
        unit: usable ? tagged.unit : 'serving',
        category: 'Other',
        isFavorite: false,
      });
      setShowAddModal(true);
    } catch (err: any) {
      console.error('AI Scan failed:', err);
      const rawMsg = String(err?.message || err);
      const denied = rawMsg.includes('GATE_REQUIRED') || rawMsg.includes('KEY_REQUIRED') || rawMsg.includes('INVALID_KEY');
      const aborted = String(err?.name || err).includes('Abort') || rawMsg.includes('aborted') || rawMsg.includes('ABORTED');
      if (denied) setShowKeyInput(true);
      const detail = rawMsg.includes('INVALID_KEY')
        ? 'API Key 無效或已過期，請檢查 Gemini / OpenRouter Key 再試。'
        : denied
          ? '請先貼入 Google Gemini API Key（AIza...）或 OpenRouter Key。'
          : aborted
            ? '等太耐。用一張細啲嘅相再試。'
            : (rawMsg.trim() || blank.message);
      setLabelHint({ ...blank, message: detail });
      setBreakdownItems([]);
      setRefineQuery('');
      setRefineError(null);
      lastScanImageRef.current = null;
      setNewFood({
        name: blank.name,
        calories: 0,
        protein: 0,
        carbs: 0,
        fats: 0,
        baseAmount: 1,
        unit: 'serving',
        category: 'Other',
        isFavorite: false,
      });
      setShowAddModal(true);
    } finally {
      setIsAiScanning(false);
      setScanMode('none');
      setPhotoOpen(false);
      input.value = '';
    }
  };

  const handleAiTextEstimate = async () => {
    const q = aiFoodQuery.trim();
    if (!q) return;
    if (!gate.trim()) {
      setShowKeyInput(true);
      setLabelHint({
        found: false,
        name: q,
        calories: 0,
        protein: 0,
        carbs: 0,
        fats: 0,
        baseAmount: 1,
        unit: 'serving',
        portionNote: '',
        sourceUrl: '',
        sourceTitle: '',
        message: '請先貼入 Google Gemini API Key（AIza...）或 OpenRouter Key。',
      });
      return;
    }
    setIsAiTextLoading(true);
    setLabelHint(null);
    lastScanImageRef.current = null;
    try {
      const result = await lookupNutritionLabel(q, gate);
      const usable = result.found || result.estimated || result.calories > 0 || result.protein > 0 || result.carbs > 0 || result.fats > 0;
      setLabelHint(result);
      setBreakdownItems(result.items || []);
      setRefineQuery('');
      setRefineError(null);
      setNewFood({
        name: usable ? result.name : q,
        calories: usable ? result.calories : 0,
        protein: usable ? result.protein : 0,
        carbs: usable ? result.carbs : 0,
        fats: usable ? result.fats : 0,
        baseAmount: usable ? result.baseAmount : 1,
        unit: usable ? result.unit : 'serving',
        category: 'Other',
        isFavorite: false,
        imageUrl: undefined,
      });
      setShowAddModal(true);
    } catch (err: any) {
      console.error(err);
      const raw = String(err?.message || err);
      const invalid = raw.includes('INVALID_KEY');
      const denied = invalid || raw.includes('GATE_REQUIRED') || raw.includes('KEY_REQUIRED');
      if (denied) setShowKeyInput(true);
      const friendly = raw && !denied && !raw.includes('LOOKUP_FAILED') && !raw.includes('Origin') && !raw.includes('Failed to fetch') && !raw.includes('Load failed') && raw.length < 220 ? raw : '';
      const missed: LabelLookup = {
        found: false,
        name: q,
        calories: 0,
        protein: 0,
        carbs: 0,
        fats: 0,
        baseAmount: 1,
        unit: 'serving',
        portionNote: '',
        sourceUrl: '',
        sourceTitle: '',
        message: invalid
          ? 'API Key 無效或已過期，請檢查 Gemini / OpenRouter Key。'
          : denied
            ? '請先貼入 Google Gemini API Key（AIza...）或 OpenRouter Key。'
            : (friendly || 'AI 估算失敗。數字留空，可以開 Google 或者自己填。'),
      };
      setLabelHint(missed);
      setBreakdownItems([]);
      setRefineQuery('');
      setRefineError(null);
      setNewFood({
        name: q,
        calories: 0,
        protein: 0,
        carbs: 0,
        fats: 0,
        baseAmount: 1,
        unit: 'serving',
        category: 'Other',
        isFavorite: false,
      });
      setShowAddModal(true);
    } finally {
      setIsAiTextLoading(false);
    }
  };

  const handleQuickMacroLog = () => {
    const p = Number(quickMacros.protein) || 0;
    const c = Number(quickMacros.carbs) || 0;
    const f = Number(quickMacros.fats) || 0;
    if (p === 0 && c === 0 && f === 0) return;
    const cal = caloriesFromMacros(p, c, f);
    const food: FoodItem = {
      id: Math.random().toString(36).substr(2, 9) + Date.now(),
      name: quickMacros.name.trim() || 'Quick macros',
      calories: cal,
      protein: p,
      carbs: c,
      fats: f,
      baseAmount: 1,
      unit: 'entry',
      isFavorite: false,
      category: 'Other',
    };
    handleLogFood(food, 1, selectedMeal, selectedDate);
    setQuickMacros({ name: 'Quick macros', protein: 0, carbs: 0, fats: 0 });
  };

  const viewed = (() => {
    const [y, m, d] = selectedDate.split('-').map(Number);
    return new Date(y, (m || 1) - 1, d || 1);
  })();
  const isToday = selectedDate === getLocalDateString(new Date());
  const dateLabel = `${viewed.getMonth() + 1}月${viewed.getDate()}日 ${WEEKDAY_ZH[viewed.getDay()]}`;
  const mealKcal = (meal: MealType) =>
    Math.round((groupedLogs[meal] || []).reduce((sum, log) => sum + log.calories * (log.loggedAmount / (log.baseAmount || 100)), 0));
  const openMeal = (meal: MealType) => {
    setSelectedMeal(meal);
    setFoodPane('grid');
  };
  const openManual = () => {
    setLabelHint(null);
    setBreakdownItems([]);
    setRefineQuery('');
    setRefineError(null);
    lastScanImageRef.current = null;
    setNewFood({ name: '', calories: 0, protein: 0, carbs: 0, fats: 0, isFavorite: false, baseAmount: 100, unit: 'g', category: 'Other' });
    setLogDate(selectedDate);
    setShowAddModal(true);
  };

  return (
    <div className="space-y-3 tnum">
      <input
        type="file"
        accept="image/*,.heic,.heif,image/heic,image/heif,image/jpeg,image/png"
        capture="environment"
        className="hidden"
        ref={scanInputRef}
        onChange={handleScanImage}
      />
      <input
        type="file"
        accept="image/*,.heic,.heif,image/heic,image/heif,image/jpeg,image/png"
        className="hidden"
        ref={libraryInputRef}
        onChange={handleScanImage}
      />

      {/* Editorial Top Rule Bar */}
      <div className="flex items-center justify-between pb-2 border-b border-[#171717]">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => changeDate(-1)}
            className="p-1 -ml-1 text-[#57534E] hover:text-[#171717]"
            aria-label="Previous day"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="text-[15px] font-bold tracking-tight">{dateLabel}</span>
          {isToday && <span className="font-mono text-[11px] text-[#57534E] ml-1">今日</span>}
          <button
            type="button"
            onClick={() => changeDate(1)}
            className="p-1 text-[#57534E] hover:text-[#171717]"
            aria-label="Next day"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center border border-[#CFCBC0] rounded p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setFoodPane('day')}
            className={`px-2.5 py-0.5 rounded-sm font-medium transition-colors ${
              foodPane === 'day' ? 'bg-[#171717] text-[#F5F5F1]' : 'text-[#57534E]'
            }`}
          >
            日誌
          </button>
          <button
            type="button"
            onClick={() => setFoodPane('grid')}
            className={`px-2.5 py-0.5 rounded-sm font-medium transition-colors ${
              foodPane === 'grid' ? 'bg-[#171717] text-[#F5F5F1]' : 'text-[#57534E]'
            }`}
          >
            搜尋 / AI
          </button>
        </div>
      </div>

      {/* Compact Remaining Quota & Action Strip (shared top summary) */}
      <div className="py-2 border-b border-[#DCDAD2] flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-xs text-[#57534E]">
              今日剩餘配額{profile.weight > 0 ? ` · ${profile.weight}kg` : ''}
            </span>
            {resolvedGoal.source === 'cycle-training' && (
              <span className="font-mono text-[10px] px-1.5 py-0.5 bg-[#171717] text-[#F5F5F1] rounded-sm font-semibold">
                訓練日
              </span>
            )}
            {resolvedGoal.source === 'cycle-rest' && (
              <span className="font-mono text-[10px] px-1.5 py-0.5 bg-[#ECEBE4] border border-[#CFCBC0] rounded-sm text-[#57534E]">
                休息日
              </span>
            )}
          </div>
          <div className="flex items-baseline gap-2 mt-0.5">
            <span
              className={`font-mono text-[28px] leading-none font-bold tracking-tight ${
                remaining.calories < 0 ? 'text-[#9F2F2D]' : 'text-[#171717]'
              }`}
            >
              {remaining.calories.toLocaleString()}
            </span>
            <span className="font-mono text-xs text-[#57534E]">
              KCAL（{Math.round(dayTotals.calories)}/{Math.round(activeGoal.calories)}）
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
          <button
            type="button"
            onClick={() => openOccasionModal()}
            className="px-2.5 py-1.5 rounded border border-[#CFCBC0] bg-[#FAF9F6] hover:border-[#171717] text-xs font-medium text-[#171717] whitespace-nowrap"
            title="香港難計場合估算（飲宴、自助餐、打邊爐、飲茶、兩餸飯等）"
          >
            難計場合估算
          </button>
          <button
            type="button"
            onClick={openManual}
            className="px-2.5 py-1.5 rounded border border-[#CFCBC0] bg-[#ECEBE4] text-xs font-medium text-[#171717] whitespace-nowrap"
          >
            手動
          </button>
          <button
            type="button"
            onClick={() => setPhotoOpen(true)}
            className="px-2.5 py-1.5 rounded bg-[#171717] text-[#F5F5F1] text-xs font-medium flex items-center gap-1 active:scale-[0.98] whitespace-nowrap"
          >
            <Camera className="w-3.5 h-3.5" />
            <span>AI 影相</span>
          </button>
        </div>
      </div>

      {/* Single-Row Monospace Macro Strip */}
      <div className="grid grid-cols-3 gap-3 py-1.5 border-b border-[#DCDAD2] font-mono text-xs">
        {[
          { label: 'P', cur: dayTotals.protein, goal: activeGoal.protein },
          { label: 'C', cur: dayTotals.carbs, goal: activeGoal.carbs },
          { label: 'F', cur: dayTotals.fats, goal: activeGoal.fats },
        ].map((m) => {
          const pct = Math.min(100, Math.max(0, (m.cur / (m.goal || 1)) * 100));
          const over = m.cur > m.goal;
          return (
            <div key={m.label} className="space-y-1">
              <div className="flex justify-between">
                <span className="text-[#57534E]">{m.label}</span>
                <span>
                  <b className={over ? 'text-[#9F2F2D]' : 'text-[#171717]'}>{Math.round(m.cur * 10) / 10}</b>
                  <span className="text-[#78716C]">/{m.goal}g</span>
                </span>
              </div>
              <div className="h-[2px] bg-[#E2E0D8]">
                <div className={`h-full ${over ? 'bg-[#9F2F2D]' : 'bg-[#171717]'}`} style={{ width: `${pct}%` }} />
              </div>
            </div>
          );
        })}
      </div>

      {/* PANE 1: DAY LOGBOOK — Every meal and every logged item visible cleanly */}
      {foodPane === 'day' && (
        <div className="divide-y divide-[#DCDAD2] border-b border-[#DCDAD2]">
          {MEAL_TYPES.map((meal) => {
            const logs = groupedLogs[meal] || [];
            const kcal = mealKcal(meal);
            return (
              <div key={meal} className="py-2.5 space-y-1.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-baseline gap-2">
                    <span className="text-[13px] font-bold">{MEAL_LABELS_ZH[meal]}</span>
                    <span className="font-mono text-xs text-[#57534E]">{kcal > 0 ? `${kcal} kcal` : '未記錄'}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => openMeal(meal)}
                    className="font-mono text-xs text-[#171717] hover:underline px-1.5 py-0.5"
                  >
                    + 加食物
                  </button>
                </div>

                {logs.length > 0 && (
                  <div className="divide-y divide-[#E7E5DE] border-t border-[#E7E5DE]">
                    {logs.map((log) => {
                      const ratio = log.loggedAmount / (log.baseAmount || 100);
                      return (
                        <button
                          type="button"
                          key={(log as PreciseLogEntry).logInstanceId || log.timestamp}
                          onClick={() => startEditing(log as PreciseLogEntry)}
                          className="w-full py-1.5 flex items-center justify-between gap-2 text-left hover:bg-[#ECEBE4]/60 px-1 -mx-1 rounded-sm transition-colors"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-medium text-[#171717] truncate">
                              {log.name}{' '}
                              <span className="font-mono text-[11px] text-[#78716C]">
                                ({log.loggedAmount}
                                {log.unit})
                              </span>
                            </p>
                            <p className="font-mono text-[11px] text-[#78716C]">
                              P{Math.round(log.protein * ratio)} · C{Math.round(log.carbs * ratio)} · F{Math.round(log.fats * ratio)}
                            </p>
                          </div>
                          <span className="font-mono text-xs font-semibold text-[#171717] shrink-0">
                            {Math.round(log.calories * ratio)} kcal
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* PANE 2: SEARCH / AI / QUICK MACROS */}
      {foodPane === 'grid' && (
        <div className="space-y-4">
          {/* Meal Selector Strip */}
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#DCDAD2]">
            <div className="flex items-center gap-1">
              <span className="text-xs text-[#57534E] mr-1">寫入餐別：</span>
              {MEAL_TYPES.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setSelectedMeal(m)}
                  className={`px-2 py-1 rounded text-xs font-medium transition-colors ${
                    selectedMeal === m ? 'bg-[#171717] text-[#F5F5F1]' : 'bg-[#ECEBE4] text-[#57534E]'
                  }`}
                >
                  {MEAL_LABELS_ZH[m]}
                </button>
              ))}
            </div>
            <button type="button" onClick={openManual} className="text-xs font-semibold underline text-[#171717] shrink-0">
              自訂食物
            </button>
          </div>

          {/* 1. AI Text + Photo Direct Gemini / OpenRouter Block */}
          <section className="pb-3.5 border-b border-[#DCDAD2] space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <span className="text-[13px] font-bold">AI 營養估算（文字 / 相片）</span>
                {gate.trim() && (
                  <span className="px-1.5 py-0.5 rounded bg-[#ECEBE4] border border-[#CFCBC0] font-mono text-[10px] text-[#57534E]">
                    {detectAiProvider(gate) === 'gemini' ? 'Gemini' : 'OpenRouter'}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setShowKeyInput((v) => !v)}
                className="text-xs font-medium underline text-[#57534E] hover:text-[#171717]"
              >
                {showKeyInput
                  ? '收起 Key'
                  : gate.trim()
                  ? '更改 Key'
                  : nativeIos
                  ? '設定 AI Key'
                  : '設定 Gemini Key'}
              </button>
            </div>

            {((!nativeIos && !gate.trim()) || showKeyInput) ? (
              <div className="space-y-1">
                <input
                  type="password"
                  autoComplete="off"
                  className="w-full px-2.5 py-1.5 bg-[#FAF9F6] border border-[#CFCBC0] rounded font-mono text-xs outline-none focus:border-[#171717]"
                  placeholder="貼入 Gemini Key (AQ... / AIza...) 或 OpenRouter Key"
                  value={gate}
                  onChange={(e) => {
                    setGate(e.target.value);
                    saveFittrackerGate(e.target.value);
                  }}
                />
                <p className="text-[11px] text-[#78716C] leading-snug">
                  推薦用 Gemini（香港免 VPN 東京中轉）：
                  <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer" className="underline text-[#171717]">
                    aistudio.google.com/apikey
                  </a>{' '}
                  （貼 <span className="font-mono">AIza...</span> 即用，亦相容 OpenRouter Key）
                </p>
              </div>
            ) : nativeIos && !gate.trim() ? (
              <p className="text-[11px] text-[#78716C] leading-snug">
                進階選填：未設定 AI Key 仍可直接使用下方「難計場合估算」、香港食物庫及手動記錄；如需啟用 AI 估算，請按右上角「設定 AI Key」。
              </p>
            ) : null}

            <div className="flex gap-1.5">
              <input
                type="text"
                className="flex-1 min-w-0 px-2.5 py-1.5 bg-[#FAF9F6] border border-[#CFCBC0] rounded text-xs font-medium outline-none focus:border-[#171717]"
                placeholder="例如：叉燒油雞髀飯走汁去皮 / 維他檸檬茶 250ml"
                value={aiFoodQuery}
                onChange={(e) => setAiFoodQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleAiTextEstimate();
                }}
              />
              <button
                type="button"
                onClick={handleAiTextEstimate}
                disabled={isAiTextLoading || !aiFoodQuery.trim()}
                className="px-3 py-1.5 bg-[#171717] text-[#F5F5F1] rounded text-xs font-semibold disabled:opacity-40 flex items-center gap-1 shrink-0"
              >
                {isAiTextLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>AI 估算</span>
              </button>
              <button
                type="button"
                onClick={() => aiFoodQuery.trim() && window.open(googleNutritionSearchUrl(aiFoodQuery.trim()), '_blank', 'noopener,noreferrer')}
                disabled={!aiFoodQuery.trim()}
                className="px-2.5 py-1.5 border border-[#CFCBC0] bg-[#ECEBE4] rounded text-xs font-medium disabled:opacity-40 shrink-0"
              >
                Google
              </button>
            </div>

            <div className="flex flex-col sm:flex-row gap-1.5">
              <input
                type="text"
                className="flex-1 px-2.5 py-1.5 bg-[#FAF9F6] border border-[#CFCBC0] rounded text-xs outline-none focus:border-[#171717]"
                placeholder="影相補充（選填）：半碟飯、少油、走汁"
                maxLength={180}
                value={photoNote}
                disabled={isAiScanning}
                onChange={(e) => {
                  photoNoteRef.current = e.target.value;
                  setPhotoNote(e.target.value);
                }}
              />
              <div className="grid grid-cols-3 gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    if (!gate.trim()) {
                      setShowKeyInput(true);
                      return;
                    }
                    scanModeRef.current = 'dish';
                    setScanMode('dish');
                    libraryInputRef.current?.click();
                  }}
                  disabled={isAiScanning || !gate.trim()}
                  className="px-2.5 py-1.5 border border-[#CFCBC0] bg-[#ECEBE4] rounded text-xs font-medium disabled:opacity-40"
                >
                  相簿
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!gate.trim()) {
                      setShowKeyInput(true);
                      return;
                    }
                    scanModeRef.current = 'label';
                    setScanMode('label');
                    scanInputRef.current?.click();
                  }}
                  disabled={isAiScanning || !gate.trim()}
                  className="px-2.5 py-1.5 border border-[#CFCBC0] bg-[#ECEBE4] rounded text-xs font-medium disabled:opacity-40"
                >
                  標籤
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!gate.trim()) {
                      setShowKeyInput(true);
                      return;
                    }
                    scanModeRef.current = 'dish';
                    setScanMode('dish');
                    scanInputRef.current?.click();
                  }}
                  disabled={isAiScanning || !gate.trim()}
                  className="px-2.5 py-1.5 bg-[#171717] text-[#F5F5F1] rounded text-xs font-medium disabled:opacity-40"
                >
                  {isAiScanning ? '分析中...' : '影食物'}
                </button>
              </div>
            </div>

            {labelHint && !showAddModal && !labelHint.found && (
              <p className="text-xs text-[#9F2F2D] font-medium">{labelHint.message}</p>
            )}
          </section>

          {/* 1.5. Hong Kong Hard-to-Count Occasion Quick Presets (Banquet / Buffet / Hotpot / Dim Sum...) */}
          <section className="pb-3.5 border-b border-[#DCDAD2] space-y-2">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[13px] font-bold">香港難計場合快填（免秤重）</span>
              <span className="font-mono text-[10px] text-[#78716C]">飲宴 / 自助餐 / 打邊爐</span>
            </div>
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 custom-scrollbar whitespace-nowrap">
              {HK_OCCASION_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => openOccasionModal(preset)}
                  className="px-2.5 py-1.5 bg-[#FAF9F6] border border-[#CFCBC0] hover:border-[#171717] rounded text-xs font-medium text-[#171717] shrink-0 transition-colors"
                >
                  <span>{preset.shortLabel}</span>
                  <span className="font-mono text-[10px] text-[#78716C] ml-1.5">
                    ~{preset.tiers.normal.calories}
                  </span>
                </button>
              ))}
            </div>
          </section>

          {/* 2. Quick Add Macros (1 compact block) */}
          <section className="pb-3.5 border-b border-[#DCDAD2] space-y-2">
            <div className="flex items-baseline justify-between">
              <span className="text-[13px] font-bold">快速直接入克數（P / C / F）</span>
              <span className="font-mono text-xs text-[#57534E]">
                = {caloriesFromMacros(quickMacros.protein, quickMacros.carbs, quickMacros.fats)} kcal
              </span>
            </div>
            <div className="grid grid-cols-12 gap-1.5 items-center">
              <input
                type="text"
                className="col-span-4 px-2 py-1.5 bg-[#FAF9F6] border border-[#CFCBC0] rounded text-xs outline-none focus:border-[#171717]"
                placeholder="名稱"
                value={quickMacros.name}
                onChange={(e) => setQuickMacros({ ...quickMacros, name: e.target.value })}
              />
              <input
                type="number"
                className="col-span-2 px-2 py-1.5 bg-[#FAF9F6] border border-[#CFCBC0] rounded font-mono text-xs text-center outline-none focus:border-[#171717]"
                placeholder="P"
                value={quickMacros.protein || ''}
                onFocus={(e) => e.target.select()}
                onChange={(e) => setQuickMacros({ ...quickMacros, protein: Number(e.target.value) || 0 })}
              />
              <input
                type="number"
                className="col-span-2 px-2 py-1.5 bg-[#FAF9F6] border border-[#CFCBC0] rounded font-mono text-xs text-center outline-none focus:border-[#171717]"
                placeholder="C"
                value={quickMacros.carbs || ''}
                onFocus={(e) => e.target.select()}
                onChange={(e) => setQuickMacros({ ...quickMacros, carbs: Number(e.target.value) || 0 })}
              />
              <input
                type="number"
                className="col-span-2 px-2 py-1.5 bg-[#FAF9F6] border border-[#CFCBC0] rounded font-mono text-xs text-center outline-none focus:border-[#171717]"
                placeholder="F"
                value={quickMacros.fats || ''}
                onFocus={(e) => e.target.select()}
                onChange={(e) => setQuickMacros({ ...quickMacros, fats: Number(e.target.value) || 0 })}
              />
              <button
                type="button"
                onClick={handleQuickMacroLog}
                className="col-span-2 py-1.5 bg-[#171717] text-[#F5F5F1] rounded text-xs font-semibold"
              >
                加入
              </button>
            </div>
          </section>

          {/* 3. Inline Selected Food Preview Bar (replaces oversized 500px card) */}
          {selectedPreviewFood && adjustedPreviewNutrition && (
            <section className="p-3 bg-[#ECEBE4] border border-[#171717] rounded space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs text-[#57534E]">{selectedPreviewFood.category || '食物庫'}</p>
                  <h3 className="text-sm font-bold text-[#171717]">{selectedPreviewFood.name}</h3>
                </div>
                <button onClick={() => setSelectedPreviewFood(null)} className="text-[#57534E] hover:text-[#171717]">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] text-[#57534E] mb-0.5">份量（{selectedPreviewFood.unit}）</label>
                  <input
                    type="number"
                    className="w-full px-2.5 py-1.5 bg-[#FAF9F6] border border-[#CFCBC0] rounded font-mono text-sm font-bold outline-none focus:border-[#171717]"
                    value={logAmount === 0 ? '' : logAmount}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => setLogAmount(e.target.value === '' ? 0 : Number(e.target.value))}
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#57534E] mb-0.5">餐別</label>
                  <select
                    className="w-full px-2.5 py-1.5 bg-[#FAF9F6] border border-[#CFCBC0] rounded text-xs font-semibold outline-none focus:border-[#171717]"
                    value={selectedMeal}
                    onChange={(e) => setSelectedMeal(e.target.value as MealType)}
                  >
                    {MEAL_TYPES.map((m) => (
                      <option key={m} value={m}>
                        {MEAL_LABELS_ZH[m]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="flex items-center justify-between pt-1 border-t border-[#CFCBC0]">
                <span className="font-mono text-xs">
                  <b>{adjustedPreviewNutrition.calories} kcal</b> · P{adjustedPreviewNutrition.protein}g · C{adjustedPreviewNutrition.carbs}g · F
                  {adjustedPreviewNutrition.fats}g
                </span>
                <button
                  type="button"
                  onClick={() => {
                    handleLogFood(selectedPreviewFood, logAmount, selectedMeal, logDate);
                    setSelectedPreviewFood(null);
                    setFoodPane('day');
                  }}
                  className="px-3 py-1.5 bg-[#171717] text-[#F5F5F1] rounded text-xs font-semibold"
                >
                  寫入{MEAL_LABELS_ZH[selectedMeal]}
                </button>
              </div>
            </section>
          )}

          {/* 4. Food Database & History Divided Ledger */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center border border-[#CFCBC0] rounded p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setSearchSource('Database')}
                  className={`px-2.5 py-0.5 rounded-sm font-medium ${
                    searchSource === 'Database' ? 'bg-[#171717] text-[#F5F5F1]' : 'text-[#57534E]'
                  }`}
                >
                  內置食物庫
                </button>
                <button
                  type="button"
                  onClick={() => setSearchSource('History')}
                  className={`px-2.5 py-0.5 rounded-sm font-medium ${
                    searchSource === 'History' ? 'bg-[#171717] text-[#F5F5F1]' : 'text-[#57534E]'
                  }`}
                >
                  最近食過
                </button>
              </div>

              {searchSource === 'Database' && (
                <select
                  className="px-2 py-1 bg-[#FAF9F6] border border-[#CFCBC0] rounded text-xs outline-none"
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value)}
                >
                  <option value="All">全部分類</option>
                  <option value="Main">主食 / 飯麵</option>
                  <option value="Protein">肉類 / 蛋白質</option>
                  <option value="Vegetables">蔬菜</option>
                  <option value="Grains">五穀 / 麵包</option>
                  <option value="Snacks">小食</option>
                  <option value="Drinks">飲品</option>
                  <option value="Soups">湯水</option>
                  <option value="Dairy">奶類</option>
                  <option value="Fats">油脂</option>
                </select>
              )}
            </div>

            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#78716C] w-3.5 h-3.5" />
              <input
                type="text"
                placeholder={searchSource === 'Database' ? '搜尋 譚仔、麥當勞、茶記、雞胸...' : '搜尋過往飲食紀錄...'}
                className="w-full pl-8 pr-3 py-1.5 bg-[#FAF9F6] border border-[#CFCBC0] rounded text-xs outline-none focus:border-[#171717]"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>

            <div className="divide-y divide-[#DCDAD2] border-t border-b border-[#DCDAD2] max-h-[380px] overflow-y-auto custom-scrollbar">
              {combinedLibrary.length === 0 ? (
                <p className="py-8 text-center text-xs text-[#78716C]">搵唔到相符食物，可用上方 AI 估算或自訂輸入。</p>
              ) : (
                combinedLibrary.map((food) => {
                  const isPersonal = favorites.some((f) => f.id === food.id);
                  const isBeingDeleted = deletingLibraryId === food.id;
                  const isHistoryItem = 'loggedAmount' in food;
                  return (
                    <div
                      key={food.id + (isHistoryItem ? (food as any).timestamp : '')}
                      onClick={() => handleSelectFood(food)}
                      className={`py-2 px-1 flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                        isBeingDeleted ? 'bg-[#FDEBEC]' : 'hover:bg-[#ECEBE4]/70'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-[#171717] truncate">{food.name}</p>
                        <p className="font-mono text-[11px] text-[#78716C]">
                          P{food.protein} C{food.carbs} F{food.fats} · {isHistoryItem ? (food as any).loggedAmount : food.baseAmount}
                          {food.unit}
                          {isHistoryItem && ` · ${getLocalDateString((food as any).timestamp)}`}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-mono text-xs font-semibold">{food.calories} kcal</span>
                        {isPersonal && !isHistoryItem && (
                          <button
                            type="button"
                            onClick={(e) => deleteLocalRecord(e, food.id)}
                            className={`p-1 rounded ${isBeingDeleted ? 'bg-[#9F2F2D] text-white' : 'text-[#78716C] hover:text-[#9F2F2D]'}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <Plus className="w-3.5 h-3.5 text-[#171717]" />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </section>
        </div>
      )}

      {/* Compact Manual / Confirm AI Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-[300] flex items-center justify-center p-3 pb-[calc(1rem+env(safe-area-inset-bottom))] bg-[#171717]/50">
          <div className="bg-[#F5F5F1] border border-[#171717] rounded-md w-full max-w-md p-4 max-h-[82dvh] overflow-y-auto custom-scrollbar space-y-3.5">
            <div className="flex justify-between items-center pb-2 border-b border-[#171717]">
              <h2 className="text-sm font-bold">
                {labelHint?.found ? '確認營養標籤' : labelHint ? '確認 AI 拆件估算' : '手動新增食物'}
              </h2>
              <button onClick={closeAddModal} className="text-[#57534E] hover:text-[#171717]">
                <X className="w-4 h-4" />
              </button>
            </div>

            {labelHint && (
              <div
                className={`p-2.5 rounded border text-xs space-y-1.5 ${
                  labelHint.found
                    ? 'bg-[#EDF3EC] border-[#B8D4BC] text-[#2E5A36]'
                    : 'bg-[#ECEBE4] border-[#CFCBC0] text-[#171717]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="font-semibold leading-snug">{labelHint.message || '確認數字後寫入日誌。'}</p>
                  {labelHint.confidence && (
                    <span
                      className={`shrink-0 px-1.5 py-0.5 rounded font-mono text-[10px] font-semibold border ${
                        labelHint.confidence === 'high'
                          ? 'bg-[#EDF3EC] text-[#2E5A36] border-[#B8D4BC]'
                          : labelHint.confidence === 'low'
                          ? 'bg-[#FDEBEC] text-[#9F2F2D] border-[#E6B8B7]'
                          : 'bg-[#FAF9F6] text-[#57534E] border-[#CFCBC0]'
                      }`}
                    >
                      {labelHint.confidence === 'high'
                        ? '高信心'
                        : labelHint.confidence === 'low'
                        ? '粗略估算'
                        : '中等信心'}
                    </span>
                  )}
                </div>
                {labelHint.scaleCue && (
                  <p className="text-[11px] text-[#57534E]">比例參考：{labelHint.scaleCue}</p>
                )}
                {labelHint.portionNote && <p className="text-[#57534E] leading-snug">{labelHint.portionNote}</p>}
                {labelHint.sourceUrl && (
                  <a href={labelHint.sourceUrl} target="_blank" rel="noopener noreferrer" className="block underline break-all">
                    {labelHint.sourceTitle || labelHint.sourceUrl}
                  </a>
                )}
                {!labelHint.found && (newFood.name || '').trim() && !/^(Food photo|Label photo)$/i.test(newFood.name || '') && (
                  <a
                    href={googleNutritionSearchUrl(newFood.name || '')}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-block underline font-semibold pt-0.5"
                  >
                    喺 Google 搜尋核對
                  </a>
                )}
              </div>
            )}

            {/* Itemized Breakdown & Live Portion Multiplier Controls */}
            {breakdownItems.length > 0 && (
              <div className="p-2.5 rounded border border-[#CFCBC0] bg-[#FAF9F6] space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-[#171717]">逐項拆件明細（點選即改份量）</span>
                  <span className="font-mono text-[10px] text-[#78716C]">{breakdownItems.length} 項合計</span>
                </div>
                <div className="divide-y divide-[#E6E4DC]">
                  {breakdownItems.map((item) => {
                    const mult = item.multiplier ?? 1;
                    const scaledKcal = Math.round(item.calories * mult);
                    const scaledP = Math.round(item.protein * mult * 10) / 10;
                    const scaledC = Math.round(item.carbs * mult * 10) / 10;
                    const scaledF = Math.round(item.fats * mult * 10) / 10;
                    return (
                      <div key={item.id} className={`py-1.5 first:pt-0 last:pb-0 space-y-1 ${mult === 0 ? 'opacity-45' : ''}`}>
                        <div className="flex items-baseline justify-between gap-2">
                          <div className="min-w-0 flex items-center gap-1.5 flex-wrap">
                            <span className={`text-xs font-semibold text-[#171717] ${mult === 0 ? 'line-through' : ''}`}>
                              {item.name}
                            </span>
                            {item.isHiddenOilOrSauce && (
                              <span className="px-1 py-0.2 rounded bg-[#ECEBE4] border border-[#CFCBC0] text-[9px] text-[#57534E]">
                                油/醬
                              </span>
                            )}
                            <span className="text-[11px] text-[#78716C]">{item.portion}</span>
                          </div>
                          <span className="font-mono text-[11px] font-semibold text-[#171717] shrink-0">
                            {scaledKcal} kcal
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[10px] text-[#78716C]">
                            P {scaledP}g · C {scaledC}g · F {scaledF}g
                          </span>
                          <div className="flex items-center gap-1 shrink-0">
                            {[
                              { label: '走', val: 0 },
                              { label: '半', val: 0.5 },
                              { label: '1x', val: 1 },
                              { label: '1.5x', val: 1.5 },
                            ].map((opt) => (
                              <button
                                key={opt.label}
                                type="button"
                                onClick={() => handleItemMultiplier(item.id, opt.val)}
                                className={`px-1.5 py-0.5 rounded font-mono text-[10px] border transition-colors ${
                                  mult === opt.val
                                    ? 'bg-[#171717] text-[#F5F5F1] border-[#171717]'
                                    : 'bg-[#F5F5F1] text-[#57534E] border-[#CFCBC0]'
                                }`}
                              >
                                {opt.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* One-Sentence Cantonese Follow-Up Refinement */}
            {labelHint && !labelHint.found && (
              <div className="space-y-1">
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    disabled={isAiRefining}
                    value={refineQuery}
                    onChange={(e) => setRefineQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleRefineEstimate();
                    }}
                    placeholder="睇錯／有調整？補一句重估（例：係去皮雞胸、走汁、下面無飯）"
                    className="flex-1 min-w-0 px-2.5 py-1.5 bg-[#FAF9F6] border border-[#CFCBC0] focus:border-[#171717] rounded text-xs outline-none"
                  />
                  <button
                    type="button"
                    disabled={isAiRefining || !refineQuery.trim()}
                    onClick={handleRefineEstimate}
                    className="px-2.5 py-1.5 bg-[#171717] text-[#F5F5F1] rounded text-xs font-semibold disabled:opacity-40 flex items-center gap-1 shrink-0"
                  >
                    {isAiRefining && <Loader2 className="w-3 h-3 animate-spin" />}
                    <span>{isAiRefining ? '重估中' : '重估'}</span>
                  </button>
                </div>
                {refineError && <p className="text-[11px] text-[#9F2F2D]">{refineError}</p>}
              </div>
            )}

            <div className="space-y-3">
              <div className="min-w-0">
                <label className="block text-xs text-[#57534E] mb-1">日期</label>
                <input
                  type="date"
                  className="block w-full max-w-full min-w-0 box-border appearance-none px-2.5 py-1.5 bg-[#FAF9F6] border border-[#CFCBC0] rounded font-mono text-sm outline-none focus:border-[#171717]"
                  value={logDate}
                  onChange={(e) => setLogDate(e.target.value)}
                />
              </div>

              <InputWrapper
                label="食物名稱"
                type="text"
                placeholder="例如：滑蛋蝦仁飯"
                value={newFood.name}
                onChange={(v) => setNewFood({ ...newFood, name: v })}
              />

              <div className="grid grid-cols-2 gap-2.5">
                <InputWrapper label="熱量 (kcal)" value={newFood.calories} onChange={(v) => setNewFood({ ...newFood, calories: v })} />
                <InputWrapper label="基準份量" value={newFood.baseAmount} onChange={(v) => setNewFood({ ...newFood, baseAmount: v })} />
              </div>

              <UnitSelector value={newFood.unit || 'g'} onChange={(v) => setNewFood({ ...newFood, unit: v })} />

              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#DCDAD2]">
                <InputWrapper label="蛋白 P (g)" value={newFood.protein} onChange={(v) => setNewFood(withRecalculatedCalories(newFood, { protein: v }))} />
                <InputWrapper label="碳水 C (g)" value={newFood.carbs} onChange={(v) => setNewFood(withRecalculatedCalories(newFood, { carbs: v }))} />
                <InputWrapper label="脂肪 F (g)" value={newFood.fats} onChange={(v) => setNewFood(withRecalculatedCalories(newFood, { fats: v }))} />
              </div>

              <div>
                <label className="block text-xs text-[#57534E] mb-1">餐別</label>
                <div className="grid grid-cols-4 gap-1.5">
                  {MEAL_TYPES.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setSelectedMeal(m)}
                      className={`py-1.5 rounded text-xs font-medium border ${
                        selectedMeal === m ? 'bg-[#171717] border-[#171717] text-[#F5F5F1]' : 'bg-[#FAF9F6] border-[#CFCBC0] text-[#57534E]'
                      }`}
                    >
                      {MEAL_LABELS_ZH[m]}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleSaveFavorite}
              disabled={!newFood.name}
              className="w-full py-2.5 bg-[#171717] text-[#F5F5F1] rounded text-xs font-semibold disabled:opacity-40 active:scale-[0.98]"
            >
              寫入{MEAL_LABELS_ZH[selectedMeal]}
            </button>
          </div>
        </div>
      )}

      {/* Compact Modify Log Modal */}
      {editingLog && (
        <div className="fixed inset-0 z-[200] flex items-end sm:items-center justify-center p-3 bg-[#171717]/50">
          <div className="bg-[#F5F5F1] border border-[#171717] rounded-md w-full max-w-md p-4 max-h-[85dvh] overflow-y-auto custom-scrollbar space-y-3.5">
            <div className="flex justify-between items-center pb-2 border-b border-[#171717]">
              <h2 className="text-sm font-bold">修改飲食紀錄</h2>
              <button
                onClick={() => {
                  setEditingLog(null);
                  setIsDeletingLog(false);
                }}
                className="text-[#57534E] hover:text-[#171717]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs text-[#57534E] mb-1">日期</label>
                <input
                  type="date"
                  className="w-full px-2.5 py-1.5 bg-[#FAF9F6] border border-[#CFCBC0] rounded font-mono text-sm outline-none focus:border-[#171717]"
                  value={getLocalDateString(editingLog.timestamp)}
                  onChange={(e) => {
                    const [y, m, d] = e.target.value.split('-').map(Number);
                    const newDate = new Date(editingLog.timestamp);
                    newDate.setFullYear(y, m - 1, d);
                    setEditingLog({ ...editingLog, timestamp: newDate.getTime() });
                  }}
                />
              </div>

              <InputWrapper label="食物名稱" type="text" value={editingLog.name} onChange={(v) => setEditingLog({ ...editingLog, name: v })} />

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs text-[#57534E] mb-1">食用份量（按比例換算）</label>
                  <input
                    type="number"
                    className="w-full px-2.5 py-1.5 bg-[#FAF9F6] border border-[#171717] rounded font-mono text-sm font-bold outline-none"
                    value={editingLog.loggedAmount === 0 ? '' : editingLog.loggedAmount}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => handleEditAmountChange(e.target.value === '' ? 0 : Number(e.target.value))}
                  />
                </div>
                <InputWrapper label="基準熱量 (kcal)" value={editingLog.calories} onChange={(v) => setEditingLog({ ...editingLog, calories: v })} />
              </div>

              <UnitSelector value={editingLog.unit || 'g'} onChange={(v) => setEditingLog({ ...editingLog, unit: v })} />

              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#DCDAD2]">
                <InputWrapper label="蛋白 P (g)" value={editingLog.protein} onChange={(v) => setEditingLog(withRecalculatedCalories(editingLog, { protein: v }))} />
                <InputWrapper label="碳水 C (g)" value={editingLog.carbs} onChange={(v) => setEditingLog(withRecalculatedCalories(editingLog, { carbs: v }))} />
                <InputWrapper label="脂肪 F (g)" value={editingLog.fats} onChange={(v) => setEditingLog(withRecalculatedCalories(editingLog, { fats: v }))} />
              </div>

              <div>
                <label className="block text-xs text-[#57534E] mb-1">餐別</label>
                <div className="grid grid-cols-4 gap-1.5">
                  {MEAL_TYPES.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setEditingLog({ ...editingLog, mealType: m })}
                      className={`py-1.5 rounded text-xs font-medium border ${
                        editingLog.mealType === m ? 'bg-[#171717] border-[#171717] text-[#F5F5F1]' : 'bg-[#FAF9F6] border-[#CFCBC0] text-[#57534E]'
                      }`}
                    >
                      {MEAL_LABELS_ZH[m]}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-2 border-t border-[#DCDAD2]">
              <button
                type="button"
                onClick={() => setIsDeletingLog(!isDeletingLog)}
                className={`px-3 py-2 rounded border text-xs font-semibold ${
                  isDeletingLog ? 'bg-[#9F2F2D] border-[#9F2F2D] text-white' : 'border-[#CFCBC0] text-[#57534E] hover:text-[#9F2F2D]'
                }`}
              >
                刪除
              </button>
              <button
                type="button"
                onClick={handleSaveToLibraryFromEdit}
                className="px-3 py-2 rounded border border-[#CFCBC0] text-xs font-medium text-[#171717] hover:bg-[#ECEBE4]"
                title="加入常用收藏"
              >
                收藏
              </button>
              {isDeletingLog ? (
                <button
                  type="button"
                  onClick={finalizeRemoval}
                  className="flex-1 py-2 bg-[#9F2F2D] text-white rounded text-xs font-semibold"
                >
                  確認刪除此筆
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleUpdateLog}
                  className="flex-1 py-2 bg-[#171717] text-[#F5F5F1] rounded text-xs font-semibold"
                >
                  儲存修改
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Compact AI Photo Modal (optically centered above mobile bottom bar & keyboard) */}
      {photoOpen && (
        <div
          className="fixed inset-0 z-[150] bg-[#171717]/50 flex items-center justify-center p-4 pb-[calc(4.5rem+env(safe-area-inset-bottom))] sm:pb-4"
          onClick={() => !isAiScanning && setPhotoOpen(false)}
        >
          <div
            className="bg-[#F5F5F1] border border-[#171717] rounded-md w-full max-w-sm p-4 max-h-[80dvh] overflow-y-auto custom-scrollbar space-y-3 shadow-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-2 border-b border-[#171717]">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold">AI 相片估算</h2>
                {gate.trim() && (
                  <button
                    type="button"
                    onClick={() => setShowKeyInput((v) => !v)}
                    className="text-xs underline text-[#57534E]"
                  >
                    {showKeyInput ? '收起 Key' : '更改 Key'}
                  </button>
                )}
              </div>
              <button
                type="button"
                disabled={isAiScanning}
                onClick={() => setPhotoOpen(false)}
                className="text-[#57534E] hover:text-[#171717]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {(!gate.trim() || showKeyInput) && (
              <div className="space-y-1">
                <input
                  type="password"
                  autoComplete="off"
                  className="w-full px-2.5 py-1.5 bg-[#FAF9F6] border border-[#CFCBC0] rounded font-mono text-xs outline-none focus:border-[#171717]"
                  placeholder="貼入 Gemini Key (AQ... / AIza...) 或 OpenRouter Key"
                  value={gate}
                  onChange={(e) => {
                    setGate(e.target.value);
                    saveFittrackerGate(e.target.value);
                  }}
                />
                <p className="text-[11px] text-[#78716C] leading-snug">
                  推薦用 Gemini（香港免 VPN）：
                  <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer" className="underline text-[#171717]">
                    aistudio.google.com/apikey
                  </a>{' '}
                  （貼 <span className="font-mono">AIza...</span> 即用，亦相容 OpenRouter）
                </p>
              </div>
            )}

            <input
              type="text"
              className="w-full px-2.5 py-1.5 bg-[#FAF9F6] border border-[#CFCBC0] rounded text-xs outline-none focus:border-[#171717]"
              placeholder="補充說明（選填）：半碟飯、少油、走汁"
              maxLength={180}
              disabled={isAiScanning}
              value={photoNote}
              onChange={(e) => {
                photoNoteRef.current = e.target.value;
                setPhotoNote(e.target.value);
              }}
            />

            <select
              className="w-full px-2.5 py-1.5 bg-[#FAF9F6] border border-[#CFCBC0] rounded text-xs font-semibold outline-none"
              disabled={isAiScanning}
              value={selectedMeal}
              onChange={(e) => setSelectedMeal(e.target.value as MealType)}
            >
              {MEAL_TYPES.map((m) => (
                <option key={m} value={m}>
                  寫入：{MEAL_LABELS_ZH[m]}
                </option>
              ))}
            </select>

            {isAiScanning && (
              <div className="flex items-center justify-center gap-2 py-2 rounded bg-[#ECEBE4] border border-[#CFCBC0] text-xs font-semibold">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>AI 分析相片中（約 3-8 秒）...</span>
              </div>
            )}

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                disabled={!gate.trim() || isAiScanning}
                onClick={() => {
                  scanModeRef.current = 'dish';
                  setScanMode('dish');
                  libraryInputRef.current?.click();
                }}
                className="py-2 rounded border border-[#CFCBC0] bg-[#ECEBE4] text-xs font-semibold disabled:opacity-40"
              >
                相簿揀相
              </button>
              <button
                type="button"
                disabled={!gate.trim() || isAiScanning}
                onClick={() => {
                  scanModeRef.current = 'label';
                  setScanMode('label');
                  scanInputRef.current?.click();
                }}
                className="py-2 rounded border border-[#CFCBC0] bg-[#ECEBE4] text-xs font-semibold disabled:opacity-40"
              >
                影營養標籤
              </button>
              <button
                type="button"
                disabled={!gate.trim() || isAiScanning}
                onClick={() => {
                  scanModeRef.current = 'dish';
                  setScanMode('dish');
                  scanInputRef.current?.click();
                }}
                className="py-2 rounded bg-[#171717] text-[#F5F5F1] text-xs font-semibold disabled:opacity-40"
              >
                影食物
              </button>
            </div>
          </div>
        </div>
      )}

      {/* HK Hard-to-Count Occasion Quick-Log Modal */}
      {showOccasionModal && (() => {
        const activePreset =
          HK_OCCASION_PRESETS.find((p) => p.id === occasionId) || HK_OCCASION_PRESETS[0];
        const tierData = activePreset.tiers[occasionLevel];
        const isPureAlcoholPreset = activePreset.id === 'hk_happy_hour';
        const alcoholMeta = isPureAlcoholPreset
          ? ALCOHOL_ADDONS[0]
          : ALCOHOL_ADDONS.find((a) => a.id === occasionAlcohol) || ALCOHOL_ADDONS[0];

        const estCalories = Math.round(tierData.calories * occasionMultiplier + alcoholMeta.calories);
        const estProtein = Math.round(tierData.protein * occasionMultiplier * 10) / 10;
        const estCarbs = Math.round((tierData.carbs * occasionMultiplier + alcoholMeta.carbs) * 10) / 10;
        const estFats = Math.round(tierData.fats * occasionMultiplier * 10) / 10;

        const handleConfirmOccasion = () => {
          const multTag = occasionMultiplier !== 1 ? ` ×${occasionMultiplier}` : '';
          const drinkTag =
            !isPureAlcoholPreset && occasionAlcohol !== 'none'
              ? ` + ${occasionAlcohol === 'lots' ? '3–4杯酒' : '1–2杯酒'}`
              : '';
          const entryName = `${activePreset.shortLabel}（${tierData.label}${multTag}${drinkTag}）`;
          const food: FoodItem = {
            id: `hk_occ_${activePreset.id}_${Date.now().toString(36)}`,
            name: entryName,
            calories: estCalories,
            protein: estProtein,
            carbs: estCarbs,
            fats: estFats,
            baseAmount: 1,
            unit: 'meal',
            category: 'HK Occasion',
            isFavorite: false,
          };
          handleLogFood(food, 1, occasionMeal, occasionDate);
          hapticSuccess();
          setShowOccasionModal(false);
        };

        return (
          <div
            className="fixed inset-0 z-[170] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-[#171717]/55"
            onClick={() => setShowOccasionModal(false)}
          >
            <div
              className="bg-[#F5F5F1] border-t sm:border border-[#171717] sm:rounded-md w-full sm:max-w-md max-h-[88dvh] flex flex-col overflow-hidden"
              style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-3.5 py-2.5 border-b border-[#171717] bg-[#FAF9F6] flex items-center justify-between gap-2 shrink-0">
                <div>
                  <p className="font-mono text-[10px] text-[#78716C] uppercase">
                    HK OCCASION PRESET · 免秤重快填
                  </p>
                  <h2 className="text-sm font-bold text-[#171717]">香港難計場合估算</h2>
                </div>
                <button
                  type="button"
                  onClick={() => setShowOccasionModal(false)}
                  className="p-1 text-[#57534E] hover:text-[#171717]"
                  aria-label="關閉"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-3.5 space-y-3 overflow-y-auto text-xs custom-scrollbar">
                {/* Occasion Picker */}
                <div className="space-y-1.5">
                  <label className="block font-mono text-[10px] text-[#78716C]">選擇場合</label>
                  <div className="flex flex-wrap gap-1.5">
                    {HK_OCCASION_PRESETS.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          hapticLight();
                          setOccasionId(p.id);
                          setOccasionMeal(p.defaultMeal);
                          if (p.id === 'hk_happy_hour') setOccasionAlcohol('none');
                        }}
                        className={`px-2 py-1 rounded border text-[11px] transition-colors ${
                          p.id === activePreset.id
                            ? 'bg-[#171717] text-[#F5F5F1] border-[#171717] font-semibold'
                            : 'bg-[#FAF9F6] text-[#57534E] border-[#CFCBC0]'
                        }`}
                      >
                        {p.shortLabel}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Dish summary & practical tip */}
                <div className="p-2.5 border border-[#DCDAD2] bg-[#FAF9F6] rounded space-y-1">
                  <p className="font-bold text-[#171717] text-[13px]">{activePreset.name}</p>
                  <p className="text-[11px] text-[#57534E] leading-snug">
                    <span className="font-semibold text-[#171717]">常見菜式：</span>
                    {activePreset.includesHint}
                  </p>
                  <p className="text-[11px] text-[#78716C] leading-snug">
                    <span className="font-semibold text-[#57534E]">食法貼士：</span>
                    {activePreset.tip}
                  </p>
                </div>

                {/* Intensity Level (Light / Normal / Heavy) */}
                <div className="space-y-1.5">
                  <label className="block font-mono text-[10px] text-[#78716C]">今餐食成點？</label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['light', 'normal', 'heavy'] as OccasionLevel[]).map((lvl) => {
                      const t = activePreset.tiers[lvl];
                      const active = occasionLevel === lvl;
                      return (
                        <button
                          key={lvl}
                          type="button"
                          onClick={() => {
                            hapticLight();
                            setOccasionLevel(lvl);
                          }}
                          className={`p-2 rounded border text-left transition-colors ${
                            active
                              ? 'bg-[#171717] text-[#F5F5F1] border-[#171717]'
                              : 'bg-[#FAF9F6] text-[#171717] border-[#CFCBC0]'
                          }`}
                        >
                          <p className="text-xs font-bold">{t.label}</p>
                          <p
                            className={`font-mono text-[10px] mt-0.5 ${
                              active ? 'text-[#CFCBC0]' : 'text-[#78716C]'
                            }`}
                          >
                            {t.calories} kcal
                          </p>
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-[11px] text-[#57534E]">{tierData.desc}</p>
                </div>

                {/* Portion Multiplier */}
                <div className="space-y-1">
                  <label className="block font-mono text-[10px] text-[#78716C]">份量微調</label>
                  <div className="grid grid-cols-5 gap-1">
                    {([0.5, 0.75, 1, 1.25, 1.5] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setOccasionMultiplier(m)}
                        className={`py-1 rounded border font-mono text-[11px] transition-colors ${
                          occasionMultiplier === m
                            ? 'bg-[#171717] text-[#F5F5F1] border-[#171717] font-bold'
                            : 'bg-[#FAF9F6] text-[#57534E] border-[#CFCBC0]'
                        }`}
                      >
                        {m}×
                      </button>
                    ))}
                  </div>
                </div>

                {/* Alcohol Add-on (skip for dedicated Happy Hour preset) */}
                {!isPureAlcoholPreset && (
                  <div className="space-y-1">
                    <label className="block font-mono text-[10px] text-[#78716C]">飲酒加成</label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {ALCOHOL_ADDONS.map((a) => (
                        <button
                          key={a.id}
                          type="button"
                          onClick={() => setOccasionAlcohol(a.id)}
                          className={`py-1.5 px-1.5 rounded border text-[11px] transition-colors ${
                            occasionAlcohol === a.id
                              ? 'bg-[#ECEBE4] text-[#171717] border-[#171717] font-semibold'
                              : 'bg-[#FAF9F6] text-[#57534E] border-[#CFCBC0]'
                          }`}
                        >
                          {a.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Date & Meal Type */}
                <div className="grid grid-cols-12 gap-2">
                  <div className="col-span-5 min-w-0">
                    <label className="block font-mono text-[10px] text-[#78716C] mb-1">日期</label>
                    <input
                      type="date"
                      value={occasionDate}
                      onChange={(e) => setOccasionDate(e.target.value)}
                      className="block w-full max-w-full min-w-0 box-border appearance-none px-2 py-1.5 bg-[#FAF9F6] border border-[#CFCBC0] rounded font-mono text-xs outline-none focus:border-[#171717]"
                    />
                  </div>
                  <div className="col-span-7">
                    <label className="block font-mono text-[10px] text-[#78716C] mb-1">餐別</label>
                    <div className="grid grid-cols-4 gap-1">
                      {MEAL_TYPES.map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setOccasionMeal(m)}
                          className={`py-1.5 rounded border text-[11px] transition-colors ${
                            occasionMeal === m
                              ? 'bg-[#171717] text-[#F5F5F1] border-[#171717] font-semibold'
                              : 'bg-[#FAF9F6] text-[#57534E] border-[#CFCBC0]'
                          }`}
                        >
                          {MEAL_LABELS_ZH[m].slice(0, 1)}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Live Total Summary Bar + Submit */}
                <div className="p-2.5 border border-[#171717] bg-[#FAF9F6] rounded flex items-center justify-between gap-2">
                  <div>
                    <p className="font-mono text-lg font-bold text-[#171717] leading-none">
                      {estCalories.toLocaleString()} <span className="text-[11px] font-normal">kcal</span>
                    </p>
                    <p className="font-mono text-[11px] text-[#57534E] mt-1">
                      P {estProtein}g · C {estCarbs}g · F {estFats}g
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleConfirmOccasion}
                    className="px-3.5 py-2 bg-[#171717] text-[#F5F5F1] rounded text-xs font-semibold shrink-0 hover:bg-[#2E2E2B]"
                  >
                    寫入{MEAL_LABELS_ZH[occasionMeal]}
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};