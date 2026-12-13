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
import { FoodLogEntry, FoodItem, UserProfile, MealType, DailyGoal } from '../types';
import {
  estimateFromPhoto,
  lookupNutritionLabel,
  readFittrackerGate,
  saveFittrackerGate,
  googleNutritionSearchUrl,
  caloriesFromMacros,
  type LabelLookup,
} from '../services/aiNutrition';
import { COMMON_FOOD_DATABASE } from '../commonFoods';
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

/** iOS Safari kills the tab (A problem repeatedly occurred) on full-res HEIC → huge canvas / base64. Keep everything small. */
const PHOTO_MAX_EDGE = 1024;
const PHOTO_MAX_PIXELS = 1024 * 1024;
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

const preparePhotoUpload = async (file: File): Promise<string> => {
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

const MacroBar: React.FC<{ label: string, current: number, goal: number, remainColor?: string }> = ({ label, current, goal, remainColor }) => {
  const percent = Math.min(100, (current / (goal || 1)) * 100);
  const remaining = Math.round((goal - current) * 10) / 10;
  return (
    <div className="space-y-2">
      <div className="flex justify-between text-[10px] font-black uppercase tracking-widest">
        <span>{label}</span>
        <span>{Math.round(current)}g / {goal}g</span>
      </div>
      <div className="h-2 bg-white/10 rounded-full overflow-hidden">
        <div 
          className="h-full bg-white transition-all duration-500 ease-out"
          style={{ width: `${percent}%` }}
        />
      </div>
      <div className={`text-[10px] font-black ${remainColor || 'opacity-70'}`}>
        {remaining >= 0 ? `${remaining}g left` : `${Math.abs(remaining)}g over`}
      </div>
    </div>
  );
};

const InputWrapper: React.FC<{ label: string, value: any, onChange: (val: any) => void, type?: string, placeholder?: string }> = ({ label, value, onChange, type = "number", placeholder }) => (
  <div>
    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">{label}</label>
    <input 
      type={type}
      placeholder={placeholder}
      className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-2 focus:ring-indigo-500 focus:outline-none font-bold shadow-inner transition-all focus:bg-white"
      value={value === 0 && type === "number" ? '' : value}
      onFocus={(e) => type === "number" && e.target.select()}
      onChange={(e) => onChange(type === "number" ? (e.target.value === '' ? 0 : Number(e.target.value)) : e.target.value)}
    />
  </div>
);

const UnitSelector: React.FC<{ value: string, onChange: (val: string) => void }> = ({ value, onChange }) => {
  const isCustom = !COMMON_UNITS.includes(value);
  const [customValue, setCustomValue] = useState(isCustom ? value : '');

  return (
    <div className="space-y-3">
      <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest">Measurement Unit</label>
      <div className="grid grid-cols-4 gap-2">
        {COMMON_UNITS.slice(0, 8).map(u => (
          <button
            key={u}
            type="button"
            onClick={() => { onChange(u); setCustomValue(''); }}
            className={`py-2 px-1 rounded-xl text-[10px] font-black uppercase transition-all border ${value === u ? 'bg-indigo-600 border-indigo-600 text-white shadow-md' : 'bg-white border-slate-200 text-slate-400 hover:border-indigo-300'}`}
          >
            {u}
          </button>
        ))}
      </div>
      <div className="relative">
        <input 
          type="text"
          placeholder="Or type custom unit (e.g. tub)..."
          className={`w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:outline-none font-bold text-xs shadow-inner transition-all ${isCustom ? 'ring-2 ring-indigo-500 bg-white' : ''}`}
          value={customValue}
          onChange={(e) => {
            const v = e.target.value;
            setCustomValue(v);
            onChange(v || 'g');
          }}
        />
        {isCustom && customValue && <Check className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-indigo-500" />}
      </div>
    </div>
  );
};

export const NutritionTracker: React.FC<NutritionTrackerProps> = ({ foodLogs, setFoodLogs, profile, dailyGoals = {}, favorites, setFavorites, selectedDate, setSelectedDate }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [searchSource, setSearchSource] = useState<'Database' | 'History'>('Database');
  const [showAddModal, setShowAddModal] = useState(false);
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
  const [gate, setGate] = useState(readFittrackerGate);
  const [showKeyInput, setShowKeyInput] = useState(() => !readFittrackerGate());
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

  const activeGoal = useMemo(
    (): DailyGoal =>
      dailyGoals[selectedDate] || {
        calories: profile.goalCalories,
        protein: profile.goalProtein,
        carbs: profile.goalCarbs,
        fats: profile.goalFats,
      },
    [dailyGoals, selectedDate, profile]
  );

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
    setShowAddModal(false);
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
      alert('請先貼入 OpenRouter API Key（sk-or-v1-...）。');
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
      const result = await estimateFromPhoto(uploadImage, mode, gate, mimeType, note);
      const tagged = note
        ? { ...result, portionNote: [result.portionNote, `你寫：${note}`].filter(Boolean).join(' ') }
        : result;
      const usable = tagged.found || tagged.estimated || tagged.calories > 0 || tagged.protein > 0 || tagged.carbs > 0 || tagged.fats > 0;
      setLabelHint(tagged);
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
        ? 'OpenRouter API Key 無效或已過期，請檢查再試。'
        : denied
          ? '請先貼入 OpenRouter API Key（sk-or-v1-...）。'
          : aborted
            ? '等太耐。用一張細啲嘅相再試。'
            : (rawMsg.trim() || blank.message);
      setLabelHint({ ...blank, message: detail });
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
        message: '請先貼入 OpenRouter API Key（sk-or-v1-...）。',
      });
      return;
    }
    setIsAiTextLoading(true);
    setLabelHint(null);
    try {
      const result = await lookupNutritionLabel(q, gate);
      const usable = result.found || result.estimated || result.calories > 0 || result.protein > 0 || result.carbs > 0 || result.fats > 0;
      setLabelHint(result);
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
      const friendly = raw && !denied && !raw.includes('LOOKUP_FAILED') && !raw.includes('Origin') && !raw.includes('Failed to fetch') && !raw.includes('Load failed') && raw.length < 180 ? raw : '';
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
          ? 'OpenRouter API Key 無效或已過期，請重新貼入。'
          : denied
            ? '請先貼入 OpenRouter API Key（sk-or-v1-...）。'
            : (friendly || 'AI 估算失敗。數字留空，可以開 Google 或者自己填。'),
      };
      setLabelHint(missed);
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
  const dateLabel = `${selectedDate === getLocalDateString(new Date()) ? 'Today ' : ''}${viewed.getMonth() + 1}/${viewed.getDate()} (${viewed.toLocaleDateString('en-US', { weekday: 'short' })})`;
  const mealKcal = (meal: MealType) => Math.round((groupedLogs[meal] || []).reduce((sum, log) => sum + (log.calories * (log.loggedAmount / (log.baseAmount || 100))), 0));
  const openMeal = (meal: MealType) => { setSelectedMeal(meal); setFoodPane('grid'); };
  const openManual = () => {
    setLabelHint(null);
    setNewFood({ name: '', calories: 0, protein: 0, carbs: 0, fats: 0, isFavorite: false, baseAmount: 100, unit: 'g', category: 'Other' });
    setLogDate(selectedDate);
    setShowAddModal(true);
  };
  const tick = (pct: number) => (
    <div className="relative h-2 mt-2">
      <div className="absolute left-0 right-0 top-[3px] h-[2px] bg-[#E6E6EA] rounded" />
      <div className="absolute top-0 w-[2px] h-2 bg-[#1C1C1E] rounded" style={{ left: `${Math.min(96, Math.max(0, pct))}%` }} />
    </div>
  );

  return (
    <div className="space-y-4">
      <input type="file" accept="image/*,.heic,.heif,image/heic,image/heif,image/jpeg,image/png" capture="environment" className="hidden" ref={scanInputRef} onChange={handleScanImage} />
      <input type="file" accept="image/*,.heic,.heif,image/heic,image/heif,image/jpeg,image/png" className="hidden" ref={libraryInputRef} onChange={handleScanImage} />

      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-1 text-[17px] font-semibold tracking-tight">
          <button type="button" onClick={() => changeDate(-1)} className="p-1 text-[#8E8E93]" aria-label="Previous day"><ChevronLeft className="w-5 h-5" /></button>
          <span>{dateLabel}</span>
          <button type="button" onClick={() => changeDate(1)} className="p-1 text-[#8E8E93]" aria-label="Next day"><ChevronRight className="w-5 h-5" /></button>
        </div>
        <div className="bg-[#E6E5EA] rounded-full p-[3px] flex h-[34px]">
          <button type="button" onClick={() => setFoodPane('day')} className={`px-3 rounded-full text-sm font-semibold ${foodPane === 'day' ? 'bg-white text-[#1C1C1E] shadow-sm' : 'text-[#8E8E93]'}`}>Day</button>
          <button type="button" onClick={() => setFoodPane('grid')} className={`px-3 rounded-full text-sm font-semibold ${foodPane === 'grid' ? 'bg-white text-[#1C1C1E] shadow-sm' : 'text-[#8E8E93]'}`}>Grid</button>
        </div>
      </div>

      {foodPane === 'day' && (
        <>
          <div className="bg-white rounded-[26px] px-[18px] py-4 shadow-[0_8px_24px_rgba(20,20,30,0.03)]">
            <div className="flex items-center justify-between text-[13px] text-[#8E8E93]">
              <span>{selectedDate} {viewed.toLocaleDateString('en-US', { weekday: 'short' })}</span>
              <span className="text-[#1A3A6B] font-bold tracking-tight">fit</span>
            </div>
            <p className="mt-2 text-[17px] font-bold">Calorie Intake</p>
            <div className="flex items-baseline gap-1.5">
              <span className="text-[54px] leading-none font-bold tracking-tight">{Math.round(dayTotals.calories).toLocaleString()}</span>
              <span className="text-[18px] text-[#8E8E93]">/ {Math.round(activeGoal.calories).toLocaleString()} kcal</span>
            </div>
            {tick((dayTotals.calories / (activeGoal.calories || 1)) * 100)}
            <div className="grid grid-cols-3 gap-3 mt-4">
              {[
                ['Protein', dayTotals.protein, activeGoal.protein],
                ['Fat', dayTotals.fats, activeGoal.fats],
                ['Carbs', dayTotals.carbs, activeGoal.carbs],
              ].map(([label, current, goal]) => (
                <div key={String(label)}>
                  <p className="text-[13px] text-[#8E8E93]">{label}</p>
                  <p className="text-[15px] font-bold">{Number(current).toFixed(1)} <span className="text-[#8E8E93] font-medium">/ {goal} g</span></p>
                  {tick((Number(current) / (Number(goal) || 1)) * 100)}
                </div>
              ))}
            </div>
          </div>
          {profile.weight > 0 && <p className="px-1 text-sm text-[#8E8E93]">{profile.weight} kg</p>}
          <div className="bg-white rounded-[26px] px-[18px] pt-4 pb-2 shadow-[0_8px_24px_rgba(20,20,30,0.03)]">
            <div className="flex items-baseline justify-between mb-1">
              <h2 className="text-[20px] font-bold">Meals</h2>
              <span className="text-sm text-[#8E8E93]">Remaining {remaining.calories.toLocaleString()} kcal</span>
            </div>
            {(['Breakfast', 'Lunch', 'Dinner'] as MealType[]).map(meal => {
              const logs = groupedLogs[meal] || [];
              return (
                <div key={meal} className="border-t border-[#F0F0F2] first:border-0">
                  <div className="flex items-center gap-3 py-3">
                    <div className="w-11 h-11 rounded-[14px] bg-[#F3F3F5] text-[#8E8E93] grid place-items-center shrink-0">{MEAL_ICONS[meal]}</div>
                    <button type="button" className="flex-1 text-left min-w-0" onClick={() => logs[0] && startEditing(logs[0] as PreciseLogEntry)}>
                      <p className="text-[16px] font-semibold">{meal}</p>
                      <p className={`text-sm ${logs.length ? 'text-[#8E8E93]' : 'text-[#1A3A6B]'}`}>{logs.length ? `${logs[0].name} · ${mealKcal(meal)} kcal` : 'Add Meal'}</p>
                    </button>
                    <button type="button" onClick={() => openMeal(meal)} className="w-[26px] h-[26px] rounded-full border-[1.6px] border-[#1A3A6B] text-[#1A3A6B] grid place-items-center shrink-0" aria-label={`Add ${meal}`}><Plus className="w-3.5 h-3.5" /></button>
                  </div>
                </div>
              );
            })}
            <button type="button" onClick={() => openMeal('Snack')} className="w-full flex items-center gap-2 py-3 border-t border-[#F0F0F2] text-[#1A3A6B] font-semibold">
              <Plus className="w-4 h-4" /> Add a snack{mealKcal('Snack') ? ` · ${mealKcal('Snack')} kcal` : ''}
            </button>
          </div>
          <button type="button" onClick={() => setPhotoOpen(true)} className="fixed z-[60] right-[22px] w-[58px] h-[58px] rounded-full bg-[#1A3A6B] text-white grid place-items-center shadow-[0_8px_18px_rgba(26,58,107,0.32)]" style={{ bottom: 'calc(env(safe-area-inset-bottom) + 96px)' }} aria-label="Photo estimate">
            <Camera className="w-6 h-6" />
          </button>
        </>
      )}

      {foodPane === 'grid' && (
      <div className="space-y-6">
      <div className="flex items-center justify-between">
        <p className="text-sm text-[#8E8E93]">Logging to {selectedMeal}</p>
        <button type="button" onClick={openManual} className="text-sm font-semibold text-[#1A3A6B]">Manual</button>
      </div>

      {/* Remaining + quick macros */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-slate-900 text-white rounded-[2rem] p-6 shadow-xl">
          <p className="text-[10px] font-black uppercase tracking-widest text-white/50 mb-3">Remaining today</p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: 'kcal', v: remaining.calories, g: activeGoal.calories, c: dayTotals.calories },
              { label: 'P g', v: remaining.protein, g: activeGoal.protein, c: dayTotals.protein },
              { label: 'C g', v: remaining.carbs, g: activeGoal.carbs, c: dayTotals.carbs },
              { label: 'F g', v: remaining.fats, g: activeGoal.fats, c: dayTotals.fats },
            ].map(x => (
              <div key={x.label} className="bg-white/10 rounded-2xl p-3">
                <p className="text-[9px] font-black uppercase opacity-50">{x.label}</p>
                <p className={`text-2xl font-black ${x.v < 0 ? 'text-rose-300' : 'text-emerald-300'}`}>{x.v}</p>
                <p className="text-[9px] opacity-40 font-bold">{Math.round(x.c)}/{x.g}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white border border-slate-100 rounded-[2rem] p-6 shadow-sm">
          <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-3">Quick add macros (g)</p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-3">
            <input className="col-span-2 sm:col-span-4 p-3 bg-slate-50 border rounded-xl font-bold text-xs" placeholder="Label (optional)" value={quickMacros.name} onChange={e => setQuickMacros({ ...quickMacros, name: e.target.value })} />
            <input type="number" className="p-3 bg-emerald-50 border border-emerald-100 rounded-xl font-black text-sm" placeholder="P" value={quickMacros.protein || ''} onFocus={e => e.target.select()} onChange={e => setQuickMacros({ ...quickMacros, protein: Number(e.target.value) || 0 })} />
            <input type="number" className="p-3 bg-amber-50 border border-amber-100 rounded-xl font-black text-sm" placeholder="C" value={quickMacros.carbs || ''} onFocus={e => e.target.select()} onChange={e => setQuickMacros({ ...quickMacros, carbs: Number(e.target.value) || 0 })} />
            <input type="number" className="p-3 bg-rose-50 border border-rose-100 rounded-xl font-black text-sm" placeholder="F" value={quickMacros.fats || ''} onFocus={e => e.target.select()} onChange={e => setQuickMacros({ ...quickMacros, fats: Number(e.target.value) || 0 })} />
            <div className="p-3 bg-slate-900 text-white rounded-xl flex items-center justify-center font-black text-xs">
              {caloriesFromMacros(quickMacros.protein, quickMacros.carbs, quickMacros.fats)} kcal
            </div>
          </div>
          <div className="flex flex-wrap gap-2 items-center">
            <select className="p-2 bg-slate-50 border rounded-xl text-[10px] font-black" value={selectedMeal} onChange={e => setSelectedMeal(e.target.value as MealType)}>
              {MEAL_TYPES.map(m => <option key={m} value={m}>{m}</option>)}
            </select>
            <button onClick={handleQuickMacroLog} className="flex-1 py-3 bg-indigo-600 text-white rounded-xl font-black text-xs uppercase tracking-widest">Add to quota</button>
          </div>
        </div>
      </div>

      {/* AI text + Google */}
      <div className="bg-white rounded-3xl p-5 shadow-sm border border-indigo-100 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-indigo-600" />
            <div>
              <h3 className="text-xs font-black text-slate-800 uppercase tracking-widest">AI Search Macros</h3>
              <p className="text-[10px] text-slate-400 font-bold">OpenRouter 香港直連（免 Netlify）· 確認先入帳</p>
            </div>
          </div>
          {gate.trim() && (
            <button
              type="button"
              onClick={() => setShowKeyInput(v => !v)}
              className="text-[11px] font-bold text-indigo-600 shrink-0"
            >
              {showKeyInput ? '收起 Key' : '更改 Key'}
            </button>
          )}
        </div>
        {(!gate.trim() || showKeyInput) && (
          <div className="space-y-1.5">
            <input
              type="password"
              autoComplete="off"
              className="w-full p-3 bg-slate-50 border rounded-xl font-bold text-sm"
              placeholder="貼入 OpenRouter API Key（sk-or-v1-...，只留喺呢部機）"
              value={gate}
              onChange={e => {
                setGate(e.target.value);
                saveFittrackerGate(e.target.value);
              }}
            />
            <p className="text-[11px] text-slate-400 font-semibold leading-snug">
              1. 免費開 Key：<a href="https://openrouter.ai/keys" target="_blank" rel="noopener noreferrer" className="text-indigo-600 underline">openrouter.ai/keys</a> · 2. 免費用戶去 <a href="https://openrouter.ai/settings/privacy" target="_blank" rel="noopener noreferrer" className="text-indigo-600 underline">settings/privacy</a> 開啟 Enable free endpoints
            </p>
          </div>
        )}
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            className="flex-1 p-3 bg-slate-50 border rounded-xl font-bold text-sm"
            placeholder='例如 叉燒油雞髀飯走汁去皮'
            value={aiFoodQuery}
            onChange={e => setAiFoodQuery(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') handleAiTextEstimate(); }}
          />
          <button onClick={handleAiTextEstimate} disabled={isAiTextLoading || !aiFoodQuery.trim()} className="px-4 py-3 bg-indigo-600 text-white rounded-xl font-black text-[10px] uppercase tracking-widest disabled:opacity-40 flex items-center justify-center gap-2">
            {isAiTextLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            AI estimate
          </button>
          <button
            onClick={() => aiFoodQuery.trim() && window.open(googleNutritionSearchUrl(aiFoodQuery.trim()), '_blank', 'noopener,noreferrer')}
            disabled={!aiFoodQuery.trim()}
            className="px-4 py-3 bg-slate-100 text-slate-700 rounded-xl font-black text-[10px] uppercase tracking-widest disabled:opacity-40 flex items-center justify-center gap-2"
          >
            <Globe className="w-4 h-4" /> Google
          </button>
        </div>
        {labelHint && !showAddModal && !labelHint.found && (
          <p className="text-xs font-bold text-amber-700">{labelHint.message || '未搵到包裝標籤。數字留空，可以開 Google 或者自己填。'}</p>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white rounded-3xl p-6 shadow-sm border border-indigo-100 flex flex-col gap-4">
            <div className="flex flex-col md:flex-row items-center gap-4">
            <div className="p-3 bg-indigo-600 text-white rounded-2xl shadow-lg shadow-indigo-100">
              {isAiScanning ? <Loader2 className="w-6 h-6 animate-spin" /> : <Scan className="w-6 h-6" />}
            </div>
            <div className="flex-1">
              <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest">上傳相</h3>
              <p className="text-sm font-bold text-slate-800">估卡路里，確認先入帳</p>
            </div>
            <div className="flex wrap gap-2 w-full md:w-auto">
              <button onClick={() => { if (!gate.trim()) return; scanModeRef.current = 'dish'; setScanMode('dish'); libraryInputRef.current?.click(); }} disabled={isAiScanning || !gate.trim()} className="flex-1 md:flex-none flex items-center justify-center space-x-2 px-4 py-3 bg-slate-50 border rounded-xl font-black text-[10px] uppercase tracking-widest disabled:opacity-40"><ImageIcon className="w-4 h-4 text-amber-500" /><span>相簿</span></button>
              <button onClick={() => { if (!gate.trim()) return; scanModeRef.current = 'label'; setScanMode('label'); scanInputRef.current?.click(); }} disabled={isAiScanning || !gate.trim()} className="flex-1 md:flex-none flex items-center justify-center space-x-2 px-4 py-3 bg-slate-50 border rounded-xl font-black text-[10px] uppercase tracking-widest disabled:opacity-40"><FileText className="w-4 h-4 text-indigo-500" /><span>標籤</span></button>
              <button onClick={() => { if (!gate.trim()) return; scanModeRef.current = 'dish'; setScanMode('dish'); scanInputRef.current?.click(); }} disabled={isAiScanning || !gate.trim()} className="flex-1 md:flex-none flex items-center justify-center space-x-2 px-4 py-3 bg-indigo-50 text-indigo-700 border border-indigo-100 rounded-xl font-black text-[10px] uppercase tracking-widest disabled:opacity-40"><Camera className="w-4 h-4" /><span>影食物</span></button>
            </div>
            </div>
            {(!gate.trim() || showKeyInput) && (
              <input
                type="password"
                autoComplete="off"
                className="w-full p-3 bg-slate-50 border rounded-xl font-bold text-sm"
                placeholder="貼入 OpenRouter API Key（sk-or-v1-...，冇 Key 唔可以影相）"
                value={gate}
                onChange={(e) => {
                  setGate(e.target.value);
                  saveFittrackerGate(e.target.value);
                }}
              />
            )}
            <input
              className="w-full p-3 bg-slate-50 border rounded-xl font-bold text-sm"
              placeholder="可選補充：半碟白飯、蒸魚、少油。寫完再影。"
              maxLength={180}
              value={photoNote}
              disabled={isAiScanning}
              onChange={(e) => {
                photoNoteRef.current = e.target.value;
                setPhotoNote(e.target.value);
              }}
            />
          </div>

          {selectedPreviewFood && adjustedPreviewNutrition && (
            <div className="bg-white rounded-[2.5rem] p-8 shadow-2xl border border-indigo-50 animate-in fade-in duration-300 relative overflow-hidden overflow-x-hidden">
              <div className="absolute top-0 right-0 p-8">
                <button onClick={() => setSelectedPreviewFood(null)} className="p-2 hover:bg-slate-100 rounded-full transition-colors"><X className="w-6 h-6 text-slate-300" /></button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
                <div className="aspect-square bg-slate-50 rounded-[2rem] overflow-hidden relative border border-slate-100 flex items-center justify-center shadow-inner">
                  {selectedPreviewFood.imageUrl ? <img src={selectedPreviewFood.imageUrl} className="w-full h-full object-cover" /> : <Utensils className="w-16 h-16 text-slate-200" />}
                </div>
                <div className="flex flex-col h-full space-y-6">
                  <div>
                    <span className="text-[10px] font-black uppercase text-slate-400">{selectedPreviewFood.category || 'Other'}</span>
                    <h3 className="text-3xl font-black text-slate-800 leading-tight mb-2">{selectedPreviewFood.name}</h3>
                  </div>
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Quantity ({selectedPreviewFood.unit})</label>
                        <input type="number" className="w-full p-4 bg-slate-50 border border-slate-200 rounded-xl font-black text-xl text-slate-800 shadow-inner" value={logAmount === 0 ? '' : logAmount} onFocus={(e) => e.target.select()} onChange={(e) => setLogAmount(e.target.value === '' ? 0 : Number(e.target.value))} />
                      </div>
                      <div>
                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Session</label>
                        <select className="w-full p-4 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-800 shadow-inner" value={selectedMeal} onChange={(e) => setSelectedMeal(e.target.value as MealType)}>
                          {MEAL_TYPES.map(m => <option key={m} value={m}>{m}</option>)}
                        </select>
                      </div>
                    </div>
                    <div className="bg-slate-900 rounded-[1.5rem] p-6 text-white">
                      <div className="text-4xl font-black">{adjustedPreviewNutrition.calories} <span className="text-sm opacity-40">kcal</span></div>
                      <div className="grid grid-cols-3 gap-2 mt-4 text-[10px] font-black uppercase">
                        <div className="text-emerald-400">P: {adjustedPreviewNutrition.protein}g</div>
                        <div className="text-amber-400">C: {adjustedPreviewNutrition.carbs}g</div>
                        <div className="text-rose-400">F: {adjustedPreviewNutrition.fats}g</div>
                      </div>
                    </div>
                  </div>
                  <button onClick={() => { handleLogFood(selectedPreviewFood, logAmount, selectedMeal, logDate); setSelectedPreviewFood(null); }} className="w-full py-5 bg-indigo-600 text-white rounded-[1.5rem] font-black text-lg shadow-xl hover:bg-indigo-700 transition-all">Add to {selectedMeal}</button>
                </div>
              </div>
            </div>
          )}

          <div className="bg-white rounded-[1.5rem] p-6 shadow-sm border border-slate-100">
            <div className="flex items-center justify-between mb-6">
              <div className="flex bg-slate-100 p-1 rounded-xl">
                 <button 
                  onClick={() => setSearchSource('Database')} 
                  className={`px-4 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${searchSource === 'Database' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-400 hover:text-slate-600'}`}
                 >
                    Database
                 </button>
                 <button 
                  onClick={() => setSearchSource('History')} 
                  className={`px-4 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${searchSource === 'History' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-400 hover:text-slate-600'}`}
                 >
                    History
                 </button>
              </div>
              <h3 className="text-sm font-black text-slate-800 flex items-center uppercase tracking-tight">
                {searchSource === 'Database' ? <Utensils className="w-4 h-4 mr-2 text-indigo-500" /> : <HistoryIcon className="w-4 h-4 mr-2 text-emerald-500" />}
                {searchSource} Search
              </h3>
            </div>
            
            <div className="flex flex-col sm:flex-row gap-2 mb-4">
              <div className="relative flex-1">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-300 w-4 h-4" />
                <input 
                  type="text" 
                  placeholder={searchSource === 'Database' ? "Search Nutribite, McDonalds, KFC, TamJai..." : "Search your previous logs..."} 
                  className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/10 transition-all font-bold text-xs shadow-inner" 
                  value={searchTerm} 
                  onChange={(e) => setSearchTerm(e.target.value)} 
                />
              </div>
              {searchSource === 'Database' && (
                <select className="p-3 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-800 text-xs shadow-inner outline-none" value={selectedCategory} onChange={(e) => setSelectedCategory(e.target.value)}>
                  <option value="All">All Categories</option>
                  <option value="Main">Mains</option>
                  <option value="Protein">Proteins</option>
                  <option value="Vegetables">Vegetables</option>
                  <option value="Grains">Grains</option>
                  <option value="Snacks">Snacks</option>
                  <option value="Drinks">Drinks</option>
                  <option value="Soups">Soups</option>
                  <option value="Dairy">Dairy</option>
                  <option value="Fats">Fats</option>
                </select>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 max-h-[380px] overflow-y-auto pr-1 custom-scrollbar p-1">
              {combinedLibrary.length === 0 ? (
                <div className="col-span-2 py-12 text-center text-slate-300 flex flex-col items-center gap-2">
                   <Search className="w-8 h-8 opacity-20" />
                   <p className="font-bold uppercase text-[10px] italic">No results in {searchSource.toLowerCase()}</p>
                </div>
              ) : combinedLibrary.map(food => {
                const isPersonal = favorites.some(f => f.id === food.id);
                const isBeingDeleted = deletingLibraryId === food.id;
                const isHistoryItem = 'loggedAmount' in food;
                
                return (
                  <div key={food.id + (isHistoryItem ? (food as any).timestamp : '')} onClick={() => handleSelectFood(food)} className={`flex items-center space-x-3 p-2.5 border rounded-xl transition-all cursor-pointer group shadow-sm ${isBeingDeleted ? 'bg-rose-50 border-rose-200' : 'border-slate-50 hover:bg-indigo-50/50 bg-white'}`}>
                    <div className={`w-9 h-9 rounded-lg border flex items-center justify-center font-black relative overflow-hidden flex-shrink-0 ${isHistoryItem ? 'bg-emerald-50 text-emerald-600' : 'bg-slate-50 text-indigo-600'}`}>
                      {food.imageUrl ? <img src={food.imageUrl} className="w-full h-full object-cover" /> : <span className="text-sm">{food.name.charAt(0)}</span>}
                      {!isPersonal && !isHistoryItem && <Globe className="absolute top-0 right-0 w-1.5 h-1.5 text-amber-500 m-0.5" />}
                      {isHistoryItem && <Clock className="absolute top-0 right-0 w-2 h-2 text-emerald-300 m-0.5" />}
                    </div>
                    <div className="flex-1 overflow-hidden">
                      <h4 className="font-black text-slate-800 text-xs truncate leading-tight">{food.name}</h4>
                      <p className="text-[9px] text-slate-400 font-bold uppercase mt-0.5">
                        {food.calories} kcal • {isHistoryItem ? (food as any).loggedAmount : food.baseAmount}{food.unit}
                        {isHistoryItem && ` • ${getLocalDateString((food as any).timestamp)}`}
                      </p>
                    </div>
                    <div className="flex items-center space-x-1">
                      {isPersonal && !isHistoryItem && (
                        <button onClick={(e) => deleteLocalRecord(e, food.id)} className={`p-1.5 rounded-lg transition-all ${isBeingDeleted ? 'bg-rose-600 text-white animate-pulse' : 'text-slate-200 hover:text-rose-500 hover:bg-rose-50 opacity-0 group-hover:opacity-100'}`}>
                          {isBeingDeleted ? <AlertTriangle className="w-3.5 h-3.5" /> : <Trash2 className="w-3.5 h-3.5" />}
                        </button>
                      )}
                      {!isBeingDeleted && <div className="p-1.5"><Plus className="w-3.5 h-3.5 text-slate-300 group-hover:text-indigo-600" /></div>}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="bg-white rounded-[2.5rem] p-8 shadow-sm border border-slate-100">
            <h3 className="text-lg font-black text-slate-800 mb-8 flex items-center uppercase tracking-tight"><Clock className="w-5 h-5 mr-3 text-indigo-500" />Daily Log Sessions</h3>
            <div className="space-y-10">
              {MEAL_TYPES.map(meal => (
                <div key={meal}>
                  <div className="flex items-center space-x-3 mb-4">
                    <div className="p-2 bg-slate-100 rounded-lg text-slate-500">{MEAL_ICONS[meal]}</div>
                    <h4 className="text-xs font-black uppercase tracking-widest text-slate-400">{meal}</h4>
                    <div className="flex-1 border-t border-slate-100" />
                    <span className="text-[10px] font-black text-slate-300">{Math.round(groupedLogs[meal].reduce((a, b) => a + (b.calories * (b.loggedAmount / (b.baseAmount || 100))), 0))} kcal</span>
                  </div>
                  {groupedLogs[meal].length === 0 ? (
                    <div className="text-[10px] font-black text-slate-300 uppercase italic ml-12">No activity recorded</div>
                  ) : (
                    <div className="space-y-3 ml-12">
                      {groupedLogs[meal].map(log => {
                        const ratio = log.loggedAmount / (log.baseAmount || 100);
                        return (
                          <div key={(log as PreciseLogEntry).logInstanceId || log.timestamp} className="flex items-center justify-between p-4 bg-white rounded-2xl border border-slate-100 hover:border-indigo-200 hover:shadow-md transition-all group cursor-pointer" onClick={() => startEditing(log as PreciseLogEntry)}>
                            <div className="flex-1">
                              <div className="flex items-center"><h4 className="font-black text-slate-800 text-sm">{log.name}</h4><span className="ml-3 text-[9px] font-black text-slate-400">{log.loggedAmount}{log.unit}</span></div>
                              <p className="text-[10px] text-slate-400 font-bold mt-1 uppercase">
                                {Math.round(log.calories * ratio)} kcal • 
                                <span className="text-indigo-500 ml-1">P: {Math.round(log.protein * ratio)}g</span> • 
                                <span className="text-emerald-500 ml-1">C: {Math.round(log.carbs * ratio)}g</span> • 
                                <span className="text-amber-500 ml-1">F: {Math.round(log.fats * ratio)}g</span>
                              </p>
                            </div>
                            <div className="text-slate-300 group-hover:text-indigo-600 p-2 opacity-0 group-hover:opacity-100 transition-all"><Edit2 className="w-4 h-4" /></div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-6 lg:sticky lg:top-8">
          <div className="bg-indigo-600 rounded-[2.5rem] p-10 text-white shadow-2xl relative overflow-hidden">
            <Flame className="absolute -right-6 -bottom-6 w-48 h-48 opacity-10 rotate-12" />
            <div className="relative z-10 space-y-10">
              <div>
                <p className="text-[10px] font-black uppercase tracking-widest opacity-60 mb-2">Daily Summary</p>
                <div className="flex items-baseline space-x-2">
                  <p className="text-7xl font-black">{Math.round(dayLogs.reduce((a, b) => a + (b.calories * (b.loggedAmount / (b.baseAmount || 100))), 0))}</p>
                  <p className="text-lg font-medium opacity-50">kcal</p>
                </div>
                <p className="text-xs font-black uppercase tracking-widest opacity-40 mt-2">Goal: {activeGoal.calories} kcal</p>
              </div>
              <div className="space-y-8">
                <MacroBar label="Protein" current={dayLogs.reduce((a, b) => a + (b.protein * (b.loggedAmount / (b.baseAmount || 100))), 0)} goal={activeGoal.protein} />
                <MacroBar label="Carbohydrates" current={dayLogs.reduce((a, b) => a + (b.carbs * (b.loggedAmount / (b.baseAmount || 100))), 0)} goal={activeGoal.carbs} />
                <MacroBar label="Fats" current={dayLogs.reduce((a, b) => a + (b.fats * (b.loggedAmount / (b.baseAmount || 100))), 0)} goal={activeGoal.fats} />
              </div>
            </div>
          </div>
        </div>
      </div>
      </div>
      )}

      {showAddModal && (
        <div className="fixed inset-0 z-[300] flex items-end sm:items-center justify-center p-3 bg-slate-900/80">
          <div className="bg-white rounded-[2.5rem] w-full max-w-lg p-6 sm:p-10 shadow-2xl max-h-[92vh] overflow-y-auto custom-scrollbar overflow-x-hidden pb-16">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-2xl font-black text-slate-800 tracking-tight">{labelHint?.found ? 'Confirm label' : labelHint ? 'Confirm estimate' : 'Manual Log'}</h2>
              <button onClick={() => setShowAddModal(false)} className="p-2.5 hover:bg-slate-100 rounded-full"><X className="w-6 h-6 text-slate-400" /></button>
            </div>
            {labelHint && (
              <div className={`mb-6 rounded-2xl border p-4 text-sm ${labelHint.found ? 'bg-emerald-50 border-emerald-100 text-emerald-900' : 'bg-amber-50 border-amber-100 text-amber-900'}`}>
                {labelHint.found ? (
                  <p className="font-black text-xs uppercase tracking-widest">Label found. Check, then log.</p>
                ) : labelHint.estimated || labelHint.calories > 0 ? (
                  <p className="font-bold text-sm leading-snug">{labelHint.message || 'AI 估算。確認先入帳。'}</p>
                ) : (
                  <p className="font-bold text-sm leading-snug">{labelHint.message || '估算失敗。數字留空，可以自己填。'}</p>
                )}
                {labelHint.portionNote && <p className="mt-2 font-bold">{labelHint.portionNote}</p>}
                {labelHint.sourceUrl && (
                  <a href={labelHint.sourceUrl} target="_blank" rel="noopener noreferrer" className="mt-2 block font-bold underline break-all">
                    {labelHint.sourceTitle || labelHint.sourceUrl}
                  </a>
                )}
                {!labelHint.found && (newFood.name || '').trim() && !/^(Food photo|Label photo)$/i.test(newFood.name) && (
                  <a href={googleNutritionSearchUrl(newFood.name)} target="_blank" rel="noopener noreferrer" className="mt-3 inline-block font-bold underline">
                    開 Google
                  </a>
                )}
              </div>
            )}
            <div className="space-y-8">
              <div className="space-y-2">
                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Consumption Date</label>
                <input 
                  type="date" 
                  className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl font-black text-sm outline-none focus:bg-white focus:ring-2 focus:ring-indigo-500/10 transition-all" 
                  value={logDate} 
                  onChange={e => setLogDate(e.target.value)} 
                />
              </div>
              <InputWrapper label="Food Name" type="text" placeholder="e.g. Scrambled Eggs" value={newFood.name} onChange={(v) => setNewFood({...newFood, name: v})} />
              
              <div className="grid grid-cols-2 gap-6">
                <InputWrapper label="Base Calories" value={newFood.calories} onChange={(v) => setNewFood({...newFood, calories: v})} />
                <InputWrapper label={`Base Quantity`} value={newFood.baseAmount} onChange={(v) => setNewFood({...newFood, baseAmount: v})} />
              </div>

              <UnitSelector value={newFood.unit || 'g'} onChange={(v) => setNewFood({...newFood, unit: v})} />

              <div className="pt-6 border-t border-slate-100">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-4">Macronutrients (Base)</p>
                <div className="grid grid-cols-3 gap-4">
                  <InputWrapper label="P (g)" value={newFood.protein} onChange={(v) => setNewFood(withRecalculatedCalories(newFood, { protein: v }))} />
                  <InputWrapper label="C (g)" value={newFood.carbs} onChange={(v) => setNewFood(withRecalculatedCalories(newFood, { carbs: v }))} />
                  <InputWrapper label="F (g)" value={newFood.fats} onChange={(v) => setNewFood(withRecalculatedCalories(newFood, { fats: v }))} />
                </div>
              </div>

              <div className="space-y-4">
                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest">Assign to Meal</label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {MEAL_TYPES.map(m => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setSelectedMeal(m)}
                      className={`flex flex-col items-center justify-center p-3 rounded-2xl border transition-all ${selectedMeal === m ? 'bg-indigo-50 border-indigo-500 text-indigo-700 shadow-sm' : 'bg-white border-slate-100 text-slate-400 hover:bg-slate-50'}`}
                    >
                      {MEAL_ICONS[m]}
                      <span className="text-[10px] font-bold mt-1 uppercase">{m}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <button onClick={handleSaveFavorite} disabled={!newFood.name} className="w-full py-5 bg-indigo-600 text-white rounded-[1.5rem] font-black text-lg shadow-xl hover:bg-indigo-700 mt-10 transition-all disabled:opacity-50">Log to {selectedMeal}</button>
          </div>
        </div>
      )}

      {editingLog && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-md animate-in fade-in">
          <div className="bg-white rounded-[2.5rem] w-full max-w-lg p-10 shadow-2xl max-h-[90vh] overflow-y-auto custom-scrollbar overflow-x-hidden">
            <div className="flex justify-between items-center mb-10">
              <h2 className="text-2xl font-black text-slate-800 tracking-tight">Modify Log</h2>
              <button onClick={() => { setEditingLog(null); setIsDeletingLog(false); }} className="p-2.5 hover:bg-slate-100 rounded-full"><X className="w-6 h-6 text-slate-400" /></button>
            </div>
            <div className="space-y-8">
              <div className="space-y-2">
                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Consumption Date</label>
                <input 
                  type="date" 
                  className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl font-black text-sm outline-none focus:bg-white focus:ring-2 focus:ring-indigo-500/10 transition-all" 
                  value={getLocalDateString(editingLog.timestamp)} 
                  onChange={e => {
                    const [y, m, d] = e.target.value.split('-').map(Number);
                    const newDate = new Date(editingLog.timestamp);
                    newDate.setFullYear(y, m - 1, d);
                    setEditingLog({...editingLog, timestamp: newDate.getTime()});
                  }} 
                />
              </div>
              <InputWrapper label="Food Name" type="text" value={editingLog.name} onChange={(v) => setEditingLog({...editingLog, name: v})} />
              
              <div className="grid grid-cols-2 gap-6">
                <div>
                  <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Logged Amount</label>
                  <input 
                    type="number"
                    className="w-full p-4 bg-white border border-indigo-200 ring-2 ring-indigo-500/10 rounded-2xl focus:ring-2 focus:ring-indigo-500 focus:outline-none font-bold shadow-sm transition-all"
                    value={editingLog.loggedAmount === 0 ? '' : editingLog.loggedAmount}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => handleEditAmountChange(e.target.value === '' ? 0 : Number(e.target.value))}
                  />
                  <p className="text-[8px] font-black text-indigo-400 uppercase mt-2 ml-1">Scales the base nutrition</p>
                </div>
                <InputWrapper label="Base Calories" value={editingLog.calories} onChange={(v) => setEditingLog({...editingLog, calories: v})} />
              </div>

              <UnitSelector value={editingLog.unit || 'g'} onChange={(v) => setEditingLog({...editingLog, unit: v})} />

              <div className="grid grid-cols-3 gap-4 pt-6 border-t border-slate-100">
                <InputWrapper label="P (g)" value={editingLog.protein} onChange={(v) => setEditingLog(withRecalculatedCalories(editingLog, { protein: v }))} />
                <InputWrapper label="C (g)" value={editingLog.carbs} onChange={(v) => setEditingLog(withRecalculatedCalories(editingLog, { carbs: v }))} />
                <InputWrapper label="F (g)" value={editingLog.fats} onChange={(v) => setEditingLog(withRecalculatedCalories(editingLog, { fats: v }))} />
              </div>

              <div className="space-y-4">
                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest">Reassign Meal Session</label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {MEAL_TYPES.map(m => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setEditingLog({...editingLog, mealType: m})}
                      className={`flex flex-col items-center justify-center p-3 rounded-2xl border transition-all ${editingLog.mealType === m ? 'bg-indigo-50 border-indigo-500 text-indigo-700 shadow-sm' : 'bg-white border-slate-100 text-slate-400 hover:bg-slate-50'}`}
                    >
                      {MEAL_ICONS[m]}
                      <span className="text-[10px] font-bold mt-1 uppercase">{m}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex gap-4 mt-10">
              <button 
                onClick={() => setIsDeletingLog(!isDeletingLog)} 
                className={`p-5 rounded-[1.5rem] border transition-all ${isDeletingLog ? 'bg-rose-600 border-rose-600 text-white' : 'bg-white border-slate-100 text-slate-300 hover:text-rose-500'}`}
              >
                <Trash2 className="w-6 h-6" />
              </button>
              <button 
                onClick={handleSaveToLibraryFromEdit} 
                className="p-5 bg-white border border-slate-100 rounded-[1.5rem] text-slate-300 hover:text-indigo-600 transition-all"
                title="Save to Library"
              >
                <BookmarkPlus className="w-6 h-6" />
              </button>
              {isDeletingLog ? (
                <button 
                  onClick={finalizeRemoval} 
                  className="flex-1 py-5 bg-rose-600 text-white rounded-[1.5rem] font-black text-lg shadow-xl animate-in zoom-in-95"
                >
                  Confirm Delete
                </button>
              ) : (
                <button 
                  onClick={handleUpdateLog} 
                  className="flex-1 py-5 bg-indigo-600 text-white rounded-[1.5rem] font-black text-lg shadow-xl hover:bg-indigo-700 transition-all flex items-center justify-center space-x-2"
                >
                  <Save className="w-5 h-5" />
                  <span>Save Changes</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {photoOpen && (
        <div className="fixed inset-0 z-[80] bg-black/40 flex items-end sm:items-center justify-center p-4" onClick={() => !isAiScanning && setPhotoOpen(false)}>
          <div className="bg-white rounded-[26px] w-full max-w-md p-5 space-y-3" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold">AI 相片估卡路里</h2>
                {gate.trim() && (
                  <button type="button" onClick={() => setShowKeyInput(v => !v)} className="text-xs font-semibold text-[#1A3A6B]">
                    {showKeyInput ? '收起 Key' : '更改 Key'}
                  </button>
                )}
              </div>
              <button type="button" disabled={isAiScanning} onClick={() => setPhotoOpen(false)} className="p-2 text-[#8E8E93]"><X className="w-5 h-5" /></button>
            </div>
            {(!gate.trim() || showKeyInput) && (
              <div className="space-y-1">
                <input
                  type="password"
                  autoComplete="off"
                  className="w-full p-3 bg-[#F3F3F5] rounded-xl font-semibold text-sm outline-none"
                  placeholder="貼入 OpenRouter Key (sk-or-v1-...)"
                  value={gate}
                  onChange={e => { setGate(e.target.value); saveFittrackerGate(e.target.value); }}
                />
                <p className="text-[11px] text-[#8E8E93] px-1 leading-snug">
                  免費攞 Key：<a href="https://openrouter.ai/keys" target="_blank" rel="noopener noreferrer" className="text-[#1A3A6B] underline font-semibold">openrouter.ai/keys</a> · 免費用戶記得去 <a href="https://openrouter.ai/settings/privacy" target="_blank" rel="noopener noreferrer" className="text-[#1A3A6B] underline font-semibold">settings/privacy</a> 開 Enable free endpoints
                </p>
              </div>
            )}
            <input className="w-full p-3 bg-[#F3F3F5] rounded-xl font-semibold text-sm outline-none" placeholder="可選補充：半碟、少油、走汁" maxLength={180} disabled={isAiScanning} value={photoNote} onChange={e => { photoNoteRef.current = e.target.value; setPhotoNote(e.target.value); }} />
            <select className="w-full p-3 bg-[#F3F3F5] rounded-xl font-semibold text-sm outline-none" disabled={isAiScanning} value={selectedMeal} onChange={e => setSelectedMeal(e.target.value as MealType)}>
              {MEAL_TYPES.map(m => <option key={m} value={m}>{m}</option>)}
            </select>
            {isAiScanning && (
              <div className="flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[#EEF2F7] text-[#1A3A6B] text-xs font-bold">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>AI 分析緊張相（約 3–8 秒）…</span>
              </div>
            )}
            <div className="grid grid-cols-3 gap-2">
              <button type="button" disabled={!gate.trim() || isAiScanning} onClick={() => { scanModeRef.current = 'dish'; setScanMode('dish'); libraryInputRef.current?.click(); }} className="py-3 rounded-xl bg-[#F3F3F5] text-xs font-semibold disabled:opacity-40">相簿</button>
              <button type="button" disabled={!gate.trim() || isAiScanning} onClick={() => { scanModeRef.current = 'label'; setScanMode('label'); scanInputRef.current?.click(); }} className="py-3 rounded-xl bg-[#F3F3F5] text-xs font-semibold disabled:opacity-40">標籤</button>
              <button type="button" disabled={!gate.trim() || isAiScanning} onClick={() => { scanModeRef.current = 'dish'; setScanMode('dish'); scanInputRef.current?.click(); }} className="py-3 rounded-xl bg-[#1A3A6B] text-white text-xs font-semibold disabled:opacity-40">影食物</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};