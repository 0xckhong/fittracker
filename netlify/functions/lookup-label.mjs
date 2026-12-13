import { createSign, timingSafeEqual } from 'node:crypto';

const ALLOWED_ORIGINS = new Set([
  'https://myownfitness.netlify.app',
  'https://0xckhong.github.io',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
]);

const MODELS = ['gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-3.8-flash'];

const JSON_SHAPE = `{"found": boolean, "name": string, "calories": number, "protein": number, "carbs": number, "fats": number, "baseAmount": number, "unit": string, "portionNote": string, "sourceUrl": string, "sourceTitle": string}`;

function headers(origin) {
  const allow = ALLOWED_ORIGINS.has(origin) ? origin : 'https://myownfitness.netlify.app';
  return {
    'Access-Control-Allow-Origin': allow,
    'Access-Control-Allow-Headers': 'Content-Type, x-fittracker-gate',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  };
}

function json(origin, status, body) {
  return new Response(JSON.stringify(body), { status, headers: headers(origin) });
}

function empty(query, message) {
  return {
    found: false,
    name: query,
    calories: 0,
    protein: 0,
    carbs: 0,
    fats: 0,
    baseAmount: 1,
    unit: 'serving',
    portionNote: '',
    sourceUrl: '',
    sourceTitle: '',
    message,
  };
}

function num(value) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  const match = String(value ?? '').replace(/,/g, '').match(/-?\d+(?:\.\d+)?/);
  return match ? Number(match[0]) : 0;
}

function looksPackaged(query) {
  return /\d+\s*(ml|g|克|毫升)|一盒|包裝|罐|枝/i.test(query);
}

function macrosOf(raw) {
  const protein = Math.round(num(raw?.protein) * 10) / 10;
  const carbs = Math.round(num(raw?.carbs) * 10) / 10;
  const fats = Math.round(num(raw?.fats) * 10) / 10;
  let calories = Math.round(num(raw?.calories));
  if (calories <= 0 && (protein > 0 || carbs > 0 || fats > 0)) {
    calories = Math.round(protein * 4 + carbs * 4 + fats * 9);
  }
  return { calories, protein, carbs, fats };
}

function hasMacros(m) {
  return m.calories > 0 || m.protein > 0 || m.carbs > 0 || m.fats > 0;
}

function httpsUrl(value) {
  const url = String(value || '').trim();
  if (!/^https:\/\/[^\s]+$/i.test(url)) return '';
  return url;
}

function parseModelJson(text) {
  const match = String(text || '').match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    return JSON.parse(match[0]);
  } catch {
    return null;
  }
}

function sourceFromGrounding(data) {
  const chunks = data?.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
  for (const chunk of chunks) {
    const uri = httpsUrl(chunk?.web?.uri);
    if (uri) {
      return { url: uri, title: String(chunk?.web?.title || '').trim() };
    }
  }
  return { url: '', title: '' };
}

function modelText(data) {
  const parts = data?.candidates?.[0]?.content?.parts || [];
  return parts.map((part) => part?.text || '').join('\n');
}

async function callModel(model, auth, prompt, useSearch) {
  const url = auth.bearer
    ? `https://aiplatform.googleapis.com/v1/projects/${auth.project}/locations/global/publishers/google/models/${model}:generateContent`
    : `https://aiplatform.googleapis.com/v1/publishers/google/models/${model}:generateContent`;
  const headers = { 'Content-Type': 'application/json' };
  if (auth.bearer) headers.Authorization = `Bearer ${auth.bearer}`;
  else headers['x-goog-api-key'] = auth.key;
  const response = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      ...(useSearch ? { tools: [{ googleSearch: {} }] } : {}),
    }),
  });
  const data = await response.json().catch(() => ({}));
  return { ok: response.ok, status: response.status, data };
}

