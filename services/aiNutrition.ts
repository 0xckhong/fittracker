/**
 * Pure Frontend (GitHub Pages / Static PWA) AI Nutrition Engine
 * Connects directly from Hong Kong browsers (iPhone Safari / Mac) to OpenRouter
 * with zero Netlify dependency and automatic fallback to $0 free vision/text models.
 */

import { AtlasMuscleId, MachineLoadType, MealType } from '../types';

export type AiModelTier = 'auto' | 'free';

export type LabelLookup = {
  found: boolean;
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  fats: number;
  baseAmount: number;
  unit: string;
  portionNote: string;
  sourceUrl: string;
  sourceTitle: string;
  estimated?: boolean;
  modelUsed?: string;
  message: string;
};

const OPENROUTER_KEY_STORAGE = 'fittracker_openrouter_key';
const OPENROUTER_TIER_STORAGE = 'fittracker_openrouter_tier';
const LEGACY_GATE_STORAGE = 'fittracker_gate';

const PAID_FLASH_MODELS = [
  'google/gemini-3.8-flash',
  'google/gemini-3.5-flash-lite',
  'google/gemini-2.5-flash-lite',
];

const FREE_TEXT_WAVES: string[][] = [
  ['google/gemma-4-26b-a4b-it:free', 'meta/muse-ember-1.1:free'],
  ['google/gemma-4-31b-it:free', 'nvidia/nemotron-3.5-lightning:free'],
  ['openrouter/free', 'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free'],
  ['recursive/flint-v1.1:free', 'nvidia/nemotron-3-ultra-550b-a55b:free'],
];

const FREE_VISION_WAVES: string[][] = [
  ['google/gemma-4-26b-a4b-it:free', 'meta/muse-ember-1.1:free'],
  ['nvidia/nemotron-3.5-super-vl:free', 'google/gemma-4-31b-it:free'],
  ['openrouter/free', 'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free'],
];

// Avoid repeating 402 paid-model probes for 5 minutes when an account has $0 credit
let paidZeroCreditCache: { key: string; until: number } | null = null;

const TEXT_JSON_SHAPE = `{"name": string, "calories": number, "protein": number, "carbs": number, "fats": number, "baseAmount": number, "unit": string, "portionNote": string}`;
const JSON_SHAPE = `{"found": boolean, "name": string, "calories": number, "protein": number, "carbs": number, "fats": number, "baseAmount": number, "unit": string, "portionNote": string}`;

export function readAiApiKey(): string {
  try {
    const key = (localStorage.getItem(OPENROUTER_KEY_STORAGE) || '').trim();
    if (key) return key;
    // Migrate if user previously pasted an sk-or- key into legacy gate input
    const legacy = (localStorage.getItem(LEGACY_GATE_STORAGE) || '').trim();
    if (legacy.startsWith('sk-or-')) {
      localStorage.setItem(OPENROUTER_KEY_STORAGE, legacy);
      return legacy;
    }
    return '';
  } catch {
    return '';
  }
}

export function saveAiApiKey(value: string): void {
  paidZeroCreditCache = null;
  try {
    const trimmed = value.trim();
    if (trimmed) {
      localStorage.setItem(OPENROUTER_KEY_STORAGE, trimmed);
    } else {
      localStorage.removeItem(OPENROUTER_KEY_STORAGE);
    }
  } catch {
    // ignore storage quota errors
  }
}

export function readAiModelTier(): AiModelTier {
  try {
    return localStorage.getItem(OPENROUTER_TIER_STORAGE) === 'free' ? 'free' : 'auto';
  } catch {
    return 'auto';
  }
}

export function saveAiModelTier(tier: AiModelTier): void {
  try {
    localStorage.setItem(OPENROUTER_TIER_STORAGE, tier);
  } catch {
    // ignore
  }
}

// Keep legacy aliases so any existing imports remain compatible
export const readFittrackerGate = readAiApiKey;
export const saveFittrackerGate = saveAiApiKey;

export function googleNutritionSearchUrl(query: string): string {
  const q = `${query} nutrition facts calories protein carbs fat per serving`;
  return `https://www.google.com/search?q=${encodeURIComponent(q)}`;
}

/** Pure macro quick-entry helper: kcal from P/C/F. */
export function caloriesFromMacros(protein: number, carbs: number, fats: number): number {
  return Math.round((Number(protein) || 0) * 4 + (Number(carbs) || 0) * 4 + (Number(fats) || 0) * 9);
}

function num(value: unknown): number {
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  const match = String(value ?? '').replace(/,/g, '').match(/-?\d+(?:\.\d+)?/);
  return match ? Number(match[0]) : 0;
}

