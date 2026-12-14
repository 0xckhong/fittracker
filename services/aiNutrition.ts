/**
 * Pure Frontend (GitHub Pages / Static PWA) AI Nutrition Engine
 * Connects directly from Hong Kong browsers (iPhone Safari / Mac) to OpenRouter
 * with zero Netlify dependency and automatic fallback to $0 free vision/text models.
 */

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

const FREE_TEXT_MODELS = [
  'openrouter/free',
  'nvidia/nemotron-3.5-lightning:free',
  'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free',
  'google/gemma-4-26b-a4b-it:free',
  'google/gemma-4-31b-it:free',
  'nvidia/nemotron-3-ultra-550b-a55b:free',
  'meta/muse-ember-1.1:free',
];

const FREE_VISION_MODELS = [
  'openrouter/free',
  'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free',
  'nvidia/nemotron-3.5-super-vl:free',
  'google/gemma-4-26b-a4b-it:free',
  'google/gemma-4-31b-it:free',
  'meta/muse-ember-1.1:free',
];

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
  const protein = Math.round(num(raw?.protein) * 10) / 10;
  const carbs = Math.round(num(raw?.carbs) * 10) / 10;
  const fats = Math.round(num(raw?.fats) * 10) / 10;
  let calories = Math.round(num(raw?.calories));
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
        if (parsed && typeof parsed === 'object' && ('calories' in parsed || 'protein' in parsed || 'found' in parsed)) {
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
  return `Estimate nutrition macros for this Hong Kong food or packaged product. Always return numbers. Do not refuse.

User text: "${query}"

Rules:
- 一盒 / 一罐 / 一支 plus a stated ml/g size means ONE pack of that size (not a multipack unless written e.g. 6包裝). If standard nutrition is per 100g/100ml, scale to the user's pack size and state that in portionNote.
- 走汁 means no sauce. 去皮 means no skin. 少甜, 少冰, 半份, 飲一半湯 apply when written.
- A Hong Kong rice plate (碟頭飯), noodle bowl (米線/麵), or drink order is 1 serving, not 100g, unless the user wrote a gram weight.
- Numbers must be plain numbers (not "23g"). calories should be close to protein*4 + carbs*4 + fats*9.
- portionNote must be ONE short Traditional Chinese / Cantonese sentence stating the assumed portion.
- Set found to false.

Return ONLY valid JSON (no markdown, no explanation):
${JSON_SHAPE}`;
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

function modelsForTier(tier: AiModelTier, kind: 'text' | 'vision'): string[] {
  const freePool = kind === 'vision' ? FREE_VISION_MODELS : FREE_TEXT_MODELS;
  if (tier === 'free') {
    return [...freePool];
  }
  return [...PAID_FLASH_MODELS, ...freePool];
}

function isFreeModelId(model: string): boolean {
  return model === 'openrouter/free' || model.endsWith(':free');
}

async function callOpenRouter(
  apiKey: string,
  messages: any[],
  signal: AbortSignal,
  tier?: AiModelTier,
  kind: 'text' | 'vision' = 'text'
): Promise<{ raw: any; modelUsed: string }> {
  const key = apiKey.trim();
  if (!key) {
    throw new Error('KEY_REQUIRED');
  }

  const activeTier = tier || readAiModelTier();
  const models = modelsForTier(activeTier, kind);
  const failures: string[] = [];
  let skipPaid = false;

  for (const model of models) {
    if (signal.aborted) throw new Error('ABORTED');
    if (skipPaid && !isFreeModelId(model)) continue;
    try {
      const sendRequest = (withLowReasoning: boolean) =>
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
            temperature: 0.2,
            max_tokens: 2048,
            ...(withLowReasoning ? { reasoning: { effort: 'low' } } : {}),
          }),
          signal,
        });

      let response = await sendRequest(true);
      let payload = await response.json().catch(() => ({}));

      // If an upstream provider rejects the `reasoning` parameter (HTTP 400), retry once without it
      if (response.status === 400 && /reasoning/i.test(String(payload?.error?.message || ''))) {
        response = await sendRequest(false);
        payload = await response.json().catch(() => ({}));
      }

      if (response.status === 401) {
        throw new Error('INVALID_KEY');
      }

      if (!response.ok) {
        const errMsg = String(payload?.error?.message || payload?.error?.metadata?.raw || response.status).slice(0, 160);
        failures.push(`${model} (${response.status}): ${errMsg}`);
        if (response.status === 402 && !isFreeModelId(model)) {
          skipPaid = true;
        }
        continue;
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
        failures.push(`${model}: invalid_json`);
        continue;
      }
      return { raw: parsed, modelUsed: String(payload?.model || model) };
    } catch (err: any) {
      if (err?.message === 'INVALID_KEY' || err?.message === 'KEY_REQUIRED') {
        throw err;
      }
      if (signal.aborted || String(err?.name || '').includes('Abort')) {
        throw new Error('ABORTED');
      }
      failures.push(`${model}: ${String(err?.message || err).slice(0, 80)}`);
    }
  }

  const joined = failures.join(' | ');
  if (/data policy|settings\/privacy|free model publication/i.test(joined)) {
    throw new Error('免費模型需先開權限：請去 openrouter.ai/settings/privacy 開啟「Enable free endpoints」開關（只需開一次）。');
  }
  if (/rate limit|429|temporarily rate-limited/i.test(joined)) {
    throw new Error('免費模型暫時繁忙（Rate Limit），請等 10 秒再試，或者喺 OpenRouter 入少少 Credit 用極速 Gemini Flash。');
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
