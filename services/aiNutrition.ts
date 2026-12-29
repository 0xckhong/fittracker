/**
 * Pure Frontend (GitHub Pages / Static PWA / Capacitor iOS) AI Nutrition Engine
 * Supports:
 * 1) Direct Google Gemini API (`AIza...`) via official Interactions API (`/v1/interactions`)
 *    using current Gemini models (`gemini-helium`, `gemini-4-hydrogen`, `gemini-3.5-flash-lite`)
 *    with thinking enabled, high-resolution vision, and structured JSON output.
 * 2) OpenRouter API (`sk-or-...`) fallback with 429 node cooldowns and sequential free failover.
 *
 * Accuracy architecture:
 * - Forces itemized food decomposition (`items[]`) with gram/portion estimates, scale cues,
 *   and explicit hidden cooking oil / sauce / skin accounting calibrated for Hong Kong cuisine.
 * - Reconciles total calories & macros mathematically in TypeScript (never trusting LLM addition).
 * - Supports one-sentence follow-up refinement (`refineFoodEstimate`) with the original photo.
 */

import { AtlasMuscleId, MachineLoadType, MealType } from '../types';
import { getSupabaseEnvConfig } from './supabaseClient';

export type AiModelTier = 'auto' | 'free';
export type AiProvider = 'gemini' | 'openrouter';

export interface FoodBreakdownItem {
  id: string;
  name: string;
  portion: string;
  grams?: number;
  calories: number;
  protein: number;
  carbs: number;
  fats: number;
  isHiddenOilOrSauce?: boolean;
  multiplier?: number;
}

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
  scaleCue?: string;
  confidence?: 'high' | 'medium' | 'low';
  items?: FoodBreakdownItem[];
  sourceUrl: string;
  sourceTitle: string;
  estimated?: boolean;
  modelUsed?: string;
  providerUsed?: AiProvider;
  message: string;
};

const AI_KEY_STORAGE = 'fittracker_openrouter_key';
const AI_TIER_STORAGE = 'fittracker_openrouter_tier';
const GEMINI_BASE_URL_STORAGE = 'fittracker_gemini_base_url';
const LEGACY_GATE_STORAGE = 'fittracker_gate';

const DEFAULT_GEMINI_BASE_URL = 'https://generativelanguage.googleapis.com';
const SUPABASE_GEMINI_PROXY_SLUG = 'fittracker-gemini-proxy';
const SUPABASE_GEMINI_PROXY_REGION = 'ap-northeast-1';

// Current Gemini models (per Gemini API docs — never use deprecated gemini-2.5/2.0/1.5)
const GEMINI_ACCURATE_MODELS = [
  'gemini-helium',
  'gemini-4-hydrogen',
  'gemini-3.5-flash-lite',
];

const GEMINI_FAST_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-helium',
  'gemini-4-hydrogen',
];

// Vertex AI Express Mode (`AQ....`) verified models
const VERTEX_ACCURATE_MODELS = [
  'gemini-4-hydrogen',
  'gemini-3.8-flash',
  'gemini-3.5-flash-lite',
];

const VERTEX_FAST_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3.8-flash',
  'gemini-4-hydrogen',
];

// OpenRouter fallback models (kept for users with sk-or- keys)
const OPENROUTER_PAID_VISION_MODELS = [
  'google/gemini-2.5-flash',
  'openai/gpt-4o-mini',
  'qwen/qwen3-vl-235b-a22b-instruct',
];

const OPENROUTER_PAID_TEXT_MODELS = [
  'google/gemini-2.5-flash',
  'openai/gpt-4o-mini',
];

// Sequential single-model failover for OpenRouter free tier (avoids 2x burning rate limits)
const OPENROUTER_FREE_VISION_MODELS = [
  'google/gemma-4-31b-it:free',
  'google/gemma-4-26b-a4b-it:free',
  'nvidia/nemotron-3.5-super-vl:free',
  'openrouter/free',
];

const OPENROUTER_FREE_TEXT_MODELS = [
  'google/gemma-4-31b-it:free',
  'google/gemma-4-26b-a4b-it:free',
  'openrouter/free',
];

// Avoid repeating 402 paid-model probes for 5 minutes when an OpenRouter account has $0 credit
let paidZeroCreditCache: { key: string; until: number } | null = null;

// Cooldown cache for rate-limited (429) models so we skip congested nodes for 2 minutes
const modelCooldownUntil = new Map<string, number>();

function isModelCoolingDown(modelKey: string): boolean {
  const until = modelCooldownUntil.get(modelKey);
  if (!until) return false;
  if (until <= Date.now()) {
    modelCooldownUntil.delete(modelKey);
    return false;
  }
  return true;
}

function markModelRateLimited(modelKey: string, durationMs = 120_000): void {
  modelCooldownUntil.set(modelKey, Date.now() + durationMs);
}

export function detectAiProvider(apiKey?: string): AiProvider {
  const key = (apiKey ?? readAiApiKey()).trim();
  if (key.startsWith('sk-or-')) return 'openrouter';
  return 'gemini';
}

export function readAiApiKey(): string {
  try {
    const key = (localStorage.getItem(AI_KEY_STORAGE) || '').trim();
    if (key) return key;
    const legacy = (localStorage.getItem(LEGACY_GATE_STORAGE) || '').trim();
    if (legacy.startsWith('AIza') || legacy.startsWith('AQ.') || legacy.startsWith('sk-or-')) {
      localStorage.setItem(AI_KEY_STORAGE, legacy);
      return legacy;
    }
    return '';
  } catch {
    return '';
  }
}

export function saveAiApiKey(value: string): void {
  paidZeroCreditCache = null;
  modelCooldownUntil.clear();
  try {
    const trimmed = value.trim();
    if (trimmed) {
      localStorage.setItem(AI_KEY_STORAGE, trimmed);
    } else {
      localStorage.removeItem(AI_KEY_STORAGE);
    }
  } catch {
    // ignore storage quota errors
  }
}

export function readAiModelTier(): AiModelTier {
  try {
    return localStorage.getItem(AI_TIER_STORAGE) === 'free' ? 'free' : 'auto';
  } catch {
    return 'auto';
  }
}

export function saveAiModelTier(tier: AiModelTier): void {
  try {
    localStorage.setItem(AI_TIER_STORAGE, tier);
  } catch {
    // ignore
  }
}

