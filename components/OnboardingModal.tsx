import React, { useState, useMemo, useEffect } from 'react';
import { ChevronLeft, ChevronRight, Check, RefreshCw, Loader2 } from 'lucide-react';
import { UserProfile } from '../types';
import { hapticLight, hapticSuccess, isNativeIos } from '../services/nativeIos';

export const ONBOARDING_DONE_KEY = 'fittracker_onboarding_done';

export function hasCompletedOnboarding(): boolean {
  try {
    return localStorage.getItem(ONBOARDING_DONE_KEY) === '1';
  } catch {
    return false;
  }
}

export function markOnboardingDone(): void {
  try {
    localStorage.setItem(ONBOARDING_DONE_KEY, '1');
  } catch {}
}

export interface OnboardingResult {
  profilePatch: Partial<UserProfile>;
  gymBranchId: string;
  logInitialWeight?: number;
}

interface OnboardingModalProps {
  isOpen: boolean;
  initialProfile: UserProfile;
  initialGymBranchId?: string;
  hasExistingWeightLogs: boolean;
  appleHealthSyncState?: 'idle' | 'syncing' | 'synced' | 'error';
  appleHealthMessage?: string | null;
  onSyncAppleHealth?: () => void;
  onComplete: (result: OnboardingResult) => void;
  onSkip: () => void;
}

type GoalMode = 'cut' | 'maintain' | 'bulk' | 'custom';
type MacroSplit = 'high-protein' | 'balanced' | 'low-carb';

const ACTIVITY_OPTIONS = [
  { value: 1.2, label: '少動', sub: '辦公室為主' },
  { value: 1.375, label: '每週 1–3 練', sub: '輕中度運動' },
  { value: 1.55, label: '每週 3–5 練', sub: '規律重訓' },
  { value: 1.725, label: '每週 6–7 練', sub: '高頻訓練' },
] as const;

const GYM_QUICK_CHOICES = [
  { id: 'global-all', label: '全部 15+ 商用品牌總庫', sub: '自由重量＋各品牌器械（預設推薦）' },
  { id: 'efx-lohas', label: 'EFX24（Hammer / Panatta / Newtech）', sub: '預設標記 EFX24 熱門機型' },
  { id: 'hk-247', label: '24/7 Fitness', sub: 'Matrix / Life Fitness / Hammer / Panatta' },
  { id: 'hk-anytime', label: 'Anytime Fitness', sub: 'Precor / Life Fitness / Hammer' },
  { id: 'hk-pure', label: 'PURE Fitness', sub: 'Technogym / Panatta / Arsenal / Prime' },
  { id: 'hk-lcsd', label: '康文署 LCSD 健身室', sub: '基礎插銷機＋自由重量' },
] as const;

function calcTdee(
  gender: 'male' | 'female',
  weight: number,
  height: number,
  age: number,
  activityLevel: number
): number {
  const w = weight > 0 ? weight : 68;
  const h = height > 0 ? height : 172;
  const a = age > 0 ? age : 28;
  const bmr =
    gender === 'male'
      ? 10 * w + 6.25 * h - 5 * a + 5
      : 10 * w + 6.25 * h - 5 * a - 161;
  return Math.max(1200, Math.round(bmr * (activityLevel || 1.55)));
}

function calcMacros(tdee: number, mode: Exclude<GoalMode, 'custom'>, split: MacroSplit) {
  const targetKcal = Math.max(
    1200,
    mode === 'cut' ? tdee - 400 : mode === 'bulk' ? tdee + 250 : tdee
  );
  const ratios =
    split === 'high-protein'
      ? { p: 0.4, c: 0.35, f: 0.25 }
      : split === 'low-carb'
      ? { p: 0.4, c: 0.2, f: 0.4 }
      : { p: 0.3, c: 0.4, f: 0.3 };

  const protein = Math.round((targetKcal * ratios.p) / 4);
  const carbs = Math.round((targetKcal * ratios.c) / 4);
  const fats = Math.round((targetKcal * ratios.f) / 9);
  return {
    calories: Math.round(protein * 4 + carbs * 4 + fats * 9),
    protein,
    carbs,
    fats,
  };
}