function macrosOf(raw: any) {
  const src =
    raw && typeof raw === 'object'
      ? raw.calories !== undefined ||
        raw.kcal !== undefined ||
        raw.protein !== undefined ||
        raw.carbs !== undefined ||
        raw.fats !== undefined ||
        raw.fat !== undefined
        ? raw
        : raw.macros || raw.nutrition || raw.nutrients || raw.total || raw
      : {};
  const protein = Math.round(num(src?.protein ?? src?.proteins ?? src?.protein_g ?? src?.proteinGrams) * 10) / 10;
  const carbs = Math.round(num(src?.carbs ?? src?.carbohydrates ?? src?.carbohydrate ?? src?.carbs_g ?? src?.carb) * 10) / 10;
  const fats = Math.round(num(src?.fats ?? src?.fat ?? src?.total_fat ?? src?.totalFat ?? src?.fat_g) * 10) / 10;
  let calories = Math.round(num(src?.calories ?? src?.kcal ?? src?.energy_kcal ?? src?.energy ?? src?.cal));
  if (calories <= 0 && (protein > 0 || carbs > 0 || fats > 0)) {
    calories = Math.round(protein * 4 + carbs * 4 + fats * 9);
  }
  return { calories, protein, carbs, fats };
}

function hasMacros(m: { calories: number; protein: number; carbs: number; fats: number }): boolean {
  return m.calories > 0 || m.protein > 0 || m.carbs > 0 || m.fats > 0;
}

function parseModelJson(text: string): any | null {
  const cleaned = String(text || '')
    .replace(/```json/gi, '')
    .replace(/```/g, '')
    .trim();

  // Try extracting balanced JSON objects from the response
  const startIdx = cleaned.indexOf('{');
  const endIdx = cleaned.lastIndexOf('}');
  if (startIdx < 0 || endIdx <= startIdx) return null;

  const candidate = cleaned.slice(startIdx, endIdx + 1);
  try {
    return JSON.parse(candidate);
  } catch {
    // Fallback: scan for the last {...} block containing "calories" or "protein"
    const blocks = cleaned.match(/\{[^{}]*\}/g) || [];
    for (let i = blocks.length - 1; i >= 0; i--) {
      try {
        const parsed = JSON.parse(blocks[i]);
        if (
          parsed &&
          typeof parsed === 'object' &&
          ('calories' in parsed ||
            'protein' in parsed ||
            'found' in parsed ||
            'brand' in parsed ||
            'muscle' in parsed ||
            'name' in parsed)
        ) {
          return parsed;
        }
      } catch {
        // try previous block
      }
    }
    return null;
  }
}

function cleanNote(raw?: string): string {
  return String(raw || '')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 180);
}

function buildTextPrompt(query: string): string {
  return `You are a Hong Kong dietitian. Estimate total nutrition macros for the meal/food below. ALWAYS return realistic positive numbers (> 0). NEVER return 0 for an actual meal or drink.

User meal text: "${query}"

Rules:
- Users often write a whole Hong Kong combo meal in one Cantonese string without spaces (e.g. siu mei combo + rice modifier + salted egg + drink). Identify EVERY food and drink item, apply every modifier, and SUM all items into ONE combined total.
- Cantonese modifiers: 去皮 / 皮走 / 走皮 = skinless; 走汁 = no sauce; 飯一半 / 走飯一半 / 半碗飯 / 少飯 = half rice; 走飯 = no rice; 半隻 = half; 少甜 = less sugar; 少冰 = less ice; 飲一半湯 = half soup.
- 一盒 / 一罐 / 一支 plus a stated ml/g size means ONE pack of that size. Scale per-100g/100ml nutrition to that pack size.
- A Hong Kong meal combo, rice plate, noodle bowl, or drink order is baseAmount: 1, unit: "serving" unless a specific gram weight is written.
- Use plain numbers only (never "45g"). calories must approximately equal protein*4 + carbs*4 + fats*9.
- portionNote: ONE short Traditional Chinese / Cantonese sentence listing the items and assumed portions summed.

Example output:
{"name":"叉燒雞飯（走皮少飯）+ 凍檸茶少甜","calories":720,"protein":42,"carbs":82,"fats":24,"baseAmount":1,"unit":"serving","portionNote":"以去皮切雞、叉燒、半碗白飯及少甜凍檸茶合計估算。"}

Return ONLY valid JSON matching this schema (no markdown, no extra text):
${TEXT_JSON_SHAPE}`;
}

function buildPhotoPrompt(mode: 'label' | 'dish', note?: string): string {
  const base =
    mode === 'label'
      ? `Look at this photo. Prefer reading a printed nutrition facts label.

Rules:
- If calories and macros are readable on a nutrition label, set found to true and extract values for 1 labeled serving.
- If the label is per 100g or per 100ml and a single pack weight/volume is visible, scale the numbers to 1 pack and mention that in portionNote.
- If no label is readable, estimate 1 typical Hong Kong portion of the visible food, set found to false, and mention in portionNote that it is a visual estimate.
- If the photo does not show food or a nutrition label, return 0 for calories/protein/carbs/fats and explain in portionNote.
- Numbers must be plain numbers (not "23g"). calories should be close to protein*4 + carbs*4 + fats*9.
- portionNote must be ONE short Traditional Chinese / Cantonese sentence.

Return ONLY valid JSON (no markdown):
${JSON_SHAPE}`
      : `Look at this food photo and estimate macros for 1 typical Hong Kong portion of what you see. Always return numbers if it is food.

Rules:
- Multiple items on one plate/meal count together as 1 serving; name the main food items in Traditional Chinese (or common HK English/Chinese name).
- Numbers must be plain numbers (not "23g"). calories should be close to protein*4 + carbs*4 + fats*9.
- portionNote must be ONE short Traditional Chinese / Cantonese sentence describing the assumed portion.
- Set found to false.
- If the photo does not contain food, return 0 for calories/protein/carbs/fats and say so in portionNote.

Return ONLY valid JSON (no markdown):
${JSON_SHAPE}`;

  const cleaned = cleanNote(note);
  if (!cleaned) return base;
  return `${base}\n\nUser note about portion / hidden items / cooking method (scale macros to match this note; a clearly readable printed nutrition label still wins): ${cleaned}`;
}