export function readGeminiBaseUrl(): string {
  try {
    const raw = (localStorage.getItem(GEMINI_BASE_URL_STORAGE) || '').trim().replace(/\/+$/, '');
    if (!raw) return DEFAULT_GEMINI_BASE_URL;
    if (/^https?:\/\//i.test(raw)) return raw;
    return DEFAULT_GEMINI_BASE_URL;
  } catch {
    return DEFAULT_GEMINI_BASE_URL;
  }
}

export function readCustomGeminiBaseUrl(): string {
  try {
    return (localStorage.getItem(GEMINI_BASE_URL_STORAGE) || '').trim();
  } catch {
    return '';
  }
}

export function saveGeminiBaseUrl(value: string): void {
  try {
    const trimmed = value.trim().replace(/\/+$/, '');
    if (trimmed && /^https?:\/\//i.test(trimmed) && trimmed !== DEFAULT_GEMINI_BASE_URL) {
      localStorage.setItem(GEMINI_BASE_URL_STORAGE, trimmed);
    } else {
      localStorage.removeItem(GEMINI_BASE_URL_STORAGE);
    }
  } catch {
    // ignore
  }
}

export function getActiveGeminiRouteLabel(): string {
  if (readCustomGeminiBaseUrl()) return '自訂代理';
  if (getSupabaseEnvConfig().source !== 'none') return '香港免 VPN（東京中轉）';
  return 'Google 官方直連';
}

function resolveGeminiTransport(apiKey: string): {
  endpoint: string;
  headers: Record<string, string>;
} {
  const custom = readCustomGeminiBaseUrl().replace(/\/+$/, '');
  if (custom && /^https?:\/\//i.test(custom) && custom !== DEFAULT_GEMINI_BASE_URL) {
    const endpoint =
      /\/interactions(\?|$)|\/functions\/v1\//i.test(custom)
        ? custom
        : `${custom}/v1/interactions`;
    return {
      endpoint,
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
    };
  }

  const sb = getSupabaseEnvConfig();
  if (sb.source !== 'none' && sb.url) {
    const base = sb.url.replace(/\/+$/, '');
    return {
      endpoint: `${base}/functions/v1/${SUPABASE_GEMINI_PROXY_SLUG}?forceFunctionRegion=${SUPABASE_GEMINI_PROXY_REGION}`,
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
        'x-region': SUPABASE_GEMINI_PROXY_REGION,
        ...(sb.anonKey ? { apikey: sb.anonKey } : {}),
      },
    };
  }

  return {
    endpoint: `${DEFAULT_GEMINI_BASE_URL}/v1/interactions`,
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey,
    },
  };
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

/** Sum scaled macros across itemized food breakdown (single source of truth for UI & AI totals). */
export function sumBreakdownItems(items: FoodBreakdownItem[]): {
  calories: number;
  protein: number;
  carbs: number;
  fats: number;
} {
  let protein = 0;
  let carbs = 0;
  let fats = 0;
  for (const item of items) {
    const mult = item.multiplier ?? 1;
    if (mult <= 0) continue;
    protein += (Number(item.protein) || 0) * mult;
    carbs += (Number(item.carbs) || 0) * mult;
    fats += (Number(item.fats) || 0) * mult;
  }
  const p = Math.round(protein * 10) / 10;
  const c = Math.round(carbs * 10) / 10;
  const f = Math.round(fats * 10) / 10;
  return {
    calories: caloriesFromMacros(p, c, f),
    protein: p,
    carbs: c,
    fats: f,
  };
}

function num(value: unknown): number {
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  const match = String(value ?? '').replace(/,/g, '').match(/-?\d+(?:\.\d+)?/);
  return match ? Number(match[0]) : 0;
}

function clampNonNeg(n: number): number {
  return Number.isFinite(n) && n > 0 ? n : 0;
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
  const protein = Math.round(clampNonNeg(num(src?.protein ?? src?.proteins ?? src?.protein_g ?? src?.proteinGrams)) * 10) / 10;
  const carbs = Math.round(clampNonNeg(num(src?.carbs ?? src?.carbohydrates ?? src?.carbohydrate ?? src?.carbs_g ?? src?.carb)) * 10) / 10;
  const fats = Math.round(clampNonNeg(num(src?.fats ?? src?.fat ?? src?.total_fat ?? src?.totalFat ?? src?.fat_g)) * 10) / 10;
  const rawCalories = Math.round(clampNonNeg(num(src?.calories ?? src?.kcal ?? src?.energy_kcal ?? src?.energy ?? src?.cal)));
  const computed = caloriesFromMacros(protein, carbs, fats);

  // If raw calories is missing or wildly off from Atwater (e.g. model forgot to convert kJ -> kcal), reconcile
  let calories = rawCalories;
  if (computed > 0) {
    if (calories <= 0) {
      calories = computed;
    } else {
      const ratio = calories / computed;
      if (ratio > 3.5 && ratio < 4.7) {
        // Classic kJ mistakenly reported as kcal (4.184x)
        calories = Math.round(calories / 4.184);
      } else if (Math.abs(calories - computed) > Math.max(45, computed * 0.25)) {
        calories = computed;
      }
    }
  }
  return { calories, protein, carbs, fats };
}

function hasMacros(m: { calories: number; protein: number; carbs: number; fats: number }): boolean {
  return m.calories > 0 || m.protein > 0 || m.carbs > 0 || m.fats > 0;
}

function normalizeConfidence(raw: unknown): 'high' | 'medium' | 'low' | undefined {
  const s = String(raw || '').trim().toLowerCase();
  if (s === 'high' || s === '高') return 'high';
  if (s === 'medium' || s === 'mid' || s === '中') return 'medium';
  if (s === 'low' || s === '低') return 'low';
  return undefined;
}

function parseBreakdownItems(raw: any): FoodBreakdownItem[] {
  const list: any[] = Array.isArray(raw?.items)
    ? raw.items
    : Array.isArray(raw?.breakdown)
    ? raw.breakdown
    : Array.isArray(raw?.components)
    ? raw.components
    : [];

  const parsed: FoodBreakdownItem[] = [];
  for (let i = 0; i < Math.min(list.length, 12); i++) {
    const entry = list[i];
    if (!entry || typeof entry !== 'object') continue;
    const name = String(entry.name ?? entry.item ?? entry.food ?? '').trim();
    if (!name) continue;
    const m = macrosOf(entry);
    if (!hasMacros(m)) continue;
    const grams = clampNonNeg(Math.round(num(entry.grams ?? entry.weightGrams ?? entry.weight_g)));
    const portionRaw = String(entry.portion ?? entry.amount ?? '').trim();
    const portion = portionRaw || (grams > 0 ? `約 ${grams}g` : '1 份');
    const oilHint = Boolean(
      entry.isHiddenOilOrSauce ??
        entry.is_hidden_oil_or_sauce ??
        /油|醬|汁|沙律醬|牛油|麻醬|獻汁|皮/.test(name)
    );
    parsed.push({
      id: `item-${i + 1}-${Date.now().toString(36)}`,
      name,
      portion,
      grams: grams > 0 ? grams : undefined,
      calories: m.calories,
      protein: m.protein,
      carbs: m.carbs,
      fats: m.fats,
      isHiddenOilOrSauce: oilHint,
      multiplier: 1,
    });
  }
  return parsed;
}

function reconcileNutritionResult(raw: any, trustExactTotal: boolean): {
  macros: { calories: number; protein: number; carbs: number; fats: number };
  items: FoodBreakdownItem[];
} {
  const items = parseBreakdownItems(raw);
  if (!trustExactTotal && items.length > 0) {
    return {
      macros: sumBreakdownItems(items),
      items,
    };
  }
  return {
    macros: macrosOf(raw),
    items,
  };
}

