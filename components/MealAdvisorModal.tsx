import React, { useState, useRef, useEffect } from 'react';
import { X, Send, Loader2, Check, Plus, RotateCcw } from 'lucide-react';
import { MealType } from '../types';
import {
  askMealAdvisor,
  readAiApiKey,
  MealAdvisorContext,
  MealAdvisorOption,
  MealAdvisorTurn,
} from '../services/aiNutrition';
import { hapticLight, hapticSuccess, isNativeIos } from '../services/nativeIos';

interface AdvisorExchange {
  id: string;
  query: string;
  summary?: string;
  options?: MealAdvisorOption[];
  modelUsed?: string;
  error?: string;
}

interface MealAdvisorModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedDate: string;
  context: MealAdvisorContext;
  onLogMeal: (option: MealAdvisorOption, mealType: MealType) => void;
  onOpenSettings?: () => void;
}

const MEAL_TYPE_ZH: Record<MealType, string> = {
  Breakfast: '早餐',
  Lunch: '午餐',
  Dinner: '晚餐',
  Snack: '小食',
};

const QUICK_SCENARIOS = [
  '陣間去操，Lunch 食咩好？',
  '茶餐廳點嗌高蛋白又唔易爆脂？',
  '今晚要打邊爐，Lunch 點就住食？',
  '便利店極速補蛋白組合',
  '好餓但今日剩唔多卡路里，有咩食？',
];

const SESSION_KEY_PREFIX = 'fittracker_meal_advisor_';