interface SingleAttemptResult {
  ok: boolean;
  raw?: any;
  modelUsed?: string;
  fatal?: 'INVALID_KEY';
  status?: number;
  reason?: string;
}

interface WaveResult {
  ok: boolean;
  raw?: any;
  modelUsed?: string;
  fatal?: 'INVALID_KEY';
  failures?: string[];
}

interface OpenRouterCallOptions {
  requireNonZeroMacros?: boolean;
  maxTokens?: number;
  temperature?: number;
  timeoutMs?: number;
}

async function attemptSingleModel(
  key: string,
  model: string,
  messages: any[],
  perModelTimeoutMs: number,
  outerSignal: AbortSignal,
  requireNonZeroMacros: boolean,
  maxTokens = 512,
  temperature = 0.2
): Promise<SingleAttemptResult> {
  if (outerSignal.aborted) {
    return { ok: false, reason: `${model}: timeout` };
  }

  const localController = new AbortController();
  const onOuterAbort = () => localController.abort();
  outerSignal.addEventListener('abort', onOuterAbort, { once: true });
  const timer = setTimeout(() => localController.abort(), perModelTimeoutMs);

  try {
    const sendRequest = (disableReasoning: boolean) =>
      fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${key}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': typeof window !== 'undefined' ? window.location.origin : 'https://0xckhong.github.io',
          'X-Title': 'FitTracker',
        },
        body: JSON.stringify({
          model,
          messages,
          temperature,
          max_tokens: disableReasoning ? maxTokens : Math.max(1536, maxTokens),
          ...(disableReasoning ? { reasoning: { enabled: false } } : {}),
        }),
        signal: localController.signal,
      });

    let response = await sendRequest(true);
    let payload = await response.json().catch(() => ({}));

    // If an upstream provider rejects `reasoning: { enabled: false }`, retry once without it
    if (response.status === 400 && /reasoning|unsupported|invalid/i.test(String(payload?.error?.message || ''))) {
      response = await sendRequest(false);
      payload = await response.json().catch(() => ({}));
    }

    if (response.status === 401) {
      return { ok: false, fatal: 'INVALID_KEY', status: 401, reason: 'INVALID_KEY' };
    }

    if (!response.ok) {
      const errMsg = String(payload?.error?.message || payload?.error?.metadata?.raw || response.status).slice(0, 140);
      return { ok: false, status: response.status, reason: `${model} (${response.status}): ${errMsg}` };
    }

    const msg = payload?.choices?.[0]?.message || {};
    const content = msg?.content;
    const text = Array.isArray(content)
      ? content.map((part: any) => part?.text || '').join('\n')
      : String(content || '');

    let parsed = parseModelJson(text);
    if (!parsed && typeof msg?.reasoning === 'string') {
      parsed = parseModelJson(msg.reasoning);
    }
    if (!parsed) {
      return { ok: false, reason: `${model}: invalid_json` };
    }
    const parsedMacros = macrosOf(parsed);
    if (requireNonZeroMacros && !hasMacros(parsedMacros)) {
      return { ok: false, reason: `${model}: zero_macros` };
    }

    return { ok: true, raw: parsed, modelUsed: String(payload?.model || model) };
  } catch (err: any) {
    if (localController.signal.aborted) {
      return { ok: false, reason: `${model}: timeout` };
    }
    return { ok: false, reason: `${model}: ${String(err?.message || err).slice(0, 80)}` };
  } finally {
    clearTimeout(timer);
    outerSignal.removeEventListener('abort', onOuterAbort);
  }
}

