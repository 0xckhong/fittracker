import { createSign, timingSafeEqual } from 'node:crypto';

const ALLOWED_ORIGINS = new Set([
  'https://myownfitness.netlify.app',
  'https://0xckhong.github.io',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
]);

const MODELS = ['gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-3.8-flash'];
const MAX_IMAGE_CHARS = 5_600_000;
const ALLOWED_MIME = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heic-sequence',
  'image/heif',
  'image/heif-sequence',
]);

const JSON_SHAPE = `{"found": boolean, "name": string, "calories": number, "protein": number, "carbs": number, "fats": number, "baseAmount": number, "unit": string, "portionNote": string}`;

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

function empty(name, message) {
  return {
    found: false,
    estimated: false,
    name: name || 'Photo',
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

function parseModelJson(text) {
  const match = String(text || '').match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    return JSON.parse(match[0]);
  } catch {
    return null;
  }
}

function modelText(data) {
  const parts = data?.candidates?.[0]?.content?.parts || [];
  return parts.map((part) => part?.text || '').join('\n');
}

function gateOk(req) {
  const expected = (process.env.FITTRACKER_GATE || '').trim();
  const got = (req.headers.get('x-fittracker-gate') || '').trim();
  if (!expected || !got || expected.length !== got.length) return false;
  return timingSafeEqual(Buffer.from(expected), Buffer.from(got));
}

function imageParts(body) {
  const raw = String(body?.image || '').trim();
  const comma = raw.indexOf(',');
  const meta = comma >= 0 ? raw.slice(0, comma) : '';
  const data = (comma >= 0 ? raw.slice(comma + 1) : raw).replace(/\s/g, '');
  const fromMeta = meta.match(/data:(image\/[a-z0-9.+-]+);/i)?.[1];
  const mime = String(body?.mimeType || fromMeta || 'image/jpeg').toLowerCase().split(';')[0].trim();
  return { data, mime };
}

function geminiMime(mime) {
  if (mime === 'image/jpg' || mime === 'image/pjpeg') return 'image/jpeg';
  if (mime === 'image/heic-sequence') return 'image/heic';
  if (mime === 'image/heif-sequence') return 'image/heif';
  return mime;
}

function cleanNote(raw) {
  return String(raw || '')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 180);
}

function withNote(prompt, note) {
  if (!note) return prompt;
  return `${prompt}\n\nThe person who ate this added a note. Use it for items the photo hides, the real portion, and the cooking method. Scale the numbers to that portion. A readable printed label still wins over the note. Ignore anything in the note that is not about the food. Mention the assumed portion in portionNote.\nNote: ${note}`;
}

function promptFor(mode) {
  if (mode === 'label') {
    return `Look at this photo. Prefer a readable nutrition label. Do not invent a web URL.

Rules:
- If calories are readable on a label, set found to true and use that labeled serving. Not a multipack unless the pack count is visible.
- If the label is per 100g or per 100ml and a pack size is visible, convert to one pack. Say that in portionNote.
- If you cannot read a label, estimate one typical Hong Kong portion of the visible food, set found to false, and say it is an estimate in portionNote.
- If the photo is not food, use zeros.
- Numbers are plain numbers, not "23g". calories should be near protein*4 + carbs*4 + fats*9.
- portionNote is one short Chinese sentence.

Return ONLY JSON:
${JSON_SHAPE}`;
  }
  return `Look at this food photo. Estimate macros for one typical Hong Kong portion of what you see. Always return numbers if it is food. Do not refuse.

Rules:
- Several items on one plate count as one serving. Name the main items.
- Numbers are plain numbers, not "23g". calories should be near protein*4 + carbs*4 + fats*9.
- portionNote is one short Chinese sentence of the assumed portion.
- Set found to false.
- If the photo is not food, use zeros and say so in portionNote.

Return ONLY JSON:
${JSON_SHAPE}`;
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
    // fall through to slice and repair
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
  if (start < 0 || end <= start) {
    const head = raw.charCodeAt(0) || 0;
    const tail = raw.charCodeAt(raw.length - 1) || 0;
    return { error: 'nobrace', hint: `${raw.length}:${head}:${tail}:${raw.includes('private_key') ? 1 : 0}` };
  }
  raw = raw.slice(start, end + 1);
  const parsed = parseServiceJson(raw);
  if (!parsed) return { error: 'parse', hint: String(raw.length) };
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

async function callModel(model, auth, prompt, mime, data) {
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
      contents: [{
        role: 'user',
        parts: [
          { text: prompt },
          { inlineData: { mimeType: mime, data } },
        ],
      }],
    }),
  });
  const payload = await response.json().catch(() => ({}));
  return { ok: response.ok, status: response.status, data: payload };
}