function parseModelJson(text: string): any | null {
  const cleaned = String(text || '')
    .replace(/```json/gi, '')
    .replace(/```/g, '')
    .trim();

  const startIdx = cleaned.indexOf('{');
  const endIdx = cleaned.lastIndexOf('}');
  if (startIdx < 0 || endIdx <= startIdx) return null;

  const candidate = cleaned.slice(startIdx, endIdx + 1);
  try {
    return JSON.parse(candidate);
  } catch {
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
            'name' in parsed ||
            'options' in parsed)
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
    .slice(0, 240);
}

/* =====================================================================
 * Structured Output Schemas (for Gemini Interactions API response_format)
 * ===================================================================== */

const FOOD_ESTIMATE_SCHEMA = {
  type: 'object',
  properties: {
    found: { type: 'boolean' },
    name: { type: 'string' },
    calories: { type: 'number' },
    protein: { type: 'number' },
    carbs: { type: 'number' },
    fats: { type: 'number' },
    baseAmount: { type: 'number' },
    unit: { type: 'string' },
    portionNote: { type: 'string' },
    scaleCue: { type: 'string' },
    confidence: { type: 'string', enum: ['high', 'medium', 'low'] },
    items: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          portion: { type: 'string' },
          grams: { type: 'number' },
          calories: { type: 'number' },
          protein: { type: 'number' },
          carbs: { type: 'number' },
          fats: { type: 'number' },
          isHiddenOilOrSauce: { type: 'boolean' },
        },
        required: ['name', 'portion', 'calories', 'protein', 'carbs', 'fats'],
      },
    },
  },
  required: ['found', 'name', 'calories', 'protein', 'carbs', 'fats', 'baseAmount', 'unit', 'portionNote', 'items'],
};

const BREAKDOWN_JSON_SHAPE = `{
  "found": boolean,
  "name": string,
  "calories": number,
  "protein": number,
  "carbs": number,
  "fats": number,
  "baseAmount": number,
  "unit": string,
  "scaleCue": string,
  "confidence": "high" | "medium" | "low",
  "portionNote": string,
  "items": [
    {
      "name": string,
      "portion": string,
      "grams": number,
      "calories": number,
      "protein": number,
      "carbs": number,
      "fats": number,
      "isHiddenOilOrSauce": boolean
    }
  ]
}`;

const HK_CALIBRATION_GUIDE = `Hong Kong CFS & local dining calibration anchors (use these realistic weights & macros, do NOT undercount oil/carbs):
- Cooked white rice: 1 standard HK rice bowl ≈ 200g (260 kcal, P 5g, C 57g, F 0.5g); cha chaan teng oval plate rice ≈ 280–340g; 少飯 ≈ 180–210g; 半碗/半飯 ≈ 120–150g.
- Noodles (cooked): Cart noodle / instant noodle pack ≈ 220–260g cooked (instant noodle fried cake ≈ 360–420 kcal, F 16g; rice vermicelli 米粉/米線 ≈ 240–280 kcal, F 1g).
- Siu Mei (燒味, edible meat weight):
  * Char Siu (叉燒): regular semi-fatty ≈ 280 kcal/100g (P 22, C 10, F 17); lean (瘦叉) ≈ 210 kcal/100g (P 26, C 8, F 8).
  * Roast Duck / Goose (燒鴨/燒鵝) with skin ≈ 320–360 kcal/100g (P 19, F 27–31); skinless ≈ 200 kcal/100g.
  * Poached / Soy Sauce Chicken (白切雞/油雞): with skin ≈ 210 kcal/100g (P 23, F 12); skinless (去皮) ≈ 160 kcal/100g (P 27, F 5).
  * Roast Pork (燒肉) ≈ 360–400 kcal/100g (P 21, F 32).
- Hidden cooking oil / gravy / sauce (CRITICAL — separate item with isHiddenOilOrSauce: true):
  * Cantonese stir-fry / cha chaan teng wok dish / fried rice / fried noodles: usually 1–2 tbsp oil (12–24g fat, 110–215 kcal).
  * Thick gravy / curry / baked cheese / sweet siu mei glaze / ginger-scallion oil (薑蓉): 70–220 kcal depending on coverage.
  * Only omit or reduce if steamed (清蒸/白烚), poached, air-fried, or user explicitly notes 走汁/少油/走油.
- Drinks: HK milk tea / regular iced lemon tea ≈ 150–190 kcal; 少甜 ≈ 90–120 kcal; 走甜凍檸茶 ≈ 10 kcal; zero-sugar tea/coffee ≈ 0–15 kcal.`;

function buildTextPrompt(query: string): string {
  return `You are a senior Hong Kong registered dietitian. Estimate total nutrition macros for the meal/food below by breaking it down item-by-item FIRST, then summing accurately. ALWAYS return realistic positive numbers (> 0) for actual food/drink.

User meal text: "${query}"

${HK_CALIBRATION_GUIDE}

Rules:
- Users often write a full Hong Kong combo meal in one Cantonese string without spaces. Identify EVERY food, drink, and hidden cooking oil/sauce component in "items[]", apply every modifier, and sum all items into the top-level totals.
- Cantonese modifiers: 去皮 / 皮走 / 走皮 = skinless; 走汁 = no sauce; 走油 / 少油 = no/less oil; 飯一半 / 走飯一半 / 半碗飯 / 少飯 = half/less rice; 走飯 = no rice; 半隻 = half; 少甜 = less sugar; 走甜 = unsweetened; 少冰 = less ice; 飲一半湯 = half soup.
- 一盒 / 一罐 / 一支 plus a stated ml/g size means ONE pack of that size. Scale per-100g/100ml nutrition to that pack size.
- A Hong Kong meal combo, rice plate, noodle bowl, or drink order uses baseAmount: 1, unit: "serving" unless a specific gram weight is written.
- Every item must have realistic grams, calories ≈ protein*4 + carbs*4 + fats*9, and plain numbers only (never "45g").
- Top-level calories/protein/carbs/fats MUST equal the exact sum of items[].
- Set found to false, scaleCue to "文字份量推算", and confidence to "high" (packaged/exact weight) or "medium" (standard HK portion).
- portionNote: ONE concise Hong Kong Cantonese sentence summarizing key assumptions.

Return ONLY valid JSON matching this schema (no markdown, no extra text):
${BREAKDOWN_JSON_SHAPE}`;
}

