import React, { useState, useRef, useMemo, useEffect } from 'react';
import { 
  User, 
  Save, 
  Calculator, 
  BookmarkPlus, 
  Trash2, 
  Check, 
  Download, 
  Upload, 
  AlertCircle, 
  ShieldCheck, 
  HardDrive, 
  Utensils, 
  Sparkles, 
  X, 
  Zap, 
  Dumbbell, 
  Moon, 
  Activity, 
  Layout, 
  Clock, 
  Timer, 
  FileUp, 
  FileSpreadsheet,
  RefreshCw,
  Target,
  BrainCircuit,
  CalendarDays,
  Scale,
  FolderOpen,
  Link as LinkIcon,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Cloud,
  Loader2,
  KeyRound
} from 'lucide-react';
import { UserProfile, MacroPreset, FoodLogEntry, WorkoutSession, Exercise, FoodItem, MealType, WorkoutTemplate, ExerciseType, WeightEntry, SleepEntry, DailyGoal, AppSettings, CustomExercise, withoutClientApiKey } from '../types';
import { parseAppleHealthWeightFile, mergeWeightEntries } from '../services/appleHealth';
import { CloudConfig, CloudMeta, DEFAULT_CLOUD_REPO } from '../services/cloudBackup';
import {
  AiModelTier,
  readAiApiKey,
  saveAiApiKey,
  readAiModelTier,
  saveAiModelTier,
  lookupNutritionLabel,
} from '../services/aiNutrition';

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
}

