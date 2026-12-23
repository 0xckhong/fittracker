import { SupabaseClient } from '@supabase/supabase-js';
import { FoodLogEntry, MealType, UserProfile } from '../types';

export interface ProfileGoalsPatch {
  goalCalories?: number;
  goalProtein?: number;
  goalCarbs?: number;
  goalFats?: number;
}

export interface DetectedProfileColumns {
  pkCol: 'user_id' | 'id';
  caloriesCol: string;
  proteinCol: string;
  carbsCol?: string;
  fatsCol?: string;
  rowExists: boolean;
}

export interface RemoteHydrationResult {
  foodLogs: FoodLogEntry[];
  profilePatch: ProfileGoalsPatch | null;
  profileColumns: DetectedProfileColumns;
}

export interface MigrationCandidateSummary {
  unsyncedFoodLogs: FoodLogEntry[];
  localStorageFoodCount: number;
  indexedDbFoodCount: number;
  hasLocalProfileGoals: boolean;
  localGoalCalories: number;
  localGoalProtein: number;
}

const MIGRATED_KEY_PREFIX = 'fittracker_supabase_migrated_';

const CALORIE_COLUMN_CANDIDATES = [
  'daily_calorie_goal',
  'daily_calories_goal',
  'calorie_goal',
  'goal_calories',
  'target_calories',
];

const PROTEIN_COLUMN_CANDIDATES = [
  'daily_protein_goal',
  'protein_goal',
  'goal_protein',
  'target_protein',
];

const CARBS_COLUMN_CANDIDATES = ['daily_carbs_goal', 'carbs_goal', 'goal_carbs'];
const FATS_COLUMN_CANDIDATES = ['daily_fats_goal', 'daily_fat_goal', 'fats_goal', 'goal_fats'];