function parseServiceJson(raw) {
  const attempts = [raw];
  const unquoted = raw.replace(/^['"]|['"]$/g, '');
  if (unquoted !== raw) attempts.push(unquoted);
  const repaired = unquoted.replace(/("private_key"\s*:\s*")([\s\S]*?)("\s*,\s*"client_email")/, (_, open, body, close) => {
    return open + body.replace(/\r?\n/g, '\\n').replace(/\\n/g, '\\n') + close;
  });
  attempts.push(repaired);
  for (const candidate of attempts) {
    try {
      return JSON.parse(candidate);
    } catch {
      // try the next repair
    }
  }
  return null;
}

function serviceAccount() {
  let raw = (process.env.GOOGLE_SERVICE_ACCOUNT_JSON || '').trim().replace(/^\uFEFF/, '');
  if (!raw) return { error: 'missing' };
  try {
    const outer = JSON.parse(raw);
    if (typeof outer === 'string') raw = outer.trim();
    else if (outer && typeof outer === 'object') {
      if (!outer.client_email || !outer.private_key || !outer.project_id) return { error: 'fields' };
      outer.private_key = String(outer.private_key).replace(/\\n/g, '\n');
      return { sa: outer };
    }
  } catch {
    // fall through
  }
  if ((raw.startsWith('"') && raw.endsWith('"')) || (raw.startsWith("'") && raw.endsWith("'"))) {
    raw = raw.slice(1, -1);
  }
  let start = raw.indexOf('{');
  let end = raw.lastIndexOf('}');
  if (start < 0 && raw.includes('"private_key"') && raw.trimEnd().endsWith('}')) {
    raw = `{${raw}`;
    start = 0;
    end = raw.lastIndexOf('}');
  }
  if (start < 0 || end <= start) return { error: 'nobrace' };
  raw = raw.slice(start, end + 1);
  const parsed = parseServiceJson(raw);
  if (!parsed) return { error: 'parse' };
  if (!parsed.client_email || !parsed.private_key || !parsed.project_id) return { error: 'fields' };
  parsed.private_key = String(parsed.private_key).replace(/\\n/g, '\n');
  return { sa: parsed };
}

async function accessToken(sa) {
  const now = Math.floor(Date.now() / 1000);
  const header = Buffer.from(JSON.stringify({ alg: 'RS256', typ: 'JWT' })).toString('base64url');
  const claim = Buffer.from(JSON.stringify({
    iss: sa.client_email,
    scope: 'https://www.googleapis.com/auth/cloud-platform',
    aud: 'https://oauth2.googleapis.com/token',
    iat: now,
    exp: now + 3600,
  })).toString('base64url');
  const signer = createSign('RSA-SHA256');
  signer.update(`${header}.${claim}`);
  signer.end();
  const jwt = `${header}.${claim}.${signer.sign(sa.private_key).toString('base64url')}`;
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: jwt,
    }),
  });
  const payload = await response.json().catch(() => ({}));
  if (!payload.access_token) {
    throw new Error(String(payload.error_description || payload.error || 'oauth_failed').slice(0, 80));
  }
  return payload.access_token;
}

/** Personal gate. Value lives only in the Netlify function env. */
function gateOk(req) {
  const expected = (process.env.FITTRACKER_GATE || '').trim();
  const got = (req.headers.get('x-fittracker-gate') || '').trim();
  if (!expected || !got || expected.length !== got.length) return false;
  return timingSafeEqual(Buffer.from(expected), Buffer.from(got));
}