function buildPhotoPrompt(mode: 'label' | 'dish', note?: string): string {
  const base =
    mode === 'label'
      ? `You are a Hong Kong registered dietitian reading a food/beverage nutrition facts label photo.

Rules:
- If a printed nutrition facts label is readable, set found to true and confidence to "high".
- Watch closely for ENERGY UNITS! Hong Kong / China / Australia labels often print energy in kJ (千焦) instead of kcal (千卡). ALWAYS convert kJ to kcal by dividing by 4.184!
- Extract values for 1 labeled serving. If the label is per 100g or per 100ml and a single pack net weight/volume is visible on the packaging (or in the user note), scale the numbers to 1 full pack and explain the scaling in portionNote.
- Put 1 entry in items[] matching the labeled food (with grams = serving/pack grams if known).
- If NO nutrition label is readable, fall back to visual food estimation using Hong Kong portion standards (set found to false, break down every visible food + hidden oil/sauce in items[]).
- If the photo does not show food or a nutrition label, return 0 for calories/protein/carbs/fats, items: [], and explain in portionNote.
- Numbers must be plain numbers (not "23g"). portionNote must be ONE concise Hong Kong Cantonese sentence.

Return ONLY valid JSON (no markdown):
${BREAKDOWN_JSON_SHAPE}`
      : `You are a senior Hong Kong registered dietitian and visual portion-size specialist. Analyze this food photo carefully and estimate nutrition macros with maximum realism.

Step-by-step visual protocol:
1. Reference scale: Identify visible visual anchors in the photo (chopsticks ~22cm, standard HK rice bowl ~11cm, cha chaan teng oval plate, soup spoon, takeaway container, drink cup/can, hand) and state what you used in "scaleCue" (short Cantonese phrase).
2. Decompose into "items[]": List EVERY distinct food and drink component separately (e.g., rice/noodles, main protein with cut/skin state, vegetables, egg/sides, beverage). Estimate cooked edible weight in grams ("grams") and readable Cantonese portion ("portion", e.g. "約 250g（約 1.2 碗）").
3. Account for hidden calories: Add a dedicated item with "isHiddenOilOrSauce": true for visible sheen/cooking oil, stir-fry wok oil, gravy, glaze, curry, cheese, creamy dressing, or fried batter—unless clearly steamed/boiled/plain or excluded by the user's note.
4. Compute macros per item accurately using Hong Kong CFS / USDA standards so each item satisfies calories ≈ protein*4 + carbs*4 + fats*9.
5. Sum all items[] into top-level calories, protein, carbs, fats. Set baseAmount: 1, unit: "serving", found: false.
6. Set "confidence": "high" (clear simple single-ingredient food or clear scale), "medium" (typical multi-item meal), or "low" (obscured/buried/heavy sauce/unclear depth).

${HK_CALIBRATION_GUIDE}

Rules:
- Name the overall meal concisely in Traditional Chinese / HK Cantonese (e.g. "叉燒油雞飯（連汁）").
- If the photo does not contain food, return 0 for all macros, items: [], and explain in portionNote.
- portionNote: ONE concise Hong Kong Cantonese sentence explaining the main portion/oil assumptions.

Return ONLY valid JSON (no markdown):
${BREAKDOWN_JSON_SHAPE}`;

  const cleaned = cleanNote(note);
  if (!cleaned) return base;
  return `${base}\n\nCRITICAL USER NOTE (override visual assumptions for hidden items, portion eaten, cooking method, skin/sauce removal; a clearly readable printed nutrition label still wins): ${cleaned}`;
}

function buildRefinePrompt(previous: LabelLookup, correction: string): string {
  const prevSummary = JSON.stringify({
    name: previous.name,
    calories: previous.calories,
    protein: previous.protein,
    carbs: previous.carbs,
    fats: previous.fats,
    portionNote: previous.portionNote,
    items: (previous.items || []).map((it) => ({
      name: it.name,
      portion: it.portion,
      grams: it.grams,
      calories: it.calories,
      protein: it.protein,
      carbs: it.carbs,
      fats: it.fats,
      isHiddenOilOrSauce: it.isHiddenOilOrSauce,
    })),
  });

  return `You are a senior Hong Kong registered dietitian refining a previous food nutrition estimate based on the user's real-world correction (and the original photo if attached).

Previous estimate:
${prevSummary}

User's correction (TRUST THIS COMPLETELY over previous assumptions):
"${cleanNote(correction)}"

${HK_CALIBRATION_GUIDE}

Rules:
- Update the affected items[] (change weights, swap ingredients, remove skin/sauce/oil, adjust portion eaten, add missed items) while keeping unaffected items consistent.
- Ensure every item satisfies calories ≈ protein*4 + carbs*4 + fats*9, and top-level totals equal the exact sum of items[].
- Update "name" and "portionNote" (1 concise HK Cantonese sentence noting what was adjusted).
- Set found to false, baseAmount to 1, unit to "serving".

Return ONLY valid JSON (no markdown):
${BREAKDOWN_JSON_SHAPE}`;
}

/* =====================================================================
 * Transport 1: Google Gemini Official Interactions API (`v1/interactions`)
 * ===================================================================== */

interface ModelCallOptions {
  requireNonZeroMacros?: boolean;
  maxTokens?: number;
  temperature?: number;
  timeoutMs?: number;
  thinkingLevel?: 'minimal' | 'low' | 'medium' | 'high';
  responseSchema?: Record<string, any>;
  imageResolution?: 'low' | 'medium' | 'high';
}

interface UnifiedMessage {
  role: 'system' | 'user' | 'assistant';
  text?: string;
  imageDataUrl?: string;
}

function splitDataUrl(dataUrl: string): { mimeType: string; base64: string } {
  const comma = dataUrl.indexOf(',');
  if (comma < 0) return { mimeType: 'image/jpeg', base64: dataUrl.replace(/\s/g, '') };
  const meta = dataUrl.slice(0, comma);
  const mimeMatch = meta.match(/data:(image\/[a-z0-9.+-]+);/i);
  const mimeType = (mimeMatch?.[1] || 'image/jpeg').toLowerCase();
  const base64 = dataUrl.slice(comma + 1).replace(/\s/g, '');
  return { mimeType, base64 };
}

function extractGeminiInteractionText(payload: any): string {
  if (typeof payload?.output_text === 'string' && payload.output_text.trim()) {
    return payload.output_text;
  }
  // Interactions API v1: steps[] with type === 'model_output'
  if (Array.isArray(payload?.steps)) {
    const modelChunks: string[] = [];
    for (const step of payload.steps) {
      if (step?.type === 'model_output' && Array.isArray(step.content)) {
        for (const part of step.content) {
          if (part?.type === 'text' && typeof part.text === 'string') {
            modelChunks.push(part.text);
          }
        }
      }
    }
    if (modelChunks.length > 0) return modelChunks.join('\n');
  }
  // Fallback for older outputs[] shape if returned by a proxy
  if (Array.isArray(payload?.outputs)) {
    const outChunks: string[] = [];
    for (const out of payload.outputs) {
      if (out?.type === 'text' && typeof out.text === 'string') {
        outChunks.push(out.text);
      }
    }
    if (outChunks.length > 0) return outChunks.join('\n');
  }
  return '';
}

