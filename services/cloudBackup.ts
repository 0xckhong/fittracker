export interface CloudCounts {
  foodLogs: number;
  workouts: number;
  workoutTemplates: number;
  macroPresets: number;
  weightEntries: number;
  sleepEntries: number;
  customExercises: number;
}

export interface CloudMeta {
  exportTimestamp: string;
  device: string;
  sizeBytes: number;
  counts: CloudCounts;
}

export interface CloudConfig {
  token: string;
  repo: string;
  autoSync: boolean;
  lastSyncedTimestamp: string;
}

const TOKEN_KEY = 'fittracker_cloud_token';
const REPO_KEY = 'fittracker_cloud_repo';
const AUTO_KEY = 'fittracker_cloud_auto';
const LAST_TS_KEY = 'fittracker_cloud_last_ts';
const LAST_HEALTH_SHA_KEY = 'fittracker_cloud_health_sha';

export const DEFAULT_CLOUD_REPO = '0xckhong/fittracker-backup';
export const APPLE_HEALTH_INBOX_FILE = 'apple-health.json';

export function readLastHealthSha(): string {
  try {
    return localStorage.getItem(LAST_HEALTH_SHA_KEY) || '';
  } catch {
    return '';
  }
}

export function saveLastHealthSha(sha: string): void {
  try {
    localStorage.setItem(LAST_HEALTH_SHA_KEY, sha);
  } catch {
    // ignore storage quota errors
  }
}

export function readCloudConfig(): CloudConfig {
  try {
    return {
      token: (localStorage.getItem(TOKEN_KEY) || '').trim(),
      repo: (localStorage.getItem(REPO_KEY) || DEFAULT_CLOUD_REPO).trim() || DEFAULT_CLOUD_REPO,
      autoSync: localStorage.getItem(AUTO_KEY) === '1',
      lastSyncedTimestamp: localStorage.getItem(LAST_TS_KEY) || '',
    };
  } catch {
    return {
      token: '',
      repo: DEFAULT_CLOUD_REPO,
      autoSync: false,
      lastSyncedTimestamp: '',
    };
  }
}

export function saveCloudConfig(patch: Partial<CloudConfig>): CloudConfig {
  const current = readCloudConfig();
  const next: CloudConfig = {
    token: patch.token !== undefined ? patch.token.trim() : current.token,
    repo: (patch.repo !== undefined ? patch.repo.trim() : current.repo) || DEFAULT_CLOUD_REPO,
    autoSync: patch.autoSync !== undefined ? patch.autoSync : current.autoSync,
    lastSyncedTimestamp:
      patch.lastSyncedTimestamp !== undefined ? patch.lastSyncedTimestamp : current.lastSyncedTimestamp,
  };
  try {
    localStorage.setItem(TOKEN_KEY, next.token);
    localStorage.setItem(REPO_KEY, next.repo);
    localStorage.setItem(AUTO_KEY, next.autoSync ? '1' : '0');
    localStorage.setItem(LAST_TS_KEY, next.lastSyncedTimestamp);
  } catch {
    // ignore private browsing quota errors
  }
  return next;
}