async function raceModelWave(
  key: string,
  waveModels: string[],
  messages: any[],
  perModelTimeoutMs: number,
  outerSignal: AbortSignal,
  requireNonZeroMacros: boolean,
  maxTokens = 512,
  temperature = 0.2
): Promise<WaveResult> {
  const waveController = new AbortController();
  const onOuterAbort = () => waveController.abort();
  outerSignal.addEventListener('abort', onOuterAbort, { once: true });

  return new Promise((resolve) => {
    let settled = false;
    let remaining = waveModels.length;
    const failures: string[] = [];

    const finish = (result: WaveResult) => {
      if (settled) return;
      settled = true;
      waveController.abort();
      outerSignal.removeEventListener('abort', onOuterAbort);
      resolve(result);
    };

    waveModels.forEach((model) => {
      attemptSingleModel(
        key,
        model,
        messages,
        perModelTimeoutMs,
        waveController.signal,
        requireNonZeroMacros,
        maxTokens,
        temperature
      ).then((res) => {
        if (settled) return;
        if (res.ok) {
          finish({ ok: true, raw: res.raw, modelUsed: res.modelUsed });
          return;
        }
        if (res.fatal === 'INVALID_KEY') {
          finish({ ok: false, fatal: 'INVALID_KEY', failures: [res.reason || 'INVALID_KEY'] });
          return;
        }
        failures.push(res.reason || `${model}: failed`);
        remaining -= 1;
        if (remaining <= 0) {
          finish({ ok: false, failures });
        }
      });
    });
  });
}

async function callOpenRouter(
  apiKey: string,
  messages: any[],
  signal: AbortSignal,
  tier?: AiModelTier,
  kind: 'text' | 'vision' = 'text',
  opts?: OpenRouterCallOptions
): Promise<{ raw: any; modelUsed: string }> {
  const key = apiKey.trim();
  if (!key) {
    throw new Error('KEY_REQUIRED');
  }

  const activeTier = tier || readAiModelTier();
  const perModelTimeoutMs = opts?.timeoutMs ?? (kind === 'vision' ? 15000 : 12000);
  const maxTokens = opts?.maxTokens ?? 512;
  const temperature = opts?.temperature ?? 0.2;
  const requireNonZeroMacros =
    opts?.requireNonZeroMacros ??
    (kind === 'text' && !messages.some((m) => String(m?.content || '').includes('MACHINE_SCHEMA')));
  const failures: string[] = [];

  // 1) Try fast paid Flash models first if in 'auto' mode and account isn't known $0 credit
  const isKnownZeroCredit =
    paidZeroCreditCache !== null &&
    paidZeroCreditCache.key === key &&
    paidZeroCreditCache.until > Date.now();

  if (activeTier !== 'free' && !isKnownZeroCredit) {
    for (const model of PAID_FLASH_MODELS) {
      if (signal.aborted) break;
      const res = await attemptSingleModel(
        key,
        model,
        messages,
        perModelTimeoutMs,
        signal,
        requireNonZeroMacros,
        maxTokens,
        temperature
      );
      if (res.ok) {
        paidZeroCreditCache = null;
        return { raw: res.raw, modelUsed: res.modelUsed };
      }
      if (res.fatal === 'INVALID_KEY') {
        throw new Error('INVALID_KEY');
      }
      failures.push(res.reason || `${model}: failed`);
      if (res.status === 402) {
        paidZeroCreditCache = { key, until: Date.now() + 5 * 60_000 };
        break;
      }
    }
  }

  // 2) Race diverse $0 free models in parallel pairs so one slow/rate-limited node never stalls the request
  const waves = kind === 'vision' ? FREE_VISION_WAVES : FREE_TEXT_WAVES;
  for (const wave of waves) {
    if (signal.aborted) break;
    const waveRes = await raceModelWave(
      key,
      wave,
      messages,
      perModelTimeoutMs,
      signal,
      requireNonZeroMacros,
      maxTokens,
      temperature
    );
    if (waveRes.ok) {
      return { raw: waveRes.raw, modelUsed: waveRes.modelUsed };
    }
    if (waveRes.fatal === 'INVALID_KEY') {
      throw new Error('INVALID_KEY');
    }
    failures.push(...(waveRes.failures || []));
  }

  const joined = failures.join(' | ');
  if (/data policy|settings\/privacy|free model publication/i.test(joined)) {
    throw new Error('免費模型需先開權限：請去 openrouter.ai/settings/privacy 開啟「Enable free endpoints」開關（只需開一次）。');
  }
  if (/rate limit|429|temporarily rate-limited/i.test(joined)) {
    throw new Error('免費模型暫時繁忙（Rate Limit），請等 10 秒再試，或者喺 OpenRouter 入少少 Credit 用極速 Gemini Flash。');
  }
  if (signal.aborted || /timeout/i.test(joined)) {
    throw new Error('免費 AI 節點回應逾時，請再試一次，或者喺 OpenRouter 增值 US$5 改用極速 Gemini Flash。');
  }
  if (/credits|402|insufficient/i.test(joined)) {
    throw new Error('OpenRouter 免費額度未開或餘額不足：請去 openrouter.ai/settings/privacy 開啟免費模型，或增值少少 Credit。');
  }
  const briefReason = failures[failures.length - 1]?.slice(0, 90) || '無可用模型回應';
  throw new Error(`AI 估算暫時失敗（${briefReason}）。`);
}