function buildGeminiInteractionPayload(
  model: string,
  messages: UnifiedMessage[],
  opts: ModelCallOptions,
  includeThinking: boolean,
  includeSchema: boolean,
  includeResolution: boolean
): Record<string, any> {
  const systemParts: string[] = [];
  const turns: Array<{ role: string; content: any[] }> = [];

  for (const msg of messages) {
    if (msg.role === 'system') {
      if (msg.text) systemParts.push(msg.text);
      continue;
    }
    const content: any[] = [];
    if (msg.text) {
      content.push({ type: 'text', text: msg.text });
    }
    if (msg.imageDataUrl) {
      const { mimeType, base64 } = splitDataUrl(msg.imageDataUrl);
      const imageBlock: Record<string, any> = {
        type: 'image',
        data: base64,
        mime_type: mimeType,
      };
      if (includeResolution && opts.imageResolution) {
        imageBlock.resolution = opts.imageResolution;
      }
      content.push(imageBlock);
    }
    if (content.length > 0) {
      turns.push({
        role: msg.role === 'assistant' ? 'model' : 'user',
        content,
      });
    }
  }

  // Single user turn can pass content array directly as `input` (canonical Interactions API format)
  const input = turns.length === 1 && turns[0].role === 'user' ? turns[0].content : turns;

  const generationConfig: Record<string, any> = {
    max_output_tokens: opts.maxTokens ?? 1800,
  };
  if (includeThinking && opts.thinkingLevel) {
    generationConfig.thinking_level = opts.thinkingLevel;
  }

  const body: Record<string, any> = {
    model,
    store: false,
    input,
    generation_config: generationConfig,
  };

  if (systemParts.length > 0) {
    body.system_instruction = systemParts.join('\n\n');
  }

  if (includeSchema && opts.responseSchema) {
    body.response_format = {
      type: 'text',
      mime_type: 'application/json',
      schema: opts.responseSchema,
    };
  } else {
    body.response_format = {
      type: 'text',
      mime_type: 'application/json',
    };
  }

  return body;
}

interface SingleAttemptResult {
  ok: boolean;
  raw?: any;
  modelUsed?: string;
  fatal?: 'INVALID_KEY' | 'GEO_BLOCKED';
  status?: number;
  reason?: string;
}

async function attemptGeminiModel(
  apiKey: string,
  model: string,
  messages: UnifiedMessage[],
  perModelTimeoutMs: number,
  outerSignal: AbortSignal,
  opts: ModelCallOptions
): Promise<SingleAttemptResult> {
  if (outerSignal.aborted) {
    return { ok: false, reason: `${model}: timeout` };
  }

  const localController = new AbortController();
  const onOuterAbort = () => localController.abort();
  outerSignal.addEventListener('abort', onOuterAbort, { once: true });
  const timer = setTimeout(() => localController.abort(), perModelTimeoutMs);

  const { endpoint, headers } = resolveGeminiTransport(apiKey);

  try {
    const send = (includeThinking: boolean, includeSchema: boolean, includeResolution: boolean) =>
      fetch(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify(
          buildGeminiInteractionPayload(model, messages, opts, includeThinking, includeSchema, includeResolution)
        ),
        signal: localController.signal,
      });

    let response = await send(true, Boolean(opts.responseSchema), Boolean(opts.imageResolution));
    let payload = await response.json().catch(() => ({}));
    const readErr = (p: any) => {
      const root = Array.isArray(p) ? p[0] : p;
      return String(root?.error?.message || root?.error?.status || root?.message || '');
    };

    // If a specific model rejects thinking_level / resolution / complex schema, retry once with lean options
    if (
      response.status === 400 &&
      /thinking|resolution|schema|response_format|invalid_argument/i.test(readErr(payload)) &&
      !/location is not supported|api key|api_key_invalid/i.test(readErr(payload))
    ) {
      response = await send(false, false, false);
      payload = await response.json().catch(() => ({}));
    }

    const errMsg = readErr(payload) || String(response.status);

    if (
      response.status === 400 &&
      /location is not supported|region|country/i.test(errMsg)
    ) {
      return { ok: false, fatal: 'GEO_BLOCKED', status: 400, reason: errMsg };
    }

    if (
      response.status === 401 ||
      response.status === 403 ||
      /api[_\s]?key[_\s]?invalid|api key not valid|unauthenticated/i.test(errMsg)
    ) {
      return { ok: false, fatal: 'INVALID_KEY', status: response.status, reason: 'INVALID_KEY' };
    }

    if (!response.ok) {
      if (response.status === 429) {
        markModelRateLimited(`gemini:${model}`, 90_000);
      }
      return { ok: false, status: response.status, reason: `${model} (${response.status}): ${errMsg.slice(0, 140)}` };
    }

    const text = extractGeminiInteractionText(payload);
    const parsed = parseModelJson(text);
    if (!parsed) {
      return { ok: false, reason: `${model}: invalid_json` };
    }
    if (opts.requireNonZeroMacros) {
      const reconciled = reconcileNutritionResult(parsed, false);
      if (!hasMacros(reconciled.macros)) {
        return { ok: false, reason: `${model}: zero_macros` };
      }
    }

    return { ok: true, raw: parsed, modelUsed: String(payload?.model || model) };
  } catch (err: any) {
    if (localController.signal.aborted) {
      return { ok: false, reason: `${model}: timeout` };
    }
    return { ok: false, reason: `${model}: ${String(err?.message || err).slice(0, 100)}` };
  } finally {
    clearTimeout(timer);
    outerSignal.removeEventListener('abort', onOuterAbort);
  }
}

function isVertexExpressKey(apiKey: string): boolean {
  return apiKey.trim().startsWith('AQ.');
}

function buildVertexExpressPayload(
  messages: UnifiedMessage[],
  opts: ModelCallOptions,
  includeThinking: boolean
): Record<string, any> {
  const systemParts: Array<{ text: string }> = [];
  const contents: Array<{ role: string; parts: any[] }> = [];

  for (const msg of messages) {
    if (msg.role === 'system') {
      if (msg.text) systemParts.push({ text: msg.text });
      continue;
    }
    const parts: any[] = [];
    if (msg.text) {
      parts.push({ text: msg.text });
    }
    if (msg.imageDataUrl) {
      const { mimeType, base64 } = splitDataUrl(msg.imageDataUrl);
      parts.push({
        inlineData: {
          mimeType,
          data: base64,
        },
      });
    }
    if (parts.length > 0) {
      contents.push({
        role: msg.role === 'assistant' ? 'model' : 'user',
        parts,
      });
    }
  }

  const generationConfig: Record<string, any> = {
    temperature: opts.temperature ?? 0.2,
    maxOutputTokens: opts.maxTokens ?? 2048,
    responseMimeType: 'application/json',
  };

  if (includeThinking && opts.thinkingLevel) {
    generationConfig.thinkingConfig = {
      thinkingLevel: opts.thinkingLevel.toUpperCase(),
    };
  }

  const body: Record<string, any> = {
    contents,
    generationConfig,
  };
  if (systemParts.length > 0) {
    body.systemInstruction = { parts: systemParts };
  }
  return body;
}