export function detectDeviceLabel(): string {
  if (typeof navigator === 'undefined') return 'Device';
  const ua = navigator.userAgent || '';
  if (/iPhone/i.test(ua)) return 'iPhone';
  if (/iPad/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return 'iPad';
  if (/Macintosh|Mac OS X/i.test(ua)) return 'Mac';
  if (/Android/i.test(ua)) return 'Android';
  return 'Web';
}

export function utf8ToBase64(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export function base64ToUtf8(b64: string): string {
  const cleaned = b64.replace(/\s+/g, '');
  const binary = atob(cleaned);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

function normalizeRepo(repo: string): string {
  const trimmed = repo.trim().replace(/^https?:\/\/github\.com\//i, '').replace(/\.git$/i, '').replace(/^\/+|\/+$/g, '');
  if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(trimmed)) {
    throw new Error('Repo 格式應該係 owner/repo，例如 0xckhong/fittracker-backup');
  }
  return trimmed;
}

function githubHeaders(token: string): Record<string, string> {
  if (!token.trim()) {
    throw new Error('請先輸入 GitHub Personal Access Token。');
  }
  return {
    Authorization: `Bearer ${token.trim()}`,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
  };
}

async function verifyPrivateRepo(repo: string, token: string): Promise<void> {
  const res = await fetch(`https://api.github.com/repos/${repo}`, {
    method: 'GET',
    headers: githubHeaders(token),
    cache: 'no-store',
  });
  if (res.status === 401) {
    throw new Error('GitHub Token 無效或者已經過期。');
  }
  if (res.status === 404) {
    throw new Error(`搵唔到私人倉庫 ${repo}，或者條 Token 未授權讀寫呢個 Repo（Contents: Read and write）。`);
  }
  if (!res.ok) {
    throw new Error(`GitHub 連線失敗（HTTP ${res.status}）。`);
  }
  const info = await res.json();
  if (info?.private !== true) {
    throw new Error(`安全攔截：${repo} 係公開（Public）倉庫！雲端備份只允許寫入 Private 私人倉庫。`);
  }
}

async function listRootShas(repo: string, token: string): Promise<Record<string, { sha: string; size: number }>> {
  const res = await fetch(`https://api.github.com/repos/${repo}/contents?t=${Date.now()}`, {
    method: 'GET',
    headers: githubHeaders(token),
    cache: 'no-store',
  });
  if (res.status === 404 || res.status === 409) {
    // Empty uninitialized repository
    return {};
  }
  if (res.status === 401) {
    throw new Error('GitHub Token 無效或者已經過期。');
  }
  if (!res.ok) {
    throw new Error(`讀取雲端目錄失敗（HTTP ${res.status}）。`);
  }
  const items = await res.json();
  const map: Record<string, { sha: string; size: number }> = {};
  if (Array.isArray(items)) {
    for (const item of items) {
      if (item?.name && item?.sha) {
        map[String(item.name)] = { sha: String(item.sha), size: Number(item.size) || 0 };
      }
    }
  }
  return map;
}

async function putRepoFile(
  repo: string,
  path: string,
  contentStr: string,
  message: string,
  token: string,
  sha?: string
): Promise<string> {
  const res = await fetch(`https://api.github.com/repos/${repo}/contents/${path}`, {
    method: 'PUT',
    headers: {
      ...githubHeaders(token),
      'Content-Type': 'application/json',
    },
    cache: 'no-store',
    body: JSON.stringify({
      message,
      content: utf8ToBase64(contentStr),
      ...(sha ? { sha } : {}),
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.message ? `GitHub 寫入失敗：${data.message}` : `GitHub 寫入失敗（HTTP ${res.status}）`);
  }
  return String(data?.content?.sha || '');
}

export async function fetchCloudMeta(config?: Partial<CloudConfig>): Promise<CloudMeta | null> {
  const cfg = { ...readCloudConfig(), ...config };
  if (!cfg.token.trim()) return null;
  const repo = normalizeRepo(cfg.repo);

  const res = await fetch(`https://api.github.com/repos/${repo}/contents/meta.json?t=${Date.now()}`, {
    method: 'GET',
    headers: githubHeaders(cfg.token),
    cache: 'no-store',
  });
  if (res.status === 404 || res.status === 409) {
    return null;
  }
  if (res.status === 401) {
    throw new Error('GitHub Token 無效或者已經過期。');
  }
  if (!res.ok) {
    throw new Error(`檢查雲端狀態失敗（HTTP ${res.status}）。`);
  }
  const body = await res.json();
  if (!body?.content) return null;
  return JSON.parse(base64ToUtf8(String(body.content))) as CloudMeta;
}

export async function pushCloudBackup(payload: any, config?: Partial<CloudConfig>): Promise<CloudMeta> {
  const cfg = { ...readCloudConfig(), ...config };
  const repo = normalizeRepo(cfg.repo);
  await verifyPrivateRepo(repo, cfg.token);

  const exportTimestamp = String(payload?.exportTimestamp || new Date().toISOString());
  const device = detectDeviceLabel();
  const normalizedPayload = { ...payload, exportTimestamp };
  const compactJson = JSON.stringify(normalizedPayload);
  const sizeBytes = new TextEncoder().encode(compactJson).length;

  const meta: CloudMeta = {
    exportTimestamp,
    device,
    sizeBytes,
    counts: {
      foodLogs: Array.isArray(payload?.foodLogs) ? payload.foodLogs.length : 0,
      workouts: Array.isArray(payload?.workouts) ? payload.workouts.length : 0,
      workoutTemplates: Array.isArray(payload?.workoutTemplates) ? payload.workoutTemplates.length : 0,
      macroPresets: Array.isArray(payload?.macroPresets) ? payload.macroPresets.length : 0,
      weightEntries: Array.isArray(payload?.weightEntries) ? payload.weightEntries.length : 0,
      sleepEntries: Array.isArray(payload?.sleepEntries) ? payload.sleepEntries.length : 0,
      customExercises: Array.isArray(payload?.customExercises) ? payload.customExercises.length : 0,
    },
  };

  let shas = await listRootShas(repo, cfg.token);
  const stampLabel = new Date(exportTimestamp).toLocaleString('sv-SE');
  const commitMsg = `Sync backup from ${device} (${stampLabel})`;

  try {
    await putRepoFile(repo, 'backup.json', compactJson, commitMsg, cfg.token, shas['backup.json']?.sha);
  } catch (err: any) {
    if (String(err?.message || '').includes('409') || String(err?.message || '').includes('does not match')) {
      shas = await listRootShas(repo, cfg.token);
      await putRepoFile(repo, 'backup.json', compactJson, commitMsg, cfg.token, shas['backup.json']?.sha);
    } else {
      throw err;
    }
  }

  // Ensure apple-health.json exists in the private repo so iPhone Shortcuts background PUT always has a target file
  if (!shas[APPLE_HEALTH_INBOX_FILE]?.sha) {
    const seedHealth = JSON.stringify(
      {
        schema: 'fittracker-apple-health-v1',
        updatedAt: '',
        note: 'Managed by iPhone Shortcuts -> FitTracker background sync',
      },
      null,
      2
    );
    await putRepoFile(
      repo,
      APPLE_HEALTH_INBOX_FILE,
      seedHealth,
      'Initialize Apple Health cloud inbox',
      cfg.token
    ).catch(() => {});
    shas = await listRootShas(repo, cfg.token);
  }

  // Refresh root SHAs so meta.json has the latest tree state
  shas = await listRootShas(repo, cfg.token);
  await putRepoFile(
    repo,
    'meta.json',
    JSON.stringify(meta, null, 2),
    `Update sync metadata (${device})`,
    cfg.token,
    shas['meta.json']?.sha
  );

  saveCloudConfig({ lastSyncedTimestamp: exportTimestamp });
  return meta;
}

export interface CloudAppleHealthResult {
  exists: boolean;
  unchanged: boolean;
  sha: string;
  payload: any | null;
}

export async function initCloudAppleHealthInbox(config?: Partial<CloudConfig>): Promise<string> {
  const cfg = { ...readCloudConfig(), ...config };
  const repo = normalizeRepo(cfg.repo);
  await verifyPrivateRepo(repo, cfg.token);
  const shas = await listRootShas(repo, cfg.token);
  if (shas[APPLE_HEALTH_INBOX_FILE]?.sha) {
    return shas[APPLE_HEALTH_INBOX_FILE].sha;
  }
  const seed = JSON.stringify(
    {
      schema: 'fittracker-apple-health-v1',
      updatedAt: '',
      note: 'Managed by iPhone Shortcuts -> FitTracker background sync',
    },
    null,
    2
  );
  return putRepoFile(
    repo,
    APPLE_HEALTH_INBOX_FILE,
    seed,
    'Initialize Apple Health cloud inbox',
    cfg.token
  );
}

export async function fetchCloudAppleHealth(
  config?: Partial<CloudConfig>,
  forceEvenIfUnchanged = false
): Promise<CloudAppleHealthResult> {
  const cfg = { ...readCloudConfig(), ...config };
  if (!cfg.token.trim()) {
    return { exists: false, unchanged: true, sha: '', payload: null };
  }
  const repo = normalizeRepo(cfg.repo);
  const res = await fetch(
    `https://api.github.com/repos/${repo}/contents/${APPLE_HEALTH_INBOX_FILE}?t=${Date.now()}`,
    {
      method: 'GET',
      headers: githubHeaders(cfg.token),
      cache: 'no-store',
    }
  );
  if (res.status === 404 || res.status === 409) {
    return { exists: false, unchanged: true, sha: '', payload: null };
  }
  if (res.status === 401) {
    throw new Error('GitHub Token 無效或者已經過期。');
  }
  if (!res.ok) {
    throw new Error(`讀取雲端 Apple Health 數據失敗（HTTP ${res.status}）。`);
  }
  const body = await res.json();
  const sha = String(body?.sha || '');
  if (!forceEvenIfUnchanged && sha && sha === readLastHealthSha()) {
    return { exists: true, unchanged: true, sha, payload: null };
  }
  if (!body?.content) {
    return { exists: true, unchanged: true, sha, payload: null };
  }
  const parsed = JSON.parse(base64ToUtf8(String(body.content)));
  return { exists: true, unchanged: false, sha, payload: parsed };
}

export async function pullCloudBackup(config?: Partial<CloudConfig>): Promise<{ data: any; meta: CloudMeta | null }> {
  const cfg = { ...readCloudConfig(), ...config };
  const repo = normalizeRepo(cfg.repo);
  await verifyPrivateRepo(repo, cfg.token);

  const shas = await listRootShas(repo, cfg.token);
  const backupEntry = shas['backup.json'];
  if (!backupEntry?.sha) {
    throw new Error('雲端倉庫仲未有 backup.json 備份檔。請先喺有資料嗰部機撳「儲存上雲端」。');
  }

  // Use Git Blobs API so files >1MB work without any cross-origin redirect
  const blobRes = await fetch(`https://api.github.com/repos/${repo}/git/blobs/${backupEntry.sha}`, {
    method: 'GET',
    headers: githubHeaders(cfg.token),
    cache: 'no-store',
  });
  if (!blobRes.ok) {
    throw new Error(`下載雲端備份失敗（HTTP ${blobRes.status}）。`);
  }
  const blobJson = await blobRes.json();
  if (!blobJson?.content) {
    throw new Error('雲端備份內容係空嘅。');
  }

  const parsed = JSON.parse(base64ToUtf8(String(blobJson.content)));
  let meta: CloudMeta | null = null;
  if (shas['meta.json']?.sha) {
    meta = await fetchCloudMeta(cfg).catch(() => null);
  }
  const syncedTs = String(meta?.exportTimestamp || parsed?.exportTimestamp || new Date().toISOString());
  saveCloudConfig({ lastSyncedTimestamp: syncedTs });

  return { data: parsed, meta };
}