/** Direct browser -> OpenRouter text nutrition lookup (HK-compatible, zero Netlify). */
export async function lookupNutritionLabel(
  query: string,
  apiKeyOverride?: string,
  tierOverride?: AiModelTier
): Promise<LabelLookup> {
  const key = (apiKeyOverride ?? readAiApiKey()).trim();
  if (!key) throw new Error('KEY_REQUIRED');

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 40000);
  try {
    const { raw, modelUsed } = await callOpenRouter(
      key,
      [{ role: 'user', content: buildTextPrompt(query) }],
      controller.signal,
      tierOverride,
      'text'
    );

    const macros = macrosOf(raw);
    if (!hasMacros(macros)) {
      return {
        found: false,
        estimated: false,
        name: query,
        calories: 0,
        protein: 0,
        carbs: 0,
        fats: 0,
        baseAmount: 1,
        unit: 'serving',
        portionNote: String(raw?.portionNote || '').trim(),
        sourceUrl: '',
        sourceTitle: '',
        modelUsed,
        message: '搵唔到呢款食物嘅營養數字，可以開 Google 或者自己填。',
      };
    }

    const shortModel = modelUsed.split('/').pop() || modelUsed;
    return {
      found: false,
      estimated: true,
      name: String(raw?.name || query).trim() || query,
      ...macros,
      baseAmount: num(raw?.baseAmount) || 1,
      unit: String(raw?.unit || 'serving').trim() || 'serving',
      portionNote: String(raw?.portionNote || '').trim(),
      sourceUrl: '',
      sourceTitle: '',
      modelUsed,
      message: `AI 估算（${shortModel}），確認先入帳。`,
    };
  } finally {
    clearTimeout(timer);
  }
}

/** Direct browser -> OpenRouter photo nutrition estimate (HK-compatible, zero Netlify). */
export async function estimateFromPhoto(
  dataUrl: string,
  mode: 'label' | 'dish',
  apiKeyOverride?: string,
  _mimeType?: string,
  note?: string,
  tierOverride?: AiModelTier
): Promise<LabelLookup> {
  const key = (apiKeyOverride ?? readAiApiKey()).trim();
  if (!key) throw new Error('KEY_REQUIRED');

  if (!dataUrl.startsWith('data:image/')) {
    throw new Error('相片格式唔支援，請影一張普通相再試。');
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 42000);
  try {
    const prompt = buildPhotoPrompt(mode, note);
    const { raw, modelUsed } = await callOpenRouter(
      key,
      [
        {
          role: 'user',
          content: [
            { type: 'text', text: prompt },
            { type: 'image_url', image_url: { url: dataUrl } },
          ],
        },
      ],
      controller.signal,
      tierOverride,
      'vision'
    );

    const macros = macrosOf(raw);
    const labelRead = mode === 'label' && raw?.found === true && hasMacros(macros);
    const shortModel = modelUsed.split('/').pop() || modelUsed;

    if (!hasMacros(macros)) {
      return {
        found: false,
        estimated: false,
        name: String(raw?.name || 'Photo').trim() || 'Photo',
        calories: 0,
        protein: 0,
        carbs: 0,
        fats: 0,
        baseAmount: 1,
        unit: 'serving',
        portionNote: String(raw?.portionNote || '').trim(),
        sourceUrl: '',
        sourceTitle: '',
        modelUsed,
        message: '張相睇唔到清晰食物或營養標籤，數字留空可以自己填。',
      };
    }

    return {
      found: labelRead,
      estimated: !labelRead,
      name: String(raw?.name || 'Photo').trim() || 'Photo',
      ...macros,
      baseAmount: num(raw?.baseAmount) || 1,
      unit: String(raw?.unit || 'serving').trim() || 'serving',
      portionNote: String(raw?.portionNote || '').trim(),
      sourceUrl: '',
      sourceTitle: '',
      modelUsed,
      message: labelRead ? `已讀取營養標籤（${shortModel}），確認先入帳。` : `相片 AI 估算（${shortModel}），確認先入帳。`,
    };
  } finally {
    clearTimeout(timer);
  }
}

export interface IdentifiedGymMachine {
  brand: string;
  series: string;
  code: string;
  name: string;
  zh: string;
  load: MachineLoadType;
  muscle: AtlasMuscleId;
  unilateral: boolean;
  tip: string;
  modelUsed: string;
}

const VALID_MUSCLE_IDS: AtlasMuscleId[] = [
  'upper-chest',
  'mid-chest',
  'front-delt',
  'side-delt',
  'rear-delt',
  'traps',
  'lats',
  'mid-back',
  'lower-back',
  'biceps',
  'triceps',
  'forearms',
  'abs',
  'obliques',
  'quads',
  'adductors',
  'glutes',
  'hamstrings',
  'calves',
];

function normalizeLoadType(raw: unknown): MachineLoadType {
  const s = String(raw || '').toLowerCase();
  if (s.includes('plate')) return 'plate';
  if (s.includes('cable') || s.includes('pulley')) return 'cable';
  if (s.includes('body')) return 'bodyweight';
  if (s.includes('free') || s.includes('dumbbell') || s.includes('barbell')) return 'free';
  return 'pin';
}