function extractVertexCandidateText(payload: any): string {
  const parts = payload?.candidates?.[0]?.content?.parts;
  if (!Array.isArray(parts)) return '';
  const visible = parts
    .filter((p: any) => typeof p?.text === 'string' && !p?.thought)
    .map((p: any) => p.text)
    .join('\n');
  if (visible.trim()) return visible;
  return parts
    .filter((p: any) => typeof p?.text === 'string')
    .map((p: any) => p.text)
    .join('\n');
}

async function attemptVertexExpressModel(
  apiKey: string,
  model: string,
  messages: UnifiedMessage[],
  perModelTimeoutMs: number,
  outerSignal: AbortSignal,
  opts: ModelCallOptions
): Promise<SingleAttemptResult> {
  if (outerSignal.aborted) {
    return { ok: false, reason: `${model}: timeout` };
  }

  const localController = new AbortController();
  const onOuterAbort = () => localController.abort();
  outerSignal.addEventListener('abort', onOuterAbort, { once: true });
  const timer = setTimeout(() => localController.abort(), perModelTimeoutMs);

  const sb = getSupabaseEnvConfig();
  const custom = readCustomGeminiBaseUrl().replace(/\/+$/, '');
  const useProxy =
    (custom && /\/functions\/v1\//i.test(custom)) || (sb.source !== 'none' && Boolean(sb.url));

  const endpoint = useProxy
    ? custom && /\/functions\/v1\//i.test(custom)
      ? custom
      : `${sb.url.replace(/\/+$/, '')}/functions/v1/${SUPABASE_GEMINI_PROXY_SLUG}?forceFunctionRegion=${SUPABASE_GEMINI_PROXY_REGION}`
    : `https://aiplatform.googleapis.com/v1/publishers/google/models/${encodeURIComponent(model)}:generateContent`;

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'x-goog-api-key': apiKey,
    ...(useProxy
      ? {
          'x-region': SUPABASE_GEMINI_PROXY_REGION,
          ...(sb.anonKey ? { apikey: sb.anonKey } : {}),
        }
      : {}),
  };

  try {
    const send = (includeThinking: boolean) => {
      const inner = buildVertexExpressPayload(messages, opts, includeThinking);
      const wireBody = useProxy ? { model, payload: inner } : inner;
      return fetch(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify(wireBody),
        signal: localController.signal,
      });
    };

    let response = await send(Boolean(opts.thinkingLevel));
    let payload = await response.json().catch(() => ({}));
    const readErr = (p: any) => {
      const root = Array.isArray(p) ? p[0] : p;
      return String(root?.error?.message || root?.error?.status || root?.message || '');
    };

    if (
      response.status === 400 &&
      /thinking|generationconfig|invalid_argument/i.test(readErr(payload)) &&
      !/api key|api_key_invalid/i.test(readErr(payload))
    ) {
      response = await send(false);
      payload = await response.json().catch(() => ({}));
    }

    const errMsg = readErr(payload) || String(response.status);

    if (
      response.status === 401 ||
      /api[_\s]?key[_\s]?invalid|api key not valid|unauthenticated/i.test(errMsg)
    ) {
      return { ok: false, fatal: 'INVALID_KEY', status: response.status, reason: 'INVALID_KEY' };
    }

    if (!response.ok) {
      if (response.status === 429) {
        markModelRateLimited(`vertex:${model}`, 90_000);
      }
      return { ok: false, status: response.status, reason: `${model} (${response.status}): ${errMsg.slice(0, 140)}` };
    }

    const text = extractVertexCandidateText(payload);
    const parsed = parseModelJson(text);
    if (!parsed) {
      return { ok: false, reason: `${model}: invalid_json` };
    }
    if (opts.requireNonZeroMacros) {
      const reconciled = reconcileNutritionResult(parsed, false);
      if (!hasMacros(reconciled.macros)) {
        return { ok: false, reason: `${model}: zero_macros` };
      }
    }

    return { ok: true, raw: parsed, modelUsed: model };
  } catch (err: any) {
    if (localController.signal.aborted) {
      return { ok: false, reason: `${model}: timeout` };
    }
    return { ok: false, reason: `${model}: ${String(err?.message || err).slice(0, 100)}` };
  } finally {
    clearTimeout(timer);
    outerSignal.removeEventListener('abort', onOuterAbort);
  }
}

async function callGemini(
  apiKey: string,
  messages: UnifiedMessage[],
  signal: AbortSignal,
  tier: AiModelTier,
  kind: 'text' | 'vision',
  opts: ModelCallOptions
): Promise<{ raw: any; modelUsed: string; providerUsed: AiProvider }> {
  const vertex = isVertexExpressKey(apiKey);
  const baseModels = vertex
    ? tier === 'free'
      ? VERTEX_FAST_MODELS
      : VERTEX_ACCURATE_MODELS
    : tier === 'free'
    ? GEMINI_FAST_MODELS
    : GEMINI_ACCURATE_MODELS;
  const cooldownPrefix = vertex ? 'vertex:' : 'gemini:';

  // Prioritize models not currently cooling down from 429, keeping cooling ones as last resort
  const ordered = [
    ...baseModels.filter((m) => !isModelCoolingDown(`${cooldownPrefix}${m}`)),
    ...baseModels.filter((m) => isModelCoolingDown(`${cooldownPrefix}${m}`)),
  ];

  const perModelTimeoutMs = opts.timeoutMs ?? (kind === 'vision' ? 24000 : 16000);
  const failures: string[] = [];

  for (const model of ordered) {
    if (signal.aborted) break;
    const res = vertex
      ? await attemptVertexExpressModel(apiKey, model, messages, perModelTimeoutMs, signal, opts)
      : await attemptGeminiModel(apiKey, model, messages, perModelTimeoutMs, signal, opts);
    if (res.ok) {
      return { raw: res.raw, modelUsed: res.modelUsed || model, providerUsed: 'gemini' };
    }
    if (res.fatal === 'INVALID_KEY') {
      throw new Error('INVALID_KEY');
    }
    if (res.fatal === 'GEO_BLOCKED') {
      throw new Error(
        'Google Gemini API 唔支援香港 IP 直連：請開 VPN（如台灣／日本／新加坡／美國），或喺「設定 → 01 AI」填入代理網址，或暫轉 OpenRouter Key。'
      );
    }
    failures.push(res.reason || `${model}: failed`);
  }

  const joined = failures.join(' | ');
  if (/429|quota|resource_exhausted|rate/i.test(joined)) {
    throw new Error('Gemini 免費額度暫時達每分鐘上限，請等幾秒再試，或喺設定切換「極速省額（Flash-Lite）」。');
  }
  if (signal.aborted || /timeout/i.test(joined)) {
    throw new Error('Gemini 回應逾時，請檢查網絡或 VPN 連線再試一次。');
  }
  if (/failed to fetch|load failed|network/i.test(joined)) {
    throw new Error('連唔到 Google Gemini 伺服器，請檢查網絡／VPN 或代理網址。');
  }
  const brief = failures[failures.length - 1]?.slice(0, 100) || '無可用 Gemini 模型回應';
  throw new Error(`Gemini 估算暫時失敗（${brief}）。`);
}