export default async (req) => {
  const origin = req.headers.get('origin') || '';
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: headers(origin) });
  }
  const originOk = !origin || origin === 'null' || ALLOWED_ORIGINS.has(origin) || origin.endsWith('--myownfitness.netlify.app');
  if (!originOk) {
    return json('', 403, empty('', 'Origin not allowed'));
  }
  if (req.method !== 'POST') {
    return json(origin, 405, empty('', 'POST only'));
  }
  if (!gateOk(req)) {
    return json(origin, 401, empty('', '需要個人密碼。'));
  }

  let query = '';
  try {
    const body = await req.json();
    query = String(body?.query || '').trim();
  } catch {
    return json(origin, 400, empty('', 'Bad request'));
  }
  if (!query || query.length > 300) {
    return json(origin, 400, empty(query, 'Empty query'));
  }

  const key = (process.env.GEMINI_API_KEY || process.env.API_KEY || '').trim();
  const loaded = serviceAccount();
  let auth = { key };
  if (loaded.sa) {
    try {
      auth = { bearer: await accessToken(loaded.sa), project: loaded.sa.project_id };
    } catch (err) {
      console.error(JSON.stringify({ lookup: 'oauth', detail: String(err?.message || err).slice(0, 80) }));
      if (!key) return json(origin, 200, empty(query, 'Google 登入失敗。數字留空，可以自己填。'));
    }
  } else if (!key) {
    return json(origin, 500, empty(query, 'NO_KEY'));
  }

  const labelPrompt = `Search the live web for a packaged-food nutrition label. Do not estimate.

User text: "${query}"

Rules:
- 一盒 or one box plus a stated ml/g size means ONE carton of that size, not a multipack, unless the user wrote a pack count such as 6包裝.
- If the label is per 100ml or per 100g, convert to the user's amount and say that in portionNote.
- sourceUrl must be the https page you actually used.
- If you cannot point to one label URL with calories, set found to false and use zeros.

Return ONLY JSON:
${JSON_SHAPE}`;

  const estimatePrompt = `Estimate macros for one typical Hong Kong portion of this food. Always return numbers. Do not refuse.

User text: "${query}"

Rules:
- 走汁 means no sauce. 去皮 means no skin. 少甜, 少冰, 半份 apply when written.
- A rice plate, noodle bowl, or drink order is one serving, not 100g, unless the user wrote a weight.
- Numbers are plain numbers, not "23g". calories should be near protein*4 + carbs*4 + fats*9.
- portionNote is one short Chinese sentence of the assumed portion.
- Set found to false. Leave sourceUrl empty.

Return ONLY JSON:
${JSON_SHAPE}`;

  const failures = [];
  const run = async (prompt, useSearch) => {
    for (const model of MODELS) {
      try {
        const result = await callModel(model, auth, prompt, useSearch);
        if (!result.ok) {
          const detail = String(result.data?.error?.message || result.status).slice(0, 140);
          failures.push(`${model}: ${detail}`);
          continue;
        }
        return result;
      } catch (err) {
        failures.push(`${model}: ${String(err?.message || err).slice(0, 80)}`);
      }
    }
    return null;
  };

  if (looksPackaged(query)) {
    const searched = await run(labelPrompt, true);
    if (searched) {
      const raw = parseModelJson(modelText(searched.data));
      const grounded = sourceFromGrounding(searched.data);
      const sourceUrl = httpsUrl(raw?.sourceUrl) || grounded.url;
      const macros = macrosOf(raw);
      if (raw && raw.found !== false && sourceUrl && hasMacros(macros)) {
        return json(origin, 200, {
          found: true,
          estimated: false,
          name: String(raw.name || query).trim() || query,
          ...macros,
          baseAmount: num(raw.baseAmount) || 1,
          unit: String(raw.unit || 'serving').trim() || 'serving',
          portionNote: String(raw.portionNote || '').trim(),
          sourceUrl,
          sourceTitle: String(raw.sourceTitle || grounded.title || '').trim(),
          message: '',
        });
      }
    }
  }

  const estimated = await run(estimatePrompt, false);
  if (estimated) {
    const raw = parseModelJson(modelText(estimated.data)) || {};
    const macros = macrosOf(raw);
    if (hasMacros(macros)) {
      return json(origin, 200, {
        found: false,
        estimated: true,
        name: String(raw.name || query).trim() || query,
        ...macros,
        baseAmount: num(raw.baseAmount) || 1,
        unit: String(raw.unit || 'serving').trim() || 'serving',
        portionNote: String(raw.portionNote || '').trim(),
        sourceUrl: '',
        sourceTitle: '',
        message: '冇包裝標籤。以下係 AI 估算，確認先入帳。',
      });
    }
  }

  const joined = failures.join(' | ');
  console.error(JSON.stringify({
    lookup: 'failed',
    detail: (key ? joined.replace(key, '[key]') : joined).slice(0, 240),
  }));
  const quota = /quota|rate limit|429/i.test(joined);
  const noCredit = /prepayment credits are depleted/i.test(joined);
  const billing = /billing|permission|api has not been used|not enabled/i.test(joined);
  let message = '估算失敗。數字留空，可以自己填。';
  if (noCredit) message = 'Google 預付額用完。搜尋未開始，數字留空。';
  else if (quota) message = 'Cloud 配額用完。數字留空，可以開 Google 或者自己填。';
  else if (billing) message = 'Google Cloud 未開通帳單或 API。數字留空。';
  return json(origin, 200, empty(query, message));
};
