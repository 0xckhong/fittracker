import React, { useMemo, useState } from 'react';
import {
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  AreaChart,
  Area,
  BarChart,
  Bar,
  ReferenceLine,
  Cell,
} from 'recharts';
import { UserProfile, FoodLogEntry, WorkoutSession, WeightEntry, MacroPreset, DailyGoal, SleepEntry, DailyHealthActivity, FoodItem, MealType, GoalCycleConfig, resolveEffectiveDailyGoal } from '../types';
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  X,
  Trash2,
  ChevronDown,
} from 'lucide-react';
import { MealAdvisorModal } from './MealAdvisorModal';
import { MealAdvisorContext, MealAdvisorOption } from '../services/aiNutrition';
import { isNativeIos, hapticLight } from '../services/nativeIos';

interface DashboardProps {
  profile: UserProfile;
  foodLogs: FoodLogEntry[];
  setFoodLogs?: React.Dispatch<React.SetStateAction<FoodLogEntry[]>>;
  favorites?: FoodItem[];
  workouts: WorkoutSession[];
  weightEntries: WeightEntry[];
  setWeightEntries: React.Dispatch<React.SetStateAction<WeightEntry[]>>;
  sleepEntries: SleepEntry[];
  setSleepEntries: React.Dispatch<React.SetStateAction<SleepEntry[]>>;
  presets?: MacroPreset[];
  setProfile?: React.Dispatch<React.SetStateAction<UserProfile>>;
  dailyGoals: Record<string, DailyGoal>;
  setDailyGoals: React.Dispatch<React.SetStateAction<Record<string, DailyGoal>>>;
  selectedDate: string;
  setSelectedDate: React.Dispatch<React.SetStateAction<string>>;
  healthActivity?: Record<string, DailyHealthActivity>;
  goalCycle?: GoalCycleConfig;
  includeAppleHealthBurnInNet?: boolean;
  onOpenSettings?: () => void;
}

const getLocalDateString = (date: Date | number) => {
  const d = new Date(date);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const WEEKDAY_ZH = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];