function normalizeMuscleId(raw: unknown): AtlasMuscleId {
  const s = String(raw || '').trim().toLowerCase();
  if (VALID_MUSCLE_IDS.includes(s as AtlasMuscleId)) return s as AtlasMuscleId;
  if (s.includes('upper') && s.includes('chest')) return 'upper-chest';
  if (s.includes('chest') || s.includes('pec')) return 'mid-chest';
  if (s.includes('rear') && s.includes('delt')) return 'rear-delt';
  if (s.includes('side') || s.includes('lateral')) return 'side-delt';
  if (s.includes('front') || s.includes('shoulder') || s.includes('delt')) return 'front-delt';
  if (s.includes('trap') || s.includes('shrug')) return 'traps';
  if (s.includes('lat') || s.includes('pulldown')) return 'lats';
  if (s.includes('lower') && s.includes('back')) return 'lower-back';
  if (s.includes('back') || s.includes('row') || s.includes('rhomboid')) return 'mid-back';
  if (s.includes('bicep') || s.includes('scott') || s.includes('preacher')) return 'biceps';
  if (s.includes('tricep') || s.includes('dip')) return 'triceps';
  if (s.includes('forearm') || s.includes('wrist') || s.includes('grip')) return 'forearms';
  if (s.includes('oblique') || s.includes('rotary') || s.includes('torso')) return 'obliques';
  if (s.includes('ab') || s.includes('crunch') || s.includes('core')) return 'abs';
  if (s.includes('adduct')) return 'adductors';
  if (s.includes('glute') || s.includes('abduct') || s.includes('hip thrust') || s.includes('booty')) return 'glutes';
  if (s.includes('hamstring') || s.includes('leg curl')) return 'hamstrings';
  if (s.includes('calf') || s.includes('calves')) return 'calves';
  if (s.includes('quad') || s.includes('squat') || s.includes('leg press') || s.includes('leg ext')) return 'quads';
  return 'mid-chest';
}

const MACHINE_PROMPT_SPEC = `MACHINE_SCHEMA: Identify this commercial gym machine or strength exercise.
Look closely at the frame geometry, logo/plaque (e.g. Hammer Strength, Panatta, gym80, Newtech ONHIM / M Torture, Booty Builder, Glute Builder, Life Fitness, Technogym, Matrix, Precor, Cybex, Nautilus, Hoist, Arsenal, Prime, Gymleco, Freemotion), movement arms, weight horns (plate-loaded) vs weight stack (pin-loaded) vs cables.

Rules:
- "muscle" MUST be one of: ${VALID_MUSCLE_IDS.join(', ')}
- "load" MUST be one of: "plate", "pin", "cable", "free", "bodyweight"
- "name": official English model / movement name (without repeating brand if already in "brand", e.g. "ISO-Lateral Incline Press" or "Super Pendulum Squat")
- "zh": concise Hong Kong Cantonese / Traditional Chinese machine description (e.g. "掛片獨立臂上斜推胸機")
- "tip": ONE short Cantonese setup/form cue (e.g. "座椅調至手柄齊下胸，手肘微收 30° 推出。")

Return ONLY valid JSON (no markdown):
{"brand": string, "series": string, "code": string, "name": string, "zh": string, "load": "plate"|"pin"|"cable"|"free"|"bodyweight", "muscle": string, "unilateral": boolean, "tip": string}`;

/** Identify a gym machine from a photo of the machine or its serial/instruction placard via OpenRouter Vision. */
export async function identifyGymMachineFromPhoto(
  dataUrl: string,
  note?: string,
  apiKeyOverride?: string,
  tierOverride?: AiModelTier
): Promise<IdentifiedGymMachine> {
  const key = (apiKeyOverride ?? readAiApiKey()).trim();
  if (!key) throw new Error('KEY_REQUIRED');
  if (!dataUrl.startsWith('data:image/')) {
    throw new Error('相片格式唔支援，請重新影一張相再試。');
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 42000);
  try {
    const cleanedNote = cleanNote(note);
    const prompt = cleanedNote
      ? `${MACHINE_PROMPT_SPEC}\n\nUser hint: ${cleanedNote}`
      : MACHINE_PROMPT_SPEC;
    const { raw, modelUsed } = await callOpenRouter(
      key,
      [
        {
          role: 'user',
          content: [
            { type: 'text', text: prompt },
            { type: 'image_url', image_url: { url: dataUrl } },
          ],
        },
      ],
      controller.signal,
      tierOverride,
      'vision'
    );

    const shortModel = modelUsed.split('/').pop() || modelUsed;
    return {
      brand: String(raw?.brand || 'Commercial').trim() || 'Commercial',
      series: String(raw?.series || 'Strength').trim() || 'Strength',
      code: String(raw?.code || 'AI').trim() || 'AI',
      name: String(raw?.name || 'Strength Machine').trim() || 'Strength Machine',
      zh: String(raw?.zh || raw?.name || '重訓器械').trim(),
      load: normalizeLoadType(raw?.load),
      muscle: normalizeMuscleId(raw?.muscle),
      unilateral: Boolean(raw?.unilateral),
      tip: String(raw?.tip || '').trim(),
      modelUsed: shortModel,
    };
  } finally {
    clearTimeout(timer);
  }
}

