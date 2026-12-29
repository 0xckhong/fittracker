import React, { useState, useRef, useMemo, useEffect } from 'react';
import {
  Trash2,
  Check,
  Download,
  Upload,
  X,
  RefreshCw,
  Cloud,
  Loader2,
  Calculator,
  Copy,
  Share2,
} from 'lucide-react';
import {
  UserProfile,
  MacroPreset,
  FoodLogEntry,
  WorkoutSession,
  FoodItem,
  WorkoutTemplate,
  WeightEntry,
  SleepEntry,
  DailyGoal,
  AppSettings,
  CustomExercise,
  DailyHealthActivity,
  GoalCycleConfig,
  buildDefaultGoalCycle,
  withoutClientApiKey,
  mergeGymPrefs,
} from '../types';
import {
  parseAppleHealthAnyFile,
  mergeWeightEntries,
  mergeSleepEntries,
  mergeHealthActivity,
} from '../services/appleHealth';
import {
  CloudConfig,
  CloudMeta,
  DEFAULT_CLOUD_REPO,
  initCloudAppleHealthInbox,
} from '../services/cloudBackup';
import {
  AiModelTier,
  readAiApiKey,
  saveAiApiKey,
  readAiModelTier,
  saveAiModelTier,
  detectAiProvider,
  getActiveGeminiRouteLabel,
  readCustomGeminiBaseUrl,
  saveGeminiBaseUrl,
  lookupNutritionLabel,
} from '../services/aiNutrition';
import {
  hapticLight,
  isNativeIos,
  shareOrDownloadJsonFile,
} from '../services/nativeIos';

interface ProfileSettingsProps {
  profile: UserProfile;
  setProfile: React.Dispatch<React.SetStateAction<UserProfile>>;
  presets: MacroPreset[];
  setPresets: React.Dispatch<React.SetStateAction<MacroPreset[]>>;
  foodLogs?: FoodLogEntry[];
  setFoodLogs?: React.Dispatch<React.SetStateAction<FoodLogEntry[]>>;
  favorites?: FoodItem[];
  setFavorites?: React.Dispatch<React.SetStateAction<FoodItem[]>>;
  workouts?: WorkoutSession[];
  setWorkouts?: React.Dispatch<React.SetStateAction<WorkoutSession[]>>;
  workoutTemplates?: WorkoutTemplate[];
  setWorkoutTemplates?: React.Dispatch<React.SetStateAction<WorkoutTemplate[]>>;
  weightEntries?: WeightEntry[];
  setWeightEntries?: React.Dispatch<React.SetStateAction<WeightEntry[]>>;
  sleepEntries?: SleepEntry[];
  setSleepEntries?: React.Dispatch<React.SetStateAction<SleepEntry[]>>;
  dailyGoals?: Record<string, DailyGoal>;
  setDailyGoals?: React.Dispatch<React.SetStateAction<Record<string, DailyGoal>>>;
  onLinkFile?: () => void;
  isLinked?: boolean;
  appSettings?: AppSettings;
  setAppSettings?: React.Dispatch<React.SetStateAction<AppSettings>>;
  customExercises?: CustomExercise[];
  setCustomExercises?: React.Dispatch<React.SetStateAction<CustomExercise[]>>;
  onEditTemplate?: (id: string) => void;
  cloudConfig?: CloudConfig;
  onUpdateCloudConfig?: (patch: Partial<CloudConfig>) => CloudConfig;
  cloudMeta?: CloudMeta | null;
  cloudSyncState?: 'idle' | 'checking' | 'pushing' | 'pulling' | 'synced' | 'error';
  cloudMessage?: string | null;
  onCloudPush?: () => void;
  onCloudPull?: (mode: 'replace' | 'merge') => void;
  onCheckCloud?: () => void;
  healthActivity?: Record<string, DailyHealthActivity>;
  setHealthActivity?: React.Dispatch<React.SetStateAction<Record<string, DailyHealthActivity>>>;
  appleHealthSyncState?: 'idle' | 'syncing' | 'synced' | 'error';
  appleHealthMessage?: string | null;
  onSyncAppleHealth?: () => void;
  onOpenOnboarding?: () => void;
  supabaseUserEmail?: string | null;
  supabaseConfigured?: boolean;
  supabaseConfigSource?: 'env' | 'runtime' | 'none';
  supabaseUrl?: string;
  supabaseSyncState?: 'idle' | 'syncing' | 'synced' | 'error';
  supabaseMessage?: string | null;
  supabaseUnsyncedCount?: number;
  isMigratingToSupabase?: boolean;
  onOpenSupabaseAuth?: () => void;
  onSupabaseSignOut?: () => void;
  onSupabaseResync?: () => void;
  onMigrateLocalToSupabase?: () => void;
}