export const Dashboard: React.FC<DashboardProps> = ({
  profile,
  foodLogs,
  setFoodLogs,
  favorites = [],
  workouts,
  weightEntries,
  setWeightEntries,
  sleepEntries,
  setSleepEntries,
  presets = [],
  setProfile,
  dailyGoals,
  setDailyGoals,
  selectedDate,
  setSelectedDate,
  healthActivity = {},
  goalCycle,
  includeAppleHealthBurnInNet = false,
  onOpenSettings,
}) => {
  const [showWeightInput, setShowWeightInput] = useState(false);
  const [showSleepInput, setShowSleepInput] = useState(false);
  const [showWeightHistory, setShowWeightHistory] = useState(false);
  const [newWeight, setNewWeight] = useState<string>('');
  const [newFat, setNewFat] = useState<string>('');
  const [newSleep, setNewSleep] = useState<string>('');
  const [entryDate, setEntryDate] = useState<string>(selectedDate);
  const [editingWeightId, setEditingWeightId] = useState<string | null>(null);
  const [aiAnalysis, setAiAnalysis] = useState<string | null>(null);
  const [aiSleepAnalysis, setAiSleepAnalysis] = useState<string | null>(null);
  const [showPresetQuickSelect, setShowPresetQuickSelect] = useState(false);
  const [showMealAdvisor, setShowMealAdvisor] = useState(false);
  const [homePane, setHomePane] = useState<'day' | 'week'>('day');

  const resolvedGoal = useMemo(
    () => resolveEffectiveDailyGoal(selectedDate, profile, dailyGoals, workouts, goalCycle),
    [selectedDate, profile, dailyGoals, workouts, goalCycle]
  );
  const activeGoal = resolvedGoal.goal;

  const changeDate = (days: number) => {
    const [y, m, d] = selectedDate.split('-').map(Number);
    const date = new Date(y, m - 1, d);
    date.setDate(date.getDate() + days);
    setSelectedDate(getLocalDateString(date));
  };

  const dayLogs = useMemo(
    () => foodLogs.filter((log) => getLocalDateString(log.timestamp) === selectedDate),
    [foodLogs, selectedDate]
  );

  const dailyTotals = useMemo(() => {
    return dayLogs.reduce(
      (acc, log) => ({
        calories: acc.calories + log.calories * (log.loggedAmount / (log.baseAmount || 100)),
        protein: acc.protein + log.protein * (log.loggedAmount / (log.baseAmount || 100)),
        carbs: acc.carbs + log.carbs * (log.loggedAmount / (log.baseAmount || 100)),
        fats: acc.fats + log.fats * (log.loggedAmount / (log.baseAmount || 100)),
      }),
      { calories: 0, protein: 0, carbs: 0, fats: 0 }
    );
  }, [dayLogs]);

  const dayHealth = healthActivity[selectedDate];

  const totalActiveBurn = useMemo(() => {
    const dayWorkouts = workouts.filter(
      (w) => getLocalDateString(new Date(w.date)) === selectedDate && w.includeInNetCalories !== false
    );
    const workoutBurn = dayWorkouts.reduce((acc, w) => acc + (w.totalCaloriesBurned || 0), 0);
    const ahBurn = includeAppleHealthBurnInNet ? dayHealth?.activeCalories || 0 : 0;
    return workoutBurn + ahBurn;
  }, [workouts, selectedDate, includeAppleHealthBurnInNet, dayHealth]);

  const netCalories = dailyTotals.calories - totalActiveBurn;
  const remainingCalories = Math.round(activeGoal.calories - netCalories);

  const calorieBalanceData = useMemo(() => {
    const days = [];
    const now = new Date();
    for (let i = 13; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      const dateStr = getLocalDateString(d);
      const dayGoal = resolveEffectiveDailyGoal(dateStr, profile, dailyGoals, workouts, goalCycle).goal;
      const dayFood = foodLogs.filter((f) => getLocalDateString(f.timestamp) === dateStr);
      const dayWorkouts = workouts.filter(
        (w) => getLocalDateString(new Date(w.date)) === dateStr && w.includeInNetCalories !== false
      );
      const intake = dayFood.reduce((sum, f) => sum + f.calories * (f.loggedAmount / (f.baseAmount || 100)), 0);
      const ahDayBurn = includeAppleHealthBurnInNet
        ? healthActivity[dateStr]?.activeCalories || 0
        : 0;
      const burn =
        dayWorkouts.reduce((sum, w) => sum + (w.totalCaloriesBurned || 0), 0) + ahDayBurn;
      const net = intake - burn;
      const hasData = dayFood.length > 0 || dayWorkouts.length > 0;
      const balance = hasData ? Math.round(net - dayGoal.calories) : 0;
      days.push({
        date: `${d.getMonth() + 1}/${d.getDate()}`,
        net: Math.round(net),
        balance,
        goal: dayGoal.calories,
      });
    }
    return days;
  }, [foodLogs, workouts, dailyGoals, profile, healthActivity, includeAppleHealthBurnInNet, goalCycle]);

  const activityChartData = useMemo(() => {
    const days = [];
    const now = new Date();
    for (let i = 13; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      const dateStr = getLocalDateString(d);
      const h = healthActivity[dateStr];
      days.push({
        date: `${d.getMonth() + 1}/${d.getDate()}`,
        steps: h?.steps ?? 0,
        activeCalories: h?.activeCalories ?? 0,
        exerciseMinutes: h?.exerciseMinutes ?? 0,
      });
    }
    return days;
  }, [healthActivity]);

  const chartData = useMemo(() => {
    const days = [];
    const now = new Date();
    for (let i = 13; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      const dateStr = getLocalDateString(d);
      const entry = weightEntries.find((e) => getLocalDateString(e.timestamp) === dateStr);
      days.push({
        date: `${d.getMonth() + 1}/${d.getDate()}`,
        weight: entry ? entry.weight : undefined,
        fat: entry ? entry.bodyFat : undefined,
      });
    }
    return days;
  }, [weightEntries]);

  const sleepChartData = useMemo(() => {
    const days = [];
    const now = new Date();
    for (let i = 13; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      const dateStr = getLocalDateString(d);
      const entry = sleepEntries.find((e) => getLocalDateString(e.timestamp) === dateStr);
      days.push({
        date: `${d.getMonth() + 1}/${d.getDate()}`,
        hours: entry ? entry.hours : undefined,
      });
    }
    return days;
  }, [sleepEntries]);

  const handleApplyPreset = (preset: MacroPreset) => {
    setDailyGoals((prev) => ({
      ...prev,
      [selectedDate]: {
        calories: preset.calories,
        protein: preset.protein,
        carbs: preset.carbs,
        fats: preset.fats,
      },
    }));
    setShowPresetQuickSelect(false);
  };

  const handleResetToProfileGoal = () => {
    setDailyGoals((prev) => {
      const next = { ...prev };
      delete next[selectedDate];
      return next;
    });
    setShowPresetQuickSelect(false);
  };

  const resetInput = () => {
    setNewWeight('');
    setNewFat('');
    setEditingWeightId(null);
  };

  const openVitalsEntry = () => {
    setEntryDate(selectedDate);
    const dayEntry = weightEntries.find((e) => getLocalDateString(e.timestamp) === selectedDate);
    if (dayEntry) {
      setEditingWeightId(dayEntry.id);
      setNewWeight(String(dayEntry.weight));
      setNewFat(dayEntry.bodyFat != null ? String(dayEntry.bodyFat) : '');
    } else {
      resetInput();
    }
    setShowWeightInput(true);
  };

  const openSleepEntry = () => {
    setEntryDate(selectedDate);
    const existing = sleepEntries.find((e) => getLocalDateString(e.timestamp) === selectedDate);
    setNewSleep(existing ? existing.hours.toString() : '');
    setShowSleepInput(true);
  };

  const handleAddWeight = (weight?: number, fat?: number, dateStr?: string) => {
    const finalWeight = weight ?? (newWeight === '' ? 0 : Number(newWeight));
    if (!finalWeight && newWeight !== '') return;
    const targetDateStr = dateStr || entryDate || selectedDate;
    const [y, m, d] = targetDateStr.split('-').map(Number);
    const ts = new Date(y, (m || 1) - 1, d || 1, 12, 0, 0).getTime();
    const parsedFat = fat ?? (newFat !== '' ? Number(newFat) : undefined);
    const entry: WeightEntry = {
      id: editingWeightId || Math.random().toString(36).substr(2, 9) + Date.now(),
      timestamp: ts,
      weight: finalWeight,
      bodyFat: parsedFat,
    };
    const filtered = weightEntries.filter((e) =>
      editingWeightId ? e.id !== editingWeightId : getLocalDateString(e.timestamp) !== targetDateStr
    );
    const nextEntries = [...filtered, entry].sort((a, b) => a.timestamp - b.timestamp);
    setWeightEntries(nextEntries);
    const latest = nextEntries[nextEntries.length - 1];
    if (latest && setProfile) {
      setProfile((prev) => ({
        ...prev,
        weight: latest.weight,
        ...(latest.bodyFat != null ? { currentBodyFat: latest.bodyFat } : {}),
      }));
    }
    resetInput();
    setShowWeightInput(false);
  };

  const handleSaveSleep = () => {
    if (newSleep === '') return;
    const targetDateStr = entryDate || selectedDate;
    const [y, m, d] = targetDateStr.split('-').map(Number);
    const ts = new Date(y, (m || 1) - 1, d || 1, 12, 0, 0).getTime();
    const entry: SleepEntry = {
      id: Math.random().toString(36).substr(2, 9) + Date.now(),
      timestamp: ts,
      hours: Number(newSleep),
    };
    setSleepEntries((prev) => {
      const filtered = prev.filter((e) => getLocalDateString(e.timestamp) !== targetDateStr);
      return [...filtered, entry].sort((a, b) => a.timestamp - b.timestamp);
    });
    setNewSleep('');
    setShowSleepInput(false);
  };

  const deleteWeightEntry = (id: string) => {
    setWeightEntries((prev) => prev.filter((entry) => entry.id !== id));
  };

  const generateAiAnalysis = () => {
    if (aiAnalysis) {
      setAiAnalysis(null);
      return;
    }
    const recent = [...weightEntries].sort((a, b) => a.timestamp - b.timestamp).slice(-10);
    if (recent.length === 0) {
      setAiAnalysis('未有體重紀錄，先按右邊「+ 紀錄」輸入體重。');
      return;
    }
    const latest = recent[recent.length - 1];
    const first = recent[0];
    const delta = Math.round((latest.weight - first.weight) * 100) / 100;
    const sign = delta > 0 ? `+${delta}` : `${delta}`;
    const goalPart = profile.targetWeight
      ? `距離目標 ${profile.targetWeight}kg 差 ${Math.round(Math.abs(latest.weight - profile.targetWeight) * 100) / 100}kg。`
      : '';
    setAiAnalysis(
      recent.length >= 2
        ? `最近 ${recent.length} 筆：${first.weight}kg -> ${latest.weight}kg（${sign}kg）。${goalPart}`
        : `最新體重 ${latest.weight}kg${latest.bodyFat != null ? `（體脂 ${latest.bodyFat}%）` : ''}。${goalPart}`
    );
  };

  const generateAiSleepAnalysis = () => {
    if (aiSleepAnalysis) {
      setAiSleepAnalysis(null);
      return;
    }
    const recent = [...sleepEntries].sort((a, b) => a.timestamp - b.timestamp).slice(-7);
    if (recent.length === 0) {
      setAiSleepAnalysis('未有睡眠紀錄，先按右邊「+ 紀錄」輸入睡眠時數。');
      return;
    }
    const avg = Math.round((recent.reduce((s, e) => s + e.hours, 0) / recent.length) * 10) / 10;
    const min = Math.min(...recent.map((e) => e.hours));
    const max = Math.max(...recent.map((e) => e.hours));
    setAiSleepAnalysis(`最近 ${recent.length} 次平均睡眠 ${avg}h（範圍 ${min}h - ${max}h）。`);
  };

  const isDailyOverride = !!dailyGoals[selectedDate];
  const dayWeightEntry = weightEntries.find((e) => getLocalDateString(e.timestamp) === selectedDate);
  const latestWeightEntry = weightEntries.length > 0 ? weightEntries[weightEntries.length - 1] : undefined;
  const shownWeight = dayWeightEntry || latestWeightEntry;
  const daySleepEntry = sleepEntries.find((e) => getLocalDateString(e.timestamp) === selectedDate);
  const todaySessions = workouts.filter((w) => getLocalDateString(new Date(w.date)) === selectedDate);

  const viewed = (() => {
    const [y, m, d] = selectedDate.split('-').map(Number);
    return new Date(y, (m || 1) - 1, d || 1);
  })();
  const isToday = selectedDate === getLocalDateString(new Date());
  const dateLabel = `${viewed.getMonth() + 1}月${viewed.getDate()}日 ${WEEKDAY_ZH[viewed.getDay()]}`;

  return (
    <div className="space-y-3 tnum">
      {/* Editorial Top Rule Bar */}
      <div className="flex items-center justify-between pb-2 border-b border-[#171717]">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => changeDate(-1)}
            className="p-1 -ml-1 text-[#57534E] hover:text-[#171717]"
            aria-label="Previous day"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="text-[15px] font-bold tracking-tight">{dateLabel}</span>
          {isToday && <span className="font-mono text-[11px] text-[#57534E] ml-1">今日</span>}
          <button
            type="button"
            onClick={() => changeDate(1)}
            className="p-1 text-[#57534E] hover:text-[#171717]"
            aria-label="Next day"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center border border-[#CFCBC0] rounded p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setHomePane('day')}
            className={`px-2.5 py-0.5 rounded-sm font-medium transition-colors ${
              homePane === 'day' ? 'bg-[#171717] text-[#F5F5F1]' : 'text-[#57534E]'
            }`}
          >
            今日
          </button>
          <button
            type="button"
            onClick={() => setHomePane('week')}
            className={`px-2.5 py-0.5 rounded-sm font-medium transition-colors ${
              homePane === 'week' ? 'bg-[#171717] text-[#F5F5F1]' : 'text-[#57534E]'
            }`}
          >
            14日趨勢
          </button>
        </div>
      </div>

      {homePane === 'day' && (
        <div>
          {/* Calorie Quota Ledger Block */}
          <div className="py-2.5 border-b border-[#DCDAD2] flex items-end justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-[#57534E]">今日剩餘熱量</span>
                {resolvedGoal.source === 'cycle-training' && (
                  <span className="font-mono text-[10px] px-1.5 py-0.5 bg-[#171717] text-[#F5F5F1] rounded-sm font-semibold">
                    訓練日
                  </span>
                )}
                {resolvedGoal.source === 'cycle-rest' && (
                  <span className="font-mono text-[10px] px-1.5 py-0.5 bg-[#ECEBE4] border border-[#CFCBC0] rounded-sm text-[#57534E] font-medium">
                    休息日
                  </span>
                )}
                {isDailyOverride && (
                  <span className="font-mono text-[10px] px-1.5 py-0.5 bg-[#ECEBE4] border border-[#CFCBC0] rounded-sm text-[#171717]">
                    自訂日目標
                  </span>
                )}
              </div>
              <div className="flex items-baseline gap-2 mt-0.5">
                <span
                  className={`font-mono text-[28px] leading-none font-bold tracking-tight ${
                    remainingCalories < 0 ? 'text-[#9F2F2D]' : 'text-[#171717]'
                  }`}
                >
                  {remainingCalories.toLocaleString()}
                </span>
                <span className="font-mono text-xs text-[#57534E]">
                  KCAL（攝取 {Math.round(dailyTotals.calories)}
                  {totalActiveBurn > 0 ? ` - 運動 ${Math.round(totalActiveBurn)}` : ''} / {activeGoal.calories}）
                </span>
              </div>
            </div>

            {(presets.length > 0 || isDailyOverride || goalCycle?.enabled) && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowPresetQuickSelect(!showPresetQuickSelect)}
                  className="flex items-center gap-1 px-2.5 py-1.5 border border-[#CFCBC0] bg-[#ECEBE4] rounded text-xs font-medium text-[#171717]"
                >
                  <span>配額範本</span>
                  <ChevronDown className="w-3.5 h-3.5" />
                </button>
                {showPresetQuickSelect && (
                  <div className="absolute right-0 top-full mt-1 w-52 bg-[#FAF9F6] border border-[#171717] rounded p-1.5 z-50 space-y-1">
                    {isDailyOverride && (
                      <button
                        type="button"
                        onClick={handleResetToProfileGoal}
                        className="w-full text-left px-2.5 py-1.5 rounded-sm bg-[#FDEBEC] text-[#9F2F2D] text-xs font-semibold"
                      >
                        {goalCycle?.enabled ? '跟隨循環自動判定' : '還原預設目標'}
                      </button>
                    )}
                    {goalCycle?.enabled && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setDailyGoals((prev) => ({ ...prev, [selectedDate]: { ...goalCycle.trainingGoal } }));
                            setShowPresetQuickSelect(false);
                          }}
                          className="w-full text-left px-2.5 py-1.5 rounded-sm hover:bg-[#ECEBE4] flex items-center justify-between text-xs"
                        >
                          <span className="font-semibold text-[#171717]">強制套用訓練日</span>
                          <span className="font-mono text-[#57534E] shrink-0">
                            {goalCycle.trainingGoal.calories}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setDailyGoals((prev) => ({ ...prev, [selectedDate]: { ...goalCycle.restGoal } }));
                            setShowPresetQuickSelect(false);
                          }}
                          className="w-full text-left px-2.5 py-1.5 rounded-sm hover:bg-[#ECEBE4] flex items-center justify-between text-xs border-b border-[#DCDAD2] pb-1.5"
                        >
                          <span className="font-semibold text-[#57534E]">強制套用休息日</span>
                          <span className="font-mono text-[#57534E] shrink-0">
                            {goalCycle.restGoal.calories}
                          </span>
                        </button>
                      </>
                    )}
                    {presets.map((p) => (
                      <button
                        type="button"
                        key={p.id}
                        onClick={() => handleApplyPreset(p)}
                        className="w-full text-left px-2.5 py-1.5 rounded-sm hover:bg-[#ECEBE4] flex items-center justify-between text-xs"
                      >
                        <span className="font-semibold truncate pr-2">{p.name}</span>
                        <span className="font-mono text-[#57534E] shrink-0">{p.calories}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Macros 3-Column Strip */}
          <div className="grid grid-cols-3 gap-3 py-2.5 border-b border-[#DCDAD2]">
            {[
              { label: '蛋白 P', cur: dailyTotals.protein, goal: activeGoal.protein },
              { label: '碳水 C', cur: dailyTotals.carbs, goal: activeGoal.carbs },
              { label: '脂肪 F', cur: dailyTotals.fats, goal: activeGoal.fats },
            ].map((m) => {
              const pct = Math.min(100, Math.max(0, (m.cur / (m.goal || 1)) * 100));
              const over = m.cur > m.goal;
              const diff = Math.round((m.goal - m.cur) * 10) / 10;
              return (
                <div key={m.label} className="space-y-1">
                  <div className="flex items-baseline justify-between text-xs">
                    <span className="text-[#57534E]">{m.label}</span>
                    <span className="font-mono font-semibold">
                      {Math.round(m.cur)}
                      <span className="text-[#78716C] font-normal">/{m.goal}g</span>
                    </span>
                  </div>
                  <div className="h-[3px] bg-[#E2E0D8] overflow-hidden">
                    <div
                      className={`h-full transition-all duration-300 ${over ? 'bg-[#9F2F2D]' : 'bg-[#171717]'}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <p className={`font-mono text-[11px] ${over ? 'text-[#9F2F2D]' : 'text-[#78716C]'}`}>
                    {diff >= 0 ? `剩 ${diff}g` : `超 ${Math.abs(diff)}g`}
                  </p>
                </div>
              );
            })}
          </div>

          {/* Unobtrusive Cantonese AI Meal Advisor Entry Row */}
          {setFoodLogs && (
            <button
              type="button"
              onClick={() => {
                hapticLight();
                setShowMealAdvisor(true);
              }}
              className="w-full py-2.5 border-b border-[#DCDAD2] flex items-center justify-between gap-2 text-left group hover:bg-[#ECEBE4]/50 transition-colors"
            >
              <div className="min-w-0">
                <p className="text-[13px] font-semibold text-[#171717]">今日食咩好（AI 飲食顧問）</p>
                <p className="text-[11px] text-[#57534E] mt-0.5 truncate">
                  {remainingCalories >= 0
                    ? `根據剩餘 ${remainingCalories} kcal · 蛋白 ${Math.max(0, Math.round(activeGoal.protein - dailyTotals.protein))}g 同行程畀 3 個選擇`
                    : '已達今日熱量上限，可問 AI 低卡穩陣配搭'}
                </p>
              </div>
              <span className="px-2.5 py-1 rounded bg-[#171717] text-[#F5F5F1] text-xs font-semibold shrink-0 group-hover:bg-[#2E2E2B]">
                問食咩 →
              </span>
            </button>
          )}

          {/* Daily Check-In & Training Ledger Rows */}
          <div className="divide-y divide-[#DCDAD2] border-b border-[#DCDAD2]">
            <div className="py-2.5 flex items-center justify-between gap-2">
              <div>
                <p className="text-[13px] font-semibold">體重與體脂</p>
                <p className="font-mono text-xs text-[#57534E] mt-0.5">
                  {shownWeight
                    ? `${shownWeight.weight} kg${shownWeight.bodyFat != null ? ` · 體脂 ${shownWeight.bodyFat}%` : ''}${
                        !dayWeightEntry ? '（最近紀錄）' : ''
                      }`
                    : '未有體重紀錄'}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                {weightEntries.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowWeightHistory(true)}
                    className="px-2 py-1 text-xs text-[#57534E] hover:text-[#171717]"
                  >
                    歷史
                  </button>
                )}
                <button
                  type="button"
                  onClick={openVitalsEntry}
                  className="px-2.5 py-1 rounded border border-[#171717] text-xs font-semibold hover:bg-[#171717] hover:text-[#F5F5F1] transition-colors"
                >
                  {dayWeightEntry ? '修改' : '+ 紀錄'}
                </button>
              </div>
            </div>

            <div className="py-2.5 flex items-center justify-between gap-2">
              <div>
                <p className="text-[13px] font-semibold">睡眠時數</p>
                <p className="font-mono text-xs text-[#57534E] mt-0.5">
                  {daySleepEntry ? `${daySleepEntry.hours} 小時` : '今日未紀錄'}
                </p>
              </div>
              <button
                type="button"
                onClick={openSleepEntry}
                className="px-2.5 py-1 rounded border border-[#171717] text-xs font-semibold hover:bg-[#171717] hover:text-[#F5F5F1] transition-colors"
              >
                {daySleepEntry ? '修改' : '+ 紀錄'}
              </button>
            </div>

            <div className="py-2.5 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <p className="text-[13px] font-semibold">Apple Health 活動</p>
                  {includeAppleHealthBurnInNet && (dayHealth?.activeCalories || 0) > 0 && (
                    <span className="font-mono text-[10px] px-1 py-0.5 bg-[#ECEBE4] border border-[#CFCBC0] rounded-sm text-[#57534E]">
                      計入淨熱量
                    </span>
                  )}
                </div>
                <p className="font-mono text-xs text-[#57534E] mt-0.5 truncate">
                  {dayHealth &&
                  (dayHealth.steps != null ||
                    dayHealth.activeCalories != null ||
                    dayHealth.exerciseMinutes != null ||
                    dayHealth.workoutsSummary)
                    ? [
                        dayHealth.steps != null ? `${dayHealth.steps.toLocaleString()} 步` : null,
                        dayHealth.activeCalories != null
                          ? `活動 ${dayHealth.activeCalories} kcal`
                          : null,
                        dayHealth.exerciseMinutes != null
                          ? `運動 ${dayHealth.exerciseMinutes}m`
                          : null,
                        dayHealth.workoutsSummary || null,
                      ]
                        .filter(Boolean)
                        .join(' · ')
                    : isNativeIos()
                    ? '未同步當日活動（可於設定連接 Apple Health）'
                    : '未同步當日活動（可於設定啟用捷徑背景同步）'}
                </p>
              </div>
              <span className="font-mono text-xs text-[#57534E] shrink-0">
                {dayHealth?.steps != null
                  ? `${dayHealth.steps.toLocaleString()} 步`
                  : dayHealth?.activeCalories != null
                  ? `${dayHealth.activeCalories} kcal`
                  : '—'}
              </span>
            </div>

            <div className="py-2.5 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[13px] font-semibold">今日訓練</p>
                <p className="text-xs text-[#57534E] mt-0.5 truncate">
                  {todaySessions.length > 0
                    ? todaySessions.map((s) => `${s.name}（${s.exercises.length} 動作）`).join(' · ')
                    : '休息 / 未有訓練紀錄'}
                </p>
              </div>
              <span className="font-mono text-xs text-[#78716C] shrink-0">
                {todaySessions.length > 0
                  ? `${todaySessions.reduce((n, s) => n + s.exercises.reduce((m, e) => m + (e.setsData?.length || e.sets || 0), 0), 0)} 組`
                  : '—'}
              </span>
            </div>

            <div className="py-2.5 flex items-center justify-between gap-2">
              <div>
                <p className="text-[13px] font-semibold">今日飲食筆數</p>
                <p className="text-xs text-[#57534E] mt-0.5">
                  {dayLogs.length > 0 ? `已記錄 ${dayLogs.length} 項食物` : '今日未記錄食物'}
                </p>
              </div>
              <span className="font-mono text-xs text-[#57534E]">
                {Math.round(dailyTotals.calories)} kcal
              </span>
            </div>
          </div>
        </div>
      )}

      {homePane === 'week' && (
        <div className="space-y-5 pt-1">
          {/* Chart 1: 14-Day Calorie Balance */}
          <section className="pb-4 border-b border-[#DCDAD2]">
            <div className="flex items-baseline justify-between mb-2">
              <h2 className="text-[13px] font-bold">14 日熱量差額（淨攝取 - 目標）</h2>
              <span className="font-mono text-[11px] text-[#78716C]">負數 = 熱量赤字</span>
            </div>
            <div className="h-44 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={calorieBalanceData} margin={{ top: 8, right: 4, left: 4, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="2 2" vertical={false} stroke="#E2E0D8" />
                  <XAxis
                    dataKey="date"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 10, fontFamily: 'JetBrains Mono, monospace', fill: '#78716C' }}
                  />
                  <YAxis hide domain={['dataMin - 150', 'dataMax + 150']} />
                  <Tooltip
                    cursor={{ fill: 'rgba(23,23,23,0.04)' }}
                    contentStyle={{
                      backgroundColor: '#FAF9F6',
                      border: '1px solid #171717',
                      borderRadius: '4px',
                      fontSize: '12px',
                      fontFamily: 'JetBrains Mono, monospace',
                    }}
                  />
                  <ReferenceLine y={0} stroke="#171717" strokeWidth={1} />
                  <Bar dataKey="balance" radius={[2, 2, 0, 0]}>
                    {calorieBalanceData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.balance > 0 ? '#9F2F2D' : '#171717'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* Chart 2: Weight & Body Fat */}
          <section className="pb-4 border-b border-[#DCDAD2]">
            <div className="flex items-center justify-between gap-2 mb-2">
              <h2 className="text-[13px] font-bold">體重與體脂趨勢（14 日）</h2>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={generateAiAnalysis}
                  className="px-2 py-1 rounded border border-[#CFCBC0] bg-[#ECEBE4] text-xs font-medium"
                >
                  摘要
                </button>
                <button
                  type="button"
                  onClick={openVitalsEntry}
                  className="px-2 py-1 rounded bg-[#171717] text-[#F5F5F1] text-xs font-medium"
                >
                  + 紀錄
                </button>
              </div>
            </div>
            {aiAnalysis && (
              <p className="mb-2 px-2.5 py-1.5 bg-[#ECEBE4] border-l-2 border-[#171717] text-xs text-[#171717]">
                {aiAnalysis}
              </p>
            )}
            <div className="h-44 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData} margin={{ top: 8, right: 6, left: 6, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="2 2" vertical={false} stroke="#E2E0D8" />
                  <XAxis
                    dataKey="date"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 10, fontFamily: 'JetBrains Mono, monospace', fill: '#78716C' }}
                  />
                  <YAxis yAxisId="left" hide domain={['dataMin - 2', 'dataMax + 2']} />
                  <YAxis yAxisId="right" orientation="right" hide domain={['dataMin - 2', 'dataMax + 2']} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FAF9F6',
                      border: '1px solid #171717',
                      borderRadius: '4px',
                      fontSize: '12px',
                      fontFamily: 'JetBrains Mono, monospace',
                    }}
                  />
                  <Line
                    yAxisId="left"
                    type="monotone"
                    dataKey="weight"
                    name="體重 (kg)"
                    stroke="#171717"
                    strokeWidth={2}
                    dot={{ r: 3, fill: '#171717' }}
                    connectNulls={true}
                  />
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="fat"
                    name="體脂 (%)"
                    stroke="#78716C"
                    strokeWidth={1.5}
                    strokeDasharray="3 3"
                    dot={{ r: 2.5, fill: '#78716C' }}
                    connectNulls={true}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* Chart 3: Sleep */}
          <section className="pb-2">
            <div className="flex items-center justify-between gap-2 mb-2">
              <h2 className="text-[13px] font-bold">睡眠時數（14 日）</h2>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={generateAiSleepAnalysis}
                  className="px-2 py-1 rounded border border-[#CFCBC0] bg-[#ECEBE4] text-xs font-medium"
                >
                  摘要
                </button>
                <button
                  type="button"
                  onClick={openSleepEntry}
                  className="px-2 py-1 rounded bg-[#171717] text-[#F5F5F1] text-xs font-medium"
                >
                  + 紀錄
                </button>
              </div>
            </div>
            {aiSleepAnalysis && (
              <p className="mb-2 px-2.5 py-1.5 bg-[#ECEBE4] border-l-2 border-[#171717] text-xs text-[#171717]">
                {aiSleepAnalysis}
              </p>
            )}
            <div className="h-40 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={sleepChartData} margin={{ top: 8, right: 6, left: 6, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="2 2" vertical={false} stroke="#E2E0D8" />
                  <XAxis
                    dataKey="date"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 10, fontFamily: 'JetBrains Mono, monospace', fill: '#78716C' }}
                  />
                  <YAxis hide domain={[0, 12]} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FAF9F6',
                      border: '1px solid #171717',
                      borderRadius: '4px',
                      fontSize: '12px',
                      fontFamily: 'JetBrains Mono, monospace',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="hours"
                    name="睡眠 (h)"
                    stroke="#171717"
                    fill="#171717"
                    fillOpacity={0.07}
                    strokeWidth={2}
                    connectNulls={true}
                    dot={{ r: 3, fill: '#171717' }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* Chart 4: Apple Health Steps & Active Energy */}
          <section className="pt-3 border-t border-[#DCDAD2] pb-2">
            <div className="flex items-baseline justify-between mb-2">
              <h2 className="text-[13px] font-bold">步數與活動消耗（14 日 · Apple Health）</h2>
              <span className="font-mono text-[11px] text-[#78716C]">每日步數</span>
            </div>
            <div className="h-40 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={activityChartData} margin={{ top: 8, right: 6, left: 6, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="2 2" vertical={false} stroke="#E2E0D8" />
                  <XAxis
                    dataKey="date"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 10, fontFamily: 'JetBrains Mono, monospace', fill: '#78716C' }}
                  />
                  <YAxis hide domain={[0, 'dataMax + 1000']} />
                  <Tooltip
                    cursor={{ fill: 'rgba(23,23,23,0.04)' }}
                    contentStyle={{
                      backgroundColor: '#FAF9F6',
                      border: '1px solid #171717',
                      borderRadius: '4px',
                      fontSize: '12px',
                      fontFamily: 'JetBrains Mono, monospace',
                    }}
                  />
                  <Bar dataKey="steps" name="步數" fill="#171717" radius={[2, 2, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>
        </div>
      )}

      {/* Compact Weight Check-In Modal */}
      {showWeightInput && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center p-4 bg-[#171717]/50">
          <div className="bg-[#F5F5F1] border border-[#171717] rounded-md w-full max-w-sm p-4 space-y-3.5">
            <div className="flex justify-between items-center pb-2 border-b border-[#171717]">
              <h2 className="text-sm font-bold">紀錄體重與體脂</h2>
              <button onClick={() => setShowWeightInput(false)} className="text-[#57534E] hover:text-[#171717]">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-xs text-[#57534E] mb-1">日期</label>
                <input
                  type="date"
                  className="w-full px-2.5 py-1.5 bg-[#FAF9F6] border border-[#CFCBC0] rounded font-mono text-sm outline-none focus:border-[#171717]"
                  value={entryDate}
                  onChange={(e) => setEntryDate(e.target.value)}
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs text-[#57534E] mb-1">體重 (kg)</label>
                  <input
                    type="number"
                    step="0.1"
                    placeholder="64.0"
                    className="w-full px-2.5 py-1.5 bg-[#FAF9F6] border border-[#CFCBC0] rounded font-mono font-bold text-sm outline-none focus:border-[#171717]"
                    value={newWeight}
                    onChange={(e) => setNewWeight(e.target.value)}
                    autoFocus
                    onFocus={(e) => e.target.select()}
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#57534E] mb-1">體脂 %（選填）</label>
                  <input
                    type="number"
                    step="0.1"
                    placeholder="13.0"
                    className="w-full px-2.5 py-1.5 bg-[#FAF9F6] border border-[#CFCBC0] rounded font-mono font-bold text-sm outline-none focus:border-[#171717]"
                    value={newFat}
                    onChange={(e) => setNewFat(e.target.value)}
                    onFocus={(e) => e.target.select()}
                  />
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleAddWeight()}
                className="w-full py-2.5 bg-[#171717] text-[#F5F5F1] rounded text-xs font-semibold hover:bg-[#2E2E2B] active:scale-[0.98] transition-all"
              >
                儲存體重
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Compact Weight History Modal */}
      {showWeightHistory && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center p-4 bg-[#171717]/50">
          <div className="bg-[#F5F5F1] border border-[#171717] rounded-md w-full max-w-sm p-4 space-y-3 max-h-[80dvh] flex flex-col">
            <div className="flex justify-between items-center pb-2 border-b border-[#171717]">
              <h2 className="text-sm font-bold">體重紀錄（{weightEntries.length} 筆）</h2>
              <button onClick={() => setShowWeightHistory(false)} className="text-[#57534E] hover:text-[#171717]">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto divide-y divide-[#DCDAD2] custom-scrollbar">
              {[...weightEntries]
                .sort((a, b) => b.timestamp - a.timestamp)
                .map((entry) => (
                  <div key={entry.id} className="py-2 flex items-center justify-between text-xs">
                    <span className="font-mono text-[#57534E]">{getLocalDateString(entry.timestamp)}</span>
                    <div className="flex items-center gap-3">
                      <span className="font-mono font-semibold">
                        {entry.weight} kg{entry.bodyFat != null ? ` · ${entry.bodyFat}%` : ''}
                      </span>
                      <button
                        type="button"
                        onClick={() => deleteWeightEntry(entry.id)}
                        className="text-[#78716C] hover:text-[#9F2F2D]"
                        aria-label="Delete weight entry"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* Compact Sleep Modal */}
      {showSleepInput && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center p-4 bg-[#171717]/50">
          <div className="bg-[#F5F5F1] border border-[#171717] rounded-md w-full max-w-sm p-4 space-y-3.5">
            <div className="flex justify-between items-center pb-2 border-b border-[#171717]">
              <h2 className="text-sm font-bold">紀錄睡眠時數</h2>
              <button onClick={() => setShowSleepInput(false)} className="text-[#57534E] hover:text-[#171717]">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-xs text-[#57534E] mb-1">日期</label>
                <input
                  type="date"
                  className="w-full px-2.5 py-1.5 bg-[#FAF9F6] border border-[#CFCBC0] rounded font-mono text-sm outline-none focus:border-[#171717]"
                  value={entryDate}
                  onChange={(e) => setEntryDate(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-xs text-[#57534E] mb-1">睡眠時數（小時）</label>
                <input
                  type="number"
                  step="0.5"
                  placeholder="7.5"
                  className="w-full px-2.5 py-1.5 bg-[#FAF9F6] border border-[#CFCBC0] rounded font-mono font-bold text-sm outline-none focus:border-[#171717]"
                  value={newSleep}
                  onChange={(e) => setNewSleep(e.target.value)}
                  autoFocus
                  onFocus={(e) => e.target.select()}
                />
              </div>
              <button
                type="button"
                onClick={handleSaveSleep}
                className="w-full py-2.5 bg-[#171717] text-[#F5F5F1] rounded text-xs font-semibold hover:bg-[#2E2E2B] active:scale-[0.98] transition-all"
              >
                儲存睡眠
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Free-Form Cantonese AI Meal Advisor Modal */}
      {showMealAdvisor && setFoodLogs && (() => {
        const now = new Date();
        const hour = now.getHours();
        const suggestedMealType: MealType =
          hour < 11 ? 'Breakfast' : hour < 15 ? 'Lunch' : hour < 18 ? 'Snack' : 'Dinner';
        const localTimeLabel = `${String(now.getHours()).padStart(2, '0')}:${String(
          now.getMinutes()
        ).padStart(2, '0')}`;
        const advisorContext: MealAdvisorContext = {
          dateLabel,
          localTimeLabel,
          suggestedMealType,
          remainingCalories,
          remainingProtein: Math.round((activeGoal.protein - dailyTotals.protein) * 10) / 10,
          remainingCarbs: Math.round((activeGoal.carbs - dailyTotals.carbs) * 10) / 10,
          remainingFats: Math.round((activeGoal.fats - dailyTotals.fats) * 10) / 10,
          goalCalories: Math.round(activeGoal.calories),
          goalProtein: Math.round(activeGoal.protein),
          goalCarbs: Math.round(activeGoal.carbs),
          goalFats: Math.round(activeGoal.fats),
          eatenMealsSummary: dayLogs.map((l) => {
            const mult = l.loggedAmount / (l.baseAmount || 100);
            return `${l.name} (${Math.round(l.calories * mult)}kcal)`;
          }),
          todayWorkouts: todaySessions.map((s) => s.name),
          favoriteNames: favorites.map((f) => f.name).filter(Boolean).slice(0, 10),
          sleepHours: daySleepEntry?.hours,
          currentWeight: shownWeight?.weight ?? profile.weight,
          targetWeight: profile.targetWeight,
        };

        const handleLogSuggestedMeal = (option: MealAdvisorOption, mealType: MealType) => {
          const isTodaySelected = selectedDate === getLocalDateString(new Date());
          const [y, m, d] = selectedDate.split('-').map(Number);
          const timestamp = isTodaySelected
            ? Date.now()
            : new Date(y, (m || 1) - 1, d || 1, 12, 0, 0).getTime();
          const uid = `ai_adv_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
          const newEntry: FoodLogEntry & { logInstanceId: string } = {
            id: uid,
            logInstanceId: `${uid}_${Math.random().toString(36).slice(2, 6)}`,
            name: option.name,
            calories: Math.max(0, Math.round(option.calories)),
            protein: Math.max(0, Math.round(option.protein * 10) / 10),
            carbs: Math.max(0, Math.round(option.carbs * 10) / 10),
            fats: Math.max(0, Math.round(option.fats * 10) / 10),
            isFavorite: false,
            category: 'AI Advisor',
            baseAmount: 1,
            loggedAmount: 1,
            unit: 'serving',
            mealType,
            timestamp,
          };
          setFoodLogs((prev) => [...prev, newEntry]);
        };

        return (
          <MealAdvisorModal
            isOpen={showMealAdvisor}
            onClose={() => setShowMealAdvisor(false)}
            selectedDate={selectedDate}
            context={advisorContext}
            onLogMeal={handleLogSuggestedMeal}
            onOpenSettings={onOpenSettings}
          />
        );
      })()}
    </div>
  );
};
