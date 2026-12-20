import React, { useState, useEffect, useRef } from 'react';
import { 
  LayoutDashboard, 
  Utensils, 
  Dumbbell, 
  User, 
  TrendingUp,
  Settings,
  Save,
  Check,
  Download,
  Database,
  X,
  FileJson,
  AlertTriangle,
  FileUp,
  Loader2,
  RefreshCw,
  Plus,
  Link as LinkIcon,
  ShieldCheck,
  UploadCloud,
  Cloud,
  FileText
} from 'lucide-react';
import { Dashboard } from './components/Dashboard';
import { NutritionTracker } from './components/NutritionTracker';
import { WorkoutTracker } from './components/WorkoutTracker';
import { ProfileSettings } from './components/ProfileSettings';
import {
  OnboardingModal,
  OnboardingResult,
  hasCompletedOnboarding,
  markOnboardingDone,
} from './components/OnboardingModal';
import { UserProfile, FoodLogEntry, WorkoutSession, MacroPreset, FoodItem, WorkoutTemplate, WeightEntry, DailyGoal, SleepEntry, CustomExercise, AppSettings, DailyHealthActivity, withoutClientApiKey, mergeGymPrefs } from './types';

import { storage } from './services/storage';
import {
  initNativeIos,
  hapticSelection,
  hapticSuccess,
  isNativeIos,
  syncNativeAppleHealth,
  shareOrDownloadJsonFile,
} from './services/nativeIos';
import {
  CloudConfig,
  CloudMeta,
  readCloudConfig,
  saveCloudConfig,
  fetchCloudMeta,
  pushCloudBackup,
  pullCloudBackup,
  fetchCloudAppleHealth,
  initCloudAppleHealthInbox,
  saveLastHealthSha,
} from './services/cloudBackup';
import {
  normalizeAppleHealthInbox,
  mergeWeightEntries,
  mergeSleepEntries,
  mergeHealthActivity,
} from './services/appleHealth';

const APP_VERSION = '1.7.0';

const STORAGE_KEYS = {
  PROFILE: 'fitness_profile',
  FOOD_LOGS: 'fitness_food_logs',
  FAVORITE_FOODS: 'fitness_favorites',
  WORKOUTS: 'fitness_workouts',
  WORKOUT_TEMPLATES: 'fitness_workout_templates',
  MACRO_PRESETS: 'fitness_macro_presets',
  WEIGHT_ENTRIES: 'fitness_weight_entries',
  SLEEP_ENTRIES: 'fitness_sleep_entries',
  DAILY_GOALS: 'fitness_daily_goals',
  CUSTOM_EXERCISES: 'fitness_custom_exercises',
  APP_SETTINGS: 'fitness_app_settings',
  HEALTH_ACTIVITY: 'fitness_health_activity'
};

const getDB = async (): Promise<IDBDatabase | null> => {
  return new Promise((resolve) => {
    try {
      const request = indexedDB.open('fitness_system', 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains('handles')) {
          db.createObjectStore('handles');
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => {
        console.error("IndexedDB error:", request.error);
        resolve(null);
      };
    } catch (err) {
      console.error("IndexedDB not supported or blocked:", err);
      resolve(null);
    }
  });
};

const saveHandle = async (handle: FileSystemFileHandle) => {
  const db = await getDB();
  if (!db) return;
  try {
    const tx = db.transaction('handles', 'readwrite');
    tx.objectStore('handles').put(handle, 'sync_file');
  } catch (err) {
    console.error("Failed to save handle:", err);
  }
};

const getStoredHandle = async (): Promise<FileSystemFileHandle | null> => {
  const db = await getDB();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction('handles', 'readonly');
      const request = tx.objectStore('handles').get('sync_file');
      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => resolve(null);
    } catch (err) {
      resolve(null);
    }
  });
};

const stripFoodImage = <T extends { imageUrl?: string }>(item: T): T => {
  if (!('imageUrl' in item) || item.imageUrl === undefined) return item;
  const copy = { ...item };
  delete copy.imageUrl;
  return copy;
};