/** Identify / classify a gym machine from model text (e.g. "Panatta 1FW087" or "Newtech 坐姿側平舉"). */
export async function identifyGymMachineFromText(
  query: string,
  apiKeyOverride?: string,
  tierOverride?: AiModelTier
): Promise<IdentifiedGymMachine> {
  const key = (apiKeyOverride ?? readAiApiKey()).trim();
  if (!key) throw new Error('KEY_REQUIRED');

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 36000);
  try {
    const prompt = `${MACHINE_PROMPT_SPEC}\n\nMachine text / model number provided by user: "${cleanNote(query)}"`;
    const { raw, modelUsed } = await callOpenRouter(
      key,
      [{ role: 'user', content: prompt }],
      controller.signal,
      tierOverride,
      'text'
    );
    const shortModel = modelUsed.split('/').pop() || modelUsed;
    return {
      brand: String(raw?.brand || 'Commercial').trim() || 'Commercial',
      series: String(raw?.series || 'Strength').trim() || 'Strength',
      code: String(raw?.code || 'AI').trim() || 'AI',
      name: String(raw?.name || query).trim() || query,
      zh: String(raw?.zh || query).trim() || query,
      load: normalizeLoadType(raw?.load),
      muscle: normalizeMuscleId(raw?.muscle),
      unilateral: Boolean(raw?.unilateral),
      tip: String(raw?.tip || '').trim(),
      modelUsed: shortModel,
    };
  } finally {
    clearTimeout(timer);
  }
}

/* =====================================================================
 * Cantonese Free-Form AI Meal Advisor (飲食決策顧問)
 * ===================================================================== */

export interface MealAdvisorContext {
  dateLabel: string;
  localTimeLabel: string;
  suggestedMealType: MealType;
  remainingCalories: number;
  remainingProtein: number;
  remainingCarbs: number;
  remainingFats: number;
  goalCalories: number;
  goalProtein: number;
  goalCarbs: number;
  goalFats: number;
  eatenMealsSummary: string[];
  todayWorkouts: string[];
  favoriteNames: string[];
  sleepHours?: number;
  currentWeight?: number;
  targetWeight?: number;
}

export interface MealAdvisorOption {
  name: string;
  restaurantTip: string;
  reason: string;
  mealType: MealType;
  calories: number;
  protein: number;
  carbs: number;
  fats: number;
}

export interface MealAdvisorResult {
  summary: string;
  options: MealAdvisorOption[];
  modelUsed: string;
}

export interface MealAdvisorTurn {
  role: 'user' | 'assistant';
  text: string;
}

const VALID_MEAL_TYPES = new Set<MealType>(['Breakfast', 'Lunch', 'Dinner', 'Snack']);

function normalizeMealType(raw: unknown, fallback: MealType): MealType {
  const s = String(raw || '').trim().toLowerCase();
  if (s === 'breakfast' || s.includes('早')) return 'Breakfast';
  if (s === 'lunch' || s.includes('午')) return 'Lunch';
  if (s === 'dinner' || s.includes('晚')) return 'Dinner';
  if (s === 'snack' || s.includes('小食') || s.includes('宵夜') || s.includes('茶')) return 'Snack';
  if (VALID_MEAL_TYPES.has(raw as MealType)) return raw as MealType;
  return fallback;
}