export const ProfileSettings: React.FC<ProfileSettingsProps> = ({ 
  profile, setProfile, presets, setPresets, foodLogs = [], setFoodLogs, favorites = [], setFavorites, 
  workouts = [], setWorkouts, workoutTemplates = [], setWorkoutTemplates, weightEntries = [], setWeightEntries, sleepEntries = [], setSleepEntries,
  dailyGoals = {}, setDailyGoals,
  onLinkFile, isLinked, appSettings, setAppSettings, customExercises = [], setCustomExercises, onEditTemplate,
  cloudConfig, onUpdateCloudConfig, cloudMeta, cloudSyncState = 'idle', cloudMessage, onCloudPush, onCloudPull, onCheckCloud
}) => {
  const [localProfile, setLocalProfile] = useState<UserProfile>(profile);
  useEffect(() => {
    setLocalProfile(profile);
  }, [profile]);
  const [presetName, setPresetName] = useState('');
  const [showSaveConfirm, setShowSaveConfirm] = useState(false);
  const [importStatus, setImportStatus] = useState<{message: string, type: 'success' | 'error'} | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const masterFileInputRef = useRef<HTMLInputElement>(null);
  const appleHealthInputRef = useRef<HTMLInputElement>(null);
  const [appleImportMsg, setAppleImportMsg] = useState<string | null>(null);
  const [aiGoalFeedback, setAiGoalFeedback] = useState<string | null>(null);
  const [confirmTemplateId, setConfirmTemplateId] = useState<string | null>(null);

  const [goalStrategy, setGoalStrategy] = useState<'cut' | 'maintain' | 'bulk'>('maintain');
  const [macroStrategy, setMacroStrategy] = useState<'balanced' | 'low-carb' | 'high-protein'>('balanced');
  const [showSmartWizard, setShowSmartWizard] = useState(false);
  const [setupPage, setSetupPage] = useState<'home' | 'detail'>('home');
  const [showCloudSettings, setShowCloudSettings] = useState<boolean>(() => !cloudConfig?.token);
  const [confirmCloudPull, setConfirmCloudPull] = useState(false);

  // OpenRouter Direct AI Settings (stored strictly in localStorage)
  const [aiKey, setAiKey] = useState<string>(() => readAiApiKey());
  const [aiTier, setAiTier] = useState<AiModelTier>(() => readAiModelTier());
  const [showAiSettings, setShowAiSettings] = useState<boolean>(() => !readAiApiKey());
  const [isTestingAi, setIsTestingAi] = useState<boolean>(false);
  const [aiTestMsg, setAiTestMsg] = useState<{ text: string; ok: boolean } | null>(null);

  const handleTestAiConnection = async () => {
    if (!aiKey.trim()) {
      setAiTestMsg({ text: '請先貼入 OpenRouter API Key（sk-or-v1-...）。', ok: false });
      return;
    }
    setIsTestingAi(true);
    setAiTestMsg(null);
    try {
      const res = await lookupNutritionLabel('一隻烚蛋', aiKey, aiTier);
      const shortModel = (res.modelUsed || '').split('/').pop() || 'OpenRouter';
      setAiTestMsg({
        text: `AI 直連成功！（模型：${shortModel} · 測試「一隻烚蛋」≈ ${res.calories} kcal / P ${res.protein}g）`,
        ok: true,
      });
      setShowAiSettings(false);
    } catch (err: any) {
      const raw = String(err?.message || err);
      const text = raw.includes('INVALID_KEY')
        ? 'OpenRouter API Key 無效或已過期，請檢查再試。'
        : raw;
      setAiTestMsg({ text, ok: false });
    } finally {
      setIsTestingAi(false);
    }
  };

  const [activeImportType, setActiveImportType] = useState<'nutrition' | 'training' | 'library' | 'presets' | 'system' | 'workoutTemplates' | 'weight' | 'sleep' | null>(null);
  const [pendingFileContent, setPendingFileContent] = useState<string | null>(null);

  const handleNumChange = (field: keyof UserProfile, valStr: string, autoSyncCalories: boolean = false) => {
    const val = valStr === '' ? 0 : Number(valStr);
    const updated = { ...localProfile, [field]: val };
    
    if (autoSyncCalories) {
      const p = field === 'goalProtein' ? val : updated.goalProtein;
      const c = field === 'goalCarbs' ? val : updated.goalCarbs;
      const f = field === 'goalFats' ? val : updated.goalFats;
      updated.goalCalories = Math.round((Number(p) * 4) + (Number(c) * 4) + (Number(f) * 9));
    }
    
    setLocalProfile(updated);
    setProfile(updated);
  };

  const calculateTDEE = useMemo(() => {
    const { weight, height, age, gender, activityLevel } = localProfile;
    let bmr = (10 * weight) + (6.25 * height) - (5 * age);
    bmr = gender === 'male' ? bmr + 5 : bmr - 161;
    return Math.round(bmr * activityLevel);
  }, [localProfile]);

  const runSmartCalculator = () => {
    const tdee = calculateTDEE;
    let targetCalories = tdee;
    if (goalStrategy === 'cut') targetCalories -= 500;
    if (goalStrategy === 'bulk') targetCalories += 300;

    let pRatio = 0.3, cRatio = 0.4, fRatio = 0.3;
    if (macroStrategy === 'low-carb') { pRatio = 0.4; cRatio = 0.2; fRatio = 0.4; }
    if (macroStrategy === 'high-protein') { pRatio = 0.45; cRatio = 0.3; fRatio = 0.25; }

    const protein = Math.round((targetCalories * pRatio) / 4);
    const carbs = Math.round((targetCalories * cRatio) / 4);
    const fats = Math.round((targetCalories * fRatio) / 9);

    const updated = { ...localProfile, goalCalories: targetCalories, goalProtein: protein, goalCarbs: carbs, goalFats: fats };
    setLocalProfile(updated);
    setProfile(updated);
    setShowSmartWizard(false);
    setShowSaveConfirm(true);
    setTimeout(() => setShowSaveConfirm(false), 2000);
  };

  const analyzeGoalFeasibility = () => {
    if (!localProfile.targetWeight) {
      alert("Please specify a target weight.");
      return;
    }
    setAiGoalFeedback(`TDEE ${calculateTDEE} kcal。目標 ${localProfile.targetWeight}kg。而家 ${localProfile.goalCalories} kcal（P${localProfile.goalProtein}/C${localProfile.goalCarbs}/F${localProfile.goalFats}）。減脂大約每星期 0.25–0.5% 體重，蛋白大約 1.6–2.2g/kg。`);
  };

  const handleAppleHealthFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !setWeightEntries) return;
    setAppleImportMsg(null);
    try {
      const text = await file.text();
      const parsed = parseAppleHealthWeightFile(text, file.name);
      if (parsed.length === 0) {
        setAppleImportMsg('No body-weight samples found. Use Health export.xml or a weight CSV.');
        return;
      }
      const merged = mergeWeightEntries(weightEntries, parsed);
      setWeightEntries(merged);
      const latest = [...merged].sort((a, b) => b.timestamp - a.timestamp)[0];
      if (latest) {
        const updated = { ...localProfile, weight: latest.weight };
        setLocalProfile(updated);
        setProfile(updated);
      }
      setAppleImportMsg(`Imported ${parsed.length} weight point(s). Latest ${latest?.weight} kg applied to profile.`);
    } catch (err) {
      console.error(err);
      setAppleImportMsg('Import failed. Try export.xml or CSV with Date,Weight columns.');
    } finally {
      e.target.value = '';
    }
  };

  const handleSavePreset = () => {
    if (!presetName) return;
    const newPreset: MacroPreset = {
      id: Math.random().toString(36).substr(2, 9),
      name: presetName,
      calories: localProfile.goalCalories,
      protein: localProfile.goalProtein,
      carbs: localProfile.goalCarbs,
      fats: localProfile.goalFats
    };
    setPresets(prev => [...prev, newPreset]);
    setPresetName('');
  };

  const deletePreset = (id: string) => {
    setPresets(prev => prev.filter(p => p.id !== id));
  };

  const exportToCSV = (type: 'nutrition' | 'training' | 'library' | 'presets' | 'workoutTemplates' | 'weight' | 'sleep') => {
    let csvContent = "";
    let fileName = "";
    if (type === 'sleep') {
      csvContent = "Date,Hours\n";
      sleepEntries.forEach(e => { csvContent += `${new Date(e.timestamp).toLocaleDateString('sv-SE')},${e.hours}\n`; });
      fileName = "fitness_sleep_logs.csv";
    } else if (type === 'weight') {
      csvContent = "Date,Weight,BodyFat\n";
      weightEntries.forEach(e => { csvContent += `${new Date(e.timestamp).toLocaleDateString('sv-SE')},${e.weight},${e.bodyFat || ""}\n`; });
      fileName = "fitness_biometrics.csv";
    } else if (type === 'nutrition') {
      csvContent = "Date,Name,Calories,Protein,Carbs,Fats,Amount,Unit,MealType\n";
      foodLogs.forEach(log => { csvContent += `${new Date(log.timestamp).toLocaleDateString('sv-SE')},"${log.name}",${log.calories},${log.protein},${log.carbs},${log.fats},${log.loggedAmount},${log.unit},${log.mealType}\n`; });
      fileName = "fitness_nutrition_history.csv";
    } else if (type === 'library') {
      csvContent = "Name,Calories,Protein,Carbs,Fats,BaseAmount,Unit,Category\n";
      favorites.forEach(f => { csvContent += `"${f.name}",${f.calories},${f.protein},${f.carbs},${f.fats},${f.baseAmount},${f.unit},"${f.category || 'Other'}"\n`; });
      fileName = "fitness_food_library.csv";
    } else if (type === 'workoutTemplates') {
      csvContent = "TemplateName,Exercise,Type,Sets,Reps,Weight,Duration\n";
      workoutTemplates.forEach(t => { 
        t.exercises.forEach(ex => { 
          const sets = ex.setsData ? ex.setsData.length : (ex.sets || "");
          const reps = ex.setsData ? ex.setsData.map(s => s.reps).join(';') : (ex.reps || "");
          const weight = ex.setsData ? ex.setsData.map(s => s.weight).join(';') : (ex.weight || "");
          csvContent += `"${t.name}","${ex.name}",${ex.type},${sets},"${reps}","${weight}",${ex.duration || ""}\n`; 
        }); 
      });
      fileName = "fitness_training_templates.csv";
    } else {
      csvContent = "Date,Session,Exercise,Type,Sets,Reps,Weight,Duration,EstBurned\n";
      workouts.forEach(session => { 
        session.exercises.forEach(ex => { 
          const sets = ex.setsData ? ex.setsData.length : (ex.sets || "");
          const reps = ex.setsData ? ex.setsData.map(s => s.reps).join(';') : (ex.reps || "");
          const weight = ex.setsData ? ex.setsData.map(s => s.weight).join(';') : (ex.weight || "");
          csvContent += `${new Date(session.date).toLocaleDateString('sv-SE')},"${session.name}","${ex.name}",${ex.type},${sets},"${reps}","${weight}",${ex.duration || ""},${ex.caloriesBurned}\n`; 
        }); 
      });
      fileName = "fitness_training_history.csv";
    }
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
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

  const exportSystemBackup = () => {
    const cleanLogs = foodLogs.map(stripPhoto);
    const cleanFavorites = favorites.map(stripPhoto);
    const backupData = { 
      profile, macroPresets: presets, presets, foodLogs: cleanLogs, favorites: cleanFavorites, workouts, workoutTemplates, weightEntries, sleepEntries, dailyGoals,
      customExercises, appSettings: withoutClientApiKey(appSettings),
      version: "1.7.0", exportTimestamp: new Date().toISOString(), timestamp: new Date().toISOString() 
    };
    const blob = new Blob([JSON.stringify(backupData, null, 2)], { type: 'application/json' });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `fitness_full_backup_${new Date().toLocaleDateString('sv-SE')}.json`;
    link.click();
  };

  const handleImportClick = (type: 'nutrition' | 'training' | 'library' | 'presets' | 'system' | 'workoutTemplates' | 'weight' | 'sleep') => {
    setActiveImportType(type);
    const input = type === 'system' ? masterFileInputRef.current : fileInputRef.current;
    if (input) { input.value = ''; input.click(); }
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
            return existing ? clean : ({ ...clean, logInstanceId: `${clean.id || 'food'}_${clean.timestamp || idx}_${idx}` } as FoodLogEntry);
          });
        const mergeById = <T extends { id: string }>(current: T[], incoming: T[]): T[] => {
          const ids = new Set(current.map(i => i.id));
          return [...current, ...incoming.filter(i => !ids.has(i.id))];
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
          if (setCustomExercises && Array.isArray(data.customExercises)) setCustomExercises(data.customExercises);
        } else {
          setPresets(prev => mergeById(prev, incomingPresets));
          if (setFoodLogs) {
            setFoodLogs(prev => {
              const incoming = withLogIds(data.foodLogs || []);
              const keyOf = (l: FoodLogEntry) =>
                (l as FoodLogEntry & { logInstanceId?: string }).logInstanceId ||
                `${l.id}_${l.timestamp}_${l.mealType}_${l.loggedAmount}`;
              const keys = new Set(prev.map(keyOf));
              return [...prev, ...incoming.filter(l => !keys.has(keyOf(l)))];
            });
          }
          if (setFavorites) setFavorites(prev => mergeById(prev.map(stripPhoto), (data.favorites || []).map(stripPhoto)));
          if (setWorkouts) setWorkouts(prev => mergeById(prev, data.workouts || []));
          if (setWorkoutTemplates) setWorkoutTemplates(prev => mergeById(prev, data.workoutTemplates || []));
          if (setWeightEntries) setWeightEntries(prev => mergeById<WeightEntry>(prev, data.weightEntries || []).sort((a, b) => a.timestamp - b.timestamp));
          if (setSleepEntries) setSleepEntries(prev => mergeById<SleepEntry>(prev, data.sleepEntries || []).sort((a, b) => a.timestamp - b.timestamp));
          if (setDailyGoals && data.dailyGoals) setDailyGoals(prev => ({ ...prev, ...data.dailyGoals }));
          if (setCustomExercises && Array.isArray(data.customExercises)) setCustomExercises(prev => mergeById(prev, data.customExercises));
        }
        if (setAppSettings && data.appSettings) setAppSettings(prev => withoutClientApiKey({ ...prev, ...data.appSettings }));
      } else {
        const dataRows = pendingFileContent.split('\n').filter(r => r.trim() !== '').slice(1);
        if (activeImportType === 'sleep' && setSleepEntries) {
          const newSleepData: SleepEntry[] = dataRows.map(row => {
            const [date, hours] = row.split(',').map(v => v.trim());
            return { id: Math.random().toString(36).substr(2, 9), timestamp: new Date(date).getTime(), hours: Number(hours) };
          });
          setSleepEntries(prev => mode === 'append' ? [...prev, ...newSleepData] : newSleepData);
        } else if (activeImportType === 'weight' && setWeightEntries) {
          const newWeightData: WeightEntry[] = dataRows.map(row => {
            const [date, weight, fat] = row.split(',').map(v => v.trim());
            return { id: Math.random().toString(36).substr(2, 9), timestamp: new Date(date).getTime(), weight: Number(weight), bodyFat: fat ? Number(fat) : undefined };
          });
          setWeightEntries(prev => mode === 'append' ? [...prev, ...newWeightData] : newWeightData);
        }
      }
      setImportStatus({ message: `${activeImportType} protocol successfully integrated.`, type: 'success' });
    } catch (err) { setImportStatus({ message: "Import protocol failed. Check file format.", type: 'error' }); }
    setPendingFileContent(null); setActiveImportType(null);
    setTimeout(() => setImportStatus(null), 3000);
  };

  return (
    <div className="space-y-4 pb-8">
      <input type="file" ref={fileInputRef} className="hidden" accept=".csv,text/csv" onChange={(e) => { const f = e.target.files?.[0]; if(f){ const r = new FileReader(); r.onload=(ev)=>setPendingFileContent(ev.target?.result as string); r.readAsText(f); } e.target.value = ''; }} />
      <input type="file" ref={masterFileInputRef} className="hidden" accept=".json,application/json" onChange={(e) => { const f = e.target.files?.[0]; if(f){ const r = new FileReader(); r.onload=(ev)=>setPendingFileContent(ev.target?.result as string); r.readAsText(f); } e.target.value = ''; }} />

      {setupPage === 'home' && (
        <>
          <h1 className="text-[20px] font-semibold tracking-tight px-1">Setup</h1>
          <div className="bg-white rounded-[26px] p-4 flex items-center gap-3 shadow-[0_8px_24px_rgba(20,20,30,0.03)]">
            <div className="w-[54px] h-[54px] rounded-[18px] bg-[#F3F3F5] text-[#1A3A6B] grid place-items-center font-bold">CQ</div>
            <div>
              <p className="text-[20px] font-bold tracking-tight">Chun Q</p>
              <p className="text-sm text-[#8E8E93]">{localProfile.height || '—'} cm · {localProfile.weight || '—'} kg</p>
            </div>
          </div>
          <button type="button" onClick={() => setSetupPage('detail')} className="w-full text-left bg-white rounded-[26px] px-[18px] py-4 shadow-[0_8px_24px_rgba(20,20,30,0.03)]">
            <div className="flex items-center justify-between text-[13px] text-[#8E8E93]"><span>Macro quota</span><span className="text-[#1A3A6B] font-bold">goal</span></div>
            <div className="flex items-baseline gap-1.5 mt-1">
              <span className="text-[40px] leading-none font-bold tracking-tight">{Math.round(localProfile.goalCalories || 0).toLocaleString()}</span>
              <span className="text-[#8E8E93]">kcal</span>
            </div>
            <div className="grid grid-cols-3 gap-3 mt-3">
              <div><p className="text-[13px] text-[#8E8E93]">Protein</p><p className="font-bold">{localProfile.goalProtein || 0} <span className="text-[#8E8E93] font-medium">g</span></p></div>
              <div><p className="text-[13px] text-[#8E8E93]">Fat</p><p className="font-bold">{localProfile.goalFats || 0} <span className="text-[#8E8E93] font-medium">g</span></p></div>
              <div><p className="text-[13px] text-[#8E8E93]">Carbs</p><p className="font-bold">{localProfile.goalCarbs || 0} <span className="text-[#8E8E93] font-medium">g</span></p></div>
            </div>
          </button>
          {/* OpenRouter Direct AI Settings (Pure GitHub Pages / No Netlify) */}
          <div className="bg-white rounded-[26px] px-[18px] py-4 shadow-[0_8px_24px_rgba(20,20,30,0.03)] space-y-3">
            <div className="flex items-center justify-between text-[13px]">
              <div className="flex items-center gap-1.5 font-semibold text-[#1C1C1E]">
                <Sparkles className="w-4 h-4 text-[#1A3A6B]" />
                <span>AI 營養估算（免 Netlify 直連）</span>
              </div>
              <button
                type="button"
                onClick={() => setShowAiSettings(v => !v)}
                className="text-xs font-semibold text-[#1A3A6B]"
              >
                {showAiSettings ? '收起設定' : (aiKey.trim() ? '更改 Key' : '設定 Key')}
              </button>
            </div>

            <p className="text-xs text-[#8E8E93] leading-relaxed">
              {aiKey.trim()
                ? `已設定 OpenRouter Key（${aiTier === 'free' ? '純免費 $0 模型' : '自動：優先 Gemini Flash / 無餘額轉 $0 免費模型'}），香港 iPhone 直連影相及文字估卡路里。`
                : '經 OpenRouter 香港直連 AI 影相及查卡路里，100% 唔經 Netlify，免費免信用卡都用得。'}
            </p>

            {showAiSettings && (
              <div className="space-y-2.5 pt-1 border-t border-[#F0F0F2]">
                <div>
                  <label className="block text-[11px] font-semibold text-[#8E8E93] mb-1">OpenRouter API Key（只留喺呢部機）</label>
                  <div className="flex gap-2">
                    <input
                      type="password"
                      autoComplete="off"
                      className="flex-1 p-2.5 rounded-xl bg-[#F3F3F5] text-xs font-semibold outline-none"
                      placeholder="貼入 sk-or-v1-..."
                      value={aiKey}
                      onChange={(e) => {
                        setAiKey(e.target.value);
                        saveAiApiKey(e.target.value);
                      }}
                    />
                    <button
                      type="button"
                      disabled={!aiKey.trim() || isTestingAi}
                      onClick={handleTestAiConnection}
                      className="px-3 py-2 rounded-xl bg-[#1A3A6B] text-white text-xs font-semibold shrink-0 disabled:opacity-40 flex items-center gap-1.5"
                    >
                      {isTestingAi ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
                      <span>{isTestingAi ? '測試中…' : '測試 AI'}</span>
                    </button>
                  </div>
                  <p className="text-[11px] text-[#8E8E93] mt-1 leading-snug">
                    1. 去 <a href="https://openrouter.ai/keys" target="_blank" rel="noopener noreferrer" className="text-[#1A3A6B] underline font-semibold">openrouter.ai/keys</a> 建立並貼上 Key。<br />
                    2. 如用 $0 免費帳號，記得去 <a href="https://openrouter.ai/settings/privacy" target="_blank" rel="noopener noreferrer" className="text-[#1A3A6B] underline font-semibold">openrouter.ai/settings/privacy</a> 開啟 <b>Enable free endpoints</b>。
                  </p>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#8E8E93] mb-1">模型模式</label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => { setAiTier('auto'); saveAiModelTier('auto'); }}
                      className={`py-2 px-2.5 rounded-xl text-xs font-semibold border transition-colors ${aiTier === 'auto' ? 'bg-[#1A3A6B] text-white border-[#1A3A6B]' : 'bg-[#F3F3F5] text-[#1C1C1E] border-transparent'}`}
                    >
                      自動（Flash + 免費後備）
                    </button>
                    <button
                      type="button"
                      onClick={() => { setAiTier('free'); saveAiModelTier('free'); }}
                      className={`py-2 px-2.5 rounded-xl text-xs font-semibold border transition-colors ${aiTier === 'free' ? 'bg-[#1A3A6B] text-white border-[#1A3A6B]' : 'bg-[#F3F3F5] text-[#1C1C1E] border-transparent'}`}
                    >
                      純免費模型（$0）
                    </button>
                  </div>
                </div>
              </div>
            )}

            {aiTestMsg && (
              <div className={`p-3 rounded-xl text-xs font-bold ${aiTestMsg.ok ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-rose-50 text-rose-700 border border-rose-200'}`}>
                {aiTestMsg.text}
              </div>
            )}
          </div>

          {/* GitHub Private Repo Cloud Backup & Two-Way Sync */}
          <div className="bg-white rounded-[26px] px-[18px] py-4 shadow-[0_8px_24px_rgba(20,20,30,0.03)] space-y-3">
            <div className="flex items-center justify-between text-[13px]">
              <div className="flex items-center gap-1.5 font-semibold text-[#1C1C1E]">
                <Cloud className="w-4 h-4 text-[#1A3A6B]" />
                <span>GitHub Cloud Sync</span>
              </div>
              <button
                type="button"
                onClick={() => setShowCloudSettings(v => !v)}
                className="text-xs font-semibold text-[#1A3A6B]"
              >
                {showCloudSettings ? '收起設定' : (cloudConfig?.token ? '更改 Token' : '設定 Token')}
              </button>
            </div>

            {cloudMeta ? (
              <p className="text-xs text-[#8E8E93] leading-relaxed">
                雲端最新版本：{new Date(cloudMeta.exportTimestamp).toLocaleString('zh-HK', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false })}（{cloudMeta.device}）· {cloudMeta.counts.foodLogs} 餐飲 · {cloudMeta.counts.workouts} 訓練 · {cloudMeta.counts.workoutTemplates} 範本
              </p>
            ) : (
              <p className="text-xs text-[#8E8E93] leading-relaxed">
                {cloudConfig?.token
                  ? '已連接私人 GitHub 倉庫，可一鍵備份或雙向同步 iPhone ⇄ Mac。'
                  : '用私人 GitHub Repo（0xckhong/fittracker-backup）免費雙向同步 iPhone ⇄ Mac mini，完全唔經 Netlify。'}
              </p>
            )}

            {showCloudSettings && (
              <div className="space-y-2.5 pt-1 border-t border-[#F0F0F2]">
                <div>
                  <label className="block text-[11px] font-semibold text-[#8E8E93] mb-1">Private Repo（必須係 Private）</label>
                  <input
                    type="text"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    className="w-full p-2.5 rounded-xl bg-[#F3F3F5] text-xs font-semibold outline-none"
                    placeholder={DEFAULT_CLOUD_REPO}
                    value={cloudConfig?.repo ?? DEFAULT_CLOUD_REPO}
                    onChange={(e) => onUpdateCloudConfig?.({ repo: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#8E8E93] mb-1">GitHub Fine-grained Token（只留喺呢部機）</label>
                  <div className="flex gap-2">
                    <input
                      type="password"
                      autoComplete="off"
                      className="flex-1 p-2.5 rounded-xl bg-[#F3F3F5] text-xs font-semibold outline-none"
                      placeholder="貼入 github_pat_... 或 ghp_..."
                      value={cloudConfig?.token ?? ''}
                      onChange={(e) => onUpdateCloudConfig?.({ token: e.target.value })}
                    />
                    {cloudConfig?.token && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowCloudSettings(false);
                          onCheckCloud?.();
                        }}
                        className="px-3 py-2 rounded-xl bg-[#1A3A6B] text-white text-xs font-semibold shrink-0"
                      >
                        測試連線
                      </button>
                    )}
                  </div>
                  <p className="text-[11px] text-[#8E8E93] mt-1 leading-snug">
                    GitHub → Settings → Developer settings → Fine-grained tokens → 只揀 <code className="bg-[#F3F3F5] px-1 rounded">fittracker-backup</code> 並開 <code className="bg-[#F3F3F5] px-1 rounded">Contents: Read and write</code>。
                  </p>
                </div>
              </div>
            )}

            <div className="flex items-center justify-between py-1.5 border-t border-[#F0F0F2]">
              <div>
                <p className="text-xs font-semibold text-[#1C1C1E]">自動背景同步</p>
                <p className="text-[11px] text-[#8E8E93]">改完紀錄自動上傳，開 App 自動拉取新版本</p>
              </div>
              <button
                type="button"
                disabled={!cloudConfig?.token}
                onClick={() => onUpdateCloudConfig?.({ autoSync: !cloudConfig?.autoSync })}
                className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors disabled:opacity-40 ${cloudConfig?.autoSync ? 'bg-[#1A3A6B]' : 'bg-[#D1D1D6]'}`}
                aria-label="Toggle automatic cloud sync"
              >
                <span className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform shadow-sm ${cloudConfig?.autoSync ? 'translate-x-6' : 'translate-x-1'}`} />
              </button>
            </div>

            {!confirmCloudPull ? (
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={!cloudConfig?.token || cloudSyncState === 'pushing' || cloudSyncState === 'pulling'}
                  onClick={() => onCloudPush?.()}
                  className="flex items-center justify-center gap-2 py-3 px-3 rounded-2xl bg-[#1A3A6B] text-white font-semibold text-sm shadow-sm disabled:opacity-40"
                >
                  {cloudSyncState === 'pushing' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Cloud className="w-4 h-4" />}
                  <span>儲存上雲端</span>
                </button>
                <button
                  type="button"
                  disabled={!cloudConfig?.token || cloudSyncState === 'pushing' || cloudSyncState === 'pulling'}
                  onClick={() => {
                    const hasLocal = foodLogs.length + workouts.length + weightEntries.length > 0;
                    if (!hasLocal) {
                      onCloudPull?.('replace');
                    } else {
                      setConfirmCloudPull(true);
                    }
                  }}
                  className="flex items-center justify-center gap-2 py-3 px-3 rounded-2xl bg-[#F3F3F5] text-[#1C1C1E] font-semibold text-sm disabled:opacity-40"
                >
                  {cloudSyncState === 'pulling' ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
                  <span>從雲端同步</span>
                </button>
              </div>
            ) : (
              <div className="p-3 rounded-2xl bg-[#F3F3F5] space-y-2">
                <p className="text-xs font-semibold text-[#1C1C1E]">呢部機已經有紀錄，想點樣同步雲端資料？</p>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => { setConfirmCloudPull(false); onCloudPull?.('replace'); }}
                    className="py-2.5 px-2 rounded-xl bg-[#1A3A6B] text-white text-xs font-semibold"
                  >
                    以雲端為準
                  </button>
                  <button
                    type="button"
                    onClick={() => { setConfirmCloudPull(false); onCloudPull?.('merge'); }}
                    className="py-2.5 px-2 rounded-xl bg-white text-[#1C1C1E] text-xs font-semibold border border-[#E5E5EA]"
                  >
                    合併兩邊
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmCloudPull(false)}
                    className="py-2.5 px-2 rounded-xl text-[#8E8E93] text-xs font-semibold"
                  >
                    取消
                  </button>
                </div>
              </div>
            )}

            {cloudMessage && (
              <div className={`p-3 rounded-xl text-xs font-bold ${cloudSyncState === 'error' ? 'bg-rose-50 text-rose-700 border border-rose-200' : 'bg-emerald-50 text-emerald-700 border border-emerald-200'}`}>
                {cloudMessage}
              </div>
            )}
          </div>

          <div className="bg-white rounded-[26px] px-[18px] py-4 shadow-[0_8px_24px_rgba(20,20,30,0.03)] space-y-3">
            <div className="flex items-center justify-between text-[13px] text-[#8E8E93]">
              <span>Local Backup (JSON)</span>
              <span className="text-[#1A3A6B] font-bold">on this device</span>
            </div>
            <p className="text-xs text-[#8E8E93] leading-relaxed">
              現有紀錄：{foodLogs.length} 餐飲 · {workouts.length} 訓練 · {workoutTemplates.length} 訓練範本 · {presets.length} 營養範本 · {weightEntries.length} 體重 · {sleepEntries.length} 睡眠 · {customExercises.length} 自訂動作
            </p>
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => handleImportClick('system')}
                className="flex items-center justify-center gap-2 py-3 px-3 rounded-2xl bg-[#1A3A6B] text-white font-semibold text-sm shadow-sm"
              >
                <Upload className="w-4 h-4" />
                <span>載入備份還原</span>
              </button>
              <button
                type="button"
                onClick={exportSystemBackup}
                className="flex items-center justify-center gap-2 py-3 px-3 rounded-2xl bg-[#F3F3F5] text-[#1C1C1E] font-semibold text-sm"
              >
                <Download className="w-4 h-4" />
                <span>匯出完整備份</span>
              </button>
            </div>
            {importStatus && (
              <div className={`p-3 rounded-xl text-xs font-bold ${importStatus.type === 'success' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-rose-50 text-rose-700 border border-rose-200'}`}>
                {importStatus.message}
              </div>
            )}
          </div>
          <div className="bg-white rounded-[26px] px-[18px] pt-4 pb-1 shadow-[0_8px_24px_rgba(20,20,30,0.03)]">
            <div className="flex items-baseline justify-between mb-1"><h2 className="text-[20px] font-bold">Library</h2><span className="text-sm text-[#8E8E93]">on this phone</span></div>
            {[
              ['Protocol templates', `${workoutTemplates.length} saved`],
              ['Macro templates', `${presets.length} saved`],
              ['Apple Health', 'Weight import'],
              ['Backup', 'Export JSON'],
            ].map(([title, sub]) => (
              <button type="button" key={title} onClick={() => setSetupPage('detail')} className="w-full flex items-center gap-3 py-3 border-t border-[#F0F0F2] first:border-0 text-left">
                <div className="w-11 h-11 rounded-[14px] bg-[#F3F3F5] text-[#8E8E93] grid place-items-center"><Target className="w-5 h-5" /></div>
                <div className="flex-1"><p className="font-semibold">{title}</p><p className="text-sm text-[#8E8E93]">{sub}</p></div>
                <ChevronRight className="w-4 h-4 text-[#C7C7CC]" />
              </button>
            ))}
          </div>
        </>
      )}

      {setupPage === 'detail' && (
      <div className="space-y-8">
      <button type="button" onClick={() => setSetupPage('home')} className="flex items-center gap-1 text-[#1A3A6B] font-semibold"><ChevronLeft className="w-5 h-5" /> Setup</button>
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-[20px] font-semibold text-[#1C1C1E] tracking-tight">Setup</h1>
        </div>
        {showSaveConfirm && (
          <div className="flex items-center space-x-2 bg-emerald-50 text-emerald-600 px-4 py-2 rounded-xl animate-in fade-in">
            <Check className="w-4 h-4" />
            <span className="text-xs font-black uppercase tracking-widest">Protocol Updated</span>
          </div>
        )}
      </div>

      <section className="bg-white rounded-[2rem] p-6 sm:p-8 shadow-sm border border-slate-100">
        <div className="flex items-start justify-between gap-3 mb-4">
          <div>
            <h2 className="text-lg font-black text-slate-800 uppercase tracking-tight">Protocol templates</h2>
            <p className="text-xs text-slate-500 font-medium mt-1">Chest day 之類。每日 Add log 先抄一次，唔會阻住今日嘅 note。</p>
          </div>
          <button type="button" onClick={() => onEditTemplate?.('new')} className="shrink-0 bg-slate-900 text-white px-4 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest">
            New
          </button>
        </div>
        {workoutTemplates.length === 0 ? (
          <p className="text-xs font-bold text-slate-400">未有 template。</p>
        ) : (
          <div className="space-y-2">
            {workoutTemplates.map(tpl => (
              <div key={tpl.id} className="flex items-center gap-2 border border-slate-100 rounded-xl px-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="font-black text-sm text-slate-800 truncate">{tpl.name}</p>
                  <p className="text-[10px] font-bold text-slate-400">{tpl.exercises.length} moves · {tpl.exercises.reduce((n, ex) => n + (ex.setsData?.length || ex.sets || 0), 0)} sets</p>
                </div>
                <button type="button" onClick={() => onEditTemplate?.(tpl.id)} className="px-2 py-1.5 rounded-lg bg-slate-50 text-slate-600 text-[10px] font-black uppercase">Edit</button>
                {confirmTemplateId === tpl.id ? (
                  <button type="button" onClick={() => { setWorkoutTemplates?.(prev => prev.filter(t => t.id !== tpl.id)); setConfirmTemplateId(null); }} className="px-2 py-1.5 rounded-lg bg-rose-600 text-white text-[10px] font-black uppercase">Delete</button>
                ) : (
                  <button type="button" onClick={() => setConfirmTemplateId(tpl.id)} className="px-2 py-1.5 text-slate-300 text-[10px] font-black uppercase">Del</button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-8 space-y-8">
          {/* Active Folder Sync Section */}
          <section className="bg-white rounded-[2rem] p-8 shadow-sm border border-slate-100">
             <div className="flex flex-col md:flex-row items-center justify-between gap-6">
                <div className="flex items-center space-x-4">
                   <div className={`p-4 rounded-2xl ${isLinked ? 'bg-emerald-50 text-emerald-600' : 'bg-slate-50 text-slate-400'}`}>
                      <FolderOpen className="w-6 h-6" />
                   </div>
                   <div>
                      <h2 className="text-lg font-black text-slate-800 uppercase tracking-tight">Active Folder Link</h2>
                      <p className="text-xs text-slate-500 font-medium">Connect a local JSON file to automatically reload latest data on startup.</p>
                   </div>
                </div>
                <button 
                  onClick={onLinkFile}
                  className={`flex items-center space-x-3 px-8 py-3 rounded-2xl font-black text-xs uppercase tracking-widest transition-all ${isLinked ? 'bg-slate-900 text-white hover:bg-black' : 'bg-indigo-600 text-white hover:bg-indigo-700 shadow-xl shadow-indigo-100'}`}
                >
                   {isLinked ? <RefreshCw className="w-4 h-4" /> : <LinkIcon className="w-4 h-4" />}
                   <span>{isLinked ? 'Change Linked File' : 'Link Local Backup'}</span>
                </button>
             </div>
             {isLinked && (
               <div className="mt-6 p-4 bg-emerald-50 border border-emerald-100 rounded-2xl flex items-center space-x-3 animate-in slide-in-from-top-2">
                  <ShieldCheck className="w-5 h-5 text-emerald-600" />
                  <span className="text-[10px] font-black text-emerald-800 uppercase tracking-widest">Active sync protocol enabled</span>
               </div>
             )}
          </section>

          {/* Target Architecture Section */}
          <section className="bg-white rounded-[2rem] p-8 shadow-sm border border-slate-100 space-y-8">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center space-x-3">
                <Target className="w-5 h-5 text-indigo-500" />
                <h2 className="text-lg font-black text-slate-800 uppercase tracking-tight">Macro Quota</h2>
              </div>
              <button 
                onClick={() => setShowSmartWizard(true)}
                className="flex items-center space-x-2 px-4 py-2 bg-indigo-50 text-indigo-600 rounded-xl hover:bg-indigo-600 hover:text-white transition-all text-[10px] font-black uppercase tracking-widest"
              >
                <Calculator className="w-3.5 h-3.5" />
                <span>Smart Calculator</span>
              </button>
            </div>
            
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
               <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 shadow-inner">
                  <span className="text-[9px] font-black text-slate-400 uppercase">Daily Limit</span>
                  <input type="number" className="w-full bg-transparent font-black text-xl outline-none text-indigo-600" value={localProfile.goalCalories || ''} onChange={(e) => handleNumChange('goalCalories', e.target.value)} />
                  <p className="text-[8px] font-black text-slate-300 mt-1">kcal</p>
               </div>
               <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 shadow-inner">
                  <span className="text-[9px] font-black text-indigo-400 uppercase">Protein</span>
                  <input type="number" className="w-full bg-transparent font-black text-xl outline-none text-slate-800" value={localProfile.goalProtein || ''} onChange={(e) => handleNumChange('goalProtein', e.target.value, true)} />
                  <p className="text-[8px] font-black text-slate-300 mt-1">grams</p>
               </div>
               <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 shadow-inner">
                  <span className="text-[9px] font-black text-emerald-400 uppercase">Carbohydrates</span>
                  <input type="number" className="w-full bg-transparent font-black text-xl outline-none text-slate-800" value={localProfile.goalCarbs || ''} onChange={(e) => handleNumChange('goalCarbs', e.target.value, true)} />
                  <p className="text-[8px] font-black text-slate-300 mt-1">grams</p>
               </div>
               <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 shadow-inner">
                  <span className="text-[9px] font-black text-amber-400 uppercase">Fats</span>
                  <input type="number" className="w-full bg-transparent font-black text-xl outline-none text-slate-800" value={localProfile.goalFats || ''} onChange={(e) => handleNumChange('goalFats', e.target.value, true)} />
                  <p className="text-[8px] font-black text-slate-300 mt-1">grams</p>
               </div>
            </div>
          </section>

          {/* Saved Macro Protocols Section */}
          <section className="bg-white rounded-[2rem] p-8 shadow-sm border border-slate-100 space-y-6">
            <div className="flex items-center space-x-3">
              <Bookmark className="w-5 h-5 text-indigo-500" />
              <h2 className="text-lg font-black text-slate-800 uppercase tracking-tight">Macro Templates</h2>
            </div>
            <div className="flex gap-2">
              <input 
                type="text" 
                className="flex-1 p-4 bg-slate-50 border border-slate-200 rounded-2xl font-bold text-sm outline-none focus:bg-white transition-all shadow-inner" 
                placeholder="Protocol Name (e.g., Training Day)" 
                value={presetName}
                onChange={(e) => setPresetName(e.target.value)}
              />
              <button 
                onClick={handleSavePreset}
                disabled={!presetName}
                className="px-6 py-4 bg-indigo-600 text-white rounded-2xl font-black text-[10px] uppercase tracking-widest shadow-lg shadow-indigo-100 hover:bg-indigo-700 disabled:opacity-50 transition-all"
              >
                Create
              </button>
            </div>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {presets.length === 0 ? (
                <div className="col-span-full py-12 text-center text-slate-300 border-2 border-dashed border-slate-50 rounded-3xl">
                   <p className="text-[10px] font-black uppercase tracking-widest italic">No custom protocols defined</p>
                </div>
              ) : presets.map(p => (
                <div key={p.id} className="flex items-center justify-between p-4 bg-slate-50 border border-slate-100 rounded-2xl group transition-all hover:bg-white hover:shadow-md">
                   <div>
                      <p className="text-sm font-black text-slate-800">{p.name}</p>
                      <p className="text-[10px] font-bold text-indigo-400 uppercase mt-0.5">{p.calories} kcal</p>
                   </div>
                   <button 
                    onClick={() => deletePreset(p.id)}
                    className="p-2 text-slate-300 hover:text-rose-500 hover:bg-rose-50 rounded-xl transition-all opacity-0 group-hover:opacity-100"
                   >
                      <Trash2 className="w-4 h-4" />
                   </button>
                </div>
              ))}
            </div>
          </section>

          {/* Biometrics Section */}
          <section className="bg-white rounded-[2rem] p-8 shadow-sm border border-slate-100 space-y-8">
            <div className="flex items-center justify-between">
               <div className="flex items-center space-x-3">
                  <User className="w-5 h-5 text-indigo-500" />
                  <h2 className="text-lg font-black text-slate-800 uppercase tracking-tight">Biometric Constraints</h2>
               </div>
               <div className="flex gap-3">
                 <button 
                  onClick={analyzeGoalFeasibility}
                  className="bg-slate-900 text-white px-6 py-2.5 rounded-xl font-black text-[10px] uppercase tracking-widest hover:bg-black transition-all flex items-center space-x-2 shadow-lg"
                 >
                   <BrainCircuit className="w-4 h-4" />
                   <span>Architect Critique</span>
                 </button>
                 <button onClick={() => { setProfile(localProfile); setShowSaveConfirm(true); setTimeout(() => setShowSaveConfirm(false), 2000); }} className="bg-indigo-600 text-white px-6 py-2.5 rounded-xl font-black text-[10px] uppercase tracking-widest hover:bg-indigo-700 transition-all flex items-center space-x-2 shadow-lg">
                   <Save className="w-4 h-4" />
                   <span>Save Vitals</span>
                 </button>
               </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="p-6 bg-slate-50 rounded-3xl border border-slate-100 space-y-6">
                 <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest">Physical Blueprint</label>
                 <div className="grid grid-cols-2 gap-6">
                    <div className="space-y-1">
                      <span className="text-[8px] font-black text-slate-400 uppercase">Weight (kg)</span>
                      <input type="number" step="0.1" className="w-full bg-white p-4 rounded-2xl font-black text-lg outline-none border border-slate-200 shadow-sm" value={localProfile.weight === 0 ? '' : localProfile.weight} onChange={(e) => handleNumChange('weight', e.target.value)} />
                    </div>
                    <div className="space-y-1">
                      <span className="text-[8px] font-black text-slate-400 uppercase">Height (cm)</span>
                      <input type="number" className="w-full bg-white p-4 rounded-2xl font-black text-lg outline-none border border-slate-200 shadow-sm" value={localProfile.height === 0 ? '' : localProfile.height} onChange={(e) => handleNumChange('height', e.target.value)} />
                    </div>
                    <div className="space-y-1">
                      <span className="text-[8px] font-black text-slate-400 uppercase">Age</span>
                      <input type="number" className="w-full bg-white p-4 rounded-2xl font-black text-lg outline-none border border-slate-200 shadow-sm" value={localProfile.age === 0 ? '' : localProfile.age} onChange={(e) => handleNumChange('age', e.target.value)} />
                    </div>
                    <div className="space-y-1">
                      <span className="text-[8px] font-black text-slate-400 uppercase">Target (kg)</span>
                      <input type="number" className="w-full bg-white p-4 rounded-2xl font-black text-lg outline-none border border-emerald-100 shadow-sm text-emerald-600" value={localProfile.targetWeight || ''} onChange={(e) => handleNumChange('targetWeight', e.target.value)} />
                    </div>
                 </div>
              </div>

              <div className="flex flex-col gap-6">
                <div className="p-6 bg-indigo-50 rounded-3xl border border-indigo-100 space-y-4">
                  <label className="block text-[10px] font-black text-indigo-400 uppercase tracking-widest">Activity Multiplier</label>
                  <select className="w-full bg-white p-4 rounded-2xl font-bold text-sm outline-none shadow-sm border border-indigo-100" value={localProfile.activityLevel} onChange={(e) => setLocalProfile({...localProfile, activityLevel: Number(e.target.value)})}>
                      <option value={1.2}>Sedentary (BMR x 1.2)</option>
                      <option value={1.375}>Light (BMR x 1.375)</option>
                      <option value={1.55}>Moderate (BMR x 1.55)</option>
                      <option value={1.725}>Very Active (BMR x 1.725)</option>
                      <option value={1.9}>Elite Athlete (BMR x 1.9)</option>
                  </select>
                </div>
                
                <div className="p-6 bg-slate-900 rounded-3xl text-white space-y-1">
                   <p className="text-[9px] font-black text-indigo-400 uppercase tracking-widest">Calculated TDEE</p>
                   <div className="flex items-baseline space-x-2">
                      <span className="text-4xl font-black">{calculateTDEE}</span>
                      <span className="text-xs font-bold text-slate-500 uppercase">kcal/day</span>
                   </div>
                </div>
              </div>
            </div>
          </section>

          {/* Apple Health + AI */}
          <section className="bg-white rounded-[2rem] p-8 shadow-sm border border-slate-100 space-y-6">
            <div className="flex items-center space-x-3">
              <Scale className="w-5 h-5 text-indigo-500" />
              <h2 className="text-lg font-black text-slate-800 uppercase tracking-tight">Apple Health</h2>
            </div>
            <input ref={appleHealthInputRef} type="file" accept=".xml,.csv,text/xml,text/csv" className="hidden" onChange={handleAppleHealthFile} />
            <div className="p-5 bg-slate-50 rounded-2xl border border-slate-100 space-y-3">
              <p className="text-xs font-bold text-slate-600">
                Live HealthKit sync needs a native iOS shell (Capacitor). On this PWA, import weight from Apple Health <span className="font-black">export.xml</span> or a weight CSV.
              </p>
              <ol className="text-[11px] text-slate-500 list-decimal ml-4 space-y-1 font-medium">
                <li>iPhone Health → profile → Export All Health Data</li>
                <li>Unzip → open <code className="bg-white px-1 rounded">export.xml</code> (or a weight CSV)</li>
                <li>Import below — merges by day, updates profile weight to latest</li>
              </ol>
              <button
                type="button"
                onClick={() => appleHealthInputRef.current?.click()}
                className="w-full py-3 bg-indigo-600 text-white rounded-xl font-black text-xs uppercase tracking-widest"
              >
                Import Apple Health weight
              </button>
              <p className="text-[11px] text-slate-500 font-medium">
                Food AI lookup connects directly to OpenRouter from your browser. Your OpenRouter key stays strictly in this device's localStorage and is never included in JSON or cloud backups.
              </p>
              {appleImportMsg && <p className="text-[11px] font-bold text-emerald-600">{appleImportMsg}</p>}
            </div>
            {aiGoalFeedback && (
              <div className="p-4 bg-amber-50 border border-amber-100 rounded-2xl text-xs text-slate-700 font-medium whitespace-pre-wrap">{aiGoalFeedback}</div>
            )}
          </section>
        </div>

        {/* Global Data Protocols Sidebar */}
        <div className="lg:col-span-4 space-y-8">
          <section className="bg-slate-900 rounded-[2.5rem] p-8 text-white shadow-2xl space-y-8 h-full">
             <div className="flex items-center space-x-3 mb-4">
                <ShieldCheck className="w-6 h-6 text-indigo-400" />
                <h2 className="text-xl font-black uppercase tracking-tight">Data Management</h2>
             </div>
             
             <div className="space-y-4">
                <button onClick={exportSystemBackup} className="w-full flex items-center justify-between p-5 bg-white/10 hover:bg-white/20 border border-white/5 rounded-2xl transition-all group">
                   <div className="flex items-center space-x-4">
                      <div className="p-3 bg-indigo-600/20 rounded-xl"><HardDrive className="w-5 h-5 text-indigo-400" /></div>
                      <div className="text-left"><p className="font-black text-xs uppercase tracking-widest">Master Backup</p><p className="text-[8px] text-slate-500 uppercase mt-1">Full JSON Snapshot</p></div>
                   </div>
                   <Download className="w-4 h-4 opacity-20 group-hover:opacity-100 transition-all" />
                </button>
                <button onClick={() => handleImportClick('system')} className="w-full flex items-center justify-between p-5 bg-white/10 hover:bg-white/20 border border-white/5 rounded-2xl transition-all group">
                   <div className="flex items-center space-x-4">
                      <div className="p-3 bg-emerald-600/20 rounded-xl"><RefreshCw className="w-5 h-5 text-emerald-400" /></div>
                      <div className="text-left"><p className="font-black text-xs uppercase tracking-widest">Restore Stack</p><p className="text-[8px] text-slate-500 uppercase mt-1">Deploy JSON archive</p></div>
                   </div>
                   <Upload className="w-4 h-4 opacity-20 group-hover:opacity-100 transition-all" />
                </button>
             </div>
             {importStatus && (
               <div className={`p-4 rounded-2xl text-xs font-bold ${importStatus.type === 'success' ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' : 'bg-rose-500/20 text-rose-300 border border-rose-500/30'}`}>
                 {importStatus.message}
               </div>
             )}
          </section>
        </div>
      </div>
      </div>
      )}

      {/* Import Confirmation Modal */}
      {pendingFileContent && activeImportType && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-md animate-in fade-in">
          <div className="bg-white rounded-[2.5rem] w-full max-w-md p-6 sm:p-10 shadow-2xl">
            <h2 className="text-2xl font-black text-slate-800 mb-2">Import Manager</h2>
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-6">
              {activeImportType === 'system' ? 'Full JSON Backup Archive' : `${activeImportType} CSV`}
            </p>
            <div className="space-y-4">
              <button onClick={() => executeImport('append')} className="w-full flex items-center justify-between p-6 bg-slate-50 hover:bg-indigo-50 border border-slate-200 rounded-3xl group transition-all">
                <div className="text-left font-black text-slate-800">Merge Data</div>
                <Check className="w-5 h-5 text-indigo-500" />
              </button>
              <button onClick={() => executeImport('replace')} className="w-full flex items-center justify-between p-6 bg-slate-50 hover:bg-rose-50 border border-slate-200 rounded-3xl group transition-all text-rose-600 font-black">
                Replace Everything
              </button>
              <button onClick={() => { setPendingFileContent(null); setActiveImportType(null); }} className="w-full py-4 text-slate-400 font-bold text-sm">
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Smart Calculation Wizard Modal */}
      {showSmartWizard && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-md animate-in fade-in">
          <div className="bg-white rounded-[2.5rem] w-full max-w-lg p-6 sm:p-10 shadow-2xl overflow-x-hidden">
            <div className="flex justify-between items-center mb-6 sm:mb-10">
              <h2 className="text-xl sm:text-2xl font-black text-slate-800 tracking-tight">Macro Logic Wizard</h2>
              <button onClick={() => setShowSmartWizard(false)} className="p-2.5 hover:bg-slate-100 rounded-full"><X className="w-6 h-6 text-slate-400" /></button>
            </div>
            <div className="space-y-8 sm:space-y-10">
               <div className="space-y-4">
                  <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest px-1">Goal Trajectory</label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-3">
                     {[{ id: 'cut', label: 'Aggressive Cut', sub: '-500 kcal' }, { id: 'maintain', label: 'Maintenance', sub: 'Baseline' }, { id: 'bulk', label: 'Lean Bulk', sub: '+300 kcal' }].map(opt => (
                        <button key={opt.id} onClick={() => setGoalStrategy(opt.id as any)} className={`p-3.5 sm:p-4 rounded-2xl border text-left transition-all flex sm:block items-center justify-between ${goalStrategy === opt.id ? 'bg-indigo-600 border-indigo-600 text-white shadow-lg' : 'bg-slate-50 border-slate-100 text-slate-400 hover:border-indigo-200'}`}>
                           <p className="text-[10px] font-black uppercase leading-tight">{opt.label}</p>
                           <p className={`text-[8px] font-bold uppercase sm:mt-1 ${goalStrategy === opt.id ? 'text-indigo-200' : 'text-slate-300'}`}>{opt.sub}</p>
                        </button>
                     ))}
                  </div>
               </div>
               <div className="space-y-4">
                  <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest px-1">Macro Partitioning</label>
                  <div className="grid grid-cols-1 gap-2">
                     {[{ id: 'balanced', label: '30% P / 40% C / 30% F', desc: 'Optimal for sustainable hybrid training' }, { id: 'high-protein', label: '45% P / 30% C / 25% F', desc: 'Focus on muscle preservation & satiety' }, { id: 'low-carb', label: '40% P / 20% C / 40% F', desc: 'High intensity fat mobilization' }].map(opt => (
                        <button key={opt.id} onClick={() => setMacroStrategy(opt.id as any)} className={`flex items-center justify-between p-5 rounded-2xl border transition-all ${macroStrategy === opt.id ? 'bg-indigo-50 border-indigo-500 text-indigo-700' : 'bg-white border-slate-100 text-slate-400 hover:bg-slate-50'}`}>
                           <div className="text-left"><p className="text-xs font-black uppercase tracking-tight">{opt.label}</p><p className="text-[9px] font-bold opacity-60 mt-0.5">{opt.desc}</p></div>
                           {macroStrategy === opt.id && <Check className="w-5 h-5 text-indigo-500" />}
                        </button>
                     ))}
                  </div>
               </div>
            </div>
            <button onClick={runSmartCalculator} className="w-full py-6 bg-indigo-600 text-white rounded-[1.75rem] font-black text-lg shadow-xl hover:bg-indigo-700 mt-12 transition-all flex items-center justify-center space-x-3"><Zap className="w-5 h-5" /><span>Deploy Optimized Protocol</span></button>
          </div>
        </div>
      )}
    </div>
  );
};