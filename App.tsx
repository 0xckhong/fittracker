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
import { UserProfile, FoodLogEntry, WorkoutSession, MacroPreset, FoodItem, WorkoutTemplate, WeightEntry, DailyGoal, SleepEntry, CustomExercise, AppSettings, withoutClientApiKey } from './types';

import { storage } from './services/storage';
import {
  CloudConfig,
  CloudMeta,
  readCloudConfig,
  saveCloudConfig,
  fetchCloudMeta,
  pushCloudBackup,
  pullCloudBackup,
} from './services/cloudBackup';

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
  APP_SETTINGS: 'fitness_app_settings'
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
  const [appSettings, setAppSettings] = useState<AppSettings>({ preferredAiProvider: 'gemini' });

  const [isAutoSaving, setIsAutoSaving] = useState(false);

  // GitHub Private Repo Cloud Backup & Sync
  const [cloudConfig, setCloudConfig] = useState<CloudConfig>(() => readCloudConfig());
  const [cloudMeta, setCloudMeta] = useState<CloudMeta | null>(null);
  const [cloudSyncState, setCloudSyncState] = useState<'idle' | 'checking' | 'pushing' | 'pulling' | 'synced' | 'error'>('idle');
  const [cloudMessage, setCloudMessage] = useState<string | null>(null);
  const [cloudUpdateAvailable, setCloudUpdateAvailable] = useState<CloudMeta | null>(null);

  const cloudHydratedRef = useRef(false);
  const suppressNextCloudPushRef = useRef(false);
  const dirtySinceCloudSyncRef = useRef(false);
  const cloudBusyRef = useRef(false);
  const lastMetaCheckAtRef = useRef(0);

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
      setAppSettings(withoutClientApiKey(savedSettings));
      
      setIsDataLoaded(true);
      setHasUnsavedChanges(false);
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
      await storage.set(STORAGE_KEYS.APP_SETTINGS, withoutClientApiKey(appSettings));
      
      setLastSaved(new Date());
      setHasUnsavedChanges(false);
      setIsAutoSaving(false);
    }, 1000);

    setIsAutoSaving(true);
    return () => clearTimeout(timer);
  }, [isDataLoaded, profile, macroPresets, foodLogs, favorites, workouts, workoutTemplates, weightEntries, sleepEntries, dailyGoals, customExercises, appSettings]);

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
        if (data.appSettings) setAppSettings(prev => withoutClientApiKey({ ...prev, ...data.appSettings }));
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

  const checkCloudStatus = async (allowAutoPull = false) => {
    const cfg = readCloudConfig();
    if (!cfg.token.trim() || cloudBusyRef.current) return;
    lastMetaCheckAtRef.current = Date.now();
    try {
      const meta = await fetchCloudMeta(cfg);
      setCloudMeta(meta);
      if (!meta) return;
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
  }, [isDataLoaded, profile, macroPresets, foodLogs, favorites, workouts, workoutTemplates, weightEntries, sleepEntries, dailyGoals, customExercises]);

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

  const saveToFile = () => {
    const data = buildExportPayload();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `fitness_backup_${new Date().toLocaleDateString('sv-SE')}.json`;
    link.click();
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
      if (data.appSettings) setAppSettings(prev => withoutClientApiKey({ ...prev, ...data.appSettings }));
    }
    setHasUnsavedChanges(true);
    setPendingImportData(null);
  };

  const commonProps = {
    profile, foodLogs, workouts, weightEntries, setWeightEntries, sleepEntries, setSleepEntries,
    presets: macroPresets, setProfile, dailyGoals, setDailyGoals,
    selectedDate, setSelectedDate
  };

  const renderContent = () => {
    switch (activeTab) {
      case 'dashboard': return <Dashboard {...commonProps} />;
      case 'nutrition': return <NutritionTracker foodLogs={foodLogs} setFoodLogs={setFoodLogs} profile={profile} dailyGoals={dailyGoals} favorites={favorites} setFavorites={setFavorites} selectedDate={selectedDate} setSelectedDate={setSelectedDate} />;
      case 'workouts': return <WorkoutTracker workouts={workouts} setWorkouts={setWorkouts} templates={workoutTemplates} setTemplates={setWorkoutTemplates} profile={profile} selectedDate={selectedDate} setSelectedDate={setSelectedDate} customExercises={customExercises} setCustomExercises={setCustomExercises} pendingTemplateEdit={pendingTemplateEdit} onPendingTemplateHandled={() => setPendingTemplateEdit(null)} onTemplateEditorClosed={() => setActiveTab('profile')} />;
      case 'profile': return <ProfileSettings {...commonProps} workoutTemplates={workoutTemplates} setPresets={setMacroPresets} setFoodLogs={setFoodLogs} setFavorites={setFavorites} setWorkouts={setWorkouts} setWorkoutTemplates={setWorkoutTemplates} onLinkFile={linkLocalFile} isLinked={isLinked} appSettings={appSettings} setAppSettings={setAppSettings} customExercises={customExercises} setCustomExercises={setCustomExercises} onEditTemplate={(id) => { setPendingTemplateEdit(id); setActiveTab('workouts'); }} cloudConfig={cloudConfig} onUpdateCloudConfig={updateCloudConfig} cloudMeta={cloudMeta} cloudSyncState={cloudSyncState} cloudMessage={cloudMessage} onCloudPush={() => handleCloudPush(false)} onCloudPull={(mode) => handleCloudPull(mode, false)} onCheckCloud={() => checkCloudStatus(false)} />;
      default: return <Dashboard {...commonProps} />;
    }
  };

  if (!isDataLoaded) {
    return (
      <div className="min-h-screen bg-[#F3F2F7] flex flex-col items-center justify-center space-y-4">
        <div className="p-4 bg-white rounded-3xl shadow-xl border border-slate-100 flex flex-col items-center space-y-4">
          <Loader2 className="w-10 h-10 text-indigo-600 animate-spin" />
          <p className="text-xs font-semibold text-slate-400">Loading</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F3F2F7] text-[#1C1C1E]" 
         style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 108px)' }}>
      <input type="file" className="hidden" ref={masterImportRef} accept=".json,application/json" onChange={handleImportAll} />

      {/* Desktop Sidebar */}
      <aside className="hidden md:flex flex-col fixed left-0 top-0 bottom-0 w-64 bg-white border-r border-slate-200 z-50">
        <div className="p-6 flex items-center space-x-2 text-indigo-600">
          <TrendingUp className="w-8 h-8" />
          <span className="text-xl font-bold tracking-tight text-[#1A3A6B] lowercase">fit</span>
        </div>
        <nav className="flex-1 px-4 space-y-2 mt-4">
          <NavItem isActive={activeTab === 'dashboard'} onClick={() => setActiveTab('dashboard')} icon={<LayoutDashboard className="w-5 h-5" />} label="Home" />
          <NavItem isActive={activeTab === 'nutrition'} onClick={() => setActiveTab('nutrition')} icon={<Utensils className="w-5 h-5" />} label="Food" />
          <NavItem isActive={activeTab === 'workouts'} onClick={() => setActiveTab('workouts')} icon={<Dumbbell className="w-5 h-5" />} label="Train" />
          <NavItem isActive={activeTab === 'profile'} onClick={() => setActiveTab('profile')} icon={<User className="w-5 h-5" />} label="Setup" />
        </nav>
        <div className="p-4 border-t border-slate-100">
           <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest text-center mb-2">Performance Tracking</p>
        </div>
      </aside>

      {/* Global iPhone-optimized Header */}
      <header className="hidden md:block fixed top-0 left-0 right-0 md:left-64 z-50 bg-white/80 backdrop-blur-md border-b border-slate-200"
              style={{ paddingTop: 'env(safe-area-inset-top)' }}>
        <div className="flex items-center justify-between px-4 h-16 md:px-8">
          <div className="flex items-center space-x-2 text-indigo-600 md:hidden">
            <TrendingUp className="w-6 h-6" />
            <span className="text-lg font-bold text-[#1A3A6B] lowercase tracking-tight">fit</span>
          </div>
          
          <div className="hidden md:block" /> {/* Spacer for desktop center if needed */}

          <div className="flex items-center bg-slate-100/50 p-1 rounded-2xl border border-slate-200/50">
            {isAutoSaving ? (
              <div className="flex items-center space-x-2 px-3 py-1.5 md:px-4 md:py-2">
                <Loader2 className="w-3 h-3 text-indigo-400 animate-spin" />
                <span className="text-[8px] font-black uppercase tracking-widest text-slate-400">Saving</span>
              </div>
            ) : (
              <div className="flex items-center space-x-2 px-3 py-1.5 md:px-4 md:py-2">
                <Check className="w-3 h-3 text-emerald-500" />
                <span className="text-[8px] font-black uppercase tracking-widest text-emerald-500">Synced</span>
              </div>
            )}
            <div className="w-px h-4 bg-slate-300 mx-1" />
            <button 
              onClick={() => masterImportRef.current?.click()}
              className="flex items-center space-x-2 px-3 py-1.5 md:px-4 md:py-2 hover:bg-white rounded-xl transition-all group"
            >
              <UploadCloud className="w-4 h-4 text-slate-400 group-hover:text-indigo-600" />
              <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">Load</span>
            </button>
            <div className="w-px h-4 bg-slate-300 mx-1" />
            <button 
              onClick={() => setShowSaveModal(true)}
              className={`flex items-center space-x-2 px-3 py-1.5 md:px-4 md:py-2 rounded-xl transition-all group relative ${hasUnsavedChanges ? 'bg-indigo-600 text-white shadow-md' : 'hover:bg-white text-slate-400'}`}
            >
              <Save className={`w-4 h-4 ${hasUnsavedChanges ? 'text-white' : 'text-slate-400'}`} />
              <span className={`text-[10px] font-black uppercase tracking-widest ${hasUnsavedChanges ? 'text-white' : 'text-slate-500'}`}>Commit</span>
              {hasUnsavedChanges && <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-rose-500 rounded-full border-2 border-white animate-pulse" />}
            </button>
          </div>
        </div>
      </header>

      {/* Content Area */}
      <main className="app-main flex-1 md:pl-64" style={{ paddingTop: 'calc(env(safe-area-inset-top) + 4.5rem)' }}>
        <div className="max-w-6xl mx-auto px-4 md:px-8 pb-12">
          {cloudUpdateAvailable && (
            <div className="mb-4 bg-[#1A3A6B] text-white rounded-2xl px-4 py-3 shadow-md flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold">
                <Cloud className="w-4 h-4 shrink-0" />
                <span>
                  雲端有更新備份（{cloudUpdateAvailable.device} · {cloudUpdateAvailable.counts.foodLogs} 餐飲 · {cloudUpdateAvailable.counts.workouts} 訓練）
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleCloudPull('replace', false)}
                  disabled={cloudSyncState === 'pulling'}
                  className="px-3 py-1.5 rounded-xl bg-white text-[#1A3A6B] text-xs font-bold"
                >
                  {cloudSyncState === 'pulling' ? '同步中…' : '立即同步'}
                </button>
                <button
                  type="button"
                  onClick={() => setCloudUpdateAvailable(null)}
                  className="p-1 text-white/70 hover:text-white"
                  aria-label="Dismiss"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
          {renderContent()}
        </div>
      </main>

      {/* iPhone-optimized Bottom Nav */}
      <nav className="md:hidden fixed left-4 right-4 z-50 pointer-events-none"
           style={{ bottom: 'calc(env(safe-area-inset-bottom) + 10px)', height: 68 }}>
        <div className="pointer-events-auto h-[68px] bg-white rounded-[34px] shadow-pill flex justify-around items-center px-1.5">
          <MobileNavItem isActive={activeTab === 'dashboard'} onClick={() => setActiveTab('dashboard')} icon={<LayoutDashboard className="w-5 h-5" />} label="Home" />
          <MobileNavItem isActive={activeTab === 'nutrition'} onClick={() => setActiveTab('nutrition')} icon={<Utensils className="w-5 h-5" />} label="Food" />
          <MobileNavItem isActive={activeTab === 'workouts'} onClick={() => setActiveTab('workouts')} icon={<Dumbbell className="w-5 h-5" />} label="Train" />
          <MobileNavItem isActive={activeTab === 'profile'} onClick={() => setActiveTab('profile')} icon={<Settings className="w-5 h-5" />} label="Setup" />
        </div>
      </nav>

      {/* Modals */}
      {pendingImportData && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-md animate-in fade-in">
          <div className="bg-white rounded-[2.5rem] w-full max-w-md p-8 md:p-10 shadow-2xl">
            <h2 className="text-2xl font-black text-slate-800 mb-8">Import Manager</h2>
            <div className="space-y-4">
              <button onClick={() => executeImport('merge')} className="w-full flex items-center justify-between p-6 bg-slate-50 hover:bg-indigo-50 border border-slate-200 rounded-3xl group transition-all">
                <div className="text-left font-black">Merge Data</div>
                <Check className="w-5 h-5 text-indigo-500" />
              </button>
              <button onClick={() => executeImport('replace')} className="w-full flex items-center justify-between p-6 bg-slate-50 hover:bg-rose-50 border border-slate-200 rounded-3xl group transition-all text-rose-600 font-black">
                Replace Everything
              </button>
              <button onClick={() => setPendingImportData(null)} className="w-full py-4 text-slate-400 font-bold text-sm">Cancel</button>
            </div>
          </div>
        </div>
      )}

      {showSaveModal && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-md animate-in fade-in">
          <div className="bg-white rounded-[2.5rem] w-full max-w-md p-8 md:p-10 shadow-2xl">
            <div className="flex justify-between items-center mb-8">
              <h2 className="text-2xl font-black text-slate-800">Save Protocol</h2>
              <button onClick={() => setShowSaveModal(false)} className="p-2 hover:bg-slate-100 rounded-full transition-colors"><X className="w-6 h-6 text-slate-400" /></button>
            </div>
            <div className="space-y-4">
              <button onClick={saveToBrowser} className="w-full p-6 bg-slate-50 hover:bg-indigo-50 border border-slate-200 rounded-3xl font-black text-slate-800 flex items-center justify-between transition-all">
                <div className="text-left">
                  <p>Sync to System</p>
                  <p className="text-[10px] text-slate-400 uppercase tracking-widest mt-1">Local Browser Storage</p>
                </div>
                <Database className="w-6 h-6 text-indigo-600" />
              </button>
              <button onClick={saveToFile} className="w-full p-6 bg-slate-50 hover:bg-emerald-50 border border-slate-200 rounded-3xl font-black text-slate-800 flex items-center justify-between transition-all">
                <div className="text-left">
                  <p>Download Backup</p>
                  <p className="text-[10px] text-slate-400 uppercase tracking-widest mt-1">Export JSON Archive</p>
                </div>
                <Download className="w-6 h-6 text-emerald-600" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const NavItem: React.FC<{ isActive: boolean, onClick: () => void, icon: React.ReactNode, label: string }> = ({ isActive, onClick, icon, label }) => (
  <button onClick={onClick} className={`w-full flex items-center space-x-3 px-4 py-3 rounded-xl transition-all duration-200 ${isActive ? 'bg-[#1A3A6B] text-white shadow-lg shadow-indigo-100' : 'text-slate-500 hover:bg-slate-100 hover:text-slate-800'}`}>
    {icon}
    <span className="font-bold text-sm">{label}</span>
  </button>
);

const MobileNavItem: React.FC<{ isActive: boolean, onClick: () => void, icon: React.ReactNode, label: string }> = ({ isActive, onClick, icon, label }) => (
  <button onClick={onClick} className={`flex-1 h-14 rounded-full flex flex-col items-center justify-center gap-0.5 transition-colors ${isActive ? 'bg-[#ECECF1] text-[#1A3A6B]' : 'text-[#1C1C1E]'}`}>
    {icon}
    <span className={`text-[11px] font-medium ${isActive ? 'text-[#1C1C1E]' : 'text-[#8E8E93]'}`}>{label}</span>
  </button>
);



export default App;