/* =====================================================================
 * Transport 2: OpenRouter (Backward-compatible fallback with 429 cooldown)
 * ===================================================================== */

function toOpenRouterMessages(messages: UnifiedMessage[]): any[] {
  return messages.map((msg) => {
    if (msg.imageDataUrl) {
      const content: any[] = [];
      if (msg.text) content.push({ type: 'text', text: msg.text });
      content.push({ type: 'image_url', image_url: { url: msg.imageDataUrl } });
      return { role: msg.role, content };
    }
    return { role: msg.role, content: msg.text || '' };
  });
}

async function attemptOpenRouterModel(
  key: string,
  model: string,
  messages: any[],
  perModelTimeoutMs: number,
  outerSignal: AbortSignal,
  requireNonZeroMacros: boolean,
  maxTokens = 1200,
  temperature = 0.2,
  allowReasoning = false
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
          max_tokens: disableReasoning ? maxTokens : Math.max(1800, maxTokens),
          ...(disableReasoning ? { reasoning: { enabled: false } } : {}),
        }),
        signal: localController.signal,
      });

    let response = await sendRequest(!allowReasoning);
    let payload = await response.json().catch(() => ({}));

    if (response.status === 400 && /reasoning|unsupported|invalid/i.test(String(payload?.error?.message || ''))) {
      response = await sendRequest(false);
      payload = await response.json().catch(() => ({}));
    }

    if (response.status === 401) {
      return { ok: false, fatal: 'INVALID_KEY', status: 401, reason: 'INVALID_KEY' };
    }

    if (!response.ok) {
      if (response.status === 429) {
        markModelRateLimited(`or:${model}`, 150_000);
      }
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
    if (requireNonZeroMacros) {
      const reconciled = reconcileNutritionResult(parsed, false);
      if (!hasMacros(reconciled.macros)) {
        return { ok: false, reason: `${model}: zero_macros` };
      }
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

async function callOpenRouter(
  apiKey: string,
  unifiedMessages: UnifiedMessage[],
  signal: AbortSignal,
  tier: AiModelTier,
  kind: 'text' | 'vision',
  opts: ModelCallOptions
): Promise<{ raw: any; modelUsed: string; providerUsed: AiProvider }> {
  const key = apiKey.trim();
  const messages = toOpenRouterMessages(unifiedMessages);
  const perModelTimeoutMs = opts.timeoutMs ?? (kind === 'vision' ? 18000 : 14000);
  const maxTokens = opts.maxTokens ?? 1200;
  const temperature = opts.temperature ?? 0.2;
  const requireNonZeroMacros = opts.requireNonZeroMacros ?? false;
  const allowReasoning = kind === 'vision';
  const failures: string[] = [];

  const isKnownZeroCredit =
    paidZeroCreditCache !== null &&
    paidZeroCreditCache.key === key &&
    paidZeroCreditCache.until > Date.now();

  // 1) Try fast paid Vision/Text models first if in 'auto' mode and account isn't known $0 credit
  if (tier !== 'free' && !isKnownZeroCredit) {
    const paidModels = kind === 'vision' ? OPENROUTER_PAID_VISION_MODELS : OPENROUTER_PAID_TEXT_MODELS;
    for (const model of paidModels) {
      if (signal.aborted) break;
      const res = await attemptOpenRouterModel(
        key,
        model,
        messages,
        perModelTimeoutMs,
        signal,
        requireNonZeroMacros,
        maxTokens,
        temperature,
        allowReasoning
      );
      if (res.ok) {
        paidZeroCreditCache = null;
        return { raw: res.raw, modelUsed: res.modelUsed || model, providerUsed: 'openrouter' };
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

  // 2) Sequential single-model failover for $0 free models (avoids double-burning rate limits)
  const freePool = kind === 'vision' ? OPENROUTER_FREE_VISION_MODELS : OPENROUTER_FREE_TEXT_MODELS;
  const orderedFree = [
    ...freePool.filter((m) => !isModelCoolingDown(`or:${m}`)),
    ...freePool.filter((m) => isModelCoolingDown(`or:${m}`)),
  ];

  for (const model of orderedFree) {
    if (signal.aborted) break;
    const res = await attemptOpenRouterModel(
      key,
      model,
      messages,
      perModelTimeoutMs,
      signal,
      requireNonZeroMacros,
      maxTokens,
      temperature,
      false
    );
    if (res.ok) {
      return { raw: res.raw, modelUsed: res.modelUsed || model, providerUsed: 'openrouter' };
    }
    if (res.fatal === 'INVALID_KEY') {
      throw new Error('INVALID_KEY');
    }
    failures.push(res.reason || `${model}: failed`);
  }

  const joined = failures.join(' | ');
  if (/data policy|settings\/privacy|free model publication/i.test(joined)) {
    throw new Error('OpenRouter 免費模型需先開權限：去 openrouter.ai/settings/privacy 開啟「Enable free endpoints」。');
  }
  if (/rate limit|429|temporarily rate-limited/i.test(joined)) {
    throw new Error('OpenRouter 免費節點塞車（429）：建議改貼 Google Gemini API Key（AIza...）直連，更快更準。');
  }
  if (signal.aborted || /timeout/i.test(joined)) {
    throw new Error('AI 回應逾時，請再試一次，或改貼 Google Gemini API Key（AIza...）。');
  }
  if (/credits|402|insufficient/i.test(joined)) {
    throw new Error('OpenRouter 餘額不足：請開啟免費模型權限、增值少少 Credit，或改貼 Google Gemini API Key。');
  }
  const briefReason = failures[failures.length - 1]?.slice(0, 90) || '無可用模型回應';
  throw new Error(`AI 估算暫時失敗（${briefReason}）。`);
}

/* =====================================================================
 * Unified Dispatcher (Auto-routes Gemini `AIza...` vs OpenRouter `sk-or-...`)
 * ===================================================================== */

async function callAi(
  apiKey: string,
  messages: UnifiedMessage[],
  signal: AbortSignal,
  tierOverride: AiModelTier | undefined,
  kind: 'text' | 'vision',
  opts: ModelCallOptions = {}
): Promise<{ raw: any; modelUsed: string; providerUsed: AiProvider }> {
  const key = apiKey.trim();
  if (!key) {
    throw new Error('KEY_REQUIRED');
  }
  const activeTier = tierOverride || readAiModelTier();
  const provider = detectAiProvider(key);

  if (provider === 'gemini') {
    return callGemini(key, messages, signal, activeTier, kind, opts);
  }
  return callOpenRouter(key, messages, signal, activeTier, kind, opts);
}

/* =====================================================================
 * Public Nutrition AI Functions (Text, Photo, One-Sentence Refine)
 * ===================================================================== */

/** Text nutrition estimation with itemized Hong Kong breakdown. */
export async function lookupNutritionLabel(
  query: string,
  apiKeyOverride?: string,
  tierOverride?: AiModelTier
): Promise<LabelLookup> {
  const key = (apiKeyOverride ?? readAiApiKey()).trim();
  if (!key) throw new Error('KEY_REQUIRED');

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 45000);
  try {
    const { raw, modelUsed, providerUsed } = await callAi(
      key,
      [{ role: 'user', text: buildTextPrompt(query) }],
      controller.signal,
      tierOverride,
      'text',
      {
        requireNonZeroMacros: true,
        maxTokens: 1600,
        thinkingLevel: 'low',
        responseSchema: FOOD_ESTIMATE_SCHEMA,
      }
    );

    const { macros, items } = reconcileNutritionResult(raw, false);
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
        items: [],
        sourceUrl: '',
        sourceTitle: '',
        modelUsed,
        providerUsed,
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
      scaleCue: String(raw?.scaleCue || '').trim() || undefined,
      confidence: normalizeConfidence(raw?.confidence),
      items,
      sourceUrl: '',
      sourceTitle: '',
      modelUsed,
      providerUsed,
      message: `AI 拆件估算（${shortModel}），可微調單項份量。`,
    };
  } finally {
    clearTimeout(timer);
  }
}

/** Photo nutrition estimation / label OCR with itemized breakdown & scale calibration. */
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
  const timer = setTimeout(() => controller.abort(), 50000);
  try {
    const prompt = buildPhotoPrompt(mode, note);
    const { raw, modelUsed, providerUsed } = await callAi(
      key,
      [{ role: 'user', text: prompt, imageDataUrl: dataUrl }],
      controller.signal,
      tierOverride,
      'vision',
      {
        requireNonZeroMacros: false,
        maxTokens: 2048,
        thinkingLevel: mode === 'dish' ? 'medium' : 'low',
        imageResolution: 'high',
        responseSchema: FOOD_ESTIMATE_SCHEMA,
      }
    );

    const labelRead = mode === 'label' && raw?.found === true;
    const { macros, items } = reconcileNutritionResult(raw, labelRead);
    const finalLabelRead = labelRead && hasMacros(macros);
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
        items: [],
        sourceUrl: '',
        sourceTitle: '',
        modelUsed,
        providerUsed,
        message: '張相睇唔到清晰食物或營養標籤，數字留空可以自己填。',
      };
    }

    return {
      found: finalLabelRead,
      estimated: !finalLabelRead,
      name: String(raw?.name || 'Photo').trim() || 'Photo',
      ...macros,
      baseAmount: num(raw?.baseAmount) || 1,
      unit: String(raw?.unit || 'serving').trim() || 'serving',
      portionNote: String(raw?.portionNote || '').trim(),
      scaleCue: String(raw?.scaleCue || '').trim() || undefined,
      confidence: normalizeConfidence(raw?.confidence) ?? (finalLabelRead ? 'high' : 'medium'),
      items,
      sourceUrl: '',
      sourceTitle: '',
      modelUsed,
      providerUsed,
      message: finalLabelRead
        ? `已讀取營養標籤（${shortModel}），確認先入帳。`
        : `相片 AI 拆件估算（${shortModel}），可微調份量或補句重估。`,
    };
  } finally {
    clearTimeout(timer);
  }
}