function toLocalDateStr(ts: number): string {
  const d = new Date(ts);
  if (isNaN(d.getTime())) {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
      now.getDate()
    ).padStart(2, '0')}`;
  }
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function normalizeMealType(raw: unknown): MealType {
  const v = String(raw || '').toLowerCase();
  if (v === 'breakfast' || v === '早餐') return 'Breakfast';
  if (v === 'lunch' || v === '午餐') return 'Lunch';
  if (v === 'dinner' || v === '晚餐') return 'Dinner';
  if (v === 'snack' || v === '小食' || v === '點心') return 'Snack';
  return 'Lunch';
}

export function getFoodLogClientId(log: FoodLogEntry, fallbackIndex = 0): string {
  const withId = log as FoodLogEntry & { logInstanceId?: string };
  if (withId.logInstanceId && String(withId.logInstanceId).trim()) {
    return String(withId.logInstanceId).trim();
  }
  return `${log.id || 'food'}_${log.timestamp || 0}_${log.mealType}_${log.loggedAmount}_${fallbackIndex}`;
}

export function hasUserMigratedLocalData(userId: string): boolean {
  try {
    return localStorage.getItem(`${MIGRATED_KEY_PREFIX}${userId}`) === '1';
  } catch {
    return false;
  }
}

export function markUserMigratedLocalData(userId: string): void {
  try {
    localStorage.setItem(`${MIGRATED_KEY_PREFIX}${userId}`, '1');
  } catch {
    // ignore
  }
}

/**
 * Inspect browser localStorage directly for any legacy nutrition records,
 * plus compare against the currently loaded IndexedDB records so nothing is missed.
 */
export function scanLocalRecordsForMigration(
  loadedFoodLogs: FoodLogEntry[],
  loadedProfile: UserProfile,
  remoteFoodLogs: FoodLogEntry[]
): MigrationCandidateSummary {
  const localStorageLogs: FoodLogEntry[] = [];
  const possibleKeys = ['fitness_food_logs', 'gym_nutrition_logs', 'foodLogs', 'nutrition_logs'];

  for (const key of possibleKeys) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) continue;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          if (item && typeof item === 'object' && (item.name || item.food_name)) {
            localStorageLogs.push({
              id: String(item.id || item.food_id || `ls_${Math.random().toString(36).slice(2, 9)}`),
              name: String(item.name || item.food_name),
              calories: Number(item.calories ?? item.kcal ?? 0) || 0,
              protein: Number(item.protein ?? item.protein_g ?? 0) || 0,
              carbs: Number(item.carbs ?? item.carbs_g ?? 0) || 0,
              fats: Number(item.fats ?? item.fat ?? item.fat_g ?? 0) || 0,
              isFavorite: Boolean(item.isFavorite),
              category: item.category ? String(item.category) : undefined,
              baseAmount: Number(item.baseAmount ?? item.base_amount ?? 1) || 1,
              unit: String(item.unit || 'serving'),
              timestamp: Number(item.timestamp) || (item.logged_at ? Date.parse(item.logged_at) : Date.now()),
              loggedAmount: Number(item.loggedAmount ?? item.logged_amount ?? 1) || 1,
              mealType: normalizeMealType(item.mealType ?? item.meal_type),
              ...(item.logInstanceId ? { logInstanceId: String(item.logInstanceId) } : {}),
            } as FoodLogEntry);
          }
        }
      }
    } catch {
      // ignore malformed key
    }
  }

  // Merge localStorage + IndexedDB local logs by client ID
  const combinedByKey = new Map<string, FoodLogEntry>();
  loadedFoodLogs.forEach((log, idx) => {
    const clean = { ...log };
    delete clean.imageUrl;
    const cid = getFoodLogClientId(clean, idx);
    combinedByKey.set(cid, { ...clean, logInstanceId: cid } as FoodLogEntry);
  });
  localStorageLogs.forEach((log, idx) => {
    const cid = getFoodLogClientId(log, idx + 10000);
    if (!combinedByKey.has(cid)) {
      combinedByKey.set(cid, { ...log, logInstanceId: cid } as FoodLogEntry);
    }
  });

  // Check which ones are NOT already on Supabase
  const remoteKeys = new Set<string>();
  const remoteSignatures = new Set<string>();
  remoteFoodLogs.forEach((r, idx) => {
    remoteKeys.add(getFoodLogClientId(r, idx));
    remoteSignatures.add(
      `${toLocalDateStr(r.timestamp)}|${r.mealType}|${r.name.trim().toLowerCase()}|${Math.round(
        r.calories
      )}|${Math.round(r.protein)}`
    );
  });

  const unsyncedFoodLogs: FoodLogEntry[] = [];
  combinedByKey.forEach((log, cid) => {
    const sig = `${toLocalDateStr(log.timestamp)}|${log.mealType}|${log.name
      .trim()
      .toLowerCase()}|${Math.round(log.calories)}|${Math.round(log.protein)}`;
    if (!remoteKeys.has(cid) && !remoteSignatures.has(sig)) {
      unsyncedFoodLogs.push(log);
    }
  });

  // Also check legacy localStorage profile goals
  let localGoalCalories = Number(loadedProfile.goalCalories) || 0;
  let localGoalProtein = Number(loadedProfile.goalProtein) || 0;
  try {
    const lsProfileRaw = localStorage.getItem('fitness_profile');
    if (lsProfileRaw) {
      const p = JSON.parse(lsProfileRaw);
      if (Number(p?.goalCalories) > 0 && !localGoalCalories) localGoalCalories = Number(p.goalCalories);
      if (Number(p?.goalProtein) > 0 && !localGoalProtein) localGoalProtein = Number(p.goalProtein);
    }
  } catch {
    // ignore
  }

  return {
    unsyncedFoodLogs,
    localStorageFoodCount: localStorageLogs.length,
    indexedDbFoodCount: loadedFoodLogs.length,
    hasLocalProfileGoals: localGoalCalories > 0 && localGoalProtein > 0,
    localGoalCalories,
    localGoalProtein,
  };
}

function detectProfileColumns(
  row: Record<string, any> | null,
  fallbackPkCol: 'user_id' | 'id' = 'user_id'
): DetectedProfileColumns {
  if (!row || typeof row !== 'object') {
    return {
      pkCol: fallbackPkCol,
      caloriesCol: 'daily_calorie_goal',
      proteinCol: 'daily_protein_goal',
      carbsCol: 'daily_carbs_goal',
      fatsCol: 'daily_fats_goal',
      rowExists: false,
    };
  }
  const keys = Object.keys(row);
  const pkCol: 'user_id' | 'id' = keys.includes('user_id') ? 'user_id' : 'id';
  const caloriesCol = CALORIE_COLUMN_CANDIDATES.find((c) => keys.includes(c)) || 'daily_calorie_goal';
  const proteinCol = PROTEIN_COLUMN_CANDIDATES.find((c) => keys.includes(c)) || 'daily_protein_goal';
  const carbsCol = CARBS_COLUMN_CANDIDATES.find((c) => keys.includes(c));
  const fatsCol = FATS_COLUMN_CANDIDATES.find((c) => keys.includes(c));
  return { pkCol, caloriesCol, proteinCol, carbsCol, fatsCol, rowExists: true };
}

function mapRowToFoodLog(row: Record<string, any>): FoodLogEntry {
  const clientId = String(row.client_log_id || row.client_id || row.id);
  const rawDate = row.log_date || row.date;
  let ts = Date.now();
  if (row.logged_at) {
    const parsed = Date.parse(row.logged_at);
    if (!isNaN(parsed)) ts = parsed;
  } else if (rawDate) {
    const [y, m, d] = String(rawDate).split('-').map(Number);
    if (y && m && d) {
      ts = new Date(y, m - 1, d, 12, 0, 0).getTime();
    }
  } else if (row.created_at) {
    const parsed = Date.parse(row.created_at);
    if (!isNaN(parsed)) ts = parsed;
  }

  return {
    id: String(row.food_id || row.id || clientId),
    logInstanceId: clientId,
    name: String(row.food_name || row.name || row.item_name || '未命名食物'),
    calories: Number(row.calories ?? row.kcal ?? 0) || 0,
    protein: Number(row.protein ?? row.protein_g ?? 0) || 0,
    carbs: Number(row.carbs ?? row.carbs_g ?? 0) || 0,
    fats: Number(row.fats ?? row.fat ?? row.fat_g ?? 0) || 0,
    isFavorite: false,
    category: row.category ? String(row.category) : undefined,
    baseAmount: Number(row.base_amount ?? row.baseAmount ?? 1) || 1,
    unit: String(row.unit || 'serving'),
    loggedAmount: Number(row.logged_amount ?? row.loggedAmount ?? row.amount ?? 1) || 1,
    mealType: normalizeMealType(row.meal_type ?? row.meal ?? row.mealType),
    timestamp: ts,
  } as FoodLogEntry;
}

function mapFoodLogToRow(log: FoodLogEntry, userId: string, idx = 0): Record<string, any> {
  const clientLogId = getFoodLogClientId(log, idx);
  const ts = Number(log.timestamp) || Date.now();
  return {
    user_id: userId,
    client_log_id: clientLogId,
    log_date: toLocalDateStr(ts),
    logged_at: new Date(ts).toISOString(),
    meal_type: normalizeMealType(log.mealType),
    food_id: String(log.id || clientLogId),
    food_name: String(log.name || '未命名食物'),
    calories: Number(log.calories) || 0,
    protein: Number(log.protein) || 0,
    carbs: Number(log.carbs) || 0,
    fats: Number(log.fats) || 0,
    logged_amount: Number(log.loggedAmount) || 1,
    base_amount: Number(log.baseAmount) || 1,
    unit: String(log.unit || 'serving'),
    category: log.category || null,
    updated_at: new Date().toISOString(),
  };
}

export function formatSupabaseError(err: any): string {
  if (!err) return '未知錯誤';
  const code = err.code || '';
  const msg = String(err.message || err);
  if (code === '42P01' || msg.includes('Could not find the table')) {
    return '資料表未建立：請先喺 Supabase SQL Editor 執行 supabase/schema.sql 建立 public.gym_nutrition_logs 同 public.profiles。';
  }
  if (code === 'PGRST204') {
    return `欄位名稱不符（${msg}）。請核對 public.profiles / public.gym_nutrition_logs 欄位或執行 supabase/schema.sql。`;
  }
  if (code === '42501' || msg.toLowerCase().includes('row-level security')) {
    return '權限不足（RLS 拒絕存取）：請確認已為 authenticated 用戶設定 SELECT / INSERT / UPDATE / DELETE RLS 規則。';
  }
  return msg;
}

/**
 * Fetch user's profile goals (public.profiles) and nutrition logs (public.gym_nutrition_logs).
 */
export async function fetchSupabaseNutritionAndProfile(
  client: SupabaseClient,
  userId: string
): Promise<RemoteHydrationResult> {
  const fetchProfileRow = async (): Promise<{
    data: Record<string, any> | null;
    error: any;
    pkCol: 'user_id' | 'id';
  }> => {
    const byUserId = await client.from('profiles').select('*').eq('user_id', userId).maybeSingle();
    if (!byUserId.error) {
      return { data: (byUserId.data || null) as Record<string, any> | null, error: null, pkCol: 'user_id' };
    }
    // Fallback for projects whose public.profiles PK is `id` instead of `user_id`
    if (byUserId.error.code === '42703' || String(byUserId.error.message || '').includes('user_id')) {
      const byId = await client.from('profiles').select('*').eq('id', userId).maybeSingle();
      return { data: (byId.data || null) as Record<string, any> | null, error: byId.error, pkCol: 'id' };
    }
    return { data: null, error: byUserId.error, pkCol: 'user_id' };
  };

  const [profileRes, logsRes] = await Promise.all([
    fetchProfileRow(),
    client
      .from('gym_nutrition_logs')
      .select('*')
      .eq('user_id', userId)
      .order('logged_at', { ascending: false })
      .limit(5000),
  ]);

  if (profileRes.error && profileRes.error.code !== 'PGRST116') {
    throw new Error(formatSupabaseError(profileRes.error));
  }
  if (logsRes.error) {
    throw new Error(formatSupabaseError(logsRes.error));
  }

  const profileRow = profileRes.data;
  const profileColumns = detectProfileColumns(profileRow, profileRes.pkCol);

  let profilePatch: ProfileGoalsPatch | null = null;
  if (profileRow) {
    const cal = Number(profileRow[profileColumns.caloriesCol]);
    const pro = Number(profileRow[profileColumns.proteinCol]);
    const carbs = profileColumns.carbsCol ? Number(profileRow[profileColumns.carbsCol]) : NaN;
    const fats = profileColumns.fatsCol ? Number(profileRow[profileColumns.fatsCol]) : NaN;

    const patch: ProfileGoalsPatch = {};
    if (Number.isFinite(cal) && cal > 0) patch.goalCalories = Math.round(cal);
    if (Number.isFinite(pro) && pro > 0) patch.goalProtein = Math.round(pro);
    if (Number.isFinite(carbs) && carbs >= 0) patch.goalCarbs = Math.round(carbs);
    if (Number.isFinite(fats) && fats >= 0) patch.goalFats = Math.round(fats);

    if (Object.keys(patch).length > 0) {
      profilePatch = patch;
    }
  }

  const foodLogs = ((logsRes.data || []) as Record<string, any>[]).map(mapRowToFoodLog);

  return { foodLogs, profilePatch, profileColumns };
}

/**
 * Persist daily calorie & protein goals to public.profiles without disturbing other shared columns.
 */
export async function syncProfileGoalsToSupabase(
  client: SupabaseClient,
  userId: string,
  profile: UserProfile,
  detectedCols?: DetectedProfileColumns
): Promise<void> {
  const cols: DetectedProfileColumns = detectedCols || {
    pkCol: 'user_id',
    caloriesCol: 'daily_calorie_goal',
    proteinCol: 'daily_protein_goal',
    carbsCol: 'daily_carbs_goal',
    fatsCol: 'daily_fats_goal',
    rowExists: false,
  };

  const payload: Record<string, any> = {
    [cols.caloriesCol]: Math.round(Number(profile.goalCalories) || 0),
    [cols.proteinCol]: Math.round(Number(profile.goalProtein) || 0),
    updated_at: new Date().toISOString(),
  };
  if (cols.carbsCol) payload[cols.carbsCol] = Math.round(Number(profile.goalCarbs) || 0);
  if (cols.fatsCol) payload[cols.fatsCol] = Math.round(Number(profile.goalFats) || 0);

  if (cols.rowExists) {
    const { error } = await client.from('profiles').update(payload).eq(cols.pkCol, userId);
    if (error) throw new Error(formatSupabaseError(error));
  } else {
    const { error } = await client
      .from('profiles')
      .upsert({ [cols.pkCol]: userId, ...payload }, { onConflict: cols.pkCol });
    if (error) throw new Error(formatSupabaseError(error));
  }
}

/**
 * Upsert food logs in chunks of 100 into public.gym_nutrition_logs.
 */
export async function upsertFoodLogsToSupabase(
  client: SupabaseClient,
  userId: string,
  logs: FoodLogEntry[]
): Promise<number> {
  if (logs.length === 0) return 0;
  const rows = logs.map((l, idx) => mapFoodLogToRow(l, userId, idx));
  const CHUNK_SIZE = 100;
  for (let i = 0; i < rows.length; i += CHUNK_SIZE) {
    const chunk = rows.slice(i, i + CHUNK_SIZE);
    const { error } = await client
      .from('gym_nutrition_logs')
      .upsert(chunk, { onConflict: 'user_id,client_log_id' });
    if (error) throw new Error(formatSupabaseError(error));
  }
  return rows.length;
}

/**
 * Delete specific removed food logs by client_log_id.
 */
export async function deleteFoodLogsFromSupabase(
  client: SupabaseClient,
  userId: string,
  clientLogIds: string[]
): Promise<void> {
  if (clientLogIds.length === 0) return;
  const CHUNK_SIZE = 100;
  for (let i = 0; i < clientLogIds.length; i += CHUNK_SIZE) {
    const chunk = clientLogIds.slice(i, i + CHUNK_SIZE);
    const { error } = await client
      .from('gym_nutrition_logs')
      .delete()
      .eq('user_id', userId)
      .in('client_log_id', chunk);
    if (error) throw new Error(formatSupabaseError(error));
  }
}