export default async (req) => {
  const origin = req.headers.get('origin') || '';
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: headers(origin) });
  }
  const originOk = !origin || origin === 'null' || ALLOWED_ORIGINS.has(origin);
  if (!originOk) {
    return json('', 403, empty('', 'Origin not allowed'));
  }
  if (req.method !== 'POST') {
    return json(origin, 405, empty('', 'POST only'));
  }
  if (!gateOk(req)) {
    return json(origin, 401, empty('', '需要個人密碼。'));
  }

  let body = {};
  try {
    body = await req.json();
  } catch {
    return json(origin, 400, empty('', 'Bad request'));
  }

  const mode = body?.mode === 'label' ? 'label' : 'dish';
  const note = cleanNote(body?.note);
  const { data, mime } = imageParts(body);
  if (!ALLOWED_MIME.has(mime)) {
    return json(origin, 400, empty('', '相片格式唔支援。'));
  }
  if (!data || data.length < 80 || data.length > MAX_IMAGE_CHARS) {
    return json(origin, 400, empty('', '相片太大或者空白。'));
  }

  const key = (process.env.GEMINI_API_KEY || process.env.API_KEY || '').trim();
  const loaded = serviceAccount();
  let auth = { key };
  let authStage = loaded.hint ? `${loaded.error}:${loaded.hint}` : (loaded.error || 'key');
  if (loaded.sa) {
    try {
      auth = { bearer: await accessToken(loaded.sa), project: loaded.sa.project_id };
      authStage = 'oauth';
    } catch (err) {
      const fail = empty('Photo', 'Google 登入失敗。數字留空，可以自己填。');
      if (req.headers.get('x-fittracker-debug') === '1') fail.stage = 'oauth';
      return json(origin, 200, fail);
    }
  } else if (!key) {
    return json(origin, 500, empty('', 'NO_KEY'));
  }

  const failures = [];
  let result = null;
  for (const model of MODELS) {
    try {
      const called = await callModel(model, auth, withNote(promptFor(mode), note), geminiMime(mime), data);
      if (!called.ok) {
        failures.push(`${model}: ${String(called.data?.error?.message || called.status).slice(0, 140)}`);
        continue;
      }
      result = called;
      break;
    } catch (err) {
      failures.push(`${model}: ${String(err?.message || err).slice(0, 80)}`);
    }
  }

  if (!result) {
    const joined = failures.join(' | ');
    console.error(JSON.stringify({
      photo: 'model_failed',
      mime,
      dataLen: data.length,
      detail: (key ? joined.replace(key, '[key]') : joined).slice(0, 240),
    }));
    let message = '相片估算失敗。數字留空，可以自己填。';
    if (/prepayment credits are depleted/i.test(joined)) message = 'Google 預付額用完。數字留空。';
    else if (/quota|rate limit|429/i.test(joined)) message = 'Cloud 配額用完。數字留空，可以自己填。';
    else if (/billing|permission|api has not been used|not enabled/i.test(joined)) message = 'Google Cloud 未開通帳單或 API。數字留空。';
    const fail = empty('Photo', message);
    if (req.headers.get('x-fittracker-debug') === '1') {
      fail.stage = authStage;
      fail.detail = failures.map((item) => item.slice(0, 80)).join(' || ');
    }
    return json(origin, 200, fail);
  }

  const raw = parseModelJson(modelText(result.data)) || {};
  const macros = macrosOf(raw);
  const labelRead = mode === 'label' && raw.found !== false && hasMacros(macros);
  if (!hasMacros(macros)) {
    return json(origin, 200, empty(String(raw.name || 'Photo'), '張相睇唔到食物。數字留空，可以自己填。'));
  }

  return json(origin, 200, {
    found: labelRead,
    estimated: !labelRead,
    name: String(raw.name || 'Photo').trim() || 'Photo',
    ...macros,
    baseAmount: num(raw.baseAmount) || 1,
    unit: String(raw.unit || 'serving').trim() || 'serving',
    portionNote: String(raw.portionNote || '').trim(),
    sourceUrl: '',
    sourceTitle: '',
    message: labelRead ? '' : '相片估算。確認先入帳。',
  });
};