/** One-sentence Cantonese follow-up refinement using the previous breakdown (and original photo if present). */
export async function refineFoodEstimate(
  previous: LabelLookup,
  correction: string,
  imageDataUrl?: string,
  apiKeyOverride?: string,
  tierOverride?: AiModelTier
): Promise<LabelLookup> {
  const key = (apiKeyOverride ?? readAiApiKey()).trim();
  if (!key) throw new Error('KEY_REQUIRED');

  const cleanedCorrection = cleanNote(correction);
  if (!cleanedCorrection) throw new Error('請輸入你想補充或修正嘅細節。');

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 45000);
  const hasImage = Boolean(imageDataUrl && imageDataUrl.startsWith('data:image/'));
  try {
    const prompt = buildRefinePrompt(previous, cleanedCorrection);
    const { raw, modelUsed, providerUsed } = await callAi(
      key,
      [
        {
          role: 'user',
          text: prompt,
          ...(hasImage ? { imageDataUrl } : {}),
        },
      ],
      controller.signal,
      tierOverride,
      hasImage ? 'vision' : 'text',
      {
        requireNonZeroMacros: true,
        maxTokens: 2048,
        thinkingLevel: 'low',
        imageResolution: hasImage ? 'high' : undefined,
        responseSchema: FOOD_ESTIMATE_SCHEMA,
      }
    );

    const { macros, items } = reconcileNutritionResult(raw, false);
    const shortModel = modelUsed.split('/').pop() || modelUsed;
    return {
      found: false,
      estimated: true,
      name: String(raw?.name || previous.name).trim() || previous.name,
      ...macros,
      baseAmount: num(raw?.baseAmount) || previous.baseAmount || 1,
      unit: String(raw?.unit || previous.unit || 'serving').trim() || 'serving',
      portionNote: String(raw?.portionNote || '').trim(),
      scaleCue: String(raw?.scaleCue || previous.scaleCue || '').trim() || undefined,
      confidence: normalizeConfidence(raw?.confidence) ?? 'high',
      items,
      sourceUrl: '',
      sourceTitle: '',
      modelUsed,
      providerUsed,
      message: `已按你嘅補充重新估算（${shortModel}）。`,
    };
  } finally {
    clearTimeout(timer);
  }
}

/* =====================================================================
 * Gym Machine Identification (Photo & Text)
 * ===================================================================== */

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

/** Identify a gym machine from a photo of the machine or its serial/instruction placard. */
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
  const timer = setTimeout(() => controller.abort(), 45000);
  try {
    const cleanedNote = cleanNote(note);
    const prompt = cleanedNote
      ? `${MACHINE_PROMPT_SPEC}\n\nUser hint: ${cleanedNote}`
      : MACHINE_PROMPT_SPEC;
    const { raw, modelUsed } = await callAi(
      key,
      [{ role: 'user', text: prompt, imageDataUrl: dataUrl }],
      controller.signal,
      tierOverride,
      'vision',
      {
        requireNonZeroMacros: false,
        maxTokens: 1024,
        thinkingLevel: 'low',
        imageResolution: 'high',
      }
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
    const { raw, modelUsed } = await callAi(
      key,
      [{ role: 'user', text: prompt }],
      controller.signal,
      tierOverride,
      'text',
      {
        requireNonZeroMacros: false,
        maxTokens: 1024,
        thinkingLevel: 'low',
      }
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
  const messages: UnifiedMessage[] = [{ role: 'system', text: systemPrompt }];

  const recentHistory = history.slice(-4);
  for (const turn of recentHistory) {
    if (!turn.text?.trim()) continue;
    messages.push({
      role: turn.role,
      text: turn.text.trim().slice(0, 400),
    });
  }
  messages.push({ role: 'user', text: trimmedQuery });

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 45000);
  try {
    const { raw, modelUsed } = await callAi(
      key,
      messages,
      controller.signal,
      tierOverride,
      'text',
      {
        requireNonZeroMacros: false,
        maxTokens: 1600,
        temperature: 0.35,
        timeoutMs: 22000,
        thinkingLevel: 'low',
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