const ensureFoodLogIds = (logs: FoodLogEntry[]): FoodLogEntry[] =>
  (logs || []).map((log, idx) => {
    const clean = stripFoodImage(log);
    const existing = (clean as FoodLogEntry & { logInstanceId?: string }).logInstanceId;
    if (existing) return clean;
    return {
      ...clean,
      logInstanceId: `${clean.id || 'food'}_${clean.timestamp || idx}_${idx}`,
    } as FoodLogEntry;
  });

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'dashboard' | 'nutrition' | 'workouts' | 'profile'>('dashboard');
  const [pendingTemplateEdit, setPendingTemplateEdit] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState(() => {
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  });
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [lastSaved, setLastSaved] = useState<Date | null>(new Date());
  const [pendingImportData, setPendingImportData] = useState<any | null>(null);
  const syncFileHandleRef = useRef<FileSystemFileHandle | null>(null);
  const [isLinked, setIsLinked] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [needsPermission, setNeedsPermission] = useState(false);
  
  const masterImportRef = useRef<HTMLInputElement>(null);

  const [isDataLoaded, setIsDataLoaded] = useState(false);

  const [profile, setProfile] = useState<UserProfile>({
    age: 25, weight: 70, currentBodyFat: 15, height: 175, gender: 'male', activityLevel: 1.2,
    goalCalories: 2500, goalProtein: 150, goalCarbs: 300, goalFats: 70, targetWeight: 68, targetBodyFat: 12
  });

  const [macroPresets, setMacroPresets] = useState<MacroPreset[]>([]);
  const [foodLogs, setFoodLogs] = useState<FoodLogEntry[]>([]);
  const [favorites, setFavorites] = useState<FoodItem[]>([]);
  const [workouts, setWorkouts] = useState<WorkoutSession[]>([]);
  const [workoutTemplates, setWorkoutTemplates] = useState<WorkoutTemplate[]>([]);
  const [weightEntries, setWeightEntries] = useState<WeightEntry[]>([]);
  const [sleepEntries, setSleepEntries] = useState<SleepEntry[]>([]);
  const [dailyGoals, setDailyGoals] = useState<Record<string, DailyGoal>>({});
  const [customExercises, setCustomExercises] = useState<CustomExercise[]>([]);
  const [healthActivity, setHealthActivity] = useState<Record<string, DailyHealthActivity>>({});
  const [appSettings, setAppSettings] = useState<AppSettings>({ preferredAiProvider: 'gemini' });

  const [isAutoSaving, setIsAutoSaving] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);

  // GitHub Private Repo Cloud Backup & Sync
  const [cloudConfig, setCloudConfig] = useState<CloudConfig>(() => readCloudConfig());
  const [cloudMeta, setCloudMeta] = useState<CloudMeta | null>(null);
  const [cloudSyncState, setCloudSyncState] = useState<'idle' | 'checking' | 'pushing' | 'pulling' | 'synced' | 'error'>('idle');
  const [cloudMessage, setCloudMessage] = useState<string | null>(null);
  const [cloudUpdateAvailable, setCloudUpdateAvailable] = useState<CloudMeta | null>(null);
  const [appleHealthSyncState, setAppleHealthSyncState] = useState<'idle' | 'syncing' | 'synced' | 'error'>('idle');
  const [appleHealthMessage, setAppleHealthMessage] = useState<string | null>(null);

  const cloudHydratedRef = useRef(false);
  const suppressNextCloudPushRef = useRef(false);
  const dirtySinceCloudSyncRef = useRef(false);
  const cloudBusyRef = useRef(false);
  const lastMetaCheckAtRef = useRef(0);

  // Initialize native iOS status bar, keyboard accessory bar, and safe-area hook (no-op on web)
  useEffect(() => {
    initNativeIos();
  }, []);

  // Initial Data Load
  useEffect(() => {
    const loadAllData = async () => {
      const savedProfile = await storage.get(STORAGE_KEYS.PROFILE, profile);
      const savedPresets = await storage.get(STORAGE_KEYS.MACRO_PRESETS, []);
      const savedFoodLogs = await storage.get(STORAGE_KEYS.FOOD_LOGS, []);
      const savedFavorites = await storage.get(STORAGE_KEYS.FAVORITE_FOODS, []);
      const savedWorkouts = await storage.get(STORAGE_KEYS.WORKOUTS, []);
      const savedTemplates = await storage.get(STORAGE_KEYS.WORKOUT_TEMPLATES, []);
      const savedWeight = await storage.get(STORAGE_KEYS.WEIGHT_ENTRIES, []);
      const savedSleep = await storage.get(STORAGE_KEYS.SLEEP_ENTRIES, []);
      const savedGoals = await storage.get(STORAGE_KEYS.DAILY_GOALS, {});
      const savedCustomEx = await storage.get(STORAGE_KEYS.CUSTOM_EXERCISES, []);
      const savedHealthActivity = await storage.get(STORAGE_KEYS.HEALTH_ACTIVITY, {});
      const savedSettings = await storage.get(STORAGE_KEYS.APP_SETTINGS, { preferredAiProvider: 'gemini' as const });

      setProfile(savedProfile);
      setMacroPresets(savedPresets);
      setFoodLogs(ensureFoodLogIds(savedFoodLogs));
      setFavorites((savedFavorites || []).map(stripFoodImage));
      setWorkouts(savedWorkouts);
      setWorkoutTemplates(savedTemplates);
      setWeightEntries(savedWeight);
      setSleepEntries(savedSleep);
      setDailyGoals(savedGoals);
      setCustomExercises(savedCustomEx);
      setHealthActivity(savedHealthActivity || {});
      setAppSettings(withoutClientApiKey(savedSettings));
      
      setIsDataLoaded(true);
      setHasUnsavedChanges(false);

      const isFreshEmpty =
        (!savedFoodLogs || savedFoodLogs.length === 0) &&
        (!savedWorkouts || savedWorkouts.length === 0) &&
        (!savedWeight || savedWeight.length === 0);
      if (isFreshEmpty && !hasCompletedOnboarding()) {
        setShowOnboarding(true);
      } else if (!isFreshEmpty) {
        markOnboardingDone();
      }
    };

    loadAllData();
  }, []);

  useEffect(() => {
    const checkSync = async () => {
      const handle = await getStoredHandle();
      if (handle) {
        syncFileHandleRef.current = handle;
        setIsLinked(true);
        setNeedsPermission(true);
      }
    };
    checkSync();
  }, []);

  useEffect(() => {
    if (!isDataLoaded) return;
    setHasUnsavedChanges(true);
    
    // Auto-save to storage with debounce
    const timer = setTimeout(async () => {
      await storage.set(STORAGE_KEYS.PROFILE, profile);
      await storage.set(STORAGE_KEYS.MACRO_PRESETS, macroPresets);
      await storage.set(STORAGE_KEYS.FOOD_LOGS, foodLogs);
      await storage.set(STORAGE_KEYS.FAVORITE_FOODS, favorites);
      await storage.set(STORAGE_KEYS.WORKOUTS, workouts);
      await storage.set(STORAGE_KEYS.WORKOUT_TEMPLATES, workoutTemplates);
      await storage.set(STORAGE_KEYS.WEIGHT_ENTRIES, weightEntries);
      await storage.set(STORAGE_KEYS.SLEEP_ENTRIES, sleepEntries);
      await storage.set(STORAGE_KEYS.DAILY_GOALS, dailyGoals);
      await storage.set(STORAGE_KEYS.CUSTOM_EXERCISES, customExercises);
      await storage.set(STORAGE_KEYS.HEALTH_ACTIVITY, healthActivity);
      await storage.set(STORAGE_KEYS.APP_SETTINGS, withoutClientApiKey(appSettings));
      
      setLastSaved(new Date());
      setHasUnsavedChanges(false);
      setIsAutoSaving(false);
    }, 1000);

    setIsAutoSaving(true);
    return () => clearTimeout(timer);
  }, [isDataLoaded, profile, macroPresets, foodLogs, favorites, workouts, workoutTemplates, weightEntries, sleepEntries, dailyGoals, customExercises, healthActivity, appSettings]);

  useEffect(() => {
    setHasUnsavedChanges(false);
  }, []);

  const handleGrantPermission = async () => {
    const handle = syncFileHandleRef.current;
    if (!handle) return;
    try {
      const mode = 'readwrite';
      if ((await (handle as any).queryPermission({ mode })) === 'granted') {
        loadFromHandle(handle);
      } else if ((await (handle as any).requestPermission({ mode })) === 'granted') {
        loadFromHandle(handle);
      }
    } catch (err) {
      console.error("Permission denied", err);
    }
  };

  const loadFromHandle = async (handle: FileSystemFileHandle) => {
    setIsSyncing(true);
    try {
      const file = await handle.getFile();
      const content = await file.text();
      const data = JSON.parse(content);
      applyDataToState(data);
      setNeedsPermission(false);
      setLastSaved(new Date(file.lastModified));
      setHasUnsavedChanges(false);
    } catch (err) {
      console.error("Load failed", err);
    } finally {
      setIsSyncing(false);
    }
  };

  const applyDataToState = (data: any) => {
    if (data.profile) setProfile(data.profile);
    setMacroPresets(data.macroPresets || data.presets || []);
    setFoodLogs(ensureFoodLogIds(data.foodLogs || []));
    setFavorites((data.favorites || []).map(stripFoodImage));
    setWorkouts(data.workouts || []);
    setWorkoutTemplates(data.workoutTemplates || []);
    setWeightEntries(data.weightEntries || []);
    setSleepEntries(data.sleepEntries || []);
    setDailyGoals(data.dailyGoals || {});
    // v1.7+ optional fields — missing on old backups is fine
    if (Array.isArray(data.customExercises)) setCustomExercises(data.customExercises);
    if (data.healthActivity && typeof data.healthActivity === 'object') {
      setHealthActivity(data.healthActivity);
    }
    if (data.appSettings && typeof data.appSettings === 'object') {
      setAppSettings(prev => withoutClientApiKey({ ...prev, ...data.appSettings }));
    }
  };

  const buildExportPayload = () => ({
    profile,
    macroPresets,
    foodLogs: foodLogs.map(stripFoodImage),
    favorites: favorites.map(stripFoodImage),
    workouts,
    workoutTemplates,
    weightEntries,
    sleepEntries,
    dailyGoals,
    customExercises,
    healthActivity,
    appSettings: withoutClientApiKey(appSettings),
    exportTimestamp: new Date().toISOString(),
    version: APP_VERSION
  });

  const updateCloudConfig = (patch: Partial<CloudConfig>) => {
    const next = saveCloudConfig(patch);
    setCloudConfig(next);
    return next;
  };

  const handleCloudPull = async (mode: 'replace' | 'merge' = 'replace', silent = false) => {
    const cfg = readCloudConfig();
    if (!cfg.token.trim()) {
      setCloudSyncState('error');
      setCloudMessage('請先輸入 GitHub Personal Access Token。');
      return;
    }
    if (cloudBusyRef.current) return;
    cloudBusyRef.current = true;
    setCloudSyncState('pulling');
    if (!silent) setCloudMessage('正從 GitHub 雲端同步…');
    try {
      const { data, meta } = await pullCloudBackup(cfg);
      suppressNextCloudPushRef.current = true;
      if (mode === 'replace') {
        applyDataToState(data);
      } else {
        if (data.profile) setProfile(data.profile);
        const mergeById = <T extends { id: string }>(cur: T[], inc: T[]): T[] => {
          const ids = new Set(cur.map(i => i.id));
          return [...cur, ...inc.filter(i => !ids.has(i.id))];
        };
        setMacroPresets(prev => mergeById(prev, data.macroPresets || data.presets || []));
        setFoodLogs(prev => {
          const incoming = ensureFoodLogIds(data.foodLogs || []);
          const keyOf = (l: FoodLogEntry) =>
            (l as FoodLogEntry & { logInstanceId?: string }).logInstanceId ||
            `${l.id}_${l.timestamp}_${l.mealType}_${l.loggedAmount}`;
          const existingKeys = new Set(prev.map(keyOf));
          return [...prev, ...incoming.filter(l => !existingKeys.has(keyOf(l)))];
        });
        setFavorites(prev => mergeById(prev.map(stripFoodImage), (data.favorites || []).map(stripFoodImage)));
        setWorkouts(prev => mergeById(prev, data.workouts || []));
        setWorkoutTemplates(prev => mergeById(prev, data.workoutTemplates || []));
        setWeightEntries(prev => mergeById<WeightEntry>(prev, data.weightEntries || []).sort((a, b) => a.timestamp - b.timestamp));
        setSleepEntries(prev => mergeById<SleepEntry>(prev, data.sleepEntries || []).sort((a, b) => a.timestamp - b.timestamp));
        setDailyGoals(prev => ({ ...prev, ...(data.dailyGoals || {}) }));
        if (Array.isArray(data.customExercises)) setCustomExercises(prev => mergeById(prev, data.customExercises));
        if (data.healthActivity && typeof data.healthActivity === 'object') {
          setHealthActivity(prev => mergeHealthActivity(prev, data.healthActivity));
        }
        if (data.appSettings) {
          setAppSettings(prev =>
            withoutClientApiKey({
              ...prev,
              ...data.appSettings,
              gymPrefs: mergeGymPrefs(prev?.gymPrefs, data.appSettings?.gymPrefs),
            })
          );
        }
      }
      dirtySinceCloudSyncRef.current = false;
      const updatedCfg = readCloudConfig();
      setCloudConfig(updatedCfg);
      if (meta) setCloudMeta(meta);
      setCloudUpdateAvailable(null);
      setCloudSyncState('synced');
      const timeStr = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
      setCloudMessage(`已從雲端同步最新紀錄（${timeStr}）`);
    } catch (err: any) {
      setCloudSyncState('error');
      setCloudMessage(String(err?.message || '雲端同步失敗'));
    } finally {
      cloudBusyRef.current = false;
    }
  };

  const handleCloudPush = async (silent = false) => {
    const cfg = readCloudConfig();
    if (!cfg.token.trim()) {
      if (!silent) {
        setCloudSyncState('error');
        setCloudMessage('請先輸入 GitHub Personal Access Token。');
      }
      return;
    }
    if (cloudBusyRef.current) return;

    const localCount = foodLogs.length + workouts.length + weightEntries.length + workoutTemplates.length;
    const remoteCount = (cloudMeta?.counts.foodLogs || 0) + (cloudMeta?.counts.workouts || 0);
    if (localCount === 0 && remoteCount > 0) {
      if (silent) return;
      const ok = window.confirm(
        `呢部機目前未有紀錄，但雲端有 ${cloudMeta?.counts.foodLogs || 0} 筆餐飲同 ${cloudMeta?.counts.workouts || 0} 次訓練。\n確定要用空白資料覆蓋雲端嗎？（想還原請取消並撳「從雲端同步」）`
      );
      if (!ok) return;
    }

    cloudBusyRef.current = true;
    setCloudSyncState('pushing');
    if (!silent) setCloudMessage('正備份上 GitHub 雲端…');
    try {
      const payload = buildExportPayload();
      const meta = await pushCloudBackup(payload, cfg);
      dirtySinceCloudSyncRef.current = false;
      setCloudMeta(meta);
      setCloudConfig(readCloudConfig());
      setCloudUpdateAvailable(null);
      setCloudSyncState('synced');
      const timeStr = new Date(meta.exportTimestamp).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
      setCloudMessage(`已備份上雲端（${timeStr} · ${Math.round(meta.sizeBytes / 1024)} KB）`);
    } catch (err: any) {
      setCloudSyncState('error');
      setCloudMessage(String(err?.message || '雲端備份失敗'));
    } finally {
      cloudBusyRef.current = false;
    }
  };

  const applyAppleHealthBundle = (payload: any, sha?: string, manual = false) => {
    const bundle = normalizeAppleHealthInbox(payload);
    const totalItems =
      bundle.summaryCount.weights +
      bundle.summaryCount.bodyFats +
      bundle.summaryCount.sleeps +
      bundle.summaryCount.activityDays;

    if (sha) saveLastHealthSha(sha);

    if (totalItems === 0) {
      if (manual) {
        setAppleHealthSyncState('synced');
        setAppleHealthMessage(
          '雲端 apple-health.json 收件匣已就緒（暫時未有新數據，請喺 iPhone 執行一次 Apple Health 捷徑）。'
        );
      }
      return false;
    }

    if (bundle.weightEntries.length > 0) {
      setWeightEntries((prev) => {
        const merged = mergeWeightEntries(prev, bundle.weightEntries);
        const latest = merged[merged.length - 1];
        if (latest) {
          setProfile((p) => ({
            ...p,
            weight: latest.weight,
            ...(latest.bodyFat != null ? { currentBodyFat: latest.bodyFat } : {}),
          }));
        }
        return merged;
      });
    }
    if (bundle.sleepEntries.length > 0) {
      setSleepEntries((prev) => mergeSleepEntries(prev, bundle.sleepEntries));
    }
    if (Object.keys(bundle.healthActivity).length > 0) {
      setHealthActivity((prev) => mergeHealthActivity(prev, bundle.healthActivity));
    }

    const parts: string[] = [];
    if (bundle.summaryCount.weights > 0) parts.push(`體重 ${bundle.summaryCount.weights} 日`);
    if (bundle.summaryCount.bodyFats > 0) parts.push(`體脂 ${bundle.summaryCount.bodyFats} 日`);
    if (bundle.summaryCount.sleeps > 0) parts.push(`睡眠 ${bundle.summaryCount.sleeps} 日`);
    if (bundle.summaryCount.activityDays > 0)
      parts.push(`步數/消耗 ${bundle.summaryCount.activityDays} 日`);

    const timeStr = new Date().toLocaleTimeString('en-GB', {
      hour: '2-digit',
      minute: '2-digit',
    });
    setAppleHealthSyncState('synced');
    setAppleHealthMessage(`已同步 Apple Health（${parts.join(' · ')} · ${timeStr}）`);
    return true;
  };

  const handleSyncAppleHealth = async (manual = false) => {
    // Native iOS App: read directly from Apple Health (HealthKit) with zero Shortcut or GitHub Token
    if (isNativeIos()) {
      if (manual) {
        setAppleHealthSyncState('syncing');
        setAppleHealthMessage('正從 Apple Health 讀取最近 14 日健康紀錄…');
      }
      try {
        const nativePayload = await syncNativeAppleHealth(14);
        const applied = applyAppleHealthBundle(nativePayload, undefined, manual);
        if (applied && manual) {
          hapticSuccess();
        }
      } catch (err: any) {
        if (manual) {
          setAppleHealthSyncState('error');
          setAppleHealthMessage(String(err?.message || '讀取 Apple Health 失敗'));
        }
      }
      return;
    }

    const cfg = readCloudConfig();
    if (!cfg.token.trim()) {
      if (manual) {
        setAppleHealthSyncState('error');
        setAppleHealthMessage('請先喺上方「02 GitHub 私人雲端同步」貼入 GitHub Token。');
      }
      return;
    }
    if (manual) {
      setAppleHealthSyncState('syncing');
      setAppleHealthMessage('正檢查雲端 Apple Health 收件匣…');
    }
    try {
      if (manual) {
        await initCloudAppleHealthInbox(cfg);
      }
      const res = await fetchCloudAppleHealth(cfg, manual);
      if (!res.exists) {
        if (manual) {
          await initCloudAppleHealthInbox(cfg);
          setAppleHealthSyncState('synced');
          setAppleHealthMessage('已喺雲端建立 apple-health.json 收件匣，可開始用 iPhone 捷徑背景同步。');
        }
        return;
      }
      if (!res.unchanged && res.payload) {
        applyAppleHealthBundle(res.payload, res.sha, manual);
      } else if (manual && res.payload) {
        applyAppleHealthBundle(res.payload, res.sha, true);
      }
    } catch (err: any) {
      if (manual) {
        setAppleHealthSyncState('error');
        setAppleHealthMessage(String(err?.message || '同步 Apple Health 失敗'));
      }
    }
  };

  const checkCloudStatus = async (allowAutoPull = false) => {
    const cfg = readCloudConfig();
    if (!cfg.token.trim() || cloudBusyRef.current) return;
    lastMetaCheckAtRef.current = Date.now();
    try {
      const meta = await fetchCloudMeta(cfg);
      setCloudMeta(meta);
      if (meta) {
        const isNewerOnCloud = !cfg.lastSyncedTimestamp || meta.exportTimestamp > cfg.lastSyncedTimestamp;
        if (isNewerOnCloud) {
          if (allowAutoPull && cfg.autoSync && !dirtySinceCloudSyncRef.current) {
            await handleCloudPull('replace', true);
          } else {
            setCloudUpdateAvailable(meta);
          }
        } else {
          setCloudUpdateAvailable(null);
        }
      }
      // Also silently check if iPhone Shortcuts pushed fresh Apple Health metrics to apple-health.json
      await handleSyncAppleHealth(false);
    } catch (err: any) {
      setCloudSyncState('error');
      setCloudMessage(String(err?.message || '檢查雲端狀態失敗'));
    }
  };

  // Check cloud status on startup and when returning to app tab
  useEffect(() => {
    if (!isDataLoaded) return;
    if (cloudConfig.token.trim()) {
      checkCloudStatus(true);
    }
    const onVisibility = () => {
      if (document.visibilityState === 'visible' && Date.now() - lastMetaCheckAtRef.current > 15000) {
        checkCloudStatus(true);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [isDataLoaded, cloudConfig.token, cloudConfig.repo]);

  // Debounced auto-push to cloud when autoSync is enabled
  useEffect(() => {
    if (!isDataLoaded) return;
    if (!cloudHydratedRef.current) {
      cloudHydratedRef.current = true;
      return;
    }
    if (suppressNextCloudPushRef.current) {
      suppressNextCloudPushRef.current = false;
      return;
    }
    dirtySinceCloudSyncRef.current = true;
    if (!cloudConfig.autoSync || !cloudConfig.token.trim()) return;

    const timer = setTimeout(() => {
      handleCloudPush(true);
    }, 3500);
    return () => clearTimeout(timer);
  }, [isDataLoaded, profile, macroPresets, foodLogs, favorites, workouts, workoutTemplates, weightEntries, sleepEntries, dailyGoals, customExercises, healthActivity, appSettings]);

  const saveToBrowser = async () => {
    const data = buildExportPayload();

    await storage.set(STORAGE_KEYS.PROFILE, profile);
    await storage.set(STORAGE_KEYS.MACRO_PRESETS, macroPresets);
    await storage.set(STORAGE_KEYS.FOOD_LOGS, foodLogs);
    await storage.set(STORAGE_KEYS.FAVORITE_FOODS, favorites);
    await storage.set(STORAGE_KEYS.WORKOUTS, workouts);
    await storage.set(STORAGE_KEYS.WORKOUT_TEMPLATES, workoutTemplates);
    await storage.set(STORAGE_KEYS.WEIGHT_ENTRIES, weightEntries);
    await storage.set(STORAGE_KEYS.SLEEP_ENTRIES, sleepEntries);
    await storage.set(STORAGE_KEYS.DAILY_GOALS, dailyGoals);
    await storage.set(STORAGE_KEYS.CUSTOM_EXERCISES, customExercises);
    await storage.set(STORAGE_KEYS.HEALTH_ACTIVITY, healthActivity);
    await storage.set(STORAGE_KEYS.APP_SETTINGS, withoutClientApiKey(appSettings));
    
    if (syncFileHandleRef.current && !needsPermission) {
      setIsSyncing(true);
      try {
        const writable = await (syncFileHandleRef.current as any).createWritable();
        await writable.write(JSON.stringify(data, null, 2));
        await writable.close();
      } catch (err) {
        console.error("Auto-sync failed", err);
        setNeedsPermission(true);
      } finally {
        setIsSyncing(false);
      }
    }

    setLastSaved(new Date());
    setHasUnsavedChanges(false);
    setShowSaveModal(false);
  };

  const linkLocalFile = async () => {
    if (!('showOpenFilePicker' in window)) {
      alert("Local file syncing is not supported in this browser. Please use the Manual Download/Upload buttons in Profile Settings.");
      return;
    }
    try {
      const [handle] = await (window as any).showOpenFilePicker({
        types: [{ description: 'Fitness Backup', accept: { 'application/json': ['.json'] } }],
        multiple: false
      });
      await saveHandle(handle);
      syncFileHandleRef.current = handle;
      setIsLinked(true);
      loadFromHandle(handle);
    } catch (err: any) {
      if (err.name !== 'AbortError') {
        console.error("File selection failed:", err);
      }
    }
  };

  const saveToFile = async () => {
    const data = buildExportPayload();
    const filename = `fitness_backup_${new Date().toLocaleDateString('sv-SE')}.json`;
    await shareOrDownloadJsonFile(filename, JSON.stringify(data, null, 2));
    setLastSaved(new Date());
    setHasUnsavedChanges(false);
    setShowSaveModal(false);
  };

  const handleImportAll = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const data = JSON.parse(event.target?.result as string);
        setPendingImportData(data);
      } catch (err) {
        alert("Import Failed");
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const executeImport = (mode: 'merge' | 'replace') => {
    if (!pendingImportData) return;
    const data = pendingImportData;

    if (mode === 'replace') {
      applyDataToState(data);
    } else {
      if (data.profile) setProfile(data.profile); 
      
      function mergeArrays<T extends { id: string }>(current: T[], incoming: T[]): T[] {
        const currentIds = new Set(current.map(i => i.id));
        const filteredIncoming = incoming.filter(i => !currentIds.has(i.id));
        return [...current, ...filteredIncoming];
      }

      setMacroPresets(prev => mergeArrays(prev, data.macroPresets || data.presets || []));
      setFoodLogs(prev => {
        const incoming = ensureFoodLogIds(data.foodLogs || []);
        const keyOf = (l: FoodLogEntry) =>
          (l as FoodLogEntry & { logInstanceId?: string }).logInstanceId ||
          `${l.id}_${l.timestamp}_${l.mealType}_${l.loggedAmount}`;
        const existingKeys = new Set(prev.map(keyOf));
        return [...prev, ...incoming.filter(l => !existingKeys.has(keyOf(l)))];
      });
      setFavorites(prev => mergeArrays(prev.map(stripFoodImage), (data.favorites || []).map(stripFoodImage)));
      setWorkouts(prev => mergeArrays(prev, data.workouts || []));
      setWorkoutTemplates(prev => mergeArrays(prev, data.workoutTemplates || []));
      setWeightEntries(prev => mergeArrays<WeightEntry>(prev, data.weightEntries || []).sort((a, b) => a.timestamp - b.timestamp));
      setSleepEntries(prev => mergeArrays<SleepEntry>(prev, data.sleepEntries || []).sort((a, b) => a.timestamp - b.timestamp));
      setDailyGoals(prev => ({ ...prev, ...(data.dailyGoals || {}) }));
      setCustomExercises(prev => mergeArrays(prev, data.customExercises || []));
      if (data.healthActivity && typeof data.healthActivity === 'object') {
        setHealthActivity(prev => mergeHealthActivity(prev, data.healthActivity));
      }
      if (data.appSettings) {
        setAppSettings(prev =>
          withoutClientApiKey({
            ...prev,
            ...data.appSettings,
            gymPrefs: mergeGymPrefs(prev?.gymPrefs, data.appSettings?.gymPrefs),
          })
        );
      }
    }
    setHasUnsavedChanges(true);
    setPendingImportData(null);
  };

  const commonProps = {
    profile, foodLogs, workouts, weightEntries, setWeightEntries, sleepEntries, setSleepEntries,
    presets: macroPresets, setProfile, dailyGoals, setDailyGoals,
    selectedDate, setSelectedDate, healthActivity, setHealthActivity
  };

  const renderContent = () => {
    switch (activeTab) {
      case 'dashboard': return <Dashboard {...commonProps} setFoodLogs={setFoodLogs} favorites={favorites} goalCycle={appSettings?.goalCycle} includeAppleHealthBurnInNet={Boolean(appSettings?.includeAppleHealthBurnInNet)} onOpenSettings={() => setActiveTab('profile')} />;
      case 'nutrition': return <NutritionTracker foodLogs={foodLogs} setFoodLogs={setFoodLogs} profile={profile} dailyGoals={dailyGoals} workouts={workouts} goalCycle={appSettings?.goalCycle} favorites={favorites} setFavorites={setFavorites} selectedDate={selectedDate} setSelectedDate={setSelectedDate} />;
      case 'workouts': return <WorkoutTracker workouts={workouts} setWorkouts={setWorkouts} templates={workoutTemplates} setTemplates={setWorkoutTemplates} profile={profile} selectedDate={selectedDate} setSelectedDate={setSelectedDate} customExercises={customExercises} setCustomExercises={setCustomExercises} appSettings={appSettings} setAppSettings={setAppSettings} pendingTemplateEdit={pendingTemplateEdit} onPendingTemplateHandled={() => setPendingTemplateEdit(null)} onTemplateEditorClosed={() => setActiveTab('profile')} />;
      case 'profile': return <ProfileSettings {...commonProps} workoutTemplates={workoutTemplates} setPresets={setMacroPresets} setFoodLogs={setFoodLogs} setFavorites={setFavorites} setWorkouts={setWorkouts} setWorkoutTemplates={setWorkoutTemplates} onLinkFile={linkLocalFile} isLinked={isLinked} appSettings={appSettings} setAppSettings={setAppSettings} customExercises={customExercises} setCustomExercises={setCustomExercises} onEditTemplate={(id) => { setPendingTemplateEdit(id); setActiveTab('workouts'); }} cloudConfig={cloudConfig} onUpdateCloudConfig={updateCloudConfig} cloudMeta={cloudMeta} cloudSyncState={cloudSyncState} cloudMessage={cloudMessage} onCloudPush={() => handleCloudPush(false)} onCloudPull={(mode) => handleCloudPull(mode, false)} onCheckCloud={() => checkCloudStatus(false)} appleHealthSyncState={appleHealthSyncState} appleHealthMessage={appleHealthMessage} onSyncAppleHealth={() => handleSyncAppleHealth(true)} onOpenOnboarding={() => setShowOnboarding(true)} />;
      default: return <Dashboard {...commonProps} setFoodLogs={setFoodLogs} favorites={favorites} goalCycle={appSettings?.goalCycle} includeAppleHealthBurnInNet={Boolean(appSettings?.includeAppleHealthBurnInNet)} onOpenSettings={() => setActiveTab('profile')} />;
    }
  };

  if (!isDataLoaded) {
    return (
      <div className="min-h-[100dvh] bg-[#F5F5F1] flex items-center justify-center">
        <div className="flex items-center gap-2 font-mono text-xs text-[#57534E]">
          <Loader2 className="w-4 h-4 text-[#171717] animate-spin" />
          <span>LOADING LOGBOOK...</span>
        </div>
      </div>
    );
  }

  return (
    <div
      className="min-h-[100dvh] flex flex-col bg-[#F5F5F1] text-[#171717]"
      style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 60px)' }}
    >
      <input type="file" className="hidden" ref={masterImportRef} accept=".json,application/json" onChange={handleImportAll} />

      {/* Desktop Left Ledger Rail */}
      <aside className="hidden md:flex flex-col fixed left-0 top-0 bottom-0 w-52 bg-[#F5F5F1] border-r border-[#DCDAD2] z-50">
        <div className="px-5 h-12 flex items-center justify-between border-b border-[#171717]">
          <span className="font-bold text-sm tracking-tight text-[#171717]">FitTracker</span>
          <span className="font-mono text-[11px] text-[#78716C]">v1.7</span>
        </div>
        <nav className="flex-1 px-3 py-4 space-y-1">
          <NavItem index="01" isActive={activeTab === 'dashboard'} onClick={() => setActiveTab('dashboard')} label="總覽" />
          <NavItem index="02" isActive={activeTab === 'nutrition'} onClick={() => setActiveTab('nutrition')} label="飲食" />
          <NavItem index="03" isActive={activeTab === 'workouts'} onClick={() => setActiveTab('workouts')} label="訓練" />
          <NavItem index="04" isActive={activeTab === 'profile'} onClick={() => setActiveTab('profile')} label="設定" />
        </nav>
        <div className="px-5 py-3 border-t border-[#DCDAD2] font-mono text-[11px] text-[#78716C] truncate">
          {(profile.name || 'FITTRACKER').toUpperCase()} · LOGBOOK
        </div>
      </aside>

      {/* Desktop Slim Top Bar */}
      <header
        className="hidden md:block fixed top-0 left-0 right-0 md:left-52 z-40 bg-[#F5F5F1]/95 backdrop-blur-sm border-b border-[#DCDAD2]"
        style={{ paddingTop: 'env(safe-area-inset-top)' }}
      >
        <div className="flex items-center justify-between px-6 h-12 max-w-4xl mx-auto">
          <span className="font-mono text-xs text-[#57534E]">
            {selectedDate}
          </span>

          <div className="flex items-center gap-3 font-mono text-xs">
            {isAutoSaving ? (
              <span className="flex items-center gap-1.5 text-[#78716C]">
                <Loader2 className="w-3 h-3 animate-spin" />
                <span>儲存中</span>
              </span>
            ) : (
              <span className="flex items-center gap-1 text-[#2E5A36]">
                <Check className="w-3.5 h-3.5" />
                <span>已儲存</span>
              </span>
            )}
            <span className="text-[#DCDAD2]">|</span>
            <button
              type="button"
              onClick={() => masterImportRef.current?.click()}
              className="text-[#57534E] hover:text-[#171717] transition-colors"
            >
              載入 JSON
            </button>
            <button
              type="button"
              onClick={() => setShowSaveModal(true)}
              className="px-2.5 py-1 rounded bg-[#171717] text-[#F5F5F1] font-medium hover:bg-[#2E2E2B] active:scale-[0.98] transition-all"
            >
              備份
            </button>
          </div>
        </div>
      </header>

      {/* Content Area */}
      <main className="app-main flex-1 md:pl-52" style={{ paddingTop: 'calc(env(safe-area-inset-top) + 3.5rem)' }}>
        <div className="max-w-4xl mx-auto px-3.5 md:px-8 pb-6">
          {cloudUpdateAvailable && (
            <div className="mb-3 border border-[#171717] bg-[#ECEBE4] rounded px-3 py-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-medium text-[#171717]">
                <Cloud className="w-3.5 h-3.5 shrink-0" />
                <span>
                  雲端有新版本（{cloudUpdateAvailable.device} · {cloudUpdateAvailable.counts.foodLogs} 餐飲 · {cloudUpdateAvailable.counts.workouts} 訓練）
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleCloudPull('replace', false)}
                  disabled={cloudSyncState === 'pulling'}
                  className="px-2.5 py-1 rounded bg-[#171717] text-[#F5F5F1] text-xs font-medium active:scale-[0.98]"
                >
                  {cloudSyncState === 'pulling' ? '同步中...' : '立即同步'}
                </button>
                <button
                  type="button"
                  onClick={() => setCloudUpdateAvailable(null)}
                  className="p-1 text-[#57534E] hover:text-[#171717]"
                  aria-label="Dismiss"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
          {renderContent()}
        </div>
      </main>

      {/* Mobile Flush Bottom Hairline Bar (reclaims 60px+ of vertical screen space) */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-[#F5F5F1]/95 backdrop-blur-sm border-t border-[#171717]"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <div className="grid grid-cols-4 h-12">
          <MobileNavItem isActive={activeTab === 'dashboard'} onClick={() => setActiveTab('dashboard')} icon={<LayoutDashboard className="w-4 h-4" strokeWidth={1.8} />} label="總覽" />
          <MobileNavItem isActive={activeTab === 'nutrition'} onClick={() => setActiveTab('nutrition')} icon={<Utensils className="w-4 h-4" strokeWidth={1.8} />} label="飲食" />
          <MobileNavItem isActive={activeTab === 'workouts'} onClick={() => setActiveTab('workouts')} icon={<Dumbbell className="w-4 h-4" strokeWidth={1.8} />} label="訓練" />
          <MobileNavItem isActive={activeTab === 'profile'} onClick={() => setActiveTab('profile')} icon={<Settings className="w-4 h-4" strokeWidth={1.8} />} label="設定" />
        </div>
      </nav>

      {/* Modals */}
      {pendingImportData && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-[#171717]/50">
          <div className="bg-[#F5F5F1] border border-[#171717] rounded-md w-full max-w-sm p-5 space-y-4">
            <div className="pb-2 border-b border-[#171717] flex items-center justify-between">
              <h2 className="text-sm font-bold">匯入備份檔</h2>
              <button onClick={() => setPendingImportData(null)} className="text-[#57534E] hover:text-[#171717]"><X className="w-4 h-4" /></button>
            </div>
            <div className="space-y-2">
              <button onClick={() => executeImport('merge')} className="w-full flex items-center justify-between px-3.5 py-2.5 bg-[#ECEBE4] hover:bg-[#E2E0D8] border border-[#CFCBC0] rounded text-xs font-semibold transition-colors">
                <span>合併保留現有資料</span>
                <Check className="w-4 h-4" />
              </button>
              <button onClick={() => executeImport('replace')} className="w-full flex items-center justify-between px-3.5 py-2.5 bg-[#FDEBEC] hover:bg-[#F9D7D6] border border-[#E6B8B7] rounded text-xs font-semibold text-[#9F2F2D] transition-colors">
                <span>完全覆蓋現有資料</span>
              </button>
              <button onClick={() => setPendingImportData(null)} className="w-full py-2 text-[#57534E] font-medium text-xs">
                取消
              </button>
            </div>
          </div>
        </div>
      )}

      {showSaveModal && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-[#171717]/50">
          <div className="bg-[#F5F5F1] border border-[#171717] rounded-md w-full max-w-sm p-5 space-y-4">
            <div className="pb-2 border-b border-[#171717] flex justify-between items-center">
              <h2 className="text-sm font-bold">本機儲存與匯出</h2>
              <button onClick={() => setShowSaveModal(false)} className="text-[#57534E] hover:text-[#171717]"><X className="w-4 h-4" /></button>
            </div>
            <div className="space-y-2">
              <button onClick={saveToBrowser} className="w-full px-3.5 py-2.5 bg-[#ECEBE4] hover:bg-[#E2E0D8] border border-[#CFCBC0] rounded text-xs font-semibold flex items-center justify-between">
                <div className="text-left">
                  <p>寫入本機資料庫</p>
                  <p className="font-mono text-[11px] text-[#78716C] font-normal">IndexedDB 本機儲存</p>
                </div>
                <Database className="w-4 h-4 text-[#171717]" />
              </button>
              <button onClick={saveToFile} className="w-full px-3.5 py-2.5 bg-[#171717] text-[#F5F5F1] hover:bg-[#2E2E2B] rounded text-xs font-semibold flex items-center justify-between">
                <div className="text-left">
                  <p>下載 JSON 備份檔</p>
                  <p className="font-mono text-[11px] text-[#A8A29E] font-normal">匯出完整紀錄檔案</p>
                </div>
                <Download className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      <OnboardingModal
        isOpen={showOnboarding}
        initialProfile={profile}
        initialGymBranchId={appSettings?.gymPrefs?.activeGymId}
        hasExistingWeightLogs={weightEntries.length > 0}
        appleHealthSyncState={appleHealthSyncState}
        appleHealthMessage={appleHealthMessage}
        onSyncAppleHealth={() => handleSyncAppleHealth(true)}
        onSkip={() => {
          markOnboardingDone();
          setShowOnboarding(false);
        }}
        onComplete={(res: OnboardingResult) => {
          setProfile((prev) => ({ ...prev, ...res.profilePatch }));
          setAppSettings((prev) => ({
            ...(prev || {}),
            gymPrefs: {
              ...(prev?.gymPrefs || {}),
              activeGymId: res.gymBranchId,
            },
          }));
          if (res.logInitialWeight && res.logInitialWeight > 20) {
            setWeightEntries((prev) => [
              ...prev,
              {
                id: `init_w_${Date.now()}`,
                timestamp: Date.now(),
                weight: res.logInitialWeight!,
              },
            ]);
          }
          markOnboardingDone();
          setShowOnboarding(false);
        }}
      />
    </div>
  );
};

const NavItem: React.FC<{ index: string; isActive: boolean; onClick: () => void; label: string }> = ({ index, isActive, onClick, label }) => (
  <button
    type="button"
    onClick={onClick}
    className={`w-full flex items-center justify-between px-3 py-2 rounded text-xs transition-colors ${
      isActive ? 'bg-[#171717] text-[#F5F5F1] font-semibold' : 'text-[#57534E] hover:bg-[#ECEBE4] hover:text-[#171717] font-medium'
    }`}
  >
    <span>{label}</span>
    <span className={`font-mono text-[11px] ${isActive ? 'text-[#A8A29E]' : 'text-[#78716C]'}`}>{index}</span>
  </button>
);

const MobileNavItem: React.FC<{ isActive: boolean; onClick: () => void; icon: React.ReactNode; label: string }> = ({ isActive, onClick, icon, label }) => (
  <button
    type="button"
    onClick={() => {
      if (!isActive) hapticSelection();
      onClick();
    }}
    className={`relative h-12 flex flex-col items-center justify-center gap-0.5 transition-colors ${
      isActive ? 'text-[#171717] font-bold' : 'text-[#78716C] font-medium'
    }`}
  >
    {isActive && <span className="absolute top-0 left-3 right-3 h-[2px] bg-[#171717]" />}
    {icon}
    <span className="text-[11px] leading-none">{label}</span>
  </button>
);

export default App;