export const ProfileSettings: React.FC<ProfileSettingsProps> = ({
  profile,
  setProfile,
  presets,
  setPresets,
  foodLogs = [],
  setFoodLogs,
  favorites = [],
  setFavorites,
  workouts = [],
  setWorkouts,
  workoutTemplates = [],
  setWorkoutTemplates,
  weightEntries = [],
  setWeightEntries,
  sleepEntries = [],
  setSleepEntries,
  dailyGoals = {},
  setDailyGoals,
  onLinkFile,
  isLinked,
  appSettings,
  setAppSettings,
  customExercises = [],
  setCustomExercises,
  onEditTemplate,
  cloudConfig,
  onUpdateCloudConfig,
  cloudMeta,
  cloudSyncState = 'idle',
  cloudMessage,
  onCloudPush,
  onCloudPull,
  onCheckCloud,
  healthActivity = {},
  setHealthActivity,
  appleHealthSyncState = 'idle',
  appleHealthMessage,
  onSyncAppleHealth,
  onOpenOnboarding,
  supabaseUserEmail = null,
  supabaseConfigured = false,
  supabaseConfigSource = 'none',
  supabaseUrl = '',
  supabaseSyncState = 'idle',
  supabaseMessage = null,
  supabaseUnsyncedCount = 0,
  isMigratingToSupabase = false,
  onOpenSupabaseAuth,
  onSupabaseSignOut,
  onSupabaseResync,
  onMigrateLocalToSupabase,
}) => {
  const [localProfile, setLocalProfile] = useState<UserProfile>(profile);
  useEffect(() => {
    setLocalProfile(profile);
  }, [profile]);

  const [presetName, setPresetName] = useState('');
  const [showSaveConfirm, setShowSaveConfirm] = useState(false);
  const [importStatus, setImportStatus] = useState<{
    message: string;
    type: 'success' | 'error';
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const masterFileInputRef = useRef<HTMLInputElement>(null);
  const appleHealthInputRef = useRef<HTMLInputElement>(null);
  const [appleImportMsg, setAppleImportMsg] = useState<string | null>(null);
  const [aiGoalFeedback, setAiGoalFeedback] = useState<string | null>(null);
  const [confirmTemplateId, setConfirmTemplateId] = useState<string | null>(null);
  const [showCsvMenu, setShowCsvMenu] = useState(false);
  const [showHealthGuide, setShowHealthGuide] = useState(false);
  const [shortcutNotice, setShortcutNotice] = useState<string | null>(null);
  const [copiedCloudToken, setCopiedCloudToken] = useState(false);
  const [shortcutLocale, setShortcutLocale] = useState<'zh-hk' | 'en' | 'zh-tw'>(() => {
    if (typeof navigator !== 'undefined') {
      const lang = (navigator.language || '').toLowerCase();
      if (lang.startsWith('en')) return 'en';
      if (lang.includes('tw')) return 'zh-tw';
    }
    return 'zh-hk';
  });

  const shortcutMeta = useMemo(() => {
    if (shortcutLocale === 'en') {
      return {
        href: './fittracker-apple-health.shortcut',
        filename: 'FitTracker-AppleHealth-EN.shortcut',
        shortLabel: 'FitTracker-AppleHealth-EN',
        langLabel: 'English iPhone',
      };
    }
    if (shortcutLocale === 'zh-tw') {
      return {
        href: './fittracker-apple-health-zh-tw.shortcut',
        filename: 'FitTracker-AppleHealth-TW.shortcut',
        shortLabel: 'FitTracker-AppleHealth-TW',
        langLabel: '繁體中文（台灣）iPhone',
      };
    }
    return {
      href: './fittracker-apple-health-zh-hk.shortcut',
      filename: 'FitTracker-AppleHealth-HK.shortcut',
      shortLabel: 'FitTracker-AppleHealth-HK',
      langLabel: '繁體中文（香港）iPhone',
    };
  }, [shortcutLocale]);

  const canNativeShareFiles = useMemo(() => {
    return typeof navigator !== 'undefined' && typeof navigator.share === 'function';
  }, []);

  const handleCopyCloudToken = async () => {
    const token = cloudConfig?.token?.trim();
    if (!token) return false;
    let copied = false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(token);
        copied = true;
      }
    } catch {
      copied = false;
    }
    if (!copied) {
      try {
        const ta = document.createElement('textarea');
        ta.value = token;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        ta.setSelectionRange(0, token.length);
        copied = document.execCommand('copy');
        document.body.removeChild(ta);
      } catch {
        copied = false;
      }
    }
    if (copied) {
      setCopiedCloudToken(true);
      setTimeout(() => setCopiedCloudToken(false), 3000);
    }
    return copied;
  };

  const handleShortcutDownloadClick = () => {
    setShowHealthGuide(true);
    const hasToken = Boolean(cloudConfig?.token?.trim());
    if (hasToken && cloudConfig) {
      void handleCopyCloudToken();
      void initCloudAppleHealthInbox(cloudConfig).catch(() => {});
    }
    setShortcutNotice(
      hasToken
        ? `已開始下載 ${shortcutMeta.filename}（並已自動複製 GitHub Token 及初始化雲端收件匣）！下載後打開檔案匯入「捷徑」，喺第 2 格直接點「貼上 (Paste)」即可。`
        : `已開始下載 ${shortcutMeta.filename}！提示：記得先喺上方「02 GitHub 私人雲端同步」填好 GitHub Token，匯入捷徑時要貼入同一條 Token。`
    );
  };

  const handleShareShortcutFile = async () => {
    setShowHealthGuide(true);
    const hasToken = Boolean(cloudConfig?.token?.trim());
    if (hasToken && cloudConfig) {
      void handleCopyCloudToken();
      void initCloudAppleHealthInbox(cloudConfig).catch(() => {});
    }
    try {
      const res = await fetch(`${shortcutMeta.href}?t=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const blob = await res.blob();
      const file = new File([blob], shortcutMeta.filename, {
        type: 'application/octet-stream',
      });
      if (navigator.canShare && !navigator.canShare({ files: [file] })) {
        throw new Error('unsupported');
      }
      await navigator.share({
        title: shortcutMeta.shortLabel,
        files: [file],
      });
      setShortcutNotice(
        '已打開分享選單：直接點「捷徑 (Shortcuts)」或「儲存至檔案 (Save to Files)」即可匯入！'
      );
    } catch (err: any) {
      if (err?.name === 'AbortError') return;
      window.open(shortcutMeta.href, '_blank', 'noopener,noreferrer');
      setShortcutNotice(
        `已直接開啟 ${shortcutMeta.filename} 下載連結：儲存至「檔案 → 下載項目 (Files → Downloads)」後點一下檔案即可匯入。`
      );
    }
  };

  const [goalStrategy, setGoalStrategy] = useState<'cut' | 'maintain' | 'bulk'>('maintain');
  const [macroStrategy, setMacroStrategy] = useState<'balanced' | 'low-carb' | 'high-protein'>(
    'balanced'
  );
  const [showSmartWizard, setShowSmartWizard] = useState(false);
  const goalCycle: GoalCycleConfig = useMemo(
    () => appSettings?.goalCycle || buildDefaultGoalCycle(localProfile),
    [appSettings?.goalCycle, localProfile]
  );

  const updateGoalCycle = (updater: (prev: GoalCycleConfig) => GoalCycleConfig) => {
    setAppSettings?.((prev) => {
      const current = prev?.goalCycle || buildDefaultGoalCycle(localProfile);
      return {
        ...(prev || {}),
        goalCycle: updater(current),
      };
    });
  };

  const handleCycleMacroChange = (
    dayKind: 'trainingGoal' | 'restGoal',
    field: 'calories' | 'protein' | 'carbs' | 'fats',
    raw: string
  ) => {
    const val = Math.max(0, Number(raw) || 0);
    updateGoalCycle((prev) => {
      const cur = prev[dayKind];
      if (field === 'calories') {
        return { ...prev, [dayKind]: { ...cur, calories: Math.round(val) } };
      }
      const nextP = field === 'protein' ? val : cur.protein;
      const nextC = field === 'carbs' ? val : cur.carbs;
      const nextF = field === 'fats' ? val : cur.fats;
      return {
        ...prev,
        [dayKind]: {
          protein: nextP,
          carbs: nextC,
          fats: nextF,
          calories: Math.round(nextP * 4 + nextC * 4 + nextF * 9),
        },
      };
    });
  };
  const [confirmClearAllStep, setConfirmClearAllStep] = useState<0 | 1>(0);
  const [clearAllDoneMsg, setClearAllDoneMsg] = useState<string | null>(null);
  const nativeIos = isNativeIos();
  const supportsFilePicker = typeof window !== 'undefined' && 'showOpenFilePicker' in window;
  const [showIosAdvanced, setShowIosAdvanced] = useState(false);
  const [showAdvancedGitHubSync, setShowAdvancedGitHubSync] = useState(
    () => !isNativeIos() || Boolean(cloudConfig?.token)
  );
  const [setupPage, setSetupPage] = useState<'home' | 'detail'>('home');
  const [showCloudSettings, setShowCloudSettings] = useState<boolean>(() => !cloudConfig?.token);
  const [confirmCloudPull, setConfirmCloudPull] = useState(false);

  // Direct AI Settings — Google Gemini (`AIza...`) recommended, OpenRouter (`sk-or-...`) compatible (stored strictly in localStorage)
  const [aiKey, setAiKey] = useState<string>(() => readAiApiKey());
  const [aiTier, setAiTier] = useState<AiModelTier>(() => readAiModelTier());
  const [geminiBaseUrl, setGeminiBaseUrl] = useState<string>(() => readCustomGeminiBaseUrl());
  const [showAiSettings, setShowAiSettings] = useState<boolean>(() => !readAiApiKey());
  const [isTestingAi, setIsTestingAi] = useState<boolean>(false);
  const [aiTestMsg, setAiTestMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const activeAiProvider = detectAiProvider(aiKey);

  const handleTestAiConnection = async () => {
    if (!aiKey.trim()) {
      setAiTestMsg({ text: '請先貼入 Google Gemini API Key（AIza...）或 OpenRouter Key。', ok: false });
      return;
    }
    setIsTestingAi(true);
    setAiTestMsg(null);
    try {
      const res = await lookupNutritionLabel('一隻烚蛋', aiKey, aiTier);
      const shortModel = (res.modelUsed || '').split('/').pop() || (activeAiProvider === 'gemini' ? 'Gemini' : 'OpenRouter');
      const providerLabel = res.providerUsed === 'gemini' ? 'Gemini' : 'OpenRouter';
      setAiTestMsg({
        text: `${providerLabel} 直連成功（${shortModel} · 測試「一隻烚蛋」≈ ${res.calories} kcal / P ${res.protein}g）`,
        ok: true,
      });
      setShowAiSettings(false);
    } catch (err: any) {
      const raw = String(err?.message || err);
      const text = raw.includes('INVALID_KEY')
        ? 'API Key 無效或已過期，請檢查 Gemini / OpenRouter Key 再試。'
        : raw;
      setAiTestMsg({ text, ok: false });
    } finally {
      setIsTestingAi(false);
    }
  };

  const [activeImportType, setActiveImportType] = useState<
    | 'nutrition'
    | 'training'
    | 'library'
    | 'presets'
    | 'system'
    | 'workoutTemplates'
    | 'weight'
    | 'sleep'
    | null
  >(null);
  const [pendingFileContent, setPendingFileContent] = useState<string | null>(null);

  const handleNumChange = (
    field: keyof UserProfile,
    valStr: string,
    autoSyncCalories: boolean = false
  ) => {
    const val = valStr === '' ? 0 : Number(valStr);
    const updated = { ...localProfile, [field]: val };

    if (autoSyncCalories) {
      const p = field === 'goalProtein' ? val : updated.goalProtein;
      const c = field === 'goalCarbs' ? val : updated.goalCarbs;
      const f = field === 'goalFats' ? val : updated.goalFats;
      updated.goalCalories = Math.round(Number(p) * 4 + Number(c) * 4 + Number(f) * 9);
    }

    setLocalProfile(updated);
    setProfile(updated);
  };

  const calculateTDEE = useMemo(() => {
    const { weight, height, age, gender, activityLevel } = localProfile;
    let bmr = 10 * weight + 6.25 * height - 5 * age;
    bmr = gender === 'male' ? bmr + 5 : bmr - 161;
    return Math.round(bmr * activityLevel);
  }, [localProfile]);

  const runSmartCalculator = () => {
    const tdee = calculateTDEE;
    let targetCalories = tdee;
    if (goalStrategy === 'cut') targetCalories -= 500;
    if (goalStrategy === 'bulk') targetCalories += 300;

    let pRatio = 0.3,
      cRatio = 0.4,
      fRatio = 0.3;
    if (macroStrategy === 'low-carb') {
      pRatio = 0.4;
      cRatio = 0.2;
      fRatio = 0.4;
    }
    if (macroStrategy === 'high-protein') {
      pRatio = 0.45;
      cRatio = 0.3;
      fRatio = 0.25;
    }

    const protein = Math.round((targetCalories * pRatio) / 4);
    const carbs = Math.round((targetCalories * cRatio) / 4);
    const fats = Math.round((targetCalories * fRatio) / 9);

    const updated = {
      ...localProfile,
      goalCalories: targetCalories,
      goalProtein: protein,
      goalCarbs: carbs,
      goalFats: fats,
    };
    setLocalProfile(updated);
    setProfile(updated);
    setShowSmartWizard(false);
    setShowSaveConfirm(true);
    setTimeout(() => setShowSaveConfirm(false), 2000);
  };

  const analyzeGoalFeasibility = () => {
    if (aiGoalFeedback) {
      setAiGoalFeedback(null);
      return;
    }
    const targetPart = localProfile.targetWeight
      ? `目標體重 ${localProfile.targetWeight} kg。`
      : '';
    const diff = localProfile.goalCalories - calculateTDEE;
    const diffLabel =
      diff < 0 ? `每日赤字 ${Math.abs(diff)} kcal` : diff > 0 ? `每日盈餘 +${diff} kcal` : '維持熱量';
    const pPerKg =
      localProfile.weight > 0
        ? Math.round((localProfile.goalProtein / localProfile.weight) * 10) / 10
        : 0;
    setAiGoalFeedback(
      `估算 TDEE ${calculateTDEE} kcal/日。${targetPart}目前設定 ${localProfile.goalCalories} kcal（${diffLabel}），蛋白質約 ${pPerKg} g/kg（建議重訓減脂期維持 1.6–2.2 g/kg，每週體重變化約 0.25–0.5%）。`
    );
  };

  const handleAppleHealthFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAppleImportMsg(null);
    try {
      const text = await file.text();
      const bundle = parseAppleHealthAnyFile(text, file.name);
      const total =
        bundle.summaryCount.weights +
        bundle.summaryCount.bodyFats +
        bundle.summaryCount.sleeps +
        bundle.summaryCount.activityDays;
      if (total === 0) {
        setAppleImportMsg('搵唔到健康資料，請選取 Apple Health export.xml、JSON 或 CSV。');
        return;
      }
      if (setWeightEntries && bundle.weightEntries.length > 0) {
        const merged = mergeWeightEntries(weightEntries, bundle.weightEntries);
        setWeightEntries(merged);
        const latest = [...merged].sort((a, b) => b.timestamp - a.timestamp)[0];
        if (latest) {
          const updated = {
            ...localProfile,
            weight: latest.weight,
            ...(latest.bodyFat != null ? { currentBodyFat: latest.bodyFat } : {}),
          };
          setLocalProfile(updated);
          setProfile(updated);
        }
      }
      if (setSleepEntries && bundle.sleepEntries.length > 0) {
        setSleepEntries((prev) => mergeSleepEntries(prev, bundle.sleepEntries));
      }
      if (setHealthActivity && Object.keys(bundle.healthActivity).length > 0) {
        setHealthActivity((prev) => mergeHealthActivity(prev, bundle.healthActivity));
      }
      setAppleImportMsg(
        `已匯入 Apple Health：體重 ${bundle.summaryCount.weights} 日 · 體脂 ${bundle.summaryCount.bodyFats} 日 · 睡眠 ${bundle.summaryCount.sleeps} 日 · 步數/消耗 ${bundle.summaryCount.activityDays} 日。`
      );
    } catch (err) {
      console.error(err);
      setAppleImportMsg('匯入失敗，請確認檔案為 export.xml、JSON 或含 Date,Weight 欄位的 CSV。');
    } finally {
      e.target.value = '';
    }
  };

  const handleSavePreset = () => {
    if (!presetName.trim()) return;
    const newPreset: MacroPreset = {
      id: Math.random().toString(36).substr(2, 9),
      name: presetName.trim(),
      calories: localProfile.goalCalories,
      protein: localProfile.goalProtein,
      carbs: localProfile.goalCarbs,
      fats: localProfile.goalFats,
    };
    setPresets((prev) => [...prev, newPreset]);
    setPresetName('');
  };

  const applyPresetToProfile = (p: MacroPreset) => {
    const updated = {
      ...localProfile,
      goalCalories: p.calories,
      goalProtein: p.protein,
      goalCarbs: p.carbs,
      goalFats: p.fats,
    };
    setLocalProfile(updated);
    setProfile(updated);
    setShowSaveConfirm(true);
    setTimeout(() => setShowSaveConfirm(false), 2000);
  };

  const deletePreset = (id: string) => {
    setPresets((prev) => prev.filter((p) => p.id !== id));
  };

  const exportToCSV = (
    type:
      | 'nutrition'
      | 'training'
      | 'library'
      | 'presets'
      | 'workoutTemplates'
      | 'weight'
      | 'sleep'
  ) => {
    let csvContent = '';
    let fileName = '';
    if (type === 'sleep') {
      csvContent = 'Date,Hours\n';
      sleepEntries.forEach((e) => {
        csvContent += `${new Date(e.timestamp).toLocaleDateString('sv-SE')},${e.hours}\n`;
      });
      fileName = 'fitness_sleep_logs.csv';
    } else if (type === 'weight') {
      csvContent = 'Date,Weight,BodyFat\n';
      weightEntries.forEach((e) => {
        csvContent += `${new Date(e.timestamp).toLocaleDateString('sv-SE')},${e.weight},${
          e.bodyFat || ''
        }\n`;
      });
      fileName = 'fitness_biometrics.csv';
    } else if (type === 'nutrition') {
      csvContent = 'Date,Name,Calories,Protein,Carbs,Fats,Amount,Unit,MealType\n';
      foodLogs.forEach((log) => {
        csvContent += `${new Date(log.timestamp).toLocaleDateString('sv-SE')},"${log.name}",${
          log.calories
        },${log.protein},${log.carbs},${log.fats},${log.loggedAmount},${log.unit},${
          log.mealType
        }\n`;
      });
      fileName = 'fitness_nutrition_history.csv';
    } else if (type === 'library') {
      csvContent = 'Name,Calories,Protein,Carbs,Fats,BaseAmount,Unit,Category\n';
      favorites.forEach((f) => {
        csvContent += `"${f.name}",${f.calories},${f.protein},${f.carbs},${f.fats},${
          f.baseAmount
        },${f.unit},"${f.category || 'Other'}"\n`;
      });
      fileName = 'fitness_food_library.csv';
    } else if (type === 'workoutTemplates') {
      csvContent = 'TemplateName,Exercise,Type,Sets,Reps,Weight,Duration\n';
      workoutTemplates.forEach((t) => {
        t.exercises.forEach((ex) => {
          const sets = ex.setsData ? ex.setsData.length : ex.sets || '';
          const reps = ex.setsData ? ex.setsData.map((s) => s.reps).join(';') : ex.reps || '';
          const weight = ex.setsData ? ex.setsData.map((s) => s.weight).join(';') : ex.weight || '';
          csvContent += `"${t.name}","${ex.name}",${ex.type},${sets},"${reps}","${weight}",${
            ex.duration || ''
          }\n`;
        });
      });
      fileName = 'fitness_training_templates.csv';
    } else {
      csvContent = 'Date,Session,Exercise,Type,Sets,Reps,Weight,Duration,EstBurned\n';
      workouts.forEach((session) => {
        session.exercises.forEach((ex) => {
          const sets = ex.setsData ? ex.setsData.length : ex.sets || '';
          const reps = ex.setsData ? ex.setsData.map((s) => s.reps).join(';') : ex.reps || '';
          const weight = ex.setsData ? ex.setsData.map((s) => s.weight).join(';') : ex.weight || '';
          csvContent += `${new Date(session.date).toLocaleDateString('sv-SE')},"${
            session.name
          }","${ex.name}",${ex.type},${sets},"${reps}","${weight}",${ex.duration || ''},${
            ex.caloriesBurned
          }\n`;
        });
      });
      fileName = 'fitness_training_history.csv';
    }
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.click();
  };

  const stripPhoto = <T extends { imageUrl?: string }>(item: T): T => {
    if (!('imageUrl' in item) || item.imageUrl === undefined) return item;
    const copy = { ...item };
    delete copy.imageUrl;
    return copy;
  };

  const exportSystemBackup = async () => {
    hapticLight();
    const cleanLogs = foodLogs.map(stripPhoto);
    const cleanFavorites = favorites.map(stripPhoto);
    const backupData = {
      profile,
      macroPresets: presets,
      presets,
      foodLogs: cleanLogs,
      favorites: cleanFavorites,
      workouts,
      workoutTemplates,
      weightEntries,
      sleepEntries,
      dailyGoals,
      customExercises,
      healthActivity,
      appSettings: withoutClientApiKey(appSettings),
      version: '1.7.0',
      exportTimestamp: new Date().toISOString(),
      timestamp: new Date().toISOString(),
    };
    const filename = `fitness_full_backup_${new Date().toLocaleDateString('sv-SE')}.json`;
    await shareOrDownloadJsonFile(filename, JSON.stringify(backupData, null, 2));
  };

  const handleImportClick = (
    type:
      | 'nutrition'
      | 'training'
      | 'library'
      | 'presets'
      | 'system'
      | 'workoutTemplates'
      | 'weight'
      | 'sleep'
  ) => {
    setActiveImportType(type);
    const input = type === 'system' ? masterFileInputRef.current : fileInputRef.current;
    if (input) {
      input.value = '';
      input.click();
    }
  };

  const executeImport = (mode: 'append' | 'replace') => {
    if (!pendingFileContent || !activeImportType) return;
    try {
      if (activeImportType === 'system') {
        const data = JSON.parse(pendingFileContent);
        const withLogIds = (logs: FoodLogEntry[]) =>
          (logs || []).map((log, idx) => {
            const clean = stripPhoto(log);
            const existing = (clean as FoodLogEntry & { logInstanceId?: string }).logInstanceId;
            return existing
              ? clean
              : ({
                  ...clean,
                  logInstanceId: `${clean.id || 'food'}_${clean.timestamp || idx}_${idx}`,
                } as FoodLogEntry);
          });
        const mergeById = <T extends { id: string }>(current: T[], incoming: T[]): T[] => {
          const ids = new Set(current.map((i) => i.id));
          return [...current, ...incoming.filter((i) => !ids.has(i.id))];
        };

        if (data.profile) {
          setProfile(data.profile);
          setLocalProfile(data.profile);
        }
        const incomingPresets = data.macroPresets || data.presets || [];
        if (mode === 'replace') {
          setPresets(incomingPresets);
          if (setFoodLogs) setFoodLogs(withLogIds(data.foodLogs || []));
          if (setFavorites) setFavorites((data.favorites || []).map(stripPhoto));
          if (setWorkouts) setWorkouts(data.workouts || []);
          if (setWorkoutTemplates) setWorkoutTemplates(data.workoutTemplates || []);
          if (setWeightEntries) setWeightEntries(data.weightEntries || []);
          if (setSleepEntries) setSleepEntries(data.sleepEntries || []);
          if (setDailyGoals) setDailyGoals(data.dailyGoals || {});
          if (setCustomExercises && Array.isArray(data.customExercises))
            setCustomExercises(data.customExercises);
          if (setHealthActivity && data.healthActivity && typeof data.healthActivity === 'object') {
            setHealthActivity(data.healthActivity);
          }
        } else {
          setPresets((prev) => mergeById(prev, incomingPresets));
          if (setFoodLogs) {
            setFoodLogs((prev) => {
              const incoming = withLogIds(data.foodLogs || []);
              const keyOf = (l: FoodLogEntry) =>
                (l as FoodLogEntry & { logInstanceId?: string }).logInstanceId ||
                `${l.id}_${l.timestamp}_${l.mealType}_${l.loggedAmount}`;
              const keys = new Set(prev.map(keyOf));
              return [...prev, ...incoming.filter((l) => !keys.has(keyOf(l)))];
            });
          }
          if (setFavorites)
            setFavorites((prev) =>
              mergeById(prev.map(stripPhoto), (data.favorites || []).map(stripPhoto))
            );
          if (setWorkouts) setWorkouts((prev) => mergeById(prev, data.workouts || []));
          if (setWorkoutTemplates)
            setWorkoutTemplates((prev) => mergeById(prev, data.workoutTemplates || []));
          if (setWeightEntries)
            setWeightEntries((prev) =>
              mergeById<WeightEntry>(prev, data.weightEntries || []).sort(
                (a, b) => a.timestamp - b.timestamp
              )
            );
          if (setSleepEntries)
            setSleepEntries((prev) =>
              mergeById<SleepEntry>(prev, data.sleepEntries || []).sort(
                (a, b) => a.timestamp - b.timestamp
              )
            );
          if (setDailyGoals && data.dailyGoals)
            setDailyGoals((prev) => ({ ...prev, ...data.dailyGoals }));
          if (setCustomExercises && Array.isArray(data.customExercises))
            setCustomExercises((prev) => mergeById(prev, data.customExercises));
          if (setHealthActivity && data.healthActivity && typeof data.healthActivity === 'object') {
            setHealthActivity((prev) => mergeHealthActivity(prev, data.healthActivity));
          }
        }
        if (setAppSettings && data.appSettings)
          setAppSettings((prev) =>
            withoutClientApiKey({
              ...prev,
              ...data.appSettings,
              gymPrefs: mergeGymPrefs(prev?.gymPrefs, data.appSettings?.gymPrefs),
            })
          );
      } else {
        const dataRows = pendingFileContent
          .split('\n')
          .filter((r) => r.trim() !== '')
          .slice(1);
        if (activeImportType === 'sleep' && setSleepEntries) {
          const newSleepData: SleepEntry[] = dataRows.map((row) => {
            const [date, hours] = row.split(',').map((v) => v.trim());
            return {
              id: Math.random().toString(36).substr(2, 9),
              timestamp: new Date(date).getTime(),
              hours: Number(hours),
            };
          });
          setSleepEntries((prev) => (mode === 'append' ? [...prev, ...newSleepData] : newSleepData));
        } else if (activeImportType === 'weight' && setWeightEntries) {
          const newWeightData: WeightEntry[] = dataRows.map((row) => {
            const [date, weight, fat] = row.split(',').map((v) => v.trim());
            return {
              id: Math.random().toString(36).substr(2, 9),
              timestamp: new Date(date).getTime(),
              weight: Number(weight),
              bodyFat: fat ? Number(fat) : undefined,
            };
          });
          setWeightEntries((prev) =>
            mode === 'append' ? [...prev, ...newWeightData] : newWeightData
          );
        }
      }
      setImportStatus({
        message: `已成功匯入資料（${mode === 'replace' ? '覆蓋模式' : '合併模式'}）。`,
        type: 'success',
      });
    } catch (err) {
      setImportStatus({ message: '匯入失敗，請檢查備份檔案格式。', type: 'error' });
    }
    setPendingFileContent(null);
    setActiveImportType(null);
    setTimeout(() => setImportStatus(null), 3500);
  };

  return (
    <div className="space-y-3 pb-4 tnum">
      <input
        type="file"
        ref={fileInputRef}
        className="hidden"
        accept=".csv,text/csv"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) {
            const r = new FileReader();
            r.onload = (ev) => setPendingFileContent(ev.target?.result as string);
            r.readAsText(f);
          }
          e.target.value = '';
        }}
      />
      <input
        type="file"
        ref={masterFileInputRef}
        className="hidden"
        accept=".json,application/json"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) {
            const r = new FileReader();
            r.onload = (ev) => setPendingFileContent(ev.target?.result as string);
            r.readAsText(f);
          }
          e.target.value = '';
        }}
      />
      <input
        ref={appleHealthInputRef}
        type="file"
        accept=".xml,.csv,.json,text/xml,text/csv,application/json"
        className="hidden"
        onChange={handleAppleHealthFile}
      />

      {/* Editorial Top Rule Bar */}
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#171717]">
        <div className="flex items-baseline gap-1.5 min-w-0">
          <h1 className="text-[15px] font-bold tracking-tight text-[#171717] whitespace-nowrap shrink-0">
            設定
          </h1>
          <span className="font-mono text-[11px] text-[#57534E] whitespace-nowrap truncate">
            {localProfile.height || '—'}cm · {localProfile.weight || '—'}kg
          </span>
        </div>

        <div className="flex items-center border border-[#CFCBC0] rounded p-0.5 text-xs shrink-0">
          <button
            type="button"
            onClick={() => setSetupPage('home')}
            className={`px-2.5 py-0.5 rounded-sm font-medium transition-colors ${
              setupPage === 'home' ? 'bg-[#171717] text-[#F5F5F1]' : 'text-[#57534E]'
            }`}
          >
            {nativeIos ? '連接與資料' : '同步與 AI'}
          </button>
          <button
            type="button"
            onClick={() => setSetupPage('detail')}
            className={`px-2.5 py-0.5 rounded-sm font-medium transition-colors ${
              setupPage === 'detail' ? 'bg-[#171717] text-[#F5F5F1]' : 'text-[#57534E]'
            }`}
          >
            目標與範本
          </button>
        </div>
      </div>

      {/* Daily Quota Banner */}
      <div className="py-2 border-b border-[#DCDAD2] flex items-end justify-between gap-2">
        <div>
          <span className="text-xs text-[#57534E]">預設每日熱量及營養配額</span>
          <div className="flex items-baseline gap-2 mt-0.5 flex-wrap">
            <span className="font-mono text-[26px] leading-none font-bold text-[#171717]">
              {Math.round(localProfile.goalCalories || 0).toLocaleString()}
            </span>
            <span className="font-mono text-xs text-[#57534E]">
              KCAL · P {localProfile.goalProtein || 0}g · C {localProfile.goalCarbs || 0}g · F{' '}
              {localProfile.goalFats || 0}g
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {onOpenOnboarding && (
            <button
              type="button"
              onClick={() => {
                hapticLight();
                onOpenOnboarding();
              }}
              className="px-2 py-1.5 border border-[#CFCBC0] bg-[#ECEBE4] hover:border-[#171717] rounded text-xs font-medium text-[#171717] shrink-0"
              title="重新開啟 3 步快速初始設定精靈"
            >
              初始精靈
            </button>
          )}
          {setupPage === 'home' ? (
            <button
              type="button"
              onClick={() => setSetupPage('detail')}
              className="px-2.5 py-1.5 border border-[#CFCBC0] bg-[#FAF9F6] hover:border-[#171717] rounded text-xs font-medium text-[#171717] shrink-0"
            >
              修改目標 / 範本
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setShowSmartWizard(true)}
              className="px-2.5 py-1.5 bg-[#171717] text-[#F5F5F1] rounded text-xs font-semibold flex items-center gap-1 shrink-0"
            >
              <Calculator className="w-3.5 h-3.5" />
              <span>TDEE 計算</span>
            </button>
          )}
        </div>
      </div>

      {showSaveConfirm && (
        <div className="px-2.5 py-1.5 bg-[#EDF3EC] border border-[#B8D4BC] text-[#2E5A36] rounded text-xs font-medium flex items-center gap-1.5">
          <Check className="w-3.5 h-3.5" />
          <span>已更新個人目標設定</span>
        </div>
      )}

      {/* Supabase Account & Cloud Sync Card (shared across WebApp & iOS) */}
      {setupPage === 'home' && onOpenSupabaseAuth && (
        <section className="border border-[#171717] bg-[#FAF9F6] rounded p-3 space-y-2">
          <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[#DCDAD2]">
            <div className="flex items-baseline gap-2 min-w-0">
              <span className="font-mono text-xs text-[#78716C]">00</span>
              <h2 className="text-xs font-bold text-[#171717] truncate">
                Supabase 雲端帳號與飲食同步
              </h2>
            </div>
            <span
              className={`font-mono text-[11px] shrink-0 ${
                supabaseUserEmail
                  ? supabaseSyncState === 'error'
                    ? 'text-[#9F2F2D]'
                    : 'text-[#2E5A36]'
                  : 'text-[#78716C]'
              }`}
            >
              {supabaseUserEmail
                ? supabaseSyncState === 'syncing'
                  ? '同步中'
                  : supabaseSyncState === 'error'
                    ? '異常'
                    : '已登入'
                : supabaseConfigured
                  ? '未登入'
                  : '未設定'}
            </span>
          </div>

          {supabaseUserEmail ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-[#57534E] truncate">
                  帳號：<span className="font-mono text-[#171717]">{supabaseUserEmail}</span>
                </span>
                {supabaseUrl && (
                  <span className="font-mono text-[10px] text-[#78716C] shrink-0">
                    {supabaseConfigSource === 'env' ? 'ENV' : 'LOCAL'}
                  </span>
                )}
              </div>

              {supabaseMessage && (
                <p
                  className={`text-[11px] leading-snug ${
                    supabaseSyncState === 'error' ? 'text-[#9F2F2D]' : 'text-[#57534E]'
                  }`}
                >
                  {supabaseMessage}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                {onMigrateLocalToSupabase && (
                  <button
                    type="button"
                    disabled={isMigratingToSupabase}
                    onClick={onMigrateLocalToSupabase}
                    className="px-2.5 py-1.5 rounded bg-[#171717] text-[#F5F5F1] text-xs font-semibold flex items-center gap-1 disabled:opacity-50"
                  >
                    {isMigratingToSupabase && <Loader2 className="w-3 h-3 animate-spin" />}
                    <span>
                      {supabaseUnsyncedCount > 0
                        ? `將本地記錄同步上雲端（${supabaseUnsyncedCount}）`
                        : '將本地記錄同步上雲端'}
                    </span>
                  </button>
                )}
                {onSupabaseResync && (
                  <button
                    type="button"
                    disabled={supabaseSyncState === 'syncing'}
                    onClick={onSupabaseResync}
                    className="px-2.5 py-1.5 rounded border border-[#CFCBC0] bg-[#F5F5F1] hover:border-[#171717] text-xs font-medium text-[#171717] flex items-center gap-1 disabled:opacity-50"
                  >
                    <RefreshCw
                      className={`w-3 h-3 ${supabaseSyncState === 'syncing' ? 'animate-spin' : ''}`}
                    />
                    <span>重新同步</span>
                  </button>
                )}
                {onSupabaseSignOut && (
                  <button
                    type="button"
                    onClick={onSupabaseSignOut}
                    className="px-2.5 py-1.5 rounded border border-[#E6B8B7] bg-[#FDEBEC] text-[#9F2F2D] text-xs font-medium ml-auto"
                  >
                    登出
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] text-[#57534E] leading-relaxed">
                {supabaseConfigured
                  ? '目前為離線本機模式。登入後會自動讀寫 public.gym_nutrition_logs 與 public.profiles 目標。'
                  : '連接共用 Supabase 專案（支援 SUPABASE_URL / SUPABASE_ANON_KEY），登入支援 Email 密碼及 Magic Link。'}
              </p>
              <button
                type="button"
                onClick={onOpenSupabaseAuth}
                className="px-3 py-1.5 rounded bg-[#171717] text-[#F5F5F1] text-xs font-semibold shrink-0"
              >
                {supabaseConfigured ? '立即登入' : '連接並登入'}
              </button>
            </div>
          )}
        </section>
      )}

      {/* TAB 1: NATIVE iOS APP STORE LAYOUT (clean Apple-first order) vs WEB PWA LAYOUT (preserved intact) */}
      {setupPage === 'home' && nativeIos && (
        <div className="space-y-3">
          {/* iOS 01 · Apple Health (HealthKit) */}
          <section className="border border-[#CFCBC0] bg-[#FAF9F6] rounded p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[#DCDAD2]">
              <div className="flex items-baseline gap-2">
                <span className="font-mono text-xs text-[#78716C]">01</span>
                <h2 className="text-xs font-bold text-[#171717]">Apple Health 連動</h2>
              </div>
              <span
                className={`font-mono text-[10px] px-1.5 py-0.5 rounded-sm border ${
                  Object.keys(healthActivity).length > 0
                    ? 'bg-[#EDF3EC] text-[#2E5A36] border-[#B8D4BC]'
                    : 'bg-[#F5F5F1] text-[#78716C] border-[#DCDAD2]'
                }`}
              >
                {Object.keys(healthActivity).length > 0
                  ? `已同步 ${Object.keys(healthActivity).length} 日`
                  : '未連接'}
              </span>
            </div>

            <p className="text-xs text-[#57534E] leading-relaxed">
              直接從本機 Apple Health 讀取最近 14 日的{' '}
              <span className="font-semibold text-[#171717]">
                體重、體脂、睡眠、步數、動態熱量及運動分鐘
              </span>
              ，資料只會保留在此 iPhone 內。
            </p>

            {Object.keys(healthActivity).length > 0 && (() => {
              const latestKey = Object.keys(healthActivity).sort().slice(-1)[0];
              const latestAct = healthActivity[latestKey];
              return (
                <p className="font-mono text-[11px] text-[#171717] bg-[#ECEBE4] px-2.5 py-1.5 rounded-sm">
                  最新同步（{latestKey}）：
                  {latestAct?.steps != null ? ` ${latestAct.steps.toLocaleString()} 步` : ''}
                  {latestAct?.activeCalories != null ? ` · 動態 ${latestAct.activeCalories} kcal` : ''}
                  {latestAct?.exerciseMinutes != null ? ` · 運動 ${latestAct.exerciseMinutes}m` : ''}
                </p>
              );
            })()}

            <button
              type="button"
              disabled={appleHealthSyncState === 'syncing'}
              onClick={() => {
                hapticLight();
                onSyncAppleHealth?.();
              }}
              className="w-full py-2.5 px-3 bg-[#171717] text-[#F5F5F1] rounded text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-40"
            >
              {appleHealthSyncState === 'syncing' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
              ) : (
                <RefreshCw className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>連接並同步 Apple Health</span>
            </button>

            {appleHealthMessage && (
              <div
                className={`px-2.5 py-2 rounded text-xs font-medium border leading-relaxed ${
                  appleHealthSyncState === 'error'
                    ? 'bg-[#FDEBEC] text-[#9F2F2D] border-[#E6B8B7]'
                    : 'bg-[#EDF3EC] text-[#2E5A36] border-[#B8D4BC]'
                }`}
              >
                {appleHealthMessage}
              </div>
            )}

            <div className="flex items-center justify-between py-1.5 border-t border-[#DCDAD2]">
              <div>
                <p className="text-xs font-semibold text-[#171717]">
                  將活動熱量計入每日淨熱量
                </p>
                <p className="text-[11px] text-[#78716C]">
                  如每日目標已包含運動量建議關閉，避免重覆計算
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setAppSettings?.((prev) => ({
                    ...(prev || {}),
                    includeAppleHealthBurnInNet: !prev?.includeAppleHealthBurnInNet,
                  }))
                }
                className={`w-10 h-5 rounded-sm border transition-colors relative shrink-0 ${
                  appSettings?.includeAppleHealthBurnInNet
                    ? 'bg-[#171717] border-[#171717]'
                    : 'bg-[#ECEBE4] border-[#CFCBC0]'
                }`}
                aria-label="Toggle Apple Health burn in net calories"
              >
                <span
                  className={`block w-3.5 h-3.5 rounded-sm transition-transform ${
                    appSettings?.includeAppleHealthBurnInNet
                      ? 'bg-[#F5F5F1] translate-x-5'
                      : 'bg-[#57534E] translate-x-0.5'
                  }`}
                />
              </button>
            </div>
          </section>

          {/* iOS 02 · Backup & Export (Files / iCloud Drive via Share Sheet) */}
          <section className="border border-[#CFCBC0] bg-[#FAF9F6] rounded p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[#DCDAD2]">
              <div className="flex items-baseline gap-2">
                <span className="font-mono text-xs text-[#78716C]">02</span>
                <h2 className="text-xs font-bold text-[#171717]">備份與匯出（檔案 / iCloud）</h2>
              </div>
              <span className="font-mono text-[11px] text-[#78716C]">輕量 JSON (&lt;1MB)</span>
            </div>

            <p className="font-mono text-[11px] text-[#57534E] leading-relaxed">
              本機紀錄：{foodLogs.length} 餐飲 · {workouts.length} 訓練 · {workoutTemplates.length}{' '}
              訓練範本 · {presets.length} 營養範本 · {weightEntries.length} 體重 ·{' '}
              {sleepEntries.length} 睡眠 · {Object.keys(healthActivity).length} 活動日
            </p>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleImportClick('system')}
                className="py-2 px-3 bg-[#171717] text-[#F5F5F1] rounded text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>載入備份還原</span>
              </button>
              <button
                type="button"
                onClick={exportSystemBackup}
                className="py-2 px-3 border border-[#CFCBC0] bg-[#ECEBE4] hover:border-[#171717] text-[#171717] rounded text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>備份至檔案 / iCloud</span>
              </button>
            </div>

            <div className="pt-2 border-t border-[#DCDAD2] flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => appleHealthInputRef.current?.click()}
                className="px-2.5 py-1 border border-[#CFCBC0] bg-[#F5F5F1] hover:border-[#171717] rounded text-[11px] font-medium text-[#171717]"
              >
                匯入 Apple Health 檔案 (XML/CSV)
              </button>
              <button
                type="button"
                onClick={() => setShowCsvMenu((v) => !v)}
                className="px-2.5 py-1 border border-[#CFCBC0] bg-[#F5F5F1] hover:border-[#171717] rounded text-[11px] font-medium text-[#57534E]"
              >
                {showCsvMenu ? '收起 CSV 報表' : '匯出 CSV 報表'}
              </button>
            </div>

            {showCsvMenu && (
              <div className="grid grid-cols-2 gap-1.5 pt-1">
                {(
                  [
                    ['nutrition', '飲食紀錄 CSV'],
                    ['training', '訓練紀錄 CSV'],
                    ['weight', '體重紀錄 CSV'],
                    ['sleep', '睡眠紀錄 CSV'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => exportToCSV(key)}
                    className="py-1.5 px-2 border border-[#CFCBC0] bg-[#F5F5F1] hover:border-[#171717] rounded text-[11px] font-mono text-[#171717]"
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}

            {appleImportMsg && (
              <div className="px-2.5 py-2 rounded text-xs font-medium border bg-[#EDF3EC] text-[#2E5A36] border-[#B8D4BC]">
                {appleImportMsg}
              </div>
            )}

            {importStatus && (
              <div
                className={`px-2.5 py-2 rounded text-xs font-medium border ${
                  importStatus.type === 'success'
                    ? 'bg-[#EDF3EC] text-[#2E5A36] border-[#B8D4BC]'
                    : 'bg-[#FDEBEC] text-[#9F2F2D] border-[#E6B8B7]'
                }`}
              >
                {importStatus.message}
              </div>
            )}
          </section>

          {/* iOS 03 · Privacy & Data Deletion */}
          <section className="border border-[#CFCBC0] bg-[#FAF9F6] rounded p-3 space-y-2.5">
            <div className="flex items-center justify-between pb-1.5 border-b border-[#DCDAD2]">
              <div className="flex items-baseline gap-2">
                <span className="font-mono text-xs text-[#78716C]">03</span>
                <h2 className="text-xs font-bold text-[#171717]">資料與私隱</h2>
              </div>
              <a
                href="./privacy.html"
                target="_blank"
                rel="noopener noreferrer"
                className="font-mono text-[11px] text-[#57534E] underline hover:text-[#171717]"
              >
                私隱政策 ↗
              </a>
            </div>
            <p className="text-[11px] text-[#57534E] leading-relaxed">
              所有紀錄預設只儲存在你的 iPhone 本機，免登入、無廣告追蹤。如需重置 App，可於下方一次清空所有本機資料。
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {confirmClearAllStep === 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    setClearAllDoneMsg(null);
                    setConfirmClearAllStep(1);
                  }}
                  className="px-3 py-1.5 border border-[#E6B8B7] bg-[#FDEBEC] text-[#9F2F2D] rounded text-xs font-semibold"
                >
                  清除所有本機資料
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        setFoodLogs?.([]);
                        setFavorites?.([]);
                        setWorkouts?.([]);
                        setWorkoutTemplates?.([]);
                        setWeightEntries?.([]);
                        setSleepEntries?.([]);
                        setDailyGoals?.({});
                        setHealthActivity?.({});
                        setCustomExercises?.([]);
                        const keysToClear = [
                          'fitness_profile',
                          'fitness_food_logs',
                          'fitness_favorites',
                          'fitness_workouts',
                          'fitness_workout_templates',
                          'fitness_macro_presets',
                          'fitness_weight_entries',
                          'fitness_sleep_entries',
                          'fitness_daily_goals',
                          'fitness_custom_exercises',
                          'fitness_app_settings',
                          'fitness_health_activity',
                          'fitness_machine_photos',
                          'fittracker_openrouter_key',
                          'fittracker_openrouter_tier',
                          'fittracker_gate',
                          'fittracker_cloud_config',
                          'fittracker_onboarding_done',
                        ];
                        if (window.indexedDB) {
                          const req = indexedDB.deleteDatabase('fitness_tracker_db');
                          await new Promise<void>((resolve) => {
                            req.onsuccess = () => resolve();
                            req.onerror = () => resolve();
                            req.onblocked = () => resolve();
                          });
                        }
                        keysToClear.forEach((k) => {
                          try {
                            localStorage.removeItem(k);
                          } catch {}
                        });
                        setConfirmClearAllStep(0);
                        setClearAllDoneMsg('已清空所有本機資料，即將重新載入...');
                        setTimeout(() => window.location.reload(), 600);
                      } catch {
                        setConfirmClearAllStep(0);
                        setClearAllDoneMsg('清除失敗，請稍後再試。');
                      }
                    }}
                    className="px-3 py-1.5 bg-[#9F2F2D] text-[#F5F5F1] rounded text-xs font-semibold"
                  >
                    確定永久刪除全部資料
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClearAllStep(0)}
                    className="px-2.5 py-1.5 border border-[#CFCBC0] bg-[#F5F5F1] text-[#57534E] rounded text-xs"
                  >
                    取消
                  </button>
                </>
              )}
            </div>
            {clearAllDoneMsg && (
              <p className="text-[11px] font-medium text-[#2E5A36]">{clearAllDoneMsg}</p>
            )}
          </section>

          {/* iOS Advanced Accordion: Optional BYO AI Key & Optional GitHub Sync */}
          <section className="border border-[#DCDAD2] bg-[#FAF9F6] rounded p-3 space-y-2.5">
            <button
              type="button"
              onClick={() => {
                hapticLight();
                setShowIosAdvanced((v) => !v);
              }}
              className="w-full flex items-center justify-between gap-2 text-left"
            >
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#171717]">進階選項（自訂 AI Key / 跨裝置同步）</p>
                <p className="text-[11px] text-[#78716C] mt-0.5 truncate">
                  {aiKey.trim() ? '已連接個人 AI Key' : '一般使用無需設定，進階用戶選填'}
                </p>
              </div>
              <span className="font-mono text-xs text-[#57534E] underline shrink-0">
                {showIosAdvanced ? '收起' : '展開'}
              </span>
            </button>

            {showIosAdvanced && (
              <div className="space-y-3 pt-2.5 border-t border-[#DCDAD2]">
                {/* Optional BYO AI Key */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#171717]">個人 AI 服務 Key（選填）</span>
                    <span className="font-mono text-[10px] text-[#78716C]">僅存於此裝置</span>
                  </div>
                  <p className="text-[11px] text-[#57534E] leading-relaxed">
                    貼入 Google Gemini API Key（<span className="font-mono">AQ....</span> / <span className="font-mono">AIza...</span>，推薦）或 OpenRouter Key（<span className="font-mono">sk-or-...</span>），即可啟用 AI 拆件估營養、廣東話飲食顧問及 AI 認器械；不設定亦可正常使用所有紀錄與圖譜功能。
                  </p>
                  <div className="flex gap-1.5">
                    <input
                      type="password"
                      autoComplete="off"
                      placeholder="貼入 Gemini Key (AQ... / AIza...) 或 sk-or-..."
                      value={aiKey}
                      onChange={(e) => {
                        setAiKey(e.target.value);
                        saveAiApiKey(e.target.value);
                      }}
                      className="flex-1 min-w-0 px-2.5 py-1.5 bg-[#F5F5F1] border border-[#CFCBC0] focus:border-[#171717] rounded font-mono text-xs outline-none"
                    />
                    <button
                      type="button"
                      disabled={!aiKey.trim() || isTestingAi}
                      onClick={handleTestAiConnection}
                      className="px-3 py-1.5 bg-[#171717] text-[#F5F5F1] rounded text-xs font-semibold shrink-0 disabled:opacity-40 flex items-center gap-1"
                    >
                      {isTestingAi && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      <span>{isTestingAi ? '測試中' : '測試'}</span>
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setAiTier('auto');
                        saveAiModelTier('auto');
                      }}
                      className={`py-1.5 px-2 rounded text-xs font-medium border ${
                        aiTier === 'auto'
                          ? 'bg-[#171717] text-[#F5F5F1] border-[#171717]'
                          : 'bg-[#F5F5F1] text-[#57534E] border-[#CFCBC0]'
                      }`}
                    >
                      {activeAiProvider === 'gemini' ? '精準優先（Gemini Helium）' : '自動（優先高速模型）'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAiTier('free');
                        saveAiModelTier('free');
                      }}
                      className={`py-1.5 px-2 rounded text-xs font-medium border ${
                        aiTier === 'free'
                          ? 'bg-[#171717] text-[#F5F5F1] border-[#171717]'
                          : 'bg-[#F5F5F1] text-[#57534E] border-[#CFCBC0]'
                      }`}
                    >
                      {activeAiProvider === 'gemini' ? '極速省額（Flash-Lite）' : '純免費模型（$0）'}
                    </button>
                  </div>
                  {activeAiProvider === 'gemini' && (
                    <div>
                      <label className="block text-[10px] text-[#78716C] mb-1">
                        自訂代理網址（選填；目前自動行：{getActiveGeminiRouteLabel()}）
                      </label>
                      <input
                        type="url"
                        autoCapitalize="none"
                        autoCorrect="off"
                        spellCheck={false}
                        placeholder="留空 = 自動香港免 VPN（東京中轉）"
                        value={geminiBaseUrl}
                        onChange={(e) => {
                          setGeminiBaseUrl(e.target.value);
                          saveGeminiBaseUrl(e.target.value);
                        }}
                        className="w-full px-2.5 py-1.5 bg-[#F5F5F1] border border-[#CFCBC0] focus:border-[#171717] rounded font-mono text-[11px] outline-none"
                      />
                    </div>
                  )}
                  {aiTestMsg && (
                    <div
                      className={`px-2.5 py-2 rounded text-xs font-medium border ${
                        aiTestMsg.ok
                          ? 'bg-[#EDF3EC] text-[#2E5A36] border-[#B8D4BC]'
                          : 'bg-[#FDEBEC] text-[#9F2F2D] border-[#E6B8B7]'
                      }`}
                    >
                      {aiTestMsg.text}
                    </div>
                  )}
                </div>

                {/* Optional GitHub Private Repo Sync */}
                <div className="space-y-2 pt-2.5 border-t border-[#DCDAD2]">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#171717]">私人 GitHub 倉庫同步（選填）</span>
                    <button
                      type="button"
                      onClick={() => setShowAdvancedGitHubSync((v) => !v)}
                      className="font-mono text-[11px] text-[#57534E] underline"
                    >
                      {showAdvancedGitHubSync ? '收起' : '設定'}
                    </button>
                  </div>
                  {showAdvancedGitHubSync && (
                    <div className="space-y-2">
                      <input
                        type="text"
                        autoCapitalize="none"
                        autoCorrect="off"
                        spellCheck={false}
                        placeholder="username/fittracker-backup"
                        value={cloudConfig?.repo ?? ''}
                        onChange={(e) => onUpdateCloudConfig?.({ repo: e.target.value })}
                        className="w-full px-2.5 py-1.5 bg-[#F5F5F1] border border-[#CFCBC0] focus:border-[#171717] rounded font-mono text-xs outline-none"
                      />
                      <input
                        type="password"
                        autoComplete="off"
                        placeholder="GitHub Fine-grained Token (github_pat_...)"
                        value={cloudConfig?.token ?? ''}
                        onChange={(e) => onUpdateCloudConfig?.({ token: e.target.value })}
                        className="w-full px-2.5 py-1.5 bg-[#F5F5F1] border border-[#CFCBC0] focus:border-[#171717] rounded font-mono text-xs outline-none"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          disabled={!cloudConfig?.token || cloudSyncState === 'pushing' || cloudSyncState === 'pulling'}
                          onClick={() => onCloudPush?.()}
                          className="py-1.5 px-2.5 bg-[#171717] text-[#F5F5F1] rounded text-xs font-semibold disabled:opacity-40"
                        >
                          {cloudSyncState === 'pushing' ? '上傳中...' : '上傳雲端'}
                        </button>
                        <button
                          type="button"
                          disabled={!cloudConfig?.token || cloudSyncState === 'pushing' || cloudSyncState === 'pulling'}
                          onClick={() => onCloudPull?.('merge')}
                          className="py-1.5 px-2.5 border border-[#CFCBC0] bg-[#ECEBE4] text-[#171717] rounded text-xs font-semibold disabled:opacity-40"
                        >
                          {cloudSyncState === 'pulling' ? '同步中...' : '合併雲端'}
                        </button>
                      </div>
                      {cloudMessage && (
                        <p className="text-[11px] text-[#57534E]">{cloudMessage}</p>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 1 (WEB APP / PWA): CLOUD SYNC, AI & BACKUPS — preserved 100% intact for Jimmy's Mac/iPhone Web workflow */}
      {setupPage === 'home' && !nativeIos && (
        <div className="space-y-3">
          {/* 01 · Direct Gemini / OpenRouter AI */}
          <section className="border border-[#CFCBC0] bg-[#FAF9F6] rounded p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[#DCDAD2]">
              <div className="flex items-baseline gap-2">
                <span className="font-mono text-xs text-[#78716C]">01</span>
                <h2 className="text-xs font-bold text-[#171717]">
                  AI 營養估算（Gemini 直連／OpenRouter）
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowAiSettings((v) => !v)}
                className="font-mono text-xs text-[#171717] underline shrink-0"
              >
                {showAiSettings ? '收起' : aiKey.trim() ? '更改 Key' : '設定 Key'}
              </button>
            </div>

            <p className="text-xs text-[#57534E] leading-relaxed">
              {aiKey.trim()
                ? activeAiProvider === 'gemini'
                  ? `已啟用 Google Gemini（${getActiveGeminiRouteLabel()} · ${
                      aiTier === 'free' ? '極速省額：Flash-Lite' : '精準優先：Gemini Helium'
                    }），支援逐項拆件估營養、油醬校正及一鍵重估。`
                  : `已設定 OpenRouter Key（${
                      aiTier === 'free'
                        ? '純免費 $0 模型'
                        : '自動：優先付費 Vision / 無餘額轉免費後備'
                    }），支援 iPhone 影相及文字估卡路里。`
                : '支援直接貼入 Google Gemini API Key（AIza...，推薦自用）或 OpenRouter Key（sk-or-...），Key 只留喺呢部機 localStorage。'}
            </p>

            {showAiSettings && (
              <div className="space-y-2.5 pt-2 border-t border-[#DCDAD2]">
                <div>
                  <label className="block text-[11px] text-[#57534E] mb-1">
                    API Key（支援 Gemini <span className="font-mono">AQ... / AIza...</span> 或 OpenRouter <span className="font-mono">sk-or-...</span>，不會寫入雲端或備份檔）
                  </label>
                  <div className="flex gap-1.5">
                    <input
                      type="password"
                      autoComplete="off"
                      placeholder="貼入 Gemini Key (AQ... / AIza...) 或 sk-or-v1-..."
                      value={aiKey}
                      onChange={(e) => {
                        setAiKey(e.target.value);
                        saveAiApiKey(e.target.value);
                      }}
                      className="flex-1 min-w-0 px-2.5 py-1.5 bg-[#F5F5F1] border border-[#CFCBC0] focus:border-[#171717] rounded font-mono text-xs outline-none"
                    />
                    <button
                      type="button"
                      disabled={!aiKey.trim() || isTestingAi}
                      onClick={handleTestAiConnection}
                      className="px-3 py-1.5 bg-[#171717] text-[#F5F5F1] rounded text-xs font-semibold shrink-0 disabled:opacity-40 flex items-center gap-1"
                    >
                      {isTestingAi && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      <span>{isTestingAi ? '測試中' : '測試 AI'}</span>
                    </button>
                  </div>
                  <p className="text-[11px] text-[#78716C] mt-1.5 leading-snug">
                    1. 個人自用推薦直接去{' '}
                    <a
                      href="https://aistudio.google.com/apikey"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#171717] underline font-medium"
                    >
                      aistudio.google.com/apikey
                    </a>{' '}
                    建立 Gemini API Key（<span className="font-mono">AIza...</span>），已自動經東京節點中轉，<span className="font-semibold text-[#171717]">香港免開 VPN 即用</span>。
                    <br />
                    2. 亦相容{' '}
                    <a
                      href="https://openrouter.ai/keys"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#171717] underline font-medium"
                    >
                      openrouter.ai/keys
                    </a>{' '}
                    （免 VPN 香港直連）。
                  </p>
                </div>

                <div>
                  <label className="block text-[11px] text-[#57534E] mb-1">
                    模型模式（目前偵測：{activeAiProvider === 'gemini' ? 'Google Gemini' : 'OpenRouter'}）
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setAiTier('auto');
                        saveAiModelTier('auto');
                      }}
                      className={`py-1.5 px-2 rounded text-xs font-medium border transition-colors ${
                        aiTier === 'auto'
                          ? 'bg-[#171717] text-[#F5F5F1] border-[#171717]'
                          : 'bg-[#F5F5F1] text-[#57534E] border-[#CFCBC0]'
                      }`}
                    >
                      {activeAiProvider === 'gemini' ? '精準優先（Gemini Helium）' : '自動（付費 + 免費後備）'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAiTier('free');
                        saveAiModelTier('free');
                      }}
                      className={`py-1.5 px-2 rounded text-xs font-medium border transition-colors ${
                        aiTier === 'free'
                          ? 'bg-[#171717] text-[#F5F5F1] border-[#171717]'
                          : 'bg-[#F5F5F1] text-[#57534E] border-[#CFCBC0]'
                      }`}
                    >
                      {activeAiProvider === 'gemini' ? '極速省額（Flash-Lite）' : '純免費模型（$0）'}
                    </button>
                  </div>
                </div>

                {activeAiProvider === 'gemini' && (
                  <div>
                    <label className="block text-[11px] text-[#57534E] mb-1">
                      自訂 Gemini 代理網址（選填，留空即自動：{getActiveGeminiRouteLabel()}）
                    </label>
                    <input
                      type="url"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      placeholder="留空 = 自動香港免 VPN（東京中轉）"
                      value={geminiBaseUrl}
                      onChange={(e) => {
                        setGeminiBaseUrl(e.target.value);
                        saveGeminiBaseUrl(e.target.value);
                      }}
                      className="w-full px-2.5 py-1.5 bg-[#F5F5F1] border border-[#CFCBC0] focus:border-[#171717] rounded font-mono text-xs outline-none"
                    />
                  </div>
                )}
              </div>
            )}

            {aiTestMsg && (
              <div
                className={`px-2.5 py-2 rounded text-xs font-medium border ${
                  aiTestMsg.ok
                    ? 'bg-[#EDF3EC] text-[#2E5A36] border-[#B8D4BC]'
                    : 'bg-[#FDEBEC] text-[#9F2F2D] border-[#E6B8B7]'
                }`}
              >
                {aiTestMsg.text}
              </div>
            )}
          </section>

          {/* 02 · GitHub Private Repo Cloud Backup & Sync (Collapsible optional power-user card in native iOS App Store build) */}
          <section className="border border-[#CFCBC0] bg-[#FAF9F6] rounded p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[#DCDAD2]">
              <div className="flex items-baseline gap-2">
                <span className="font-mono text-xs text-[#78716C]">02</span>
                <h2 className="text-xs font-bold text-[#171717]">
                  {nativeIos ? '進階跨裝置同步（GitHub 私人倉庫，選填）' : 'GitHub 私人雲端同步（iPhone ⇄ Mac）'}
                </h2>
              </div>
              {nativeIos && !showAdvancedGitHubSync ? (
                <button
                  type="button"
                  onClick={() => setShowAdvancedGitHubSync(true)}
                  className="font-mono text-xs text-[#57534E] underline shrink-0"
                >
                  展開進階選項
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowCloudSettings((v) => !v)}
                  className="font-mono text-xs text-[#171717] underline shrink-0"
                >
                  {showCloudSettings ? '收起' : cloudConfig?.token ? '更改 Token' : '設定 Token'}
                </button>
              )}
            </div>

            {nativeIos && !showAdvancedGitHubSync ? (
              <p className="text-[11px] text-[#78716C] leading-relaxed">
                一般使用無需設定；你可直接用下方「備份至檔案 / iCloud」備份資料。進階用戶亦可展開連接個人私人 GitHub 倉庫同步。
              </p>
            ) : (
              <>

            {cloudMeta ? (
              <p className="font-mono text-[11px] text-[#57534E] leading-relaxed">
                雲端最新：
                {new Date(cloudMeta.exportTimestamp).toLocaleString('zh-HK', {
                  month: 'numeric',
                  day: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                  hour12: false,
                })}
                （{cloudMeta.device}）· {cloudMeta.counts.foodLogs} 餐飲 ·{' '}
                {cloudMeta.counts.workouts} 訓練 · {cloudMeta.counts.workoutTemplates} 範本
              </p>
            ) : (
              <p className="text-xs text-[#57534E] leading-relaxed">
                {cloudConfig?.token
                  ? '已連接私人 GitHub 倉庫，可一鍵備份或雙向同步 iPhone ⇄ Mac。'
                  : '用私人 GitHub Repo（0xckhong/fittracker-backup）免費雙向同步 iPhone ⇄ Mac mini。'}
              </p>
            )}

            {showCloudSettings && (
              <div className="space-y-2 pt-2 border-t border-[#DCDAD2]">
                <div>
                  <label className="block text-[11px] text-[#57534E] mb-1">
                    Private Repo（必須為私人倉庫）
                  </label>
                  <input
                    type="text"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    placeholder={DEFAULT_CLOUD_REPO}
                    value={cloudConfig?.repo ?? DEFAULT_CLOUD_REPO}
                    onChange={(e) => onUpdateCloudConfig?.({ repo: e.target.value })}
                    className="w-full px-2.5 py-1.5 bg-[#F5F5F1] border border-[#CFCBC0] focus:border-[#171717] rounded font-mono text-xs outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#57534E] mb-1">
                    GitHub Fine-grained Token（只留喺呢部機）
                  </label>
                  <div className="flex gap-1.5">
                    <input
                      type="password"
                      autoComplete="off"
                      placeholder="貼入 github_pat_... 或 ghp_..."
                      value={cloudConfig?.token ?? ''}
                      onChange={(e) => onUpdateCloudConfig?.({ token: e.target.value })}
                      className="flex-1 min-w-0 px-2.5 py-1.5 bg-[#F5F5F1] border border-[#CFCBC0] focus:border-[#171717] rounded font-mono text-xs outline-none"
                    />
                    {cloudConfig?.token && (
                      <>
                        <button
                          type="button"
                          onClick={handleCopyCloudToken}
                          className="px-2.5 py-1.5 border border-[#CFCBC0] bg-[#ECEBE4] hover:border-[#171717] text-[#171717] rounded text-xs font-semibold shrink-0 flex items-center gap-1"
                        >
                          {copiedCloudToken ? (
                            <Check className="w-3.5 h-3.5 text-[#2E5A36]" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          <span>{copiedCloudToken ? '已複製' : '複製'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setShowCloudSettings(false);
                            onCheckCloud?.();
                          }}
                          className="px-3 py-1.5 bg-[#171717] text-[#F5F5F1] rounded text-xs font-semibold shrink-0"
                        >
                          測試連線
                        </button>
                      </>
                    )}
                  </div>
                  <p className="text-[11px] text-[#78716C] mt-1 leading-snug">
                    GitHub → Developer settings → Fine-grained tokens → 只授權{' '}
                    <code className="font-mono bg-[#ECEBE4] px-1 rounded-sm">
                      fittracker-backup
                    </code>{' '}
                    的 <code className="font-mono bg-[#ECEBE4] px-1 rounded-sm">Contents: Read and write</code>。
                  </p>
                </div>
              </div>
            )}

            <div className="flex items-center justify-between py-1.5 border-t border-[#DCDAD2]">
              <div>
                <p className="text-xs font-semibold text-[#171717]">自動背景同步</p>
                <p className="text-[11px] text-[#78716C]">改完紀錄自動上傳，開 App 自動拉取新版</p>
              </div>
              <button
                type="button"
                disabled={!cloudConfig?.token}
                onClick={() => onUpdateCloudConfig?.({ autoSync: !cloudConfig?.autoSync })}
                className={`w-10 h-5 rounded-sm border transition-colors relative shrink-0 disabled:opacity-40 ${
                  cloudConfig?.autoSync
                    ? 'bg-[#171717] border-[#171717]'
                    : 'bg-[#ECEBE4] border-[#CFCBC0]'
                }`}
                aria-label="Toggle automatic cloud sync"
              >
                <span
                  className={`block w-3.5 h-3.5 rounded-sm transition-transform ${
                    cloudConfig?.autoSync
                      ? 'bg-[#F5F5F1] translate-x-5'
                      : 'bg-[#57534E] translate-x-0.5'
                  }`}
                />
              </button>
            </div>

            {!confirmCloudPull ? (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={
                    !cloudConfig?.token ||
                    cloudSyncState === 'pushing' ||
                    cloudSyncState === 'pulling'
                  }
                  onClick={() => onCloudPush?.()}
                  className="py-2 px-3 bg-[#171717] text-[#F5F5F1] rounded text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-40"
                >
                  {cloudSyncState === 'pushing' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Cloud className="w-3.5 h-3.5" />
                  )}
                  <span>儲存上雲端</span>
                </button>
                <button
                  type="button"
                  disabled={
                    !cloudConfig?.token ||
                    cloudSyncState === 'pushing' ||
                    cloudSyncState === 'pulling'
                  }
                  onClick={() => {
                    const hasLocal = foodLogs.length + workouts.length + weightEntries.length > 0;
                    if (!hasLocal) {
                      onCloudPull?.('replace');
                    } else {
                      setConfirmCloudPull(true);
                    }
                  }}
                  className="py-2 px-3 border border-[#CFCBC0] bg-[#ECEBE4] hover:border-[#171717] text-[#171717] rounded text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-40"
                >
                  {cloudSyncState === 'pulling' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <RefreshCw className="w-3.5 h-3.5" />
                  )}
                  <span>從雲端同步</span>
                </button>
              </div>
            ) : (
              <div className="p-2.5 border border-[#171717] bg-[#F5F5F1] rounded space-y-2">
                <p className="text-xs font-semibold text-[#171717]">
                  本機已有紀錄，請選擇同步方式：
                </p>
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmCloudPull(false);
                      onCloudPull?.('replace');
                    }}
                    className="py-1.5 px-2 bg-[#171717] text-[#F5F5F1] rounded text-xs font-semibold"
                  >
                    以雲端為準
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmCloudPull(false);
                      onCloudPull?.('merge');
                    }}
                    className="py-1.5 px-2 border border-[#CFCBC0] bg-[#FAF9F6] text-[#171717] rounded text-xs font-medium"
                  >
                    合併兩邊
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmCloudPull(false)}
                    className="py-1.5 px-2 text-[#57534E] text-xs"
                  >
                    取消
                  </button>
                </div>
              </div>
            )}

            {cloudMessage && (
              <div
                className={`px-2.5 py-2 rounded text-xs font-medium border ${
                  cloudSyncState === 'error'
                    ? 'bg-[#FDEBEC] text-[#9F2F2D] border-[#E6B8B7]'
                    : 'bg-[#EDF3EC] text-[#2E5A36] border-[#B8D4BC]'
                }`}
              >
                {cloudMessage}
              </div>
            )}
              </>
            )}
          </section>

          {/* 03 · Apple Health Sync (Native HealthKit on iOS App; Shortcuts Cloud Sync on Web/PWA) */}
          <section className="border border-[#CFCBC0] bg-[#FAF9F6] rounded p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[#DCDAD2]">
              <div className="flex items-baseline gap-2">
                <span className="font-mono text-xs text-[#78716C]">03</span>
                <h2 className="text-xs font-bold text-[#171717]">
                  {nativeIos
                    ? 'Apple Health 原生同步（HealthKit）'
                    : 'Apple Health 雲端同步（一鍵補齊 7 日數據）'}
                </h2>
              </div>
              {!nativeIos && (
                <button
                  type="button"
                  onClick={() => setShowHealthGuide((v) => !v)}
                  className="font-mono text-xs font-semibold text-[#171717] underline shrink-0"
                >
                  {showHealthGuide ? '收起教學' : '詳細設定教學'}
                </button>
              )}
            </div>

            {nativeIos ? (
              <>
                <p className="text-xs text-[#57534E] leading-relaxed">
                  直接透過 iOS 原生 HealthKit 讀取最近{' '}
                  <span className="font-semibold text-[#171717]">
                    14 日體重、體脂率、過夜睡眠、步數、動態熱量消耗及運動分鐘
                  </span>
                  ，所有健康資料只儲存在你的 iPhone 本機，免安裝捷徑、免設定雲端帳號。
                </p>

                {Object.keys(healthActivity).length > 0 && (() => {
                  const latestKey = Object.keys(healthActivity).sort().slice(-1)[0];
                  const latestAct = healthActivity[latestKey];
                  return (
                    <p className="font-mono text-[11px] text-[#171717] bg-[#ECEBE4] px-2.5 py-1.5 rounded-sm">
                      最新同步（{latestKey}）：
                      {latestAct?.steps != null ? ` ${latestAct.steps.toLocaleString()} 步` : ''}
                      {latestAct?.activeCalories != null ? ` · 動態 ${latestAct.activeCalories} kcal` : ''}
                      {latestAct?.exerciseMinutes != null ? ` · 運動 ${latestAct.exerciseMinutes}m` : ''}
                    </p>
                  );
                })()}

                <button
                  type="button"
                  disabled={appleHealthSyncState === 'syncing'}
                  onClick={() => {
                    hapticLight();
                    onSyncAppleHealth?.();
                  }}
                  className="w-full py-2.5 px-3 bg-[#171717] text-[#F5F5F1] rounded text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-40"
                >
                  {appleHealthSyncState === 'syncing' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                  ) : (
                    <RefreshCw className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span>連接並同步 Apple Health（最近 14 日）</span>
                </button>

                {appleHealthMessage && (
                  <div
                    className={`px-2.5 py-2 rounded text-xs font-medium border leading-relaxed ${
                      appleHealthSyncState === 'error'
                        ? 'bg-[#FDEBEC] text-[#9F2F2D] border-[#E6B8B7]'
                        : 'bg-[#EDF3EC] text-[#2E5A36] border-[#B8D4BC]'
                    }`}
                  >
                    {appleHealthMessage}
                  </div>
                )}

                <div className="flex items-center justify-between py-1.5 border-t border-[#DCDAD2]">
                  <div>
                    <p className="text-xs font-semibold text-[#171717]">
                      將 Apple Health 活動消耗計入每日淨熱量
                    </p>
                    <p className="text-[11px] text-[#78716C]">
                      如 TDEE 已包含運動倍數建議關閉，避免重覆增加卡路里配額
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setAppSettings?.((prev) => ({
                        ...(prev || {}),
                        includeAppleHealthBurnInNet: !prev?.includeAppleHealthBurnInNet,
                      }))
                    }
                    className={`w-10 h-5 rounded-sm border transition-colors relative shrink-0 ${
                      appSettings?.includeAppleHealthBurnInNet
                        ? 'bg-[#171717] border-[#171717]'
                        : 'bg-[#ECEBE4] border-[#CFCBC0]'
                    }`}
                    aria-label="Toggle Apple Health burn in net calories"
                  >
                    <span
                      className={`block w-3.5 h-3.5 rounded-sm transition-transform ${
                        appSettings?.includeAppleHealthBurnInNet
                          ? 'bg-[#F5F5F1] translate-x-5'
                          : 'bg-[#57534E] translate-x-0.5'
                      }`}
                    />
                  </button>
                </div>
              </>
            ) : (
              <>

            <p className="text-xs text-[#57534E] leading-relaxed">
              透過 iPhone 內置「捷徑 (Shortcuts)」一次過讀取{' '}
              <span className="font-semibold text-[#171717]">
                最近 7 日步數、動態能量、運動分鐘、過夜睡眠，以及最近 30 日體重與體脂率
              </span>
              ，上傳至私人 GitHub 倉庫{' '}
              <code className="font-mono bg-[#ECEBE4] px-1 rounded-sm">apple-health.json</code>
              ；喺 iPhone 或 Mac 一開 App 即自動合併。
            </p>

            {/* Live Prerequisites Checklist */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px]">
              <div
                className={`px-2.5 py-1.5 rounded-sm border flex items-center gap-1.5 ${
                  cloudConfig?.token?.trim()
                    ? 'bg-[#EDF3EC] text-[#2E5A36] border-[#B8D4BC]'
                    : 'bg-[#FBF3E4] text-[#8A5A19] border-[#E6CFA8]'
                }`}
              >
                <span className="font-mono font-bold shrink-0">
                  {cloudConfig?.token?.trim() ? '✓' : '1'}
                </span>
                <span className="truncate">
                  {cloudConfig?.token?.trim()
                    ? `已連接 Token（${cloudConfig.repo || DEFAULT_CLOUD_REPO}）`
                    : '請先喺上方「02 雲端同步」貼入 GitHub Token'}
                </span>
              </div>
              <div
                className={`px-2.5 py-1.5 rounded-sm border flex items-center gap-1.5 ${
                  Object.keys(healthActivity).length > 0
                    ? 'bg-[#EDF3EC] text-[#2E5A36] border-[#B8D4BC]'
                    : 'bg-[#F5F5F1] text-[#57534E] border-[#DCDAD2]'
                }`}
              >
                <span className="font-mono font-bold shrink-0">
                  {Object.keys(healthActivity).length > 0 ? '✓' : '2'}
                </span>
                <span className="truncate">
                  {Object.keys(healthActivity).length > 0
                    ? `已同步 ${Object.keys(healthActivity).length} 日健康活動紀錄`
                    : '待首次同步（跑一次捷徑後撳「立即拉取」）'}
                </span>
              </div>
            </div>

            {Object.keys(healthActivity).length > 0 && (() => {
              const latestKey = Object.keys(healthActivity).sort().slice(-1)[0];
              const latestAct = healthActivity[latestKey];
              return (
                <p className="font-mono text-[11px] text-[#171717] bg-[#ECEBE4] px-2.5 py-1.5 rounded-sm">
                  最新同步（{latestKey}）：
                  {latestAct?.steps != null ? ` ${latestAct.steps.toLocaleString()} 步` : ''}
                  {latestAct?.activeCalories != null ? ` · 動態 ${latestAct.activeCalories} kcal` : ''}
                  {latestAct?.exerciseMinutes != null ? ` · 運動 ${latestAct.exerciseMinutes}m` : ''}
                </p>
              );
            })()}

            {/* Step 0: iPhone System Language Selector */}
            <div className="p-2.5 bg-[#F5F5F1] border border-[#DCDAD2] rounded space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-1">
                <span className="text-xs font-bold text-[#171717]">
                  先揀你部 iPhone 嘅系統語言：
                </span>
                <span className="text-[11px] text-[#78716C]">
                  確保「尋找健康樣本」6 個項目自動填好唔會空白
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'zh-hk', label: '繁體中文 (香港)' },
                    { id: 'en', label: 'English' },
                    { id: 'zh-tw', label: '繁體中文 (台灣)' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setShortcutLocale(opt.id)}
                    className={`py-1.5 px-2 rounded text-[11px] font-semibold border transition-colors ${
                      shortcutLocale === opt.id
                        ? 'bg-[#171717] text-[#F5F5F1] border-[#171717]'
                        : 'bg-[#FAF9F6] text-[#57534E] border-[#CFCBC0] hover:border-[#171717]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Primary Actions */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <a
                href={shortcutMeta.href}
                download={shortcutMeta.filename}
                onClick={handleShortcutDownloadClick}
                className="py-2 px-3 bg-[#171717] text-[#F5F5F1] rounded text-xs font-semibold flex items-center justify-center gap-1.5 text-center no-underline"
              >
                <Download className="w-3.5 h-3.5 shrink-0" />
                <span>下載捷徑檔（{shortcutLocale === 'en' ? 'English' : shortcutLocale === 'zh-tw' ? '台灣中文' : '香港中文'}）</span>
              </a>
              <button
                type="button"
                disabled={!cloudConfig?.token || appleHealthSyncState === 'syncing'}
                onClick={() => onSyncAppleHealth?.()}
                className="py-2 px-3 border border-[#CFCBC0] bg-[#ECEBE4] hover:border-[#171717] text-[#171717] rounded text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-40"
              >
                {appleHealthSyncState === 'syncing' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                ) : (
                  <RefreshCw className="w-3.5 h-3.5 shrink-0" />
                )}
                <span>立即拉取雲端健康數據</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {canNativeShareFiles && (
                <button
                  type="button"
                  onClick={handleShareShortcutFile}
                  className="py-1.5 px-3 border border-[#CFCBC0] bg-[#F5F5F1] hover:border-[#171717] text-[#171717] rounded text-xs font-medium flex items-center justify-center gap-1.5"
                >
                  <Share2 className="w-3.5 h-3.5 shrink-0" />
                  <span>iPhone 分享選單直接匯入捷徑</span>
                </button>
              )}
              {cloudConfig?.token && (
                <button
                  type="button"
                  onClick={() => void handleCopyCloudToken()}
                  className={`py-1.5 px-3 border border-[#CFCBC0] bg-[#F5F5F1] hover:border-[#171717] text-[#171717] rounded text-xs font-medium flex items-center justify-center gap-1.5 ${
                    canNativeShareFiles ? '' : 'sm:col-span-2'
                  }`}
                >
                  {copiedCloudToken ? (
                    <Check className="w-3.5 h-3.5 text-[#2E5A36] shrink-0" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span>
                    {copiedCloudToken
                      ? '已複製 GitHub Token（可貼入捷徑第 2 格）'
                      : '複製 GitHub Token（供貼入捷徑第 2 格）'}
                  </span>
                </button>
              )}
            </div>

            {shortcutNotice && (
              <div className="px-2.5 py-2 rounded text-xs font-medium border bg-[#EDF3EC] text-[#2E5A36] border-[#B8D4BC] leading-relaxed">
                {shortcutNotice}
              </div>
            )}

            {appleHealthMessage && (
              <div
                className={`px-2.5 py-2 rounded text-xs font-medium border leading-relaxed ${
                  appleHealthSyncState === 'error'
                    ? 'bg-[#FDEBEC] text-[#9F2F2D] border-[#E6B8B7]'
                    : 'bg-[#EDF3EC] text-[#2E5A36] border-[#B8D4BC]'
                }`}
              >
                {appleHealthMessage}
              </div>
            )}

            <div className="flex items-center justify-between py-1.5 border-t border-[#DCDAD2]">
              <div>
                <p className="text-xs font-semibold text-[#171717]">
                  將 Apple Health 活動消耗計入每日淨熱量
                </p>
                <p className="text-[11px] text-[#78716C]">
                  如 TDEE 已包含運動倍數建議關閉，避免重覆增加卡路里配額
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setAppSettings?.((prev) => ({
                    ...prev,
                    includeAppleHealthBurnInNet: !prev?.includeAppleHealthBurnInNet,
                  }))
                }
                className={`w-10 h-5 rounded-sm border transition-colors relative shrink-0 ${
                  appSettings?.includeAppleHealthBurnInNet
                    ? 'bg-[#171717] border-[#171717]'
                    : 'bg-[#ECEBE4] border-[#CFCBC0]'
                }`}
                aria-label="Toggle Apple Health active burn in net calories"
              >
                <span
                  className={`block w-3.5 h-3.5 rounded-sm transition-transform ${
                    appSettings?.includeAppleHealthBurnInNet
                      ? 'bg-[#F5F5F1] translate-x-5'
                      : 'bg-[#57534E] translate-x-0.5'
                  }`}
                />
              </button>
            </div>

            {showHealthGuide && (
              <div className="p-3 border border-[#CFCBC0] bg-[#F5F5F1] rounded space-y-3 text-xs text-[#171717] leading-relaxed">
                {/* Part A: Core 3-Step Setup */}
                <div className="space-y-1.5">
                  <p className="font-bold text-[#171717]">
                    第一部分：基本連接（只需做 3 步，即刻同步最近 7 日數據）
                  </p>
                  <ol className="list-decimal ml-4 space-y-2 text-[11px] text-[#57534E]">
                    <li>
                      <span className="font-semibold text-[#171717]">開啟允許匯入捷徑檔（只需開 1 次）：</span>
                      <br />
                      {shortcutLocale === 'en' ? (
                        <>
                          打開 iPhone{' '}
                          <span className="font-semibold text-[#171717]">
                            Settings → Apps → Shortcuts
                          </span>{' '}
                          → 開啟{' '}
                          <span className="font-semibold text-[#171717]">Private Sharing</span>
                          （中文介面為「設定 → App → 捷徑 → 私人共享」）。
                        </>
                      ) : (
                        <>
                          打開 iPhone{' '}
                          <span className="font-semibold text-[#171717]">
                            設定 → App → 捷徑
                          </span>{' '}
                          → 開啟{' '}
                          <span className="font-semibold text-[#171717]">「私人共享」</span>
                          （英文介面為 <span className="font-mono">Settings → Apps → Shortcuts → Private Sharing</span>）。
                        </>
                      )}
                      <br />
                      <span className="text-[#78716C]">
                        💡 如果「私人共享」灰咗開唔到：先打開一次 iPhone「捷徑 (Shortcuts)」App 隨便點行一條內置捷徑，再返去設定就開到。或者直接喺{' '}
                        <span className="font-semibold text-[#171717]">Mac 下載並雙擊</span>{' '}
                        上方捷徑檔加入 Mac 捷徑，iCloud 會自動同步條捷徑去你部 iPhone！
                      </span>
                    </li>
                    <li>
                      <span className="font-semibold text-[#171717]">匯入捷徑並貼上 GitHub Token：</span>
                      <br />
                      撳上方 <span className="font-semibold text-[#171717]">「下載捷徑檔」</span>（已自動幫你複製 GitHub Token；如喺 iPhone 主畫面 App 撳下載冇反應，請改撳{' '}
                      <span className="font-semibold text-[#171717]">「iPhone 分享選單直接匯入捷徑」</span>）。
                      <br />
                      下載後喺 Safari 下載箭嘴或{' '}
                      <span className="font-semibold text-[#171717]">
                        {shortcutLocale === 'en' ? 'Files → Downloads' : '檔案 → 下載項目 (Files → Downloads)'}
                      </span>{' '}
                      點開 <code className="font-mono bg-[#ECEBE4] px-1">{shortcutMeta.shortLabel}</code> → 點{' '}
                      <span className="font-semibold text-[#171717]">
                        {shortcutLocale === 'en' ? 'Set Up Shortcut' : '「設定捷徑 (Set Up Shortcut)」'}
                      </span>
                      ：
                      <ul className="list-disc ml-4 mt-1 space-y-0.5">
                        <li>
                          <span className="font-semibold text-[#171717]">第 1 頁（倉庫名）：</span>保持預設{' '}
                          <code className="font-mono bg-[#ECEBE4] px-1">
                            {cloudConfig?.repo || DEFAULT_CLOUD_REPO}
                          </code>
                          ，直接撳「下一步 (Next)」。
                        </li>
                        <li>
                          <span className="font-semibold text-[#171717]">第 2 頁（GitHub Token）：</span>長按輸入格點{' '}
                          <span className="font-semibold text-[#171717]">「貼上 (Paste)」</span> 貼入 Token，再撳{' '}
                          <span className="font-semibold text-[#171717]">
                            {shortcutLocale === 'en' ? 'Add Shortcut' : '「加入捷徑 (Add Shortcut)」'}
                          </span>
                          。
                        </li>
                      </ul>
                    </li>
                    <li>
                      <span className="font-semibold text-[#171717]">點一下試跑並授權健康數據：</span>
                      <br />
                      打開 iPhone <span className="font-semibold text-[#171717]">「捷徑 (Shortcuts)」</span> App，點一下啱啱加好嘅{' '}
                      <code className="font-mono bg-[#ECEBE4] px-1">{shortcutMeta.shortLabel}</code>：
                      <ul className="list-disc ml-4 mt-1 space-y-0.5">
                        <li>
                          彈出 Apple Health 權限時 → 點{' '}
                          <span className="font-semibold text-[#171717]">
                            {shortcutLocale === 'en'
                              ? 'Turn On All → Allow'
                              : '「開啟全部 (Turn On All)」→ 右上角「允許 (Allow)」'}
                          </span>
                          。
                        </li>
                        <li>
                          彈出連線 <code className="font-mono">api.github.com</code> 時 → 點{' '}
                          <span className="font-semibold text-[#171717]">
                            {shortcutLocale === 'en' ? 'Always Allow' : '「永遠允許 (Always Allow)」'}
                          </span>
                          。
                        </li>
                        <li>
                          等 2–3 秒跑完（冇彈錯誤即代表成功上傳！如漏貼 Token 會直接彈中文提示），返嚟呢度撳上方{' '}
                          <span className="font-semibold text-[#171717]">「立即拉取雲端健康數據」</span> 即刻完成同步！
                        </li>
                      </ul>
                    </li>
                  </ol>
                </div>

                {/* Part B: Demystified Optional Automation ("Time of Day") */}
                <div className="pt-2.5 border-t border-[#DCDAD2] space-y-1.5">
                  <p className="font-bold text-[#171717]">
                    第二部分（選用）：想部 iPhone 每日自動喺背景同步？（「自動化」逐個畫面教學）
                  </p>
                  <p className="text-[11px] text-[#57534E] bg-[#ECEBE4] px-2.5 py-1.5 rounded-sm">
                    <span className="font-semibold text-[#171717]">唔設呢步都完全用到！</span>{' '}
                    因為新版捷徑每次點一下都會自動補齊<span className="font-semibold text-[#171717]">最近 7 日</span>步數/睡眠/消耗 +{' '}
                    <span className="font-semibold text-[#171717]">30 日</span>體重/體脂，平時隔幾日隨手點一下條捷徑已經唔會漏數據。如果你想完全唔使自己撳，先跟下面 5 步設定每日定時執行：
                  </p>
                  <ol className="list-decimal ml-4 space-y-1.5 text-[11px] text-[#57534E]">
                    <li>
                      打開 iPhone <span className="font-semibold text-[#171717]">「捷徑 (Shortcuts)」</span> App，望最底嗰排分頁，點中間嘅{' '}
                      <span className="font-semibold text-[#171717]">
                        {shortcutLocale === 'en' ? 'Automation（自動化）' : '「自動化」(Automation)'}
                      </span>
                      。
                    </li>
                    <li>
                      點畫面右上角 <code className="font-mono bg-[#ECEBE4] px-1 font-bold">＋</code> 號（如首次使用，點中間藍色{' '}
                      <span className="font-semibold text-[#171717]">
                        {shortcutLocale === 'en' ? 'New Automation' : '「新增自動化操作 (New Automation)」'}
                      </span>
                      ）。
                    </li>
                    <li>
                      揀清單最頂第一項{' '}
                      <span className="font-semibold text-[#171717]">
                        {shortcutLocale === 'en' ? 'Time of Day（特定時間）' : '「特定時間」(Time of Day)'}
                      </span>
                      。
                    </li>
                    <li>
                      喺時間設定頁揀好呢 3 樣嘢，然後點右上角{' '}
                      <span className="font-semibold text-[#171717]">
                        {shortcutLocale === 'en' ? 'Next' : '「下一步 (Next)」'}
                      </span>
                      ：
                      <ul className="list-disc ml-4 mt-0.5 space-y-0.5">
                        <li>
                          <span className="font-semibold text-[#171717]">時間：</span>較去例如{' '}
                          <code className="font-mono bg-[#ECEBE4] px-1">23:30</code>（每晚自動上傳全日紀錄；想朝早起身同步埋睡眠可另外再加一個 <code className="font-mono bg-[#ECEBE4] px-1">09:30</code>）。
                        </li>
                        <li>
                          <span className="font-semibold text-[#171717]">重複：</span>揀{' '}
                          <span className="font-semibold text-[#171717]">
                            {shortcutLocale === 'en' ? 'Daily' : '「每天 (Daily)」'}
                          </span>
                          。
                        </li>
                        <li>
                          <span className="font-semibold text-[#171717]">最底執行方式（最關鍵！）：</span>改揀{' '}
                          <span className="font-semibold text-[#171717]">
                            {shortcutLocale === 'en'
                              ? 'Run Immediately（立即執行）'
                              : '「立即執行」(Run Immediately)'}
                          </span>
                          ，千祈唔好留喺「確認後執行」。
                        </li>
                      </ul>
                    </li>
                    <li>
                      去到最後一頁揀動作 ——{' '}
                      <span className="font-semibold text-[#9F2F2D]">
                        唔好撳「新增空白自動化操作 (New Blank Automation)」！
                      </span>{' '}
                      直接向下望喺{' '}
                      <span className="font-semibold text-[#171717]">
                        {shortcutLocale === 'en' ? 'My Shortcuts' : '「我的捷徑 (My Shortcuts)」'}
                      </span>{' '}
                      清單點一下 <code className="font-mono bg-[#ECEBE4] px-1">{shortcutMeta.shortLabel}</code>{' '}
                      即自動儲存完成（唔使再額外加任何時間動作）。
                    </li>
                  </ol>
                </div>

                {/* Part C: Troubleshooting */}
                <div className="pt-2 border-t border-[#DCDAD2] space-y-1 text-[11px] text-[#57534E]">
                  <p className="font-bold text-[#171717]">常見卡關 10 秒排錯：</p>
                  <p>
                    • <span className="font-semibold text-[#171717]">捷徑入面「尋找健康樣本」空白？</span>{' '}
                    代表揀錯語言版本，喺上方切換返你部 iPhone 對應語言重新下載匯入即可。
                  </p>
                  <p>
                    • <span className="font-semibold text-[#171717]">唔小心跳過咗貼 Token？</span>{' '}
                    喺「捷徑」點 <code className="font-mono bg-[#ECEBE4] px-1">{shortcutMeta.shortLabel}</code> 右上角{' '}
                    <code className="font-mono bg-[#ECEBE4] px-1">⋯</code>，喺最頂第 2 格「文字」貼返你條 GitHub Token 就得。
                  </p>
                </div>
              </div>
            )}
              </>
            )}
          </section>

          {/* 04 · Local JSON Backup, Apple Health & CSV */}
          <section className="border border-[#CFCBC0] bg-[#FAF9F6] rounded p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[#DCDAD2]">
              <div className="flex items-baseline gap-2">
                <span className="font-mono text-xs text-[#78716C]">04</span>
                <h2 className="text-xs font-bold text-[#171717]">本機檔案備份與匯入</h2>
              </div>
              <span className="font-mono text-[11px] text-[#78716C]">自動剔除相片縮圖 (&lt;1MB)</span>
            </div>

            <p className="font-mono text-[11px] text-[#57534E] leading-relaxed">
              本機紀錄：{foodLogs.length} 餐飲 · {workouts.length} 訓練 · {workoutTemplates.length}{' '}
              訓練範本 · {presets.length} 營養範本 · {weightEntries.length} 體重 ·{' '}
              {sleepEntries.length} 睡眠 · {Object.keys(healthActivity).length} 活動日 ·{' '}
              {customExercises.length} 自訂動作
            </p>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleImportClick('system')}
                className="py-2 px-3 bg-[#171717] text-[#F5F5F1] rounded text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>載入備份還原</span>
              </button>
              <button
                type="button"
                onClick={exportSystemBackup}
                className="py-2 px-3 border border-[#CFCBC0] bg-[#ECEBE4] hover:border-[#171717] text-[#171717] rounded text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                {nativeIos ? (
                  <Share2 className="w-3.5 h-3.5" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                <span>{nativeIos ? '備份至檔案 / iCloud' : '匯出完整備份'}</span>
              </button>
            </div>

            <div className="pt-2 border-t border-[#DCDAD2] flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => appleHealthInputRef.current?.click()}
                className="px-2.5 py-1 border border-[#CFCBC0] bg-[#F5F5F1] hover:border-[#171717] rounded text-[11px] font-medium text-[#171717]"
              >
                手動匯入 Apple Health 檔案 (XML/JSON/CSV)
              </button>
              {onLinkFile && supportsFilePicker && (
                <button
                  type="button"
                  onClick={onLinkFile}
                  className={`px-2.5 py-1 border rounded text-[11px] font-medium ${
                    isLinked
                      ? 'border-[#B8D4BC] bg-[#EDF3EC] text-[#2E5A36]'
                      : 'border-[#CFCBC0] bg-[#F5F5F1] text-[#57534E] hover:text-[#171717]'
                  }`}
                >
                  {isLinked ? '已連結本機 JSON 自動同步檔' : '連結電腦 JSON 同步檔'}
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowCsvMenu((v) => !v)}
                className="px-2.5 py-1 border border-[#CFCBC0] bg-[#F5F5F1] hover:border-[#171717] rounded text-[11px] font-medium text-[#57534E]"
              >
                {showCsvMenu ? '收起 CSV 報表' : '匯出 CSV 報表'}
              </button>
            </div>

            {showCsvMenu && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 pt-1">
                {(
                  [
                    ['nutrition', '飲食紀錄 CSV'],
                    ['training', '訓練紀錄 CSV'],
                    ['weight', '體重紀錄 CSV'],
                    ['sleep', '睡眠紀錄 CSV'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => exportToCSV(key)}
                    className="py-1.5 px-2 border border-[#CFCBC0] bg-[#F5F5F1] hover:border-[#171717] rounded text-[11px] font-mono text-[#171717]"
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}

            {appleImportMsg && (
              <div className="px-2.5 py-2 rounded text-xs font-medium border bg-[#EDF3EC] text-[#2E5A36] border-[#B8D4BC]">
                {appleImportMsg}
              </div>
            )}

            {importStatus && (
              <div
                className={`px-2.5 py-2 rounded text-xs font-medium border ${
                  importStatus.type === 'success'
                    ? 'bg-[#EDF3EC] text-[#2E5A36] border-[#B8D4BC]'
                    : 'bg-[#FDEBEC] text-[#9F2F2D] border-[#E6B8B7]'
                }`}
              >
                {importStatus.message}
              </div>
            )}
          </section>

          {/* App Store Privacy Policy & Clear All Local Data */}
          <section className="border border-[#CFCBC0] bg-[#FAF9F6] rounded p-3 space-y-2.5">
            <div className="flex items-center justify-between pb-1.5 border-b border-[#DCDAD2]">
              <h2 className="text-xs font-bold text-[#171717]">資料與私隱</h2>
              <a
                href="./privacy.html"
                target="_blank"
                rel="noopener noreferrer"
                className="font-mono text-[11px] text-[#57534E] underline hover:text-[#171717]"
              >
                私隱政策 ↗
              </a>
            </div>
            <p className="text-[11px] text-[#57534E] leading-relaxed">
              所有紀錄預設只存於本機裝置。如欲重置或永久刪除本機所有飲食、訓練、體重、睡眠及實拍器材封面，可於下方一鍵清空（建議先匯出 JSON 備份）。
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {confirmClearAllStep === 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    setClearAllDoneMsg(null);
                    setConfirmClearAllStep(1);
                  }}
                  className="px-3 py-1.5 border border-[#E6B8B7] bg-[#FDEBEC] text-[#9F2F2D] rounded text-xs font-semibold"
                >
                  清除所有本機資料
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        setFoodLogs?.([]);
                        setFavorites?.([]);
                        setWorkouts?.([]);
                        setWorkoutTemplates?.([]);
                        setWeightEntries?.([]);
                        setSleepEntries?.([]);
                        setDailyGoals?.({});
                        setHealthActivity?.({});
                        setCustomExercises?.([]);
                        const keysToClear = [
                          'fitness_profile',
                          'fitness_food_logs',
                          'fitness_favorites',
                          'fitness_workouts',
                          'fitness_workout_templates',
                          'fitness_macro_presets',
                          'fitness_weight_entries',
                          'fitness_sleep_entries',
                          'fitness_daily_goals',
                          'fitness_custom_exercises',
                          'fitness_app_settings',
                          'fitness_health_activity',
                          'fitness_machine_photos',
                          'fittracker_onboarding_done',
                        ];
                        if (window.indexedDB) {
                          const req = indexedDB.deleteDatabase('fitness_tracker_db');
                          await new Promise<void>((resolve) => {
                            req.onsuccess = () => resolve();
                            req.onerror = () => resolve();
                            req.onblocked = () => resolve();
                          });
                        }
                        keysToClear.forEach((k) => {
                          try {
                            localStorage.removeItem(k);
                          } catch {}
                        });
                        setConfirmClearAllStep(0);
                        setClearAllDoneMsg('已清空所有本機資料，即將重新載入...');
                        setTimeout(() => window.location.reload(), 600);
                      } catch {
                        setConfirmClearAllStep(0);
                        setClearAllDoneMsg('清除失敗，請稍後再試。');
                      }
                    }}
                    className="px-3 py-1.5 bg-[#9F2F2D] text-[#F5F5F1] rounded text-xs font-semibold"
                  >
                    確定永久刪除全部資料
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClearAllStep(0)}
                    className="px-2.5 py-1.5 border border-[#CFCBC0] bg-[#F5F5F1] text-[#57534E] rounded text-xs"
                  >
                    取消
                  </button>
                </>
              )}
            </div>
            {clearAllDoneMsg && (
              <p className="text-[11px] font-medium text-[#2E5A36]">{clearAllDoneMsg}</p>
            )}
          </section>
        </div>
      )}

      {/* TAB 2: GOALS, BIOMETRICS & TEMPLATES */}
      {setupPage === 'detail' && (
        <div className="space-y-3">
          {/* Daily Macro Targets */}
          <section className="border border-[#CFCBC0] bg-[#FAF9F6] rounded p-3 space-y-2.5">
            <div className="flex items-center justify-between pb-1.5 border-b border-[#DCDAD2]">
              <h2 className="text-xs font-bold text-[#171717]">每日熱量與營養目標</h2>
              <span className="font-mono text-[11px] text-[#78716C]">改 P/C/F 自動換算熱量</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div>
                <label className="block font-mono text-[10px] text-[#57534E] mb-0.5">
                  每日熱量 (kcal)
                </label>
                <input
                  type="number"
                  inputMode="numeric"
                  value={localProfile.goalCalories || ''}
                  onChange={(e) => handleNumChange('goalCalories', e.target.value)}
                  className="w-full py-1 px-2 border-b border-[#171717] bg-[#F5F5F1] font-mono font-bold text-sm outline-none rounded-none"
                />
              </div>
              <div>
                <label className="block font-mono text-[10px] text-[#57534E] mb-0.5">
                  蛋白質 P (g)
                </label>
                <input
                  type="number"
                  inputMode="numeric"
                  value={localProfile.goalProtein || ''}
                  onChange={(e) => handleNumChange('goalProtein', e.target.value, true)}
                  className="w-full py-1 px-2 border-b border-[#171717] bg-[#F5F5F1] font-mono font-bold text-sm outline-none rounded-none"
                />
              </div>
              <div>
                <label className="block font-mono text-[10px] text-[#57534E] mb-0.5">
                  碳水 C (g)
                </label>
                <input
                  type="number"
                  inputMode="numeric"
                  value={localProfile.goalCarbs || ''}
                  onChange={(e) => handleNumChange('goalCarbs', e.target.value, true)}
                  className="w-full py-1 px-2 border-b border-[#171717] bg-[#F5F5F1] font-mono font-bold text-sm outline-none rounded-none"
                />
              </div>
              <div>
                <label className="block font-mono text-[10px] text-[#57534E] mb-0.5">
                  脂肪 F (g)
                </label>
                <input
                  type="number"
                  inputMode="numeric"
                  value={localProfile.goalFats || ''}
                  onChange={(e) => handleNumChange('goalFats', e.target.value, true)}
                  className="w-full py-1 px-2 border-b border-[#171717] bg-[#F5F5F1] font-mono font-bold text-sm outline-none rounded-none"
                />
              </div>
            </div>
          </section>

          {/* Calorie / Carb Cycling (Training Days vs Rest Days) */}
          <section className="border border-[#CFCBC0] bg-[#FAF9F6] rounded p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[#DCDAD2]">
              <div>
                <h2 className="text-xs font-bold text-[#171717]">
                  訓練日／休息日配額循環（Cycling）
                </h2>
                <p className="text-[11px] text-[#78716C] mt-0.5">
                  訓練日多碳多熱量、休息日自動調低配額
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  hapticLight();
                  updateGoalCycle((prev) => ({ ...prev, enabled: !prev.enabled }));
                }}
                className={`w-10 h-5 rounded-sm border transition-colors relative shrink-0 ${
                  goalCycle.enabled
                    ? 'bg-[#171717] border-[#171717]'
                    : 'bg-[#ECEBE4] border-[#CFCBC0]'
                }`}
                aria-label="啟用訓練日與休息日循環配額"
              >
                <span
                  className={`block w-3.5 h-3.5 rounded-sm transition-transform ${
                    goalCycle.enabled
                      ? 'bg-[#F5F5F1] translate-x-5'
                      : 'bg-[#57534E] translate-x-0.5'
                  }`}
                />
              </button>
            </div>

            {goalCycle.enabled && (() => {
              const trainCount = goalCycle.trainingWeekdays.length;
              const restCount = Math.max(0, 7 - trainCount);
              const weeklyAvg = Math.round(
                (trainCount * goalCycle.trainingGoal.calories +
                  restCount * goalCycle.restGoal.calories) /
                  7
              );

              return (
                <div className="space-y-3">
                  {/* Weekday Schedule Picker (Mon -> Sun) */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] text-[#57534E]">
                        預設每週訓練日（黑底 = 訓練日）
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          hapticLight();
                          const fresh = buildDefaultGoalCycle(localProfile);
                          updateGoalCycle((prev) => ({
                            ...prev,
                            trainingGoal: fresh.trainingGoal,
                            restGoal: fresh.restGoal,
                          }));
                        }}
                        className="font-mono text-[10px] text-[#171717] underline shrink-0"
                      >
                        按預設目標重算 ±50g 碳水
                      </button>
                    </div>
                    <div className="grid grid-cols-7 gap-1">
                      {(
                        [
                          [1, '一'],
                          [2, '二'],
                          [3, '三'],
                          [4, '四'],
                          [5, '五'],
                          [6, '六'],
                          [0, '日'],
                        ] as const
                      ).map(([dayNum, label]) => {
                        const isTrain = goalCycle.trainingWeekdays.includes(dayNum);
                        return (
                          <button
                            key={dayNum}
                            type="button"
                            onClick={() => {
                              hapticLight();
                              updateGoalCycle((prev) => ({
                                ...prev,
                                trainingWeekdays: isTrain
                                  ? prev.trainingWeekdays.filter((d) => d !== dayNum)
                                  : [...prev.trainingWeekdays, dayNum],
                              }));
                            }}
                            className={`py-1.5 rounded border text-xs font-semibold transition-colors ${
                              isTrain
                                ? 'bg-[#171717] text-[#F5F5F1] border-[#171717]'
                                : 'bg-[#F5F5F1] text-[#78716C] border-[#CFCBC0]'
                            }`}
                          >
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Auto-detect logged workout toggle */}
                  <div className="flex items-center justify-between gap-2 py-1.5 border-y border-[#DCDAD2]">
                    <div>
                      <p className="text-xs font-semibold text-[#171717]">
                        有訓練紀錄自動轉為訓練日
                      </p>
                      <p className="text-[11px] text-[#78716C]">
                        即使原本係休息日，只要當日有記訓練即自動提高配額
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        hapticLight();
                        updateGoalCycle((prev) => ({
                          ...prev,
                          autoDetectWorkout: prev.autoDetectWorkout === false,
                        }));
                      }}
                      className={`w-10 h-5 rounded-sm border transition-colors relative shrink-0 ${
                        goalCycle.autoDetectWorkout !== false
                          ? 'bg-[#171717] border-[#171717]'
                          : 'bg-[#ECEBE4] border-[#CFCBC0]'
                      }`}
                      aria-label="當日有訓練自動套用訓練日配額"
                    >
                      <span
                        className={`block w-3.5 h-3.5 rounded-sm transition-transform ${
                          goalCycle.autoDetectWorkout !== false
                            ? 'bg-[#F5F5F1] translate-x-5'
                            : 'bg-[#57534E] translate-x-0.5'
                        }`}
                      />
                    </button>
                  </div>

                  {/* Training Day Macros */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[11px] font-bold text-[#171717]">
                        訓練日配額（高）
                      </span>
                      <span className="font-mono text-[10px] text-[#78716C]">每週 {trainCount} 日</span>
                    </div>
                    <div className="grid grid-cols-4 gap-2">
                      {(
                        [
                          ['calories', 'kcal'],
                          ['protein', '蛋白 P'],
                          ['carbs', '碳水 C'],
                          ['fats', '脂肪 F'],
                        ] as const
                      ).map(([field, label]) => (
                        <div key={`tr_${field}`}>
                          <label className="block font-mono text-[10px] text-[#57534E] mb-0.5">
                            {label}
                          </label>
                          <input
                            type="number"
                            inputMode="numeric"
                            value={goalCycle.trainingGoal[field] || ''}
                            onFocus={(e) => e.target.select()}
                            onChange={(e) =>
                              handleCycleMacroChange('trainingGoal', field, e.target.value)
                            }
                            className="w-full py-1 px-1.5 border-b border-[#171717] bg-[#F5F5F1] font-mono font-bold text-sm text-center outline-none rounded-none"
                          />
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Rest Day Macros */}
                  <div className="space-y-1.5 pt-1">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[11px] font-bold text-[#57534E]">
                        休息日配額（低）
                      </span>
                      <span className="font-mono text-[10px] text-[#78716C]">每週 {restCount} 日</span>
                    </div>
                    <div className="grid grid-cols-4 gap-2">
                      {(
                        [
                          ['calories', 'kcal'],
                          ['protein', '蛋白 P'],
                          ['carbs', '碳水 C'],
                          ['fats', '脂肪 F'],
                        ] as const
                      ).map(([field, label]) => (
                        <div key={`rs_${field}`}>
                          <label className="block font-mono text-[10px] text-[#57534E] mb-0.5">
                            {label}
                          </label>
                          <input
                            type="number"
                            inputMode="numeric"
                            value={goalCycle.restGoal[field] || ''}
                            onFocus={(e) => e.target.select()}
                            onChange={(e) =>
                              handleCycleMacroChange('restGoal', field, e.target.value)
                            }
                            className="w-full py-1 px-1.5 border-b border-[#CFCBC0] focus:border-[#171717] bg-[#F5F5F1] font-mono font-bold text-sm text-center outline-none rounded-none"
                          />
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Weekly Average Summary */}
                  <p className="font-mono text-[11px] text-[#57534E] bg-[#ECEBE4] px-2.5 py-1.5 rounded-sm">
                    每週 {trainCount} 練 {restCount} 休 · 週均約{' '}
                    <b className="text-[#171717]">{weeklyAvg.toLocaleString()} kcal/日</b>
                  </p>
                </div>
              );
            })()}
          </section>

          {/* Biometrics & TDEE */}
          <section className="border border-[#CFCBC0] bg-[#FAF9F6] rounded p-3 space-y-2.5">
            <div className="flex items-center justify-between pb-1.5 border-b border-[#DCDAD2]">
              <h2 className="text-xs font-bold text-[#171717]">身體數值與活動量</h2>
              <span className="font-mono text-xs font-bold text-[#171717]">
                TDEE {calculateTDEE} kcal/日
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              <div>
                <label className="block font-mono text-[10px] text-[#57534E] mb-0.5">
                  體重 (kg)
                </label>
                <input
                  type="number"
                  step="0.1"
                  inputMode="decimal"
                  value={localProfile.weight === 0 ? '' : localProfile.weight}
                  onChange={(e) => handleNumChange('weight', e.target.value)}
                  className="w-full py-1 px-2 border-b border-[#171717] bg-[#F5F5F1] font-mono font-semibold text-sm outline-none rounded-none"
                />
              </div>
              <div>
                <label className="block font-mono text-[10px] text-[#57534E] mb-0.5">
                  身高 (cm)
                </label>
                <input
                  type="number"
                  inputMode="numeric"
                  value={localProfile.height === 0 ? '' : localProfile.height}
                  onChange={(e) => handleNumChange('height', e.target.value)}
                  className="w-full py-1 px-2 border-b border-[#171717] bg-[#F5F5F1] font-mono font-semibold text-sm outline-none rounded-none"
                />
              </div>
              <div>
                <label className="block font-mono text-[10px] text-[#57534E] mb-0.5">年齡</label>
                <input
                  type="number"
                  inputMode="numeric"
                  value={localProfile.age === 0 ? '' : localProfile.age}
                  onChange={(e) => handleNumChange('age', e.target.value)}
                  className="w-full py-1 px-2 border-b border-[#171717] bg-[#F5F5F1] font-mono font-semibold text-sm outline-none rounded-none"
                />
              </div>
              <div>
                <label className="block font-mono text-[10px] text-[#57534E] mb-0.5">
                  目標體重 (kg)
                </label>
                <input
                  type="number"
                  step="0.1"
                  inputMode="decimal"
                  value={localProfile.targetWeight || ''}
                  onChange={(e) => handleNumChange('targetWeight', e.target.value)}
                  className="w-full py-1 px-2 border-b border-[#171717] bg-[#F5F5F1] font-mono font-semibold text-sm outline-none rounded-none"
                />
              </div>
              <div className="col-span-2 sm:col-span-1">
                <label className="block font-mono text-[10px] text-[#57534E] mb-0.5">性別</label>
                <select
                  value={localProfile.gender}
                  onChange={(e) => {
                    const updated = {
                      ...localProfile,
                      gender: e.target.value as 'male' | 'female',
                    };
                    setLocalProfile(updated);
                    setProfile(updated);
                  }}
                  className="w-full py-1 px-2 border-b border-[#171717] bg-[#F5F5F1] text-xs font-semibold outline-none rounded-none"
                >
                  <option value="male">男</option>
                  <option value="female">女</option>
                </select>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2 pt-1">
              <select
                value={localProfile.activityLevel}
                onChange={(e) => {
                  const updated = { ...localProfile, activityLevel: Number(e.target.value) };
                  setLocalProfile(updated);
                  setProfile(updated);
                }}
                className="flex-1 px-2.5 py-1.5 bg-[#F5F5F1] border border-[#CFCBC0] focus:border-[#171717] rounded text-xs font-medium outline-none"
              >
                <option value={1.2}>久坐辦公 (BMR × 1.2)</option>
                <option value={1.375}>輕量運動 1-3日/週 (BMR × 1.375)</option>
                <option value={1.55}>中度訓練 3-5日/週 (BMR × 1.55)</option>
                <option value={1.725}>高頻訓練 6-7日/週 (BMR × 1.725)</option>
                <option value={1.9}>極高活動量 / 雙操 (BMR × 1.9)</option>
              </select>

              <div className="flex gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={analyzeGoalFeasibility}
                  className="px-2.5 py-1.5 border border-[#CFCBC0] bg-[#ECEBE4] hover:border-[#171717] rounded text-xs font-medium"
                >
                  {aiGoalFeedback ? '收起評估' : '評估目標'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setProfile(localProfile);
                    setShowSaveConfirm(true);
                    setTimeout(() => setShowSaveConfirm(false), 2000);
                  }}
                  className="px-3 py-1.5 bg-[#171717] text-[#F5F5F1] rounded text-xs font-semibold"
                >
                  儲存數值
                </button>
              </div>
            </div>

            {aiGoalFeedback && (
              <p className="p-2.5 bg-[#ECEBE4] border border-[#CFCBC0] rounded text-xs text-[#171717] leading-relaxed">
                {aiGoalFeedback}
              </p>
            )}
          </section>

          {/* Macro Presets */}
          <section className="border border-[#CFCBC0] bg-[#FAF9F6] rounded p-3 space-y-2.5">
            <div className="flex items-center justify-between pb-1.5 border-b border-[#DCDAD2]">
              <h2 className="text-xs font-bold text-[#171717]">
                營養配額範本（{presets.length}）
              </h2>
              <span className="text-[11px] text-[#78716C]">可於總覽按日切換</span>
            </div>

            <div className="flex gap-1.5">
              <input
                type="text"
                placeholder="將目前上方配額存為範本（如：重訓日 / 休息日）"
                value={presetName}
                onChange={(e) => setPresetName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSavePreset();
                }}
                className="flex-1 min-w-0 px-2.5 py-1.5 bg-[#F5F5F1] border border-[#CFCBC0] focus:border-[#171717] rounded text-xs outline-none"
              />
              <button
                type="button"
                onClick={handleSavePreset}
                disabled={!presetName.trim()}
                className="px-3 py-1.5 bg-[#171717] text-[#F5F5F1] rounded text-xs font-semibold shrink-0 disabled:opacity-40"
              >
                儲存範本
              </button>
            </div>

            {presets.length === 0 ? (
              <p className="py-3 text-xs text-[#78716C]">未有營養配額範本。</p>
            ) : (
              <div className="divide-y divide-[#DCDAD2] border-t border-[#DCDAD2]">
                {presets.map((p) => (
                  <div key={p.id} className="py-2 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#171717] truncate">{p.name}</p>
                      <p className="font-mono text-[11px] text-[#57534E]">
                        {p.calories} kcal · P {p.protein}g · C {p.carbs}g · F {p.fats}g
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => applyPresetToProfile(p)}
                        className="px-2 py-1 border border-[#CFCBC0] bg-[#F5F5F1] hover:border-[#171717] rounded text-[11px] font-medium"
                      >
                        設為預設
                      </button>
                      <button
                        type="button"
                        onClick={() => deletePreset(p.id)}
                        className="p-1 text-[#78716C] hover:text-[#9F2F2D]"
                        aria-label="刪除範本"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Workout Templates */}
          <section className="border border-[#CFCBC0] bg-[#FAF9F6] rounded p-3 space-y-2.5">
            <div className="flex items-center justify-between pb-1.5 border-b border-[#DCDAD2]">
              <h2 className="text-xs font-bold text-[#171717]">
                訓練課表範本（{workoutTemplates.length}）
              </h2>
              <button
                type="button"
                onClick={() => onEditTemplate?.('new')}
                className="font-mono text-xs text-[#171717] underline"
              >
                + 新增範本
              </button>
            </div>

            {workoutTemplates.length === 0 ? (
              <p className="py-3 text-xs text-[#78716C]">未有訓練課表範本。</p>
            ) : (
              <div className="divide-y divide-[#DCDAD2] border-t border-[#DCDAD2]">
                {workoutTemplates.map((tpl) => (
                  <div key={tpl.id} className="py-2 flex items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-[#171717] truncate">{tpl.name}</p>
                      <p className="font-mono text-[11px] text-[#57534E]">
                        {tpl.exercises.length} 動作 ·{' '}
                        {tpl.exercises.reduce(
                          (n, ex) => n + (ex.setsData?.length || ex.sets || 0),
                          0
                        )}{' '}
                        組
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onEditTemplate?.(tpl.id)}
                        className="px-2 py-1 border border-[#CFCBC0] bg-[#F5F5F1] hover:border-[#171717] rounded text-[11px] font-medium"
                      >
                        編輯
                      </button>
                      {confirmTemplateId === tpl.id ? (
                        <button
                          type="button"
                          onClick={() => {
                            setWorkoutTemplates?.((prev) => prev.filter((t) => t.id !== tpl.id));
                            setConfirmTemplateId(null);
                          }}
                          className="px-2 py-1 bg-[#9F2F2D] text-[#F5F5F1] rounded text-[11px] font-semibold"
                        >
                          確定刪除
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmTemplateId(tpl.id)}
                          className="p-1 text-[#78716C] hover:text-[#9F2F2D]"
                          aria-label="刪除訓練範本"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* Import Confirmation Modal */}
      {pendingFileContent && activeImportType && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/50">
          <div className="bg-[#F5F5F1] border border-[#171717] rounded-md w-full max-w-sm p-4 space-y-3">
            <div className="pb-2 border-b border-[#171717] flex items-center justify-between">
              <h2 className="text-sm font-bold">
                {activeImportType === 'system' ? '匯入完整 JSON 備份' : '匯入 CSV 資料'}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setPendingFileContent(null);
                  setActiveImportType(null);
                }}
                className="text-[#57534E] hover:text-[#171717]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => executeImport('append')}
                className="w-full flex items-center justify-between px-3 py-2.5 bg-[#ECEBE4] hover:border-[#171717] border border-[#CFCBC0] rounded text-xs font-semibold"
              >
                <span>合併保留現有紀錄</span>
                <Check className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => executeImport('replace')}
                className="w-full flex items-center justify-between px-3 py-2.5 bg-[#FDEBEC] border border-[#E6B8B7] rounded text-xs font-semibold text-[#9F2F2D]"
              >
                <span>完全覆蓋現有紀錄</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setPendingFileContent(null);
                  setActiveImportType(null);
                }}
                className="w-full py-1.5 text-xs text-[#57534E]"
              >
                取消
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Smart Calculation Wizard Modal */}
      {showSmartWizard && (
        <div className="fixed inset-0 z-[210] flex items-center justify-center p-4 bg-black/50">
          <div className="bg-[#F5F5F1] border border-[#171717] rounded-md w-full max-w-md p-4 space-y-4">
            <div className="pb-2 border-b border-[#171717] flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold">TDEE 智能營養配額計算</h2>
                <p className="font-mono text-[11px] text-[#57534E]">
                  基準 TDEE：{calculateTDEE} kcal/日
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowSmartWizard(false)}
                className="p-1 text-[#57534E] hover:text-[#171717]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-[#171717] mb-1.5">熱量目標方向</label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'cut', label: '減脂', sub: '-500 kcal' },
                      { id: 'maintain', label: '維持', sub: 'TDEE 基準' },
                      { id: 'bulk', label: '增肌', sub: '+300 kcal' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setGoalStrategy(opt.id)}
                      className={`p-2 rounded border text-left transition-colors ${
                        goalStrategy === opt.id
                          ? 'bg-[#171717] border-[#171717] text-[#F5F5F1]'
                          : 'bg-[#FAF9F6] border-[#CFCBC0] text-[#171717]'
                      }`}
                    >
                      <p className="text-xs font-bold">{opt.label}</p>
                      <p
                        className={`font-mono text-[10px] mt-0.5 ${
                          goalStrategy === opt.id ? 'text-[#A8A29E]' : 'text-[#78716C]'
                        }`}
                      >
                        {opt.sub}
                      </p>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#171717] mb-1.5">
                  三大營養素比例
                </label>
                <div className="space-y-1.5">
                  {(
                    [
                      {
                        id: 'balanced',
                        label: '均衡比例 (30% P / 40% C / 30% F)',
                        desc: '適合一般重訓與長期維持',
                      },
                      {
                        id: 'high-protein',
                        label: '高蛋白 (45% P / 30% C / 25% F)',
                        desc: '減脂期保留肌肉量與提升飽足感',
                      },
                      {
                        id: 'low-carb',
                        label: '低碳水 (40% P / 20% C / 40% F)',
                        desc: '休息日或低碳飲食偏好',
                      },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setMacroStrategy(opt.id)}
                      className={`w-full px-3 py-2 rounded border text-left flex items-center justify-between ${
                        macroStrategy === opt.id
                          ? 'bg-[#ECEBE4] border-[#171717] text-[#171717]'
                          : 'bg-[#FAF9F6] border-[#CFCBC0] text-[#57534E]'
                      }`}
                    >
                      <div>
                        <p className="text-xs font-bold text-[#171717]">{opt.label}</p>
                        <p className="text-[11px] text-[#78716C]">{opt.desc}</p>
                      </div>
                      {macroStrategy === opt.id && <Check className="w-4 h-4 text-[#171717]" />}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={runSmartCalculator}
              className="w-full py-2 bg-[#171717] text-[#F5F5F1] rounded text-xs font-semibold"
            >
              套用計算配額
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