export const MealAdvisorModal: React.FC<MealAdvisorModalProps> = ({
  isOpen,
  onClose,
  selectedDate,
  context,
  onLogMeal,
  onOpenSettings,
}) => {
  const storageKey = `${SESSION_KEY_PREFIX}${selectedDate}`;
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [exchanges, setExchanges] = useState<AdvisorExchange[]>([]);
  const [mealOverrides, setMealOverrides] = useState<Record<string, MealType>>({});
  const [loggedKeys, setLoggedKeys] = useState<Record<string, boolean>>({});
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const hasApiKey = Boolean(readAiApiKey());
  const nativeIos = isNativeIos();

  // Restore same-day thread from sessionStorage so checking Nutrition & reopening keeps suggestions
  useEffect(() => {
    if (!isOpen) return;
    try {
      const raw = sessionStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setExchanges(parsed);
          return;
        }
      }
      setExchanges([]);
    } catch {
      setExchanges([]);
    }
  }, [isOpen, storageKey]);

  useEffect(() => {
    if (!isOpen) return;
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(exchanges.slice(-6)));
    } catch {
      // ignore storage quota errors
    }
  }, [exchanges, isOpen, storageKey]);

  useEffect(() => {
    if (!isOpen) return;
    const id = window.setTimeout(() => {
      scrollRef.current?.scrollTo({
        top: scrollRef.current.scrollHeight,
        behavior: 'smooth',
      });
    }, 80);
    return () => window.clearTimeout(id);
  }, [exchanges.length, isLoading, isOpen]);

  if (!isOpen) return null;

  const handleSend = async (overrideQuery?: string) => {
    const query = (overrideQuery ?? input).trim();
    if (!query || isLoading) return;

    hapticLight();
    setInput('');

    const exchangeId = `ma_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const priorTurns: MealAdvisorTurn[] = [];
    for (const ex of exchanges.slice(-3)) {
      priorTurns.push({ role: 'user', text: ex.query });
      if (ex.summary) {
        const names = (ex.options || []).map((o) => o.name).join('、');
        priorTurns.push({
          role: 'assistant',
          text: `${ex.summary}${names ? `（之前建議過：${names}）` : ''}`,
        });
      }
    }

    setExchanges((prev) => [...prev, { id: exchangeId, query }]);
    setIsLoading(true);

    try {
      const res = await askMealAdvisor(query, context, priorTurns);
      setExchanges((prev) =>
        prev.map((item) =>
          item.id === exchangeId
            ? {
                ...item,
                summary: res.summary,
                options: res.options,
                modelUsed: res.modelUsed,
              }
            : item
        )
      );
      hapticSuccess();
    } catch (err: any) {
      const raw = String(err?.message || err);
      const friendly = raw.includes('KEY_REQUIRED')
        ? nativeIos
          ? '請先到「設定 → 進階選項 → 個人 AI 服務 Key」貼入 Gemini 或 OpenRouter API Key。'
          : '請先到「設定 → 01 AI 營養估算」貼入 Gemini API Key（AIza...）或 OpenRouter Key。'
        : raw.includes('INVALID_KEY')
        ? 'API Key 無效或已過期，請到「設定」檢查。'
        : raw;
      setExchanges((prev) =>
        prev.map((item) =>
          item.id === exchangeId ? { ...item, error: friendly } : item
        )
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleReset = () => {
    hapticLight();
    setExchanges([]);
    setMealOverrides({});
    setLoggedKeys({});
    try {
      sessionStorage.removeItem(storageKey);
    } catch {}
    inputRef.current?.focus();
  };

  const handleLogOption = (optKey: string, option: MealAdvisorOption) => {
    if (loggedKeys[optKey]) return;
    const chosenMeal = mealOverrides[optKey] || option.mealType || context.suggestedMealType;
    onLogMeal(option, chosenMeal);
    setLoggedKeys((prev) => ({ ...prev, [optKey]: true }));
    hapticSuccess();
  };

  const goalTag =
    context.currentWeight && context.targetWeight
      ? context.targetWeight < context.currentWeight - 0.5
        ? '減脂'
        : context.targetWeight > context.currentWeight + 0.5
        ? '增肌'
        : '維持'
      : null;

  return (
    <div
      className="fixed inset-0 z-[260] bg-[#171717]/55 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg h-[88dvh] sm:h-auto sm:max-h-[86dvh] bg-[#F5F5F1] border-t sm:border border-[#171717] sm:rounded-md flex flex-col overflow-hidden"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-3.5 py-2.5 border-b border-[#171717] bg-[#FAF9F6] flex items-center justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <p className="font-mono text-[10px] text-[#78716C] uppercase tracking-wider">
              AI MEAL ADVISOR · 廣東話飲食顧問
            </p>
            <h2 className="text-sm font-bold text-[#171717] truncate">今日食咩好？</h2>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {exchanges.length > 0 && (
              <button
                type="button"
                onClick={handleReset}
                className="px-2 py-1 border border-[#CFCBC0] bg-[#F5F5F1] hover:border-[#171717] rounded text-[11px] text-[#57534E] flex items-center gap-1"
                title="清空對話重新問"
              >
                <RotateCcw className="w-3 h-3" />
                <span>新問題</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1 text-[#57534E] hover:text-[#171717]"
              aria-label="關閉飲食顧問"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Live Context Strip */}
        <div className="px-3.5 py-2 border-b border-[#DCDAD2] bg-[#ECEBE4]/70 shrink-0 space-y-1">
          <div className="flex flex-wrap items-center justify-between gap-1.5 font-mono text-[11px]">
            <span
              className={`font-bold ${
                context.remainingCalories < 0 ? 'text-[#9F2F2D]' : 'text-[#171717]'
              }`}
            >
              {context.remainingCalories >= 0
                ? `剩 ${context.remainingCalories} kcal`
                : `超 ${Math.abs(context.remainingCalories)} kcal`}
            </span>
            <span className="text-[#57534E]">
              P {context.remainingProtein >= 0 ? `剩 ${context.remainingProtein}g` : `超 ${Math.abs(context.remainingProtein)}g`}
              {' · '}
              C {context.remainingCarbs >= 0 ? `剩 ${context.remainingCarbs}g` : `超 ${Math.abs(context.remainingCarbs)}g`}
              {' · '}
              F {context.remainingFats >= 0 ? `剩 ${context.remainingFats}g` : `超 ${Math.abs(context.remainingFats)}g`}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono text-[#57534E]">
            {goalTag && (
              <span className="px-1.5 py-0.5 bg-[#FAF9F6] border border-[#CFCBC0] rounded-sm">
                目標：{goalTag}
              </span>
            )}
            {context.todayWorkouts.length > 0 ? (
              <span className="px-1.5 py-0.5 bg-[#FAF9F6] border border-[#CFCBC0] rounded-sm text-[#171717]">
                今日訓練：{context.todayWorkouts.join(' / ')}
              </span>
            ) : (
              <span className="px-1.5 py-0.5 bg-[#FAF9F6] border border-[#DCDAD2] rounded-sm">
                今日未記訓練
              </span>
            )}
            {context.sleepHours != null && (
              <span className="px-1.5 py-0.5 bg-[#FAF9F6] border border-[#DCDAD2] rounded-sm">
                睡眠 {context.sleepHours}h
              </span>
            )}
            <span className="px-1.5 py-0.5 bg-[#FAF9F6] border border-[#DCDAD2] rounded-sm">
              已食 {context.eatenMealsSummary.length} 項
            </span>
          </div>
        </div>

        {/* Scrollable Conversation Area */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto px-3.5 py-3 space-y-3 custom-scrollbar">
          {!hasApiKey && (
            <div className="p-3 border border-[#E6CFA8] bg-[#FBF3E4] rounded space-y-2 text-xs text-[#8A5A19]">
              <p className="font-semibold">尚未設定個人 AI Key（選填）</p>
              <p className="leading-relaxed">
                {nativeIos
                  ? '如要啟用廣東話飲食顧問，請先到「設定 → 進階選項」貼入個人 Gemini 或 OpenRouter AI Key（只需設定一次）。'
                  : 'AI 廣東話飲食顧問會共用你喺「設定 → 01 AI 營養估算」貼入嘅 Gemini（AIza...）或 OpenRouter Key（只需貼一次）。'}
              </p>
              {onOpenSettings && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenSettings();
                  }}
                  className="px-3 py-1.5 bg-[#171717] text-[#F5F5F1] rounded font-semibold"
                >
                  前往設定貼入 Key →
                </button>
              )}
            </div>
          )}

          {exchanges.length === 0 && (
            <div className="space-y-2.5">
              <p className="text-xs text-[#57534E] leading-relaxed">
                直接打廣東話講你今日嘅行程或限制（例如「今晚同朋友打邊爐」、「唔想行遠得 7-Eleven」、「預算 $50 唔想食雞胸」），AI 會自動參考你今日剩餘配額、已食紀錄同訓練狀況，畀 3 個可直接寫入餐單嘅選擇。
              </p>
              <div className="space-y-1.5">
                <p className="font-mono text-[10px] text-[#78716C]">快速情境（撳一下即問）</p>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_SCENARIOS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      disabled={isLoading}
                      onClick={() => handleSend(q)}
                      className="px-2.5 py-1.5 bg-[#FAF9F6] border border-[#CFCBC0] hover:border-[#171717] rounded text-xs text-[#171717] text-left transition-colors disabled:opacity-40"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {exchanges.map((ex) => (
            <div key={ex.id} className="space-y-2">
              {/* User prompt bubble */}
              <div className="flex justify-end">
                <div className="max-w-[85%] px-3 py-2 bg-[#171717] text-[#F5F5F1] rounded text-xs leading-relaxed">
                  {ex.query}
                </div>
              </div>

              {/* Assistant error */}
              {ex.error && (
                <div className="p-2.5 border border-[#E6B8B7] bg-[#FDEBEC] text-[#9F2F2D] rounded text-xs leading-relaxed">
                  {ex.error}
                </div>
              )}

              {/* Assistant strategy + 3 actionable HK meal cards */}
              {ex.summary && (
                <div className="space-y-2">
                  <div className="p-2.5 border border-[#CFCBC0] bg-[#FAF9F6] rounded space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] font-bold text-[#78716C]">
                        建議策略
                      </span>
                      {ex.modelUsed && (
                        <span className="font-mono text-[10px] text-[#A8A29E] truncate max-w-[160px]">
                          {ex.modelUsed}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#171717] leading-relaxed">{ex.summary}</p>
                  </div>

                  {ex.options && ex.options.length > 0 && (
                    <div className="space-y-2">
                      {ex.options.map((opt, idx) => {
                        const optKey = `${ex.id}_${idx}`;
                        const activeMeal =
                          mealOverrides[optKey] || opt.mealType || context.suggestedMealType;
                        const isLogged = Boolean(loggedKeys[optKey]);

                        return (
                          <div
                            key={optKey}
                            className="p-2.5 border border-[#CFCBC0] bg-[#FAF9F6] rounded space-y-1.5"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0 flex-1">
                                <p className="text-[13px] font-bold text-[#171717] leading-snug">
                                  {String(idx + 1).padStart(2, '0')} · {opt.name}
                                </p>
                                <p className="font-mono text-[11px] text-[#57534E] mt-0.5">
                                  {opt.calories} kcal · P {opt.protein}g · C {opt.carbs}g · F {opt.fats}g
                                </p>
                              </div>
                            </div>

                            {opt.restaurantTip && (
                              <p className="text-[11px] text-[#171717] bg-[#ECEBE4]/80 px-2 py-1 rounded-sm leading-snug">
                                <span className="font-semibold">落單微調：</span>
                                {opt.restaurantTip}
                              </p>
                            )}

                            {opt.reason && (
                              <p className="text-[11px] text-[#57534E] leading-snug">{opt.reason}</p>
                            )}

                            <div className="pt-1.5 border-t border-[#ECEAE2] flex flex-wrap items-center justify-between gap-1.5">
                              <div className="flex items-center gap-1">
                                {(['Breakfast', 'Lunch', 'Dinner', 'Snack'] as MealType[]).map(
                                  (mt) => (
                                    <button
                                      key={mt}
                                      type="button"
                                      disabled={isLogged}
                                      onClick={() =>
                                        setMealOverrides((prev) => ({ ...prev, [optKey]: mt }))
                                      }
                                      className={`px-1.5 py-0.5 rounded-sm text-[10px] border transition-colors ${
                                        activeMeal === mt
                                          ? 'bg-[#171717] text-[#F5F5F1] border-[#171717] font-semibold'
                                          : 'bg-[#F5F5F1] text-[#78716C] border-[#DCDAD2]'
                                      }`}
                                    >
                                      {MEAL_TYPE_ZH[mt].slice(0, 1)}
                                    </button>
                                  )
                                )}
                              </div>

                              <button
                                type="button"
                                disabled={isLogged}
                                onClick={() => handleLogOption(optKey, opt)}
                                className={`px-2.5 py-1 rounded text-xs font-semibold flex items-center gap-1 shrink-0 transition-colors ${
                                  isLogged
                                    ? 'bg-[#EDF3EC] text-[#2E5A36] border border-[#B8D4BC]'
                                    : 'bg-[#171717] text-[#F5F5F1] hover:bg-[#2E2E2B]'
                                }`}
                              >
                                {isLogged ? (
                                  <>
                                    <Check className="w-3 h-3" />
                                    <span>已寫入{MEAL_TYPE_ZH[activeMeal]}</span>
                                  </>
                                ) : (
                                  <>
                                    <Plus className="w-3 h-3" />
                                    <span>寫入{MEAL_TYPE_ZH[activeMeal]}</span>
                                  </>
                                )}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}

          {isLoading && (
            <div className="py-3 flex items-center justify-center gap-2 font-mono text-xs text-[#57534E]">
              <Loader2 className="w-4 h-4 animate-spin text-[#171717]" />
              <span>正參考你今日配額分析緊...</span>
            </div>
          )}
        </div>

        {/* Sticky Free-Form Cantonese Input Bar */}
        <div className="px-3.5 py-2.5 border-t border-[#171717] bg-[#FAF9F6] shrink-0">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="flex items-center gap-1.5"
          >
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                exchanges.length > 0
                  ? '繼續追問（例：唔想食雞，轉牛肉／平啲）'
                  : '例：我陣間去康城操，Lunch 食咩好？'
              }
              autoComplete="off"
              className="flex-1 min-w-0 px-2.5 py-2 bg-[#F5F5F1] border border-[#CFCBC0] focus:border-[#171717] rounded text-xs outline-none"
            />
            <button
              type="submit"
              disabled={isLoading || !input.trim()}
              className="px-3 py-2 bg-[#171717] text-[#F5F5F1] rounded text-xs font-semibold flex items-center gap-1 shrink-0 disabled:opacity-40"
              aria-label="傳送"
            >
              <Send className="w-3.5 h-3.5" />
              <span>問 AI</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
