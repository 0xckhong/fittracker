import React, { useMemo, useState, useRef } from 'react';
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
  LabelList
} from 'recharts';
import { UserProfile, FoodLogEntry, WorkoutSession, WeightEntry, MacroPreset, DailyGoal, SleepEntry } from '../types';
import { 
  Flame, 
  CalendarDays, 
  Utensils, 
  ChevronLeft, 
  ChevronRight, 
  Plus, 
  Activity, 
  Sparkles, 
  Scale, 
  Loader2, 
  X, 
  Save, 
  PenTool, 
  Camera, 
  ImageIcon, 
  Scan, 
  History, 
  Trash2, 
  CheckSquare, 
  Square, 
  RotateCcw, 
  CheckCircle, 
  Edit2, 
  Zap, 
  Bookmark,
  Moon,
  Bed,
  BrainCircuit,
  TrendingDown,
  TrendingUp,
  ChevronDown,
  LineChart as LineChartIcon,
  Target
} from 'lucide-react';

interface DashboardProps {
  profile: UserProfile;
  foodLogs: FoodLogEntry[];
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
}

const getLocalDateString = (date: Date | number) => {
  const d = new Date(date);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const MacroProgressBar: React.FC<{ label: string, current: number, goal: number, colorClass: string, icon: React.ReactNode }> = ({ label, current, goal, colorClass, icon }) => {
  const rawPercentage = (current / (goal || 1)) * 100;
  const barPercentage = Math.min(100, rawPercentage);
  const isOver = current > goal;
  const remaining = goal - current;

  return (
    <div className="space-y-3 p-4 bg-slate-50/50 rounded-2xl border border-slate-100 transition-all hover:bg-white hover:shadow-sm">
      <div className="flex justify-between items-end">
        <div className="flex items-center space-x-2">
          <div className={`p-1.5 rounded-lg ${colorClass} text-white shadow-sm`}>
            {icon}
          </div>
          <div>
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest leading-none mb-1">{label}</p>
            <p className="text-sm font-black text-slate-800 leading-none">{Math.round(current)}<span className="text-[10px] opacity-40 ml-0.5">/ {goal}g</span></p>
          </div>
        </div>
        <div className="text-right">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest leading-none mb-1">{Math.round(rawPercentage)}%</p>
          <p className={`text-[9px] font-black uppercase leading-none ${isOver ? 'text-rose-500' : 'text-slate-400'}`}>
            {isOver ? `Over: ${Math.abs(Math.round(remaining))}g` : `Rem: ${Math.round(remaining)}g`}
          </p>
        </div>
      </div>
      <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
        <div 
          className={`h-full ${colorClass} transition-all duration-700 ease-out rounded-full shadow-inner`}
          style={{ width: `${barPercentage}%` }}
        />
      </div>
    </div>
  );
};

export const Dashboard: React.FC<DashboardProps> = ({ profile, foodLogs, workouts, weightEntries, setWeightEntries, sleepEntries, setSleepEntries, presets = [], setProfile, dailyGoals, setDailyGoals, selectedDate, setSelectedDate }) => {
  const [showWeightInput, setShowWeightInput] = useState(false);
  const [showSleepInput, setShowSleepInput] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [newWeight, setNewWeight] = useState<string>('');
  const [newFat, setNewFat] = useState<string>('');
  const [newSleep, setNewSleep] = useState<string>('');
  const [entryDate, setEntryDate] = useState<string>(selectedDate);
  const [editingWeightId, setEditingWeightId] = useState<string | null>(null);
  const [aiAnalysis, setAiAnalysis] = useState<string | null>(null);
  const [aiSleepAnalysis, setAiSleepAnalysis] = useState<string | null>(null);
  const [showPresetQuickSelect, setShowPresetQuickSelect] = useState(false);
  const [homePane, setHomePane] = useState<'day' | 'week'>('day');
  const [isSelectionMode, setIsSelectionMode] = useState(false);
  const [selectedEntryIds, setSelectedEntryIds] = useState<Set<string>>(new Set());
  const [isConfirmingClearAll, setIsConfirmingClearAll] = useState(false);

  const activeGoal = useMemo((): DailyGoal => {
    return dailyGoals[selectedDate] || {
      calories: profile.goalCalories,
      protein: profile.goalProtein,
      carbs: profile.goalCarbs,
      fats: profile.goalFats
    };
  }, [dailyGoals, selectedDate, profile]);

  const changeDate = (days: number) => {
    const [y, m, d] = selectedDate.split('-').map(Number);
    const date = new Date(y, m - 1, d);
    date.setDate(date.getDate() + days);
    setSelectedDate(getLocalDateString(date));
  };

  const dayLogs = useMemo(() => 
    foodLogs.filter(log => getLocalDateString(log.timestamp) === selectedDate),
    [foodLogs, selectedDate]
  );

  const dailyTotals = useMemo(() => {
    return dayLogs.reduce((acc, log) => ({
      calories: acc.calories + (log.calories * (log.loggedAmount / (log.baseAmount || 100))),
      protein: acc.protein + (log.protein * (log.loggedAmount / (log.baseAmount || 100))),
      carbs: acc.carbs + (log.carbs * (log.loggedAmount / (log.baseAmount || 100))),
      fats: acc.fats + (log.fats * (log.loggedAmount / (log.baseAmount || 100))),
    }), { calories: 0, protein: 0, carbs: 0, fats: 0 });
  }, [dayLogs]);

  const caloriesBurnedFromWorkouts = useMemo(() => {
    const dayWorkouts = workouts.filter(w => 
      getLocalDateString(new Date(w.date)) === selectedDate && 
      w.includeInNetCalories !== false
    );
    return dayWorkouts.reduce((acc, w) => acc + (w.totalCaloriesBurned || 0), 0);
  }, [workouts, selectedDate]);

  const totalActiveBurn = caloriesBurnedFromWorkouts;
  const netCalories = dailyTotals.calories - totalActiveBurn;
  const remainingCalories = activeGoal.calories - netCalories;

  const calorieBalanceData = useMemo(() => {
    const days = [];
    const now = new Date();
    for (let i = 13; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      const dateStr = getLocalDateString(d);
      const dayGoal = dailyGoals[dateStr] || { calories: profile.goalCalories };
      const dayFood = foodLogs.filter(f => getLocalDateString(f.timestamp) === dateStr);
      const dayWorkouts = workouts.filter(w => 
        getLocalDateString(new Date(w.date)) === dateStr && 
        w.includeInNetCalories !== false
      );
      const intake = dayFood.reduce((sum, f) => sum + (f.calories * (f.loggedAmount / (f.baseAmount || 100))), 0);
      const burn = dayWorkouts.reduce((sum, w) => sum + (w.totalCaloriesBurned || 0), 0);
      const net = intake - burn;
      const hasData = dayFood.length > 0 || dayWorkouts.length > 0;
      const balance = hasData ? Math.round(net - dayGoal.calories) : 0;
      days.push({
        date: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        net: Math.round(net),
        balance: balance,
        goal: dayGoal.calories
      });
    }
    return days;
  }, [foodLogs, workouts, dailyGoals, profile]);

  const chartData = useMemo(() => {
    const days = [];
    const now = new Date();
    for (let i = 13; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      const dateStr = getLocalDateString(d);
      const entry = weightEntries.find(e => getLocalDateString(e.timestamp) === dateStr);
      days.push({
        date: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        weight: entry ? entry.weight : undefined,
        fat: entry ? entry.bodyFat : undefined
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
      const entry = sleepEntries.find(e => getLocalDateString(e.timestamp) === dateStr);
      days.push({
        date: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        hours: entry ? entry.hours : undefined
      });
    }
    return days;
  }, [sleepEntries]);

  const handleApplyPreset = (preset: MacroPreset) => {
    setDailyGoals(prev => ({
      ...prev,
      [selectedDate]: {
        calories: preset.calories,
        protein: preset.protein,
        carbs: preset.carbs,
        fats: preset.fats
      }
    }));
    setShowPresetQuickSelect(false);
  };

  const handleResetToProfileGoal = () => {
    setDailyGoals(prev => {
      const next = { ...prev };
      delete next[selectedDate];
      return next;
    });
    setShowPresetQuickSelect(false);
  };

  const openVitalsEntry = () => {
    setEntryDate(selectedDate);
    resetInput();
    setShowWeightInput(true);
  };

  const openSleepEntry = () => {
    setEntryDate(selectedDate);
    const existing = sleepEntries.find(e => getLocalDateString(e.timestamp) === selectedDate);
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
      id: editingWeightId || (Math.random().toString(36).substr(2, 9) + Date.now()),
      timestamp: ts,
      weight: finalWeight,
      bodyFat: parsedFat
    };
    const filtered = weightEntries.filter(e => (editingWeightId ? e.id !== editingWeightId : getLocalDateString(e.timestamp) !== targetDateStr));
    const nextEntries = [...filtered, entry].sort((a, b) => a.timestamp - b.timestamp);
    setWeightEntries(nextEntries);
    const latest = nextEntries[nextEntries.length - 1];
    if (latest && setProfile) {
      setProfile(prev => ({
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
      hours: Number(newSleep)
    };
    setSleepEntries(prev => {
      const filtered = prev.filter(e => getLocalDateString(e.timestamp) !== targetDateStr);
      return [...filtered, entry].sort((a, b) => a.timestamp - b.timestamp);
    });
    setNewSleep('');
    setShowSleepInput(false);
  };

  const resetInput = () => {
    setNewWeight('');
    setNewFat('');
    setEditingWeightId(null);
  };

  const handleEditEntry = (entry: WeightEntry) => {
    setEditingWeightId(entry.id);
    setNewWeight(entry.weight.toString());
    setNewFat(entry.bodyFat?.toString() || '');
    setEntryDate(getLocalDateString(entry.timestamp));
    setShowWeightInput(true);
    setShowHistory(false);
  };

  const deleteWeightEntry = (id: string) => setWeightEntries(prev => prev.filter(entry => entry.id !== id));

  const generateAiAnalysis = () => {
    if (aiAnalysis) {
      setAiAnalysis(null);
      return;
    }
    const recent = [...weightEntries].sort((a, b) => a.timestamp - b.timestamp).slice(-10);
    if (recent.length === 0) {
      setAiAnalysis('未有體重紀錄。先撳右邊加一筆 Check-In。');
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
        ? `最近 ${recent.length} 次紀錄：由 ${first.weight}kg → ${latest.weight}kg（${sign}kg）。${goalPart}`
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
      setAiSleepAnalysis('未有睡眠紀錄。先撳右邊紀錄睡眠時數。');
      return;
    }
    const avg = Math.round((recent.reduce((s, e) => s + e.hours, 0) / recent.length) * 10) / 10;
    const min = Math.min(...recent.map(e => e.hours));
    const max = Math.max(...recent.map(e => e.hours));
    setAiSleepAnalysis(`最近 ${recent.length} 次平均睡眠 ${avg}h（範圍 ${min}h–${max}h）。`);
  };

  const isDailyOverride = !!dailyGoals[selectedDate];
  const lastWeightEntry = weightEntries[weightEntries.length - 1];
  const lastSleepEntry = sleepEntries.find(e => getLocalDateString(e.timestamp) === selectedDate);
  const viewed = (() => {
    const [y, m, d] = selectedDate.split('-').map(Number);
    return new Date(y, (m || 1) - 1, d || 1);
  })();
  const dateLabel = `${selectedDate === getLocalDateString(new Date()) ? 'Today ' : ''}${viewed.getMonth() + 1}/${viewed.getDate()} (${viewed.toLocaleDateString('en-US', { weekday: 'short' })})`;
  const todaySession = workouts.find(w => getLocalDateString(new Date(w.date)) === selectedDate);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-1 text-[17px] font-semibold tracking-tight">
          <button type="button" onClick={() => changeDate(-1)} className="p-1 text-[#8E8E93]" aria-label="Previous day"><ChevronLeft className="w-5 h-5" /></button>
          <span>{dateLabel}</span>
          <button type="button" onClick={() => changeDate(1)} className="p-1 text-[#8E8E93]" aria-label="Next day"><ChevronRight className="w-5 h-5" /></button>
        </div>
        <div className="bg-[#E6E5EA] rounded-full p-[3px] flex h-[34px]">
          <button type="button" onClick={() => setHomePane('day')} className={`px-3 rounded-full text-sm font-semibold ${homePane === 'day' ? 'bg-white text-[#1C1C1E] shadow-sm' : 'text-[#8E8E93]'}`}>Day</button>
          <button type="button" onClick={() => setHomePane('week')} className={`px-3 rounded-full text-sm font-semibold ${homePane === 'week' ? 'bg-white text-[#1C1C1E] shadow-sm' : 'text-[#8E8E93]'}`}>Week</button>
        </div>
      </div>

      {homePane === 'day' && (
        <>
          <div className="bg-white rounded-[26px] px-[18px] py-4 shadow-[0_8px_24px_rgba(20,20,30,0.03)]">
            <div className="flex items-center justify-between text-[13px] text-[#8E8E93]"><span>Body</span><span className="text-[#1A3A6B] font-bold">today</span></div>
            <p className="mt-2 text-[17px] font-bold">Check-in</p>
            <div className="grid grid-cols-3 gap-2 mt-3">
              <div><p className="text-[13px] text-[#8E8E93]">Weight</p><p className="text-[22px] font-bold tracking-tight">{lastWeightEntry ? lastWeightEntry.weight : '—'}<span className="text-[13px] text-[#8E8E93] font-medium"> kg</span></p></div>
              <div><p className="text-[13px] text-[#8E8E93]">Fat</p><p className="text-[22px] font-bold tracking-tight">{lastWeightEntry?.bodyFat ?? '—'}<span className="text-[13px] text-[#8E8E93] font-medium">{lastWeightEntry?.bodyFat != null ? '%' : ''}</span></p></div>
              <div><p className="text-[13px] text-[#8E8E93]">Sleep</p><p className="text-[22px] font-bold tracking-tight">{lastSleepEntry ? lastSleepEntry.hours : '—'}<span className="text-[13px] text-[#8E8E93] font-medium">{lastSleepEntry ? ' h' : ''}</span></p></div>
            </div>
          </div>
          <div className="bg-white rounded-[26px] px-[18px] py-4 shadow-[0_8px_24px_rgba(20,20,30,0.03)]">
            <div className="flex items-center justify-between text-[13px] text-[#8E8E93]"><span>Intake</span><span>Remaining {Math.round(remainingCalories).toLocaleString()} kcal</span></div>
            <div className="grid grid-cols-3 gap-3 mt-3">
              {[['Protein', dailyTotals.protein, activeGoal.protein], ['Fat', dailyTotals.fats, activeGoal.fats], ['Carbs', dailyTotals.carbs, activeGoal.carbs]].map(([label, current, goal]) => (
                <div key={String(label)}>
                  <p className="text-[13px] text-[#8E8E93]">{label}</p>
                  <p className="text-[15px] font-bold">{Number(current).toFixed(1)} <span className="text-[#8E8E93] font-medium">/ {goal} g</span></p>
                </div>
              ))}
            </div>
          </div>
          <div className="bg-white rounded-[26px] px-[18px] pt-4 pb-2 shadow-[0_8px_24px_rgba(20,20,30,0.03)]">
            <div className="flex items-baseline justify-between"><h2 className="text-[20px] font-bold">Today</h2><span className="text-sm text-[#8E8E93]">{todaySession?.name || 'Rest'}</span></div>
            <div className="flex items-center gap-3 py-3">
              <div className="w-11 h-11 rounded-[14px] bg-[#F3F3F5] text-[#8E8E93] grid place-items-center"><Activity className="w-5 h-5" /></div>
              <div className="flex-1"><p className="font-semibold">Training</p><p className="text-sm text-[#1A3A6B]">{todaySession ? `${todaySession.exercises?.length || 0} moves` : 'Not started'}</p></div>
            </div>
            <button type="button" onClick={openVitalsEntry} className="w-full flex items-center gap-3 py-3 border-t border-[#F0F0F2] text-left">
              <div className="w-11 h-11 rounded-[14px] bg-[#F3F3F5] text-[#8E8E93] grid place-items-center"><Scale className="w-5 h-5" /></div>
              <div className="flex-1"><p className="font-semibold">Weight</p><p className="text-sm text-[#8E8E93]">{lastWeightEntry ? `${lastWeightEntry.weight} kg` : 'Add'}</p></div>
              <span className="w-[26px] h-[26px] rounded-full border-[1.6px] border-[#1A3A6B] text-[#1A3A6B] grid place-items-center"><Plus className="w-3.5 h-3.5" /></span>
            </button>
            <button type="button" onClick={openSleepEntry} className="w-full flex items-center gap-3 py-3 border-t border-[#F0F0F2] text-left">
              <div className="w-11 h-11 rounded-[14px] bg-[#F3F3F5] text-[#8E8E93] grid place-items-center"><Bed className="w-5 h-5" /></div>
              <div className="flex-1"><p className="font-semibold">Sleep</p><p className="text-sm text-[#8E8E93]">{lastSleepEntry ? `${lastSleepEntry.hours} h` : 'Add'}</p></div>
              <span className="w-[26px] h-[26px] rounded-full border-[1.6px] border-[#1A3A6B] text-[#1A3A6B] grid place-items-center"><Plus className="w-3.5 h-3.5" /></span>
            </button>
          </div>
        </>
      )}

      {homePane === 'week' && (
      <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 tracking-tight">Home</h1>
          <div className="flex items-center space-x-4 mt-1">
             <button onClick={() => changeDate(-1)} className="p-1 hover:bg-slate-200 rounded-full"><ChevronLeft className="w-4 h-4 text-slate-400" /></button>
             <div className="flex items-center space-x-2">
               <p className="text-indigo-600 font-black uppercase tracking-widest text-xs">
                 {selectedDate === getLocalDateString(new Date()) ? 'Today' : selectedDate}
               </p>
               {isDailyOverride && (
                 <div className="bg-amber-50 text-amber-600 px-2 py-0.5 rounded-full border border-amber-100 flex items-center space-x-1">
                    <Bookmark className="w-2.5 h-2.5" />
                    <span className="text-[8px] font-black uppercase">Custom Template</span>
                 </div>
               )}
             </div>
             <button onClick={() => changeDate(1)} className="p-1 hover:bg-slate-200 rounded-full"><ChevronRight className="w-4 h-4 text-slate-400" /></button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 relative z-10">
        {/* Metabolic Balance Card */}
        <div className="lg:col-span-12 bg-white rounded-[2.5rem] p-6 sm:p-8 shadow-sm border border-slate-100 relative overflow-visible group">
          <div className="flex items-center justify-between gap-3 mb-6">
            <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Daily Metabolic Status</span>
            <div className="relative z-[110]">
               <button onClick={() => setShowPresetQuickSelect(!showPresetQuickSelect)} className={`p-3 rounded-xl shadow-sm flex items-center space-x-2 border ${isDailyOverride ? 'bg-indigo-600 text-white border-indigo-500' : 'bg-white text-indigo-600 border-indigo-100'}`}>
                  <Zap className="w-5 h-5" />
                  <span className="text-[10px] font-black uppercase tracking-widest hidden sm:inline">Templates</span>
                  <ChevronDown className={`w-3 h-3 transition-transform ${showPresetQuickSelect ? 'rotate-180' : ''}`} />
               </button>
               {showPresetQuickSelect && (
                 <div className="absolute top-full right-0 mt-2 w-72 bg-white border border-slate-100 rounded-2xl shadow-2xl z-[150] p-4 animate-in fade-in zoom-in-95 duration-200 origin-top-right">
                    <div className="space-y-2 max-h-60 overflow-y-auto custom-scrollbar">
                       {isDailyOverride && (
                         <button onClick={handleResetToProfileGoal} className="w-full text-left p-4 bg-rose-50 border border-rose-100 rounded-xl mb-2">
                            <p className="text-xs font-black text-rose-600">Reset to Default</p>
                         </button>
                       )}
                       {presets.length === 0 ? <p className="text-[10px] text-slate-300 font-black uppercase text-center py-6">No presets</p> : presets.map(p => (
                          <button key={p.id} onClick={() => handleApplyPreset(p)} className="w-full text-left p-4 hover:bg-indigo-50 rounded-xl border border-transparent hover:border-indigo-100">
                             <p className="text-sm font-black text-slate-800">{p.name}</p>
                             <p className="text-[9px] font-bold text-slate-400 uppercase mt-1">{p.calories} kcal</p>
                          </button>
                       ))}
                    </div>
                 </div>
               )}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-10">
            <div className="space-y-6">
              <div className="flex items-baseline space-x-3 mt-1">
                <span className="text-5xl font-black text-indigo-600">{Math.round(netCalories)}</span>
                <span className="text-slate-300 font-bold text-lg">/ {activeGoal.calories} kcal</span>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 shadow-inner">
                  <div className="flex items-center text-[10px] font-black text-slate-400 mb-1 tracking-tighter uppercase"><Utensils className="w-3 h-3 mr-1 text-indigo-400" /> Total Intake</div>
                  <div className="text-xl font-black text-slate-800">{Math.round(dailyTotals.calories)}</div>
                </div>
                <div className="p-4 bg-rose-50 rounded-2xl border border-rose-100 shadow-inner">
                  <div className="flex items-center text-[10px] font-black text-rose-400 mb-1 tracking-tighter uppercase"><Flame className="w-3 h-3 mr-1" /> Active Burn</div>
                  <div className="text-xl font-black text-rose-600">{Math.round(totalActiveBurn)}</div>
                </div>
              </div>
            </div>

            <div className="flex flex-col justify-center space-y-4">
               <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Nutritional Architecture</span>
               <div className="space-y-3">
                  <MacroProgressBar 
                    label="Protein" 
                    current={dailyTotals.protein} 
                    goal={activeGoal.protein} 
                    colorClass="bg-indigo-500" 
                    icon={<Activity className="w-3 h-3" />}
                  />
                  <MacroProgressBar 
                    label="Carbohydrates" 
                    current={dailyTotals.carbs} 
                    goal={activeGoal.carbs} 
                    colorClass="bg-emerald-500" 
                    icon={<TrendingUp className="w-3 h-3" />}
                  />
                  <MacroProgressBar 
                    label="Fats" 
                    current={dailyTotals.fats} 
                    goal={activeGoal.fats} 
                    colorClass="bg-amber-500" 
                    icon={<Flame className="w-3 h-3" />}
                  />
               </div>
            </div>
          </div>
        </div>

        {/* BIOMETRIC INSIGHTS LAB */}
        <div className="lg:col-span-12 space-y-4">
          <div className="flex items-center space-x-3 px-2">
             <div className="p-2 bg-indigo-600 text-white rounded-xl shadow-lg"><LineChartIcon className="w-5 h-5" /></div>
             <h2 className="text-lg font-black text-slate-800 uppercase tracking-tight">Biometric Insights Lab</h2>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
            {/* Historical Calorie Balance */}
            <div className="bg-white rounded-[2rem] p-6 sm:p-8 shadow-sm border border-slate-100 h-[400px] flex flex-col">
              <h3 className="text-sm font-black text-slate-800 uppercase tracking-widest flex items-center mb-6"><TrendingUp className="w-5 h-5 mr-2 text-emerald-500" /> Metabolic Trend</h3>
              <div className="flex-1 w-full overflow-hidden">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={calorieBalanceData} margin={{ top: 20, right: 10, left: 10, bottom: 30 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis 
                      dataKey="date" 
                      axisLine={false} 
                      tickLine={false} 
                      tick={{ fontSize: 9, fontWeight: 'bold', fill: '#94a3b8' }}
                      dy={10}
                    />
                    <YAxis hide domain={['dataMin - 200', 'dataMax + 200']} />
                    <Tooltip 
                      cursor={{fill: 'transparent'}}
                      contentStyle={{borderRadius: '16px', border: 'none', boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1)', fontWeight: 'bold'}}
                    />
                    <ReferenceLine y={0} stroke="#cbd5e1" strokeWidth={2} />
                    <Bar dataKey="balance" radius={[4, 4, 0, 0]}>
                      <LabelList dataKey="balance" position="top" style={{ fontSize: '10px', fontWeight: 'bold', fill: '#64748b' }} />
                      {calorieBalanceData.map((entry, index) => <Cell key={`cell-${index}`} fill={entry.balance > 0 ? '#fb7185' : '#10b981'} />)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Weight Evolution */}
            <div className="bg-white rounded-[2rem] p-6 sm:p-8 shadow-sm border border-slate-100 h-[400px] flex flex-col">
              <div className="flex items-center justify-between gap-2 mb-4">
                <h3 className="text-sm font-black text-slate-800 uppercase tracking-widest flex items-center min-w-0 truncate"><Activity className="w-5 h-5 mr-2 text-indigo-500 shrink-0" /> Biometric Drift</h3>
                <div className="flex space-x-1 shrink-0">
                  <button onClick={generateAiAnalysis} title="Trend summary" className="p-2 bg-indigo-50 text-indigo-600 rounded-xl transition-colors hover:bg-indigo-100"><Sparkles className="w-4 h-4" /></button>
                  <button onClick={openVitalsEntry} className="p-2 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 transition-colors shadow-md"><PenTool className="w-4 h-4" /></button>
                </div>
              </div>
              {aiAnalysis && (
                <p className="mb-3 px-3 py-2 bg-indigo-50/70 text-indigo-900 rounded-xl text-xs font-bold leading-snug">{aiAnalysis}</p>
              )}
              <div className="flex-1 w-full overflow-hidden">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData} margin={{ top: 20, right: 10, left: 10, bottom: 30 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis 
                      dataKey="date" 
                      axisLine={false} 
                      tickLine={false} 
                      tick={{ fontSize: 9, fontWeight: 'bold', fill: '#94a3b8' }}
                      dy={10}
                    />
                    <YAxis yAxisId="left" hide domain={['dataMin - 3', 'dataMax + 3']} />
                    <YAxis yAxisId="right" orientation="right" hide domain={['dataMin - 2', 'dataMax + 2']} />
                    <Tooltip contentStyle={{borderRadius: '16px', border: 'none', boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1)', fontWeight: 'bold'}} />
                    <Line yAxisId="left" type="monotone" dataKey="weight" stroke="#6366f1" strokeWidth={3} dot={{ r: 4, fill: '#6366f1', strokeWidth: 2, stroke: '#fff' }} activeDot={{ r: 6 }} connectNulls={true}>
                      <LabelList dataKey="weight" position="top" style={{ fontSize: '9px', fontWeight: '900', fill: '#6366f1' }} offset={10} />
                    </Line>
                    <Line yAxisId="right" type="monotone" dataKey="fat" stroke="#10b981" strokeWidth={3} dot={{ r: 4, fill: '#10b981', strokeWidth: 2, stroke: '#fff' }} activeDot={{ r: 6 }} connectNulls={true}>
                      <LabelList dataKey="fat" position="bottom" style={{ fontSize: '9px', fontWeight: '900', fill: '#10b981' }} offset={10} />
                    </Line>
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Sleep Evolution */}
            <div className="bg-white rounded-[2rem] p-6 sm:p-8 shadow-sm border border-slate-100 h-[400px] flex flex-col">
              <div className="flex items-center justify-between gap-2 mb-4">
                <h3 className="text-sm font-black text-slate-800 uppercase tracking-widest flex items-center min-w-0 truncate"><Moon className="w-5 h-5 mr-2 text-indigo-600 shrink-0" /> Regeneration</h3>
                <div className="flex space-x-1 shrink-0">
                  <button onClick={generateAiSleepAnalysis} title="Sleep summary" className="p-2 bg-indigo-50 text-indigo-600 rounded-xl transition-colors hover:bg-indigo-100"><BrainCircuit className="w-4 h-4" /></button>
                  <button onClick={openSleepEntry} className="p-2 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 transition-colors shadow-md"><Bed className="w-4 h-4" /></button>
                </div>
              </div>
              {aiSleepAnalysis && (
                <p className="mb-3 px-3 py-2 bg-indigo-50/70 text-indigo-900 rounded-xl text-xs font-bold leading-snug">{aiSleepAnalysis}</p>
              )}
              <div className="flex-1 w-full overflow-hidden">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={sleepChartData} margin={{ top: 20, right: 10, left: 10, bottom: 30 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis 
                      dataKey="date" 
                      axisLine={false} 
                      tickLine={false} 
                      tick={{ fontSize: 9, fontWeight: 'bold', fill: '#94a3b8' }}
                      dy={10}
                    />
                    <YAxis hide domain={[0, 14]} />
                    <Tooltip contentStyle={{borderRadius: '16px', border: 'none', boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1)', fontWeight: 'bold'}} />
                    <Area type="monotone" dataKey="hours" stroke="#6366f1" fill="#6366f1" fillOpacity={0.1} strokeWidth={3} connectNulls={true} dot={{ r: 4, fill: '#6366f1', strokeWidth: 2, stroke: '#fff' }}>
                      <LabelList dataKey="hours" position="top" style={{ fontSize: '10px', fontWeight: '900', fill: '#4f46e5' }} offset={10} />
                    </Area>
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      </div>
      </div>
      )}

      {/* Manual Vital Modal */}
      {showWeightInput && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-[2.5rem] w-full max-w-md p-8 shadow-2xl">
            <div className="flex justify-between items-center mb-8">
              <h2 className="text-2xl font-black text-slate-800 tracking-tight">Check-In</h2>
              <button onClick={() => setShowWeightInput(false)} className="p-2.5 hover:bg-slate-100 rounded-full transition-colors"><X className="w-6 h-6 text-slate-400" /></button>
            </div>
            <div className="space-y-6">
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Entry Date</label>
                <input 
                  type="date" 
                  className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl font-black text-sm outline-none focus:bg-white focus:ring-2 focus:ring-indigo-500/10 transition-all" 
                  value={entryDate} 
                  onChange={e => setEntryDate(e.target.value)} 
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl shadow-inner">
                  <span className="text-[8px] font-black text-slate-400 uppercase tracking-[0.2em]">Weight (kg)</span>
                  <input type="number" step="0.1" className="w-full bg-transparent font-black text-2xl outline-none text-slate-800" value={newWeight} onChange={e => setNewWeight(e.target.value)} autoFocus onFocus={(e) => e.target.select()} />
                </div>
                <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl shadow-inner">
                  <span className="text-[8px] font-black text-slate-400 uppercase tracking-[0.2em]">Body Fat %</span>
                  <input type="number" step="0.1" className="w-full bg-transparent font-black text-2xl outline-none text-slate-800" value={newFat} onChange={e => setNewFat(e.target.value)} onFocus={(e) => e.target.select()} />
                </div>
              </div>
              <button onClick={() => handleAddWeight()} className="w-full py-6 bg-indigo-600 text-white rounded-[1.75rem] font-black text-lg shadow-xl shadow-indigo-100 hover:bg-indigo-700 transition-all">Save Check-In</button>
            </div>
          </div>
        </div>
      )}

      {/* Sleep Modal */}
      {showSleepInput && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-md animate-in fade-in">
          <div className="bg-white rounded-[2.5rem] w-full max-w-md p-10 shadow-2xl">
            <div className="flex justify-between items-center mb-10">
              <h2 className="text-2xl font-black text-slate-800 tracking-tight">Record Recovery</h2>
              <button onClick={() => setShowSleepInput(false)} className="p-2.5 hover:bg-slate-100 rounded-full transition-colors"><X className="w-6 h-6 text-slate-400" /></button>
            </div>
            <div className="space-y-10">
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 text-center block">Recovery Date</label>
                <input 
                  type="date" 
                  className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl font-black text-sm outline-none focus:bg-white focus:ring-2 focus:ring-indigo-500/10 transition-all text-center" 
                  value={entryDate} 
                  onChange={e => setEntryDate(e.target.value)} 
                />
              </div>
              <div className="p-6 bg-slate-50 border border-slate-200 rounded-3xl shadow-inner">
                <span className="block text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] text-center mb-4">Hours Slept</span>
                <input type="number" step="0.5" className="w-full bg-transparent font-black text-7xl text-center text-indigo-600 outline-none" value={newSleep} onChange={e => setNewSleep(e.target.value)} autoFocus onFocus={(e) => e.target.select()} />
              </div>
              <button onClick={handleSaveSleep} className="w-full py-6 bg-indigo-600 text-white rounded-[1.75rem] font-black text-lg shadow-xl shadow-indigo-100 hover:bg-indigo-700 transition-all">Commit Recovery</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};