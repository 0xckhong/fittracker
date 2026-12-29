import "jsr:@supabase/functions-js/edge-runtime.d.ts";

/**
 * FitTracker Hong Kong No-VPN Gemini Proxy
 *
 * Deployed on Supabase Edge Functions and invoked in Tokyo (`ap-northeast-1`)
 * via `?forceFunctionRegion=ap-northeast-1` / `x-region: ap-northeast-1`,
 * allowing iPhone / Mac browsers in Hong Kong to call Google Gemini without VPN:
 *
 * - `AIza...` (Google AI Studio API Key) -> `generativelanguage.googleapis.com/v1/interactions`
 * - `AQ....`  (Google Cloud Vertex AI Express Key) -> `aiplatform.googleapis.com/v1/publishers/google/models/{model}:generateContent`
 *
 * Security invariants:
 * - Strict allowlist of only 2 official Google Gemini endpoints (zero SSRF).
 * - Strict CORS allowlist for FitTracker web & Capacitor origins.
 * - Requires caller's own Google Gemini / Vertex Express API key (`x-goog-api-key`).
 * - Enforces JSON payload and 6 MB body limit.
 */

const GEMINI_INTERACTIONS_URL = "https://generativelanguage.googleapis.com/v1/interactions";
const VERTEX_EXPRESS_BASE = "https://aiplatform.googleapis.com/v1/publishers/google/models";
const MODEL_ID_RE = /^[a-z0-9][a-z0-9._-]{1,63}$/i;
const MAX_BODY_BYTES = 6 * 1024 * 1024;

const ALLOWED_ORIGINS = new Set([
  "https://0xckhong.github.io",
  "https://myownfitness.netlify.app",
  "http://localhost:3000",
  "http://127.0.0.1:3000",
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "capacitor://localhost",
  "ionic://localhost",
]);

function corsHeadersFor(req: Request): Record<string, string> {
  const origin = (req.headers.get("origin") || "").trim();
  const allowedOrigin = ALLOWED_ORIGINS.has(origin) ? origin : "https://0xckhong.github.io";
  return {
    "Access-Control-Allow-Origin": allowedOrigin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers":
      "authorization, apikey, content-type, x-client-info, x-goog-api-key, x-region",
    "Access-Control-Expose-Headers": "x-fittracker-region, x-sb-edge-region",
    "Vary": "Origin",
  };
}

Deno.serve(async (req: Request) => {
  const cors = corsHeadersFor(req);
  const region = Deno.env.get("SB_REGION") || "unknown";

  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        ...cors,
        "Access-Control-Max-Age": "86400",
        "x-fittracker-region": region,
      },
    });
  }

  if (req.method !== "POST") {
    return new Response(
      JSON.stringify({ error: { message: "Method not allowed. Use POST." } }),
      {
        status: 405,
        headers: { ...cors, "Content-Type": "application/json", "x-fittracker-region": region },
      },
    );
  }

  const apiKey = (req.headers.get("x-goog-api-key") || "").trim();
  const isAiStudioKey = apiKey.startsWith("AIza") && apiKey.length >= 20;
  const isVertexExpressKey = apiKey.startsWith("AQ.") && apiKey.length >= 20;

  if (!isAiStudioKey && !isVertexExpressKey) {
    return new Response(
      JSON.stringify({ error: { message: "API_KEY_INVALID: Missing or invalid Google Gemini / Vertex API key." } }),
      {
        status: 401,
        headers: { ...cors, "Content-Type": "application/json", "x-fittracker-region": region },
      },
    );
  }

  const contentLength = Number(req.headers.get("content-length") || "0");
  if (contentLength > MAX_BODY_BYTES) {
    return new Response(
      JSON.stringify({ error: { message: "Payload too large (max 6 MB)." } }),
      {
        status: 413,
        headers: { ...cors, "Content-Type": "application/json", "x-fittracker-region": region },
      },
    );
  }

  let rawBody: string;
  try {
    rawBody = await req.text();
  } catch {
    return new Response(
      JSON.stringify({ error: { message: "Failed to read request body." } }),
      {
        status: 400,
        headers: { ...cors, "Content-Type": "application/json", "x-fittracker-region": region },
      },
    );
  }

  if (rawBody.length > MAX_BODY_BYTES) {
    return new Response(
      JSON.stringify({ error: { message: "Payload too large (max 6 MB)." } }),
      {
        status: 413,
        headers: { ...cors, "Content-Type": "application/json", "x-fittracker-region": region },
      },
    );
  }

  let parsed: Record<string, unknown>;
  try {
    const obj = JSON.parse(rawBody);
    if (!obj || typeof obj !== "object" || Array.isArray(obj)) {
      throw new Error("not object");
    }
    parsed = obj as Record<string, unknown>;
  } catch {
    return new Response(
      JSON.stringify({ error: { message: "Request body must be valid JSON object." } }),
      {
        status: 400,
        headers: { ...cors, "Content-Type": "application/json", "x-fittracker-region": region },
      },
    );
  }

  let upstreamUrl = GEMINI_INTERACTIONS_URL;
  let forwardBody = rawBody;

  if (isVertexExpressKey) {
    const model = typeof parsed.model === "string" ? parsed.model.trim() : "";
    const payload = parsed.payload;
    if (!model || !MODEL_ID_RE.test(model) || !payload || typeof payload !== "object") {
      return new Response(
        JSON.stringify({ error: { message: "Invalid Vertex Express envelope: expected { model, payload }." } }),
        {
          status: 400,
          headers: { ...cors, "Content-Type": "application/json", "x-fittracker-region": region },
        },
      );
    }
    upstreamUrl = `${VERTEX_EXPRESS_BASE}/${encodeURIComponent(model)}:generateContent`;
    forwardBody = JSON.stringify(payload);
  } else {
    if (typeof parsed.model !== "string" || !parsed.model.trim()) {
      return new Response(
        JSON.stringify({ error: { message: "Invalid Gemini interaction payload: missing model." } }),
        {
          status: 400,
          headers: { ...cors, "Content-Type": "application/json", "x-fittracker-region": region },
        },
      );
    }
  }

  try {
    const upstream = await fetch(upstreamUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: forwardBody,
    });

    const upstreamText = await upstream.text();
    return new Response(upstreamText, {
      status: upstream.status,
      headers: {
        ...cors,
        "Content-Type": upstream.headers.get("content-type") || "application/json; charset=utf-8",
        "Cache-Control": "no-store",
        "x-fittracker-region": region,
      },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return new Response(
      JSON.stringify({ error: { message: `Upstream Gemini fetch failed: ${msg}` } }),
      {
        status: 502,
        headers: { ...cors, "Content-Type": "application/json", "x-fittracker-region": region },
      },
    );
  }
});