export const OnboardingModal: React.FC<OnboardingModalProps> = ({
  isOpen,
  initialProfile,
  initialGymBranchId,
  hasExistingWeightLogs,
  appleHealthSyncState = 'idle',
  appleHealthMessage,
  onSyncAppleHealth,
  onComplete,
  onSkip,
}) => {
  const nativeIos = isNativeIos();
  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Step 1 fields
  const [gender, setGender] = useState<'male' | 'female'>(initialProfile.gender || 'male');
  const [age, setAge] = useState<number>(initialProfile.age || 28);
  const [height, setHeight] = useState<number>(initialProfile.height || 172);
  const [weight, setWeight] = useState<number>(initialProfile.weight || 68);
  const [targetWeight, setTargetWeight] = useState<string>(
    initialProfile.targetWeight ? String(initialProfile.targetWeight) : ''
  );
  const [activityLevel, setActivityLevel] = useState<number>(
    initialProfile.activityLevel || 1.55
  );

  // Step 2 fields
  const [goalMode, setGoalMode] = useState<GoalMode>('cut');
  const [macroSplit, setMacroSplit] = useState<MacroSplit>('high-protein');
  const [goalCalories, setGoalCalories] = useState<number>(initialProfile.goalCalories || 2000);
  const [goalProtein, setGoalProtein] = useState<number>(initialProfile.goalProtein || 150);
  const [goalCarbs, setGoalCarbs] = useState<number>(initialProfile.goalCarbs || 200);
  const [goalFats, setGoalFats] = useState<number>(initialProfile.goalFats || 60);

  // Step 3 fields
  const [gymBranchId, setGymBranchId] = useState<string>(
    initialGymBranchId || (nativeIos ? 'global-all' : 'efx-lohas')
  );

  // Reset form state each time modal opens
  useEffect(() => {
    if (!isOpen) return;
    setStep(1);
    setGender(initialProfile.gender || 'male');
    setAge(initialProfile.age || 28);
    setHeight(initialProfile.height || 172);
    setWeight(initialProfile.weight || 68);
    setTargetWeight(initialProfile.targetWeight ? String(initialProfile.targetWeight) : '');
    setActivityLevel(initialProfile.activityLevel || 1.55);
    setGoalCalories(initialProfile.goalCalories || 2000);
    setGoalProtein(initialProfile.goalProtein || 150);
    setGoalCarbs(initialProfile.goalCarbs || 200);
    setGoalFats(initialProfile.goalFats || 60);
    setGymBranchId(initialGymBranchId || (nativeIos ? 'global-all' : 'efx-lohas'));
  }, [isOpen, initialProfile, initialGymBranchId, nativeIos]);

  const estimatedTdee = useMemo(
    () => calcTdee(gender, weight, height, age, activityLevel),
    [gender, weight, height, age, activityLevel]
  );

  // Auto-recompute macros whenever preset mode/split or biometrics change (unless user picked custom)
  useEffect(() => {
    if (goalMode === 'custom') return;
    const m = calcMacros(estimatedTdee, goalMode, macroSplit);
    setGoalCalories(m.calories);
    setGoalProtein(m.protein);
    setGoalCarbs(m.carbs);
    setGoalFats(m.fats);
  }, [estimatedTdee, goalMode, macroSplit]);

  if (!isOpen) return null;

  const handleManualMacroChange = (
    field: 'calories' | 'protein' | 'carbs' | 'fats',
    raw: string
  ) => {
    const val = Math.max(0, Number(raw) || 0);
    setGoalMode('custom');
    if (field === 'calories') {
      setGoalCalories(Math.round(val));
      return;
    }
    const nextP = field === 'protein' ? val : goalProtein;
    const nextC = field === 'carbs' ? val : goalCarbs;
    const nextF = field === 'fats' ? val : goalFats;
    if (field === 'protein') setGoalProtein(val);
    if (field === 'carbs') setGoalCarbs(val);
    if (field === 'fats') setGoalFats(val);
    setGoalCalories(Math.round(nextP * 4 + nextC * 4 + nextF * 9));
  };

  const handleFinish = () => {
    hapticSuccess();
    const parsedTargetW = parseFloat(targetWeight);
    onComplete({
      profilePatch: {
        gender,
        age: age > 0 ? age : initialProfile.age,
        height: height > 0 ? height : initialProfile.height,
        weight: weight > 0 ? weight : initialProfile.weight,
        activityLevel,
        goalCalories: goalCalories > 0 ? goalCalories : initialProfile.goalCalories,
        goalProtein: goalProtein >= 0 ? goalProtein : initialProfile.goalProtein,
        goalCarbs: goalCarbs >= 0 ? goalCarbs : initialProfile.goalCarbs,
        goalFats: goalFats >= 0 ? goalFats : initialProfile.goalFats,
        ...(isFinite(parsedTargetW) && parsedTargetW > 20 ? { targetWeight: parsedTargetW } : {}),
      },
      gymBranchId,
      logInitialWeight: !hasExistingWeightLogs && weight > 20 ? weight : undefined,
    });
  };

  return (
    <div className="fixed inset-0 z-[280] bg-[#171717]/60 flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div
        className="w-full sm:max-w-md max-h-[92dvh] bg-[#F5F5F1] border-t sm:border border-[#171717] sm:rounded-md flex flex-col overflow-hidden tnum"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        {/* Top Progress & Prominent Skip Button */}
        <div className="px-4 py-3 border-b border-[#171717] bg-[#FAF9F6] flex items-center justify-between gap-2 shrink-0">
          <div>
            <p className="font-mono text-[10px] text-[#78716C] uppercase tracking-wider">
              SETUP · STEP 0{step} / 03
            </p>
            <h2 className="text-sm font-bold text-[#171717]">
              {step === 1
                ? '基本資料與活動量'
                : step === 2
                ? '每日熱量與營養目標'
                : '器材庫與健康同步'}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              hapticLight();
              onSkip();
            }}
            className="px-2.5 py-1 border border-[#CFCBC0] bg-[#F5F5F1] hover:border-[#171717] rounded text-xs font-medium text-[#57534E] hover:text-[#171717] shrink-0"
          >
            跳過（自己設定）
          </button>
        </div>

        {/* Hairline 3-segment Progress Bar */}
        <div className="grid grid-cols-3 gap-1 px-4 pt-2.5 shrink-0">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className={`h-[3px] transition-colors ${
                n <= step ? 'bg-[#171717]' : 'bg-[#DCDAD2]'
              }`}
            />
          ))}
        </div>

        {/* Scrollable Step Content */}
        <div className="flex-1 overflow-y-auto px-4 py-3.5 space-y-3.5 text-xs custom-scrollbar">
          {step === 1 && (
            <>
              <p className="text-[#57534E] leading-relaxed">
                填寫基本數值幫你快速算出基準熱量（TDEE）。如果你已經知道自己要食幾多，可以直接按右上角「跳過」或下一步自訂數字。
              </p>

              {/* Gender */}
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    ['male', '男性'],
                    ['female', '女性'],
                  ] as const
                ).map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => {
                      hapticLight();
                      setGender(val);
                    }}
                    className={`py-2 rounded border font-semibold transition-colors ${
                      gender === val
                        ? 'bg-[#171717] text-[#F5F5F1] border-[#171717]'
                        : 'bg-[#FAF9F6] text-[#57534E] border-[#CFCBC0]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {/* Biometrics Grid */}
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-mono text-[10px] text-[#57534E] mb-1">年齡</label>
                  <input
                    type="number"
                    inputMode="numeric"
                    value={age || ''}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => setAge(Number(e.target.value) || 0)}
                    className="w-full py-1.5 px-2.5 bg-[#FAF9F6] border border-[#CFCBC0] focus:border-[#171717] rounded font-mono font-bold text-sm outline-none"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] text-[#57534E] mb-1">
                    身高 (cm)
                  </label>
                  <input
                    type="number"
                    inputMode="decimal"
                    value={height || ''}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => setHeight(Number(e.target.value) || 0)}
                    className="w-full py-1.5 px-2.5 bg-[#FAF9F6] border border-[#CFCBC0] focus:border-[#171717] rounded font-mono font-bold text-sm outline-none"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] text-[#57534E] mb-1">
                    目前體重 (kg)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    inputMode="decimal"
                    value={weight || ''}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => setWeight(Number(e.target.value) || 0)}
                    className="w-full py-1.5 px-2.5 bg-[#FAF9F6] border border-[#CFCBC0] focus:border-[#171717] rounded font-mono font-bold text-sm outline-none"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] text-[#57534E] mb-1">
                    目標體重 (kg，選填)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    inputMode="decimal"
                    placeholder="選填"
                    value={targetWeight}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => setTargetWeight(e.target.value)}
                    className="w-full py-1.5 px-2.5 bg-[#FAF9F6] border border-[#CFCBC0] focus:border-[#171717] rounded font-mono font-bold text-sm outline-none"
                  />
                </div>
              </div>

              {/* Activity Level */}
              <div className="space-y-1.5">
                <label className="block font-mono text-[10px] text-[#57534E]">每週活動及訓練頻率</label>
                <div className="grid grid-cols-2 gap-1.5">
                  {ACTIVITY_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => {
                        hapticLight();
                        setActivityLevel(opt.value);
                      }}
                      className={`p-2 rounded border text-left transition-colors ${
                        activityLevel === opt.value
                          ? 'bg-[#171717] text-[#F5F5F1] border-[#171717]'
                          : 'bg-[#FAF9F6] text-[#171717] border-[#CFCBC0]'
                      }`}
                    >
                      <p className="text-xs font-bold">{opt.label}</p>
                      <p
                        className={`text-[10px] mt-0.5 ${
                          activityLevel === opt.value ? 'text-[#CFCBC0]' : 'text-[#78716C]'
                        }`}
                      >
                        {opt.sub}
                      </p>
                    </button>
                  ))}
                </div>
              </div>

              <div className="px-3 py-2 bg-[#ECEBE4] border border-[#CFCBC0] rounded flex items-baseline justify-between">
                <span className="text-[#57534E] font-medium">估算每日消耗 (TDEE)</span>
                <span className="font-mono text-sm font-bold text-[#171717]">
                  {estimatedTdee.toLocaleString()} kcal
                </span>
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <div className="space-y-1.5">
                <label className="block font-mono text-[10px] text-[#57534E]">目標方向</label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {(
                    [
                      { id: 'cut', label: '減脂', sub: '-400 kcal' },
                      { id: 'maintain', label: '維持', sub: 'TDEE 基準' },
                      { id: 'bulk', label: '乾淨增肌', sub: '+250 kcal' },
                      { id: 'custom', label: '自己填數', sub: '高階自訂' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        hapticLight();
                        setGoalMode(opt.id);
                      }}
                      className={`p-2 rounded border text-left transition-colors ${
                        goalMode === opt.id
                          ? 'bg-[#171717] text-[#F5F5F1] border-[#171717]'
                          : 'bg-[#FAF9F6] text-[#171717] border-[#CFCBC0]'
                      }`}
                    >
                      <p className="text-xs font-bold">{opt.label}</p>
                      <p
                        className={`font-mono text-[10px] mt-0.5 ${
                          goalMode === opt.id ? 'text-[#CFCBC0]' : 'text-[#78716C]'
                        }`}
                      >
                        {opt.sub}
                      </p>
                    </button>
                  ))}
                </div>
              </div>

              {goalMode !== 'custom' && (
                <div className="space-y-1.5">
                  <label className="block font-mono text-[10px] text-[#57534E]">
                    三大營養素比例
                  </label>
                  <div className="space-y-1.5">
                    {(
                      [
                        {
                          id: 'high-protein',
                          label: '高蛋白 (40% P / 35% C / 25% F)',
                          desc: '重訓增肌減脂保肌推薦',
                        },
                        {
                          id: 'balanced',
                          label: '均衡比例 (30% P / 40% C / 30% F)',
                          desc: '適合一般飲食與長期維持',
                        },
                        {
                          id: 'low-carb',
                          label: '低碳水 (40% P / 20% C / 40% F)',
                          desc: '休息日或低碳偏好',
                        },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          hapticLight();
                          setMacroSplit(opt.id);
                        }}
                        className={`w-full px-3 py-2 rounded border text-left flex items-center justify-between ${
                          macroSplit === opt.id
                            ? 'bg-[#ECEBE4] border-[#171717] text-[#171717]'
                            : 'bg-[#FAF9F6] border-[#CFCBC0] text-[#57534E]'
                        }`}
                      >
                        <div>
                          <p className="text-xs font-bold text-[#171717]">{opt.label}</p>
                          <p className="text-[11px] text-[#78716C]">{opt.desc}</p>
                        </div>
                        {macroSplit === opt.id && <Check className="w-4 h-4 text-[#171717] shrink-0" />}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Direct Editable Final Macro Targets */}
              <div className="p-3 border border-[#171717] bg-[#FAF9F6] rounded space-y-2">
                <div className="flex items-baseline justify-between">
                  <span className="text-xs font-bold text-[#171717]">每日配額（可直接手改）</span>
                  <span className="font-mono text-[10px] text-[#78716C]">
                    改 P/C/F 自動重算熱量
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  <div>
                    <label className="block font-mono text-[10px] text-[#57534E] mb-0.5">
                      kcal
                    </label>
                    <input
                      type="number"
                      inputMode="numeric"
                      value={goalCalories || ''}
                      onFocus={(e) => e.target.select()}
                      onChange={(e) => handleManualMacroChange('calories', e.target.value)}
                      className="w-full py-1 px-1.5 border-b border-[#171717] bg-[#F5F5F1] font-mono font-bold text-sm text-center outline-none rounded-none"
                    />
                  </div>
                  <div>
                    <label className="block font-mono text-[10px] text-[#57534E] mb-0.5">
                      蛋白 P
                    </label>
                    <input
                      type="number"
                      inputMode="numeric"
                      value={goalProtein || ''}
                      onFocus={(e) => e.target.select()}
                      onChange={(e) => handleManualMacroChange('protein', e.target.value)}
                      className="w-full py-1 px-1.5 border-b border-[#171717] bg-[#F5F5F1] font-mono font-bold text-sm text-center outline-none rounded-none"
                    />
                  </div>
                  <div>
                    <label className="block font-mono text-[10px] text-[#57534E] mb-0.5">
                      碳水 C
                    </label>
                    <input
                      type="number"
                      inputMode="numeric"
                      value={goalCarbs || ''}
                      onFocus={(e) => e.target.select()}
                      onChange={(e) => handleManualMacroChange('carbs', e.target.value)}
                      className="w-full py-1 px-1.5 border-b border-[#171717] bg-[#F5F5F1] font-mono font-bold text-sm text-center outline-none rounded-none"
                    />
                  </div>
                  <div>
                    <label className="block font-mono text-[10px] text-[#57534E] mb-0.5">
                      脂肪 F
                    </label>
                    <input
                      type="number"
                      inputMode="numeric"
                      value={goalFats || ''}
                      onFocus={(e) => e.target.select()}
                      onChange={(e) => handleManualMacroChange('fats', e.target.value)}
                      className="w-full py-1 px-1.5 border-b border-[#171717] bg-[#F5F5F1] font-mono font-bold text-sm text-center outline-none rounded-none"
                    />
                  </div>
                </div>
              </div>
            </>
          )}

          {step === 3 && (
            <>
              <div className="space-y-1.5">
                <label className="block font-mono text-[10px] text-[#57534E]">
                  肌群圖譜預設器材庫（日後隨時切換）
                </label>
                <div className="space-y-1.5">
                  {GYM_QUICK_CHOICES.map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => {
                        hapticLight();
                        setGymBranchId(g.id);
                      }}
                      className={`w-full px-3 py-2 rounded border text-left flex items-center justify-between gap-2 ${
                        gymBranchId === g.id
                          ? 'bg-[#ECEBE4] border-[#171717] text-[#171717]'
                          : 'bg-[#FAF9F6] border-[#CFCBC0] text-[#57534E]'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#171717] truncate">{g.label}</p>
                        <p className="text-[10.5px] text-[#78716C] truncate">{g.sub}</p>
                      </div>
                      {gymBranchId === g.id && <Check className="w-4 h-4 text-[#171717] shrink-0" />}
                    </button>
                  ))}
                </div>
              </div>

              {nativeIos && onSyncAppleHealth && (
                <div className="p-3 border border-[#CFCBC0] bg-[#FAF9F6] rounded space-y-2">
                  <div>
                    <p className="text-xs font-bold text-[#171717]">Apple Health 連動（選填）</p>
                    <p className="text-[11px] text-[#57534E] mt-0.5 leading-snug">
                      授權讀取最近 14 日體重、體脂、睡眠、步數及動態熱量，純本機儲存。
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={appleHealthSyncState === 'syncing'}
                    onClick={() => {
                      hapticLight();
                      onSyncAppleHealth();
                    }}
                    className="w-full py-2 px-3 border border-[#171717] bg-[#F5F5F1] hover:bg-[#ECEBE4] text-[#171717] rounded text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-40"
                  >
                    {appleHealthSyncState === 'syncing' ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <RefreshCw className="w-3.5 h-3.5" />
                    )}
                    <span>立即連接 Apple Health</span>
                  </button>
                  {appleHealthMessage && (
                    <p
                      className={`text-[11px] font-medium ${
                        appleHealthSyncState === 'error' ? 'text-[#9F2F2D]' : 'text-[#2E5A36]'
                      }`}
                    >
                      {appleHealthMessage}
                    </p>
                  )}
                </div>
              )}

              <p className="text-[11px] text-[#78716C] leading-relaxed">
                所有紀錄只存於本機，免登入即可使用。日後隨時可到「設定」重新開啟此快速設定精靈。
              </p>
            </>
          )}
        </div>

        {/* Sticky Bottom Navigation Bar */}
        <div className="px-4 py-3 border-t border-[#171717] bg-[#FAF9F6] flex items-center justify-between gap-2 shrink-0">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => {
                hapticLight();
                setStep((s) => (s === 3 ? 2 : 1));
              }}
              className="px-3 py-2 border border-[#CFCBC0] bg-[#F5F5F1] text-[#171717] rounded text-xs font-medium flex items-center gap-1"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>上一步</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                hapticLight();
                onSkip();
              }}
              className="px-2.5 py-2 text-xs text-[#78716C] hover:text-[#171717]"
            >
              略過直接開始
            </button>
          )}

          {step < 3 ? (
            <button
              type="button"
              onClick={() => {
                hapticLight();
                setStep((s) => (s === 1 ? 2 : 3));
              }}
              className="px-4 py-2 bg-[#171717] text-[#F5F5F1] rounded text-xs font-semibold flex items-center gap-1"
            >
              <span>下一步</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleFinish}
              className="px-4 py-2 bg-[#171717] text-[#F5F5F1] rounded text-xs font-semibold flex items-center gap-1"
            >
              <Check className="w-3.5 h-3.5" />
              <span>完成並開始記錄</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
