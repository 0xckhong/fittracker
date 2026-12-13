import { GoogleGenAI } from '@google/genai';

export type MacroEstimate = {
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  fats: number;
  baseAmount: number;
  unit: string;
};

const JSON_PROMPT = `Return ONLY valid JSON (no markdown) with this shape:
{"name": string, "calories": number, "protein": number, "carbs": number, "fats": number, "baseAmount": number, "unit": string}
Use grams for macros. calories should match ~ protein*4 + carbs*4 + fats*9. Prefer HK-style portions when relevant.`;

function parseMacroJson(text: string): MacroEstimate {
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) throw new Error('No JSON in AI response');
  const raw = JSON.parse(match[0]);
  const protein = Number(raw.protein) || 0;
  const carbs = Number(raw.carbs) || 0;
  const fats = Number(raw.fats) || 0;
  let calories = Number(raw.calories);
  if (!calories || calories <= 0) {
    calories = Math.round(protein * 4 + carbs * 4 + fats * 9);
  }
  return {
    name: String(raw.name || 'Food').trim(),
    calories: Math.round(calories),
    protein: Math.round(protein * 10) / 10,
    carbs: Math.round(carbs * 10) / 10,
    fats: Math.round(fats * 10) / 10,
    baseAmount: Number(raw.baseAmount) || 1,
    unit: String(raw.unit || 'serving'),
  };
}

function resolveKey(override?: string): string {
  return (
    (override || '').trim() ||
    (typeof process !== 'undefined' && (process.env.GEMINI_API_KEY || process.env.API_KEY)) ||
    ''
  ).trim();
}

export function googleNutritionSearchUrl(query: string): string {
  const q = `${query} nutrition facts calories protein carbs fat per serving`;
  return `https://www.google.com/search?q=${encodeURIComponent(q)}`;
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
  sourceUrl: string;
  sourceTitle: string;
  estimated?: boolean;
  message: string;
};

const GATE_STORAGE = 'fittracker_gate';

export function readFittrackerGate(): string {
  try {
    return localStorage.getItem(GATE_STORAGE) || '';
  } catch {
    return '';
  }
}

export function saveFittrackerGate(value: string): void {
  localStorage.setItem(GATE_STORAGE, value.trim());
}

const NETLIFY_AI_ORIGIN = 'https://myownfitness.netlify.app';

function functionEndpoint(fnName: string): string {
  if (typeof window !== 'undefined' && window.location.hostname.endsWith('github.io')) {
    return `${NETLIFY_AI_ORIGIN}/.netlify/functions/${fnName}`;
  }
  return `/.netlify/functions/${fnName}`;
}

/** Web label lookup via Netlify (HK cannot call Gemini directly). Does not log. */
export async function lookupNutritionLabel(query: string, gate: string): Promise<LabelLookup> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 28000);
  try {
    const response = await fetch(functionEndpoint('lookup-label'), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-fittracker-gate': gate.trim(),
      },
      body: JSON.stringify({ query }),
      signal: controller.signal,
    });
    const data = await response.json().catch(() => null);
    if (response.status === 401) throw new Error('GATE_REQUIRED');
    if (!response.ok || !data) throw new Error(String(data?.message || 'LOOKUP_FAILED'));
    return {
      found: Boolean(data.found),
      name: String(data.name || query),
      calories: Number(data.calories) || 0,
      protein: Number(data.protein) || 0,
      carbs: Number(data.carbs) || 0,
      fats: Number(data.fats) || 0,
      baseAmount: Number(data.baseAmount) || 1,
      unit: String(data.unit || 'serving'),
      portionNote: String(data.portionNote || ''),
      sourceUrl: String(data.sourceUrl || ''),
      sourceTitle: String(data.sourceTitle || ''),
      estimated: Boolean(data.estimated),
      message: String(data.message || ''),
    };
  } finally {
    clearTimeout(timer);
  }
}

/** Photo estimate via Netlify. Does not log. Key stays server-side. */
export async function estimateFromPhoto(
  dataUrl: string,
  mode: 'label' | 'dish',
  gate: string,
  mimeType?: string,
  note?: string
): Promise<LabelLookup> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 28000);
  try {
    const response = await fetch(functionEndpoint('estimate-photo'), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-fittracker-gate': gate.trim(),
      },
      body: JSON.stringify({
        image: dataUrl,
        mode,
        pipeline: 'photo-proraw-v7',
        ...(mimeType ? { mimeType } : {}),
        ...(note ? { note: note.slice(0, 180) } : {}),
      }),
      signal: controller.signal,
    });
    const data = await response.json().catch(() => null);
    if (response.status === 401) throw new Error('GATE_REQUIRED');
    if (!response.ok || !data) throw new Error(String(data?.message || 'PHOTO_FAILED'));
    return {
      found: Boolean(data.found),
      name: String(data.name || 'Photo'),
      calories: Number(data.calories) || 0,
      protein: Number(data.protein) || 0,
      carbs: Number(data.carbs) || 0,
      fats: Number(data.fats) || 0,
      baseAmount: Number(data.baseAmount) || 1,
      unit: String(data.unit || 'serving'),
      portionNote: String(data.portionNote || ''),
      sourceUrl: '',
      sourceTitle: '',
      estimated: Boolean(data.estimated),
      message: String(data.message || ''),
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function estimateMacrosFromText(
  description: string,
  apiKeyOverride?: string
): Promise<MacroEstimate> {
  const apiKey = resolveKey(apiKeyOverride);
  if (!apiKey) throw new Error('NO_GEMINI_KEY');
  const ai = new GoogleGenAI({ apiKey });
  const response = await ai.models.generateContent({
    model: 'gemini-2.0-flash',
    contents: `Estimate nutrition for this food description: "${description}". ${JSON_PROMPT}`,
  });
  const text = (response as any).text || (response as any).candidates?.[0]?.content?.parts?.[0]?.text || '';
  return parseMacroJson(String(text));
}

export async function estimateMacrosFromImage(
  base64DataUrl: string,
  mode: 'label' | 'dish',
  apiKeyOverride?: string
): Promise<MacroEstimate> {
  const apiKey = resolveKey(apiKeyOverride);
  if (!apiKey) throw new Error('NO_GEMINI_KEY');

  const comma = base64DataUrl.indexOf(',');
  const meta = comma >= 0 ? base64DataUrl.slice(0, comma) : '';
  const data = comma >= 0 ? base64DataUrl.slice(comma + 1) : base64DataUrl;
  const mimeMatch = meta.match(/data:(.*?);/);
  const mimeType = mimeMatch?.[1] || 'image/jpeg';

  const ai = new GoogleGenAI({ apiKey });
  const instruction =
    mode === 'label'
      ? 'Read this nutrition label and extract facts for one serving (or the labeled amount).'
      : 'Identify this dish and estimate nutrition for one typical serving.';

  const response = await ai.models.generateContent({
    model: 'gemini-2.0-flash',
    contents: [
      {
        role: 'user',
        parts: [
          { text: `${instruction} ${JSON_PROMPT}` },
          { inlineData: { mimeType, data } },
        ],
      },
    ],
  });
  const text = (response as any).text || (response as any).candidates?.[0]?.content?.parts?.[0]?.text || '';
  return parseMacroJson(String(text));
}

/** Pure macro quick-entry helper: kcal from P/C/F. */
export function caloriesFromMacros(protein: number, carbs: number, fats: number): number {
  return Math.round((Number(protein) || 0) * 4 + (Number(carbs) || 0) * 4 + (Number(fats) || 0) * 9);
}