function buildMealAdvisorPrompt(ctx: MealAdvisorContext): string {
  const goalDirection =
    ctx.currentWeight && ctx.targetWeight
      ? ctx.targetWeight < ctx.currentWeight - 0.5
        ? `減脂（現 ${ctx.currentWeight}kg → 目標 ${ctx.targetWeight}kg）`
        : ctx.targetWeight > ctx.currentWeight + 0.5
        ? `增肌（現 ${ctx.currentWeight}kg → 目標 ${ctx.targetWeight}kg）`
        : `維持（${ctx.currentWeight}kg）`
      : '一般體態管理';

  const eatenText =
    ctx.eatenMealsSummary.length > 0
      ? ctx.eatenMealsSummary.slice(0, 10).join('、')
      : '今日未記錄任何食物';
  const workoutText =
    ctx.todayWorkouts.length > 0
      ? ctx.todayWorkouts.join('、')
      : '未記錄訓練（可能係休息日，或者陣間先去操）';
  const favText =
    ctx.favoriteNames.length > 0
      ? ctx.favoriteNames.slice(0, 8).join('、')
      : '（未有常用收藏）';

  return `MEAL_ADVISOR_SCHEMA
你係一個專為香港健身人士而設嘅實用飲食顧問。請用自然、簡潔嘅香港廣東話（切忌書面腔、切忌大陸用語、唔好加 emoji）回答。

【用戶今日真實狀態】
- 日期與時間：${ctx.dateLabel} ${ctx.localTimeLabel}（預設餐別：${ctx.suggestedMealType}）
- 目標方向：${goalDirection}
- 每日總配額：${ctx.goalCalories} kcal｜P ${ctx.goalProtein}g｜C ${ctx.goalCarbs}g｜F ${ctx.goalFats}g
- 仲剩配額：${ctx.remainingCalories} kcal｜P ${ctx.remainingProtein}g｜C ${ctx.remainingCarbs}g｜F ${ctx.remainingFats}g
- 今日已食：${eatenText}
- 今日訓練紀錄：${workoutText}
- 睡眠時數：${ctx.sleepHours != null ? `${ctx.sleepHours} 小時` : '未記錄'}
- 用戶常食收藏：${favText}

【輸出要求】
只返回一個純 JSON 物件（唔好有任何 markdown、解釋或額外文字），格式如下：
{
  "summary": "1-2句貼地策略建議（針對用戶講嘅場景＋剩餘配額，例如點樣分配碳水/脂肪、去邊類食肆最穩陣）",
  "options": [
    {
      "name": "具體香港常見餐點組合名（例：雙拼瘦叉燒滑蛋飯）",
      "restaurantTip": "實際落單微調（例：走皮、少飯、走甜汁、走甜凍檸茶）",
      "reason": "1句解釋點解啱今日配額同場景",
      "mealType": "Breakfast | Lunch | Dinner | Snack",
      "calories": 620,
      "protein": 42,
      "carbs": 65,
      "fats": 18
    }
  ]
}
規定：
1. options 必須提供 3 個唔同風格／選擇嘅真實香港食肆、兩餸飯、茶餐廳、日韓快餐、便利店或自煮高蛋白組合（按用戶提問靈活調整，例如用戶話打邊爐/去康城/7-Eleven/唔想食飯/預算低）。
2. calories / protein / carbs / fats 必須貼合香港真實份量，盡量令建議符合用戶剩餘配額（如今日仲要留配額畀晚餐聚餐，Lunch 就要明顯收窄脂肪同熱量）。
3. 數字必須大於 0 且合理（protein*4 + carbs*4 + fats*9 約等於 calories）。
4. 嚴格維持純 JSON，唔好加註解。`;
}

/**
 * Ask the Cantonese free-form Meal Advisor for 3 concrete Hong Kong meal options
 * aware of remaining calories/macros, eaten logs, training session, sleep, and favorites.
 */
export async function askMealAdvisor(
  userQuery: string,
  context: MealAdvisorContext,
  history: MealAdvisorTurn[] = [],
  apiKeyOverride?: string,
  tierOverride?: AiModelTier
): Promise<MealAdvisorResult> {
  const key = (apiKeyOverride ?? readAiApiKey()).trim();
  if (!key) throw new Error('KEY_REQUIRED');

  const trimmedQuery = cleanNote(userQuery);
  if (!trimmedQuery) throw new Error('請先輸入你今日嘅飲食情況或問題。');

  const systemPrompt = buildMealAdvisorPrompt(context);
  const messages: Array<{ role: string; content: string }> = [
    { role: 'system', content: systemPrompt },
  ];

  // Include up to last 4 compact turns so follow-up tweaks ("唔想食雞，轉牛肉") work smoothly
  const recentHistory = history.slice(-4);
  for (const turn of recentHistory) {
    if (!turn.text?.trim()) continue;
    messages.push({
      role: turn.role,
      content: turn.text.trim().slice(0, 400),
    });
  }
  messages.push({ role: 'user', content: trimmedQuery });

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 45000);
  try {
    const { raw, modelUsed } = await callOpenRouter(
      key,
      messages,
      controller.signal,
      tierOverride,
      'text',
      {
        requireNonZeroMacros: false,
        maxTokens: 1100,
        temperature: 0.35,
        timeoutMs: 18000,
      }
    );

    const rawOptions: any[] = Array.isArray(raw?.options)
      ? raw.options
      : Array.isArray(raw?.suggestions)
      ? raw.suggestions
      : Array.isArray(raw?.meals)
      ? raw.meals
      : [];

    const options: MealAdvisorOption[] = rawOptions
      .slice(0, 4)
      .map((item) => {
        const m = macrosOf(item);
        return {
          name: String(item?.name || item?.title || '').trim(),
          restaurantTip: String(item?.restaurantTip || item?.tip || item?.orderTip || '').trim(),
          reason: String(item?.reason || item?.note || '').trim(),
          mealType: normalizeMealType(item?.mealType, context.suggestedMealType),
          calories: m.calories,
          protein: m.protein,
          carbs: m.carbs,
          fats: m.fats,
        };
      })
      .filter((o) => Boolean(o.name) && (o.calories > 0 || o.protein > 0 || o.carbs > 0 || o.fats > 0));

    if (options.length === 0) {
      throw new Error('AI 未能組成清晰餐單建議，請換個寫法再試一次。');
    }

    const shortModel = modelUsed.split('/').pop() || modelUsed;
    return {
      summary: String(raw?.summary || raw?.advice || '按你今日剩餘配額同情況，整理咗以下選擇：').trim(),
      options: options.slice(0, 3),
      modelUsed: shortModel,
    };
  } finally {
    clearTimeout(timer);
  }
}
