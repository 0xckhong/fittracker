import { createClient, SupabaseClient } from '@supabase/supabase-js';

declare const __SUPABASE_URL__: string;
declare const __SUPABASE_ANON_KEY__: string;

const RUNTIME_URL_KEY = 'fittracker_supabase_url';
const RUNTIME_ANON_KEY = 'fittracker_supabase_anon_key';

export interface SupabaseEnvConfig {
  url: string;
  anonKey: string;
  source: 'env' | 'runtime' | 'none';
}

let cachedClient: SupabaseClient | null = null;
let cachedSignature = '';

function readEnvValue(val: unknown): string {
  return typeof val === 'string' ? val.trim() : '';
}

function readRuntimeStorage(key: string): string {
  try {
    return (localStorage.getItem(key) || '').trim();
  } catch {
    return '';
  }
}

/**
 * Basic client-side safety guard to stop accidental paste of secret/service_role keys.
 * Returns null if safe, or a Cantonese error string if unsafe/invalid.
 */
export function validateSupabaseCredentials(url: string, anonKey: string): string | null {
  const cleanUrl = url.trim();
  const cleanKey = anonKey.trim();

  if (!cleanUrl || !cleanKey) {
    return '請填寫完整的 SUPABASE_URL 同 SUPABASE_ANON_KEY。';
  }
  try {
    const parsed = new URL(cleanUrl);
    if (parsed.protocol !== 'https:' && parsed.hostname !== 'localhost' && parsed.hostname !== '127.0.0.1') {
      return 'SUPABASE_URL 必須以 https:// 開頭。';
    }
  } catch {
    return 'SUPABASE_URL 格式不正確（應為 https://xxxx.supabase.co）。';
  }

  // Reject new sb_secret_ keys
  if (cleanKey.startsWith('sb_secret_')) {
    return '切勿喺前端使用 secret key（sb_secret_...），請改用 publishable / anon key。';
  }

  // Reject legacy JWT keys whose payload role is service_role
  if (cleanKey.split('.').length === 3) {
    try {
      const payloadB64 = cleanKey.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
      const decoded = JSON.parse(atob(payloadB64));
      if (decoded?.role === 'service_role') {
        return '切勿喺前端使用 service_role key，請改用 anon / publishable key。';
      }
    } catch {
      // Non-standard key format; ignore decode failure
    }
  }

  return null;
}

export function getSupabaseEnvConfig(): SupabaseEnvConfig {
  const envUrl =
    readEnvValue(typeof __SUPABASE_URL__ !== 'undefined' ? __SUPABASE_URL__ : '') ||
    readEnvValue((import.meta as any)?.env?.VITE_SUPABASE_URL) ||
    readEnvValue((import.meta as any)?.env?.SUPABASE_URL);

  const envAnonKey =
    readEnvValue(typeof __SUPABASE_ANON_KEY__ !== 'undefined' ? __SUPABASE_ANON_KEY__ : '') ||
    readEnvValue((import.meta as any)?.env?.VITE_SUPABASE_ANON_KEY) ||
    readEnvValue((import.meta as any)?.env?.SUPABASE_ANON_KEY);

  if (envUrl && envAnonKey && !validateSupabaseCredentials(envUrl, envAnonKey)) {
    return { url: envUrl, anonKey: envAnonKey, source: 'env' };
  }

  const runtimeUrl = readRuntimeStorage(RUNTIME_URL_KEY);
  const runtimeKey = readRuntimeStorage(RUNTIME_ANON_KEY);
  if (runtimeUrl && runtimeKey && !validateSupabaseCredentials(runtimeUrl, runtimeKey)) {
    return { url: runtimeUrl, anonKey: runtimeKey, source: 'runtime' };
  }

  return { url: '', anonKey: '', source: 'none' };
}

export function saveRuntimeSupabaseConfig(url: string, anonKey: string): string | null {
  const err = validateSupabaseCredentials(url, anonKey);
  if (err) return err;
  try {
    localStorage.setItem(RUNTIME_URL_KEY, url.trim().replace(/\/+$/, ''));
    localStorage.setItem(RUNTIME_ANON_KEY, anonKey.trim());
  } catch {
    return '無法儲存設定到本機瀏覽器。';
  }
  cachedClient = null;
  cachedSignature = '';
  return null;
}

export function clearRuntimeSupabaseConfig(): void {
  try {
    localStorage.removeItem(RUNTIME_URL_KEY);
    localStorage.removeItem(RUNTIME_ANON_KEY);
  } catch {
    // ignore
  }
  cachedClient = null;
  cachedSignature = '';
}

export function isSupabaseConfigured(): boolean {
  return getSupabaseEnvConfig().source !== 'none';
}

export function getSupabaseClient(): SupabaseClient | null {
  const cfg = getSupabaseEnvConfig();
  if (cfg.source === 'none') return null;

  const sig = `${cfg.url}|${cfg.anonKey}`;
  if (cachedClient && cachedSignature === sig) {
    return cachedClient;
  }

  cachedClient = createClient(cfg.url, cfg.anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      flowType: 'pkce',
      storageKey: 'fittracker_supabase_auth',
    },
  });
  cachedSignature = sig;
  return cachedClient;
}
