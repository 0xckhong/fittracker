export type MealType = 'Breakfast' | 'Lunch' | 'Dinner' | 'Snack';

export interface WeightEntry {
  id: string;
  timestamp: number;
  weight: number;
  bodyFat?: number;
}

export interface SleepEntry {
  id: string;
  timestamp: number;
  hours: number;
  quality?: 'poor' | 'fair' | 'good' | 'excellent';
}

export interface DailyGoal {
  calories: number;
  protein: number;
  carbs: number;
  fats: number;
}

export interface UserProfile {
  age: number;
  weight: number; // in kg (current)
  currentBodyFat?: number; // in %
  height: number; // in cm
  gender: 'male' | 'female';
  activityLevel: number; // multiplier
  goalCalories: number;
  goalProtein: number;
  goalCarbs: number;
  goalFats: number;
  targetWeight?: number;
  targetBodyFat?: number;
  targetAchieveDate?: string;
}

export interface MacroPreset {
  id: string;
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  fats: number;
}

export interface FoodItem {
  id: string;
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  fats: number;
  isFavorite: boolean;
  category?: string;
  imageUrl?: string;
  baseAmount?: number; // e.g., 100
  unit?: string;       // e.g., "g", "pcs", "ml"
}

export interface FoodLogEntry extends FoodItem {
  timestamp: number;
  loggedAmount: number;
  mealType: MealType;
}

export type ExerciseType = 'strength' | 'cardio' | 'sport';
export type CardioIntensity = 'Walk' | 'Jog' | 'Run';

export interface ExerciseSet {
  id: string;
  reps: number;
  weight: number;
}

export interface Exercise {
  id: string;
  name: string;
  type: ExerciseType;
  caloriesBurned: number;
  tips?: string[];
  videoUrl?: string;
  remark?: string; // User notes for the specific exercise session
  // Strength fields
  sets?: number;
  reps?: number;
  weight?: number;
  setsData?: ExerciseSet[];
  // Cardio/Sport fields
  duration?: number; // minutes
  distance?: number; // km
  // Cardio specific enhancements
  cardioIntensity?: CardioIntensity;
  avgHeartRate?: number;
  avgSpeed?: number;
  manualCalorieOverride?: boolean;
}

export interface WorkoutSession {
  id: string;
  date: string;
  name: string;
  exercises: Exercise[];
  totalCaloriesBurned: number;
  includeInNetCalories?: boolean;
}

export interface WorkoutTemplate {
  id: string;
  name: string;
  exercises: Exercise[];
}

/** User-defined exercises (v1.7+). Optional on import; old backups omit this. */
export interface CustomExercise {
  id: string;
  name: string;
  type: ExerciseType;
  muscleGroup: string;
  subMuscle?: string;
  equipmentType?: 'Machine' | 'Cable' | 'Free Weight' | 'Bodyweight' | 'None' | 'Other';
  videoUrl?: string;
  /** If set, this custom entry renames a stock DB exercise name in pickers/history matching */
  aliasOf?: string;
  createdAt?: number;
}

export interface DailyHealthActivity {
  date: string; // YYYY-MM-DD
  steps?: number;
  activeCalories?: number;
  restingCalories?: number;
  exerciseMinutes?: number;
  workoutsSummary?: string;
  updatedAt?: string;
}

export type AtlasMuscleId =
  | 'upper-chest'
  | 'mid-chest'
  | 'front-delt'
  | 'side-delt'
  | 'rear-delt'
  | 'traps'
  | 'lats'
  | 'mid-back'
  | 'lower-back'
  | 'biceps'
  | 'triceps'
  | 'forearms'
  | 'abs'
  | 'obliques'
  | 'quads'
  | 'adductors'
  | 'glutes'
  | 'hamstrings'
  | 'calves';

export type MachineLoadType = 'plate' | 'pin' | 'cable' | 'free' | 'bodyweight';

export interface CustomGymMachine {
  id: string;
  muscle: AtlasMuscleId;
  secondaryMuscles?: AtlasMuscleId[];
  brand: string;
  series?: string;
  code?: string;
  name: string;
  zh: string;
  load: MachineLoadType;
  unilateral?: boolean;
  videoUrl?: string;
  createdAt?: number;
}

export interface CustomGymBranch {
  id: string;
  name: string;
  brands?: string[];
}

export interface GymPreferences {
  activeGymId?: string; // e.g. 'efx-lohas'
  onlyStarred?: boolean;
  /** Map of gymBranchId -> array of machine IDs confirmed present (or overrides: '!id' means explicitly unstarred from default) */
  branchStars?: Record<string, string[]>;
  /** Map of canonical exercise/machine name or machineId -> user seat/pin note (e.g. 'Seat #4 · Pad #2') */
  seatNotes?: Record<string, string>;
  /** User-added custom branches / gyms */
  customBranches?: CustomGymBranch[];
  /** AI-scanned or manually added custom commercial machines (text only, no base64 images) */
  customMachines?: CustomGymMachine[];
  /** Optional manual override mapping normalized lowercase exercise name -> 3D diagram slug */
  exerciseDiagramOverrides?: Record<string, string>;
}

export interface GoalCycleConfig {
  enabled: boolean;
  /** Weekdays scheduled as training days: 0 = Sun, 1 = Mon, ..., 6 = Sat */
  trainingWeekdays: number[];
  /** When true (default), logging any workout on a date automatically promotes that day to trainingGoal */
  autoDetectWorkout?: boolean;
  trainingGoal: DailyGoal;
  restGoal: DailyGoal;
}

export interface AppSettings {
  preferredAiProvider?: 'gemini' | 'google_search';
  includeAppleHealthBurnInNet?: boolean;
  gymPrefs?: GymPreferences;
  goalCycle?: GoalCycleConfig;
}

export interface ResolvedDailyGoal {
  goal: DailyGoal;
  source: 'override' | 'cycle-training' | 'cycle-rest' | 'default';
  badgeLabel?: string;
}

function workoutLocalDateKey(rawDate: string): string {
  const d = new Date(rawDate);
  if (isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

export function buildDefaultGoalCycle(profile: UserProfile): GoalCycleConfig {
  const baseP = Math.max(0, Math.round(profile.goalProtein || 150));
  const baseC = Math.max(0, Math.round(profile.goalCarbs || 220));
  const baseF = Math.max(0, Math.round(profile.goalFats || 60));

  const trainP = baseP;
  const trainC = baseC + 50;
  const trainF = baseF;
  const trainKcal = Math.round(trainP * 4 + trainC * 4 + trainF * 9);

  const restP = baseP;
  const restC = Math.max(40, baseC - 50);
  const restF = baseF;
  const restKcal = Math.round(restP * 4 + restC * 4 + restF * 9);

  return {
    enabled: false,
    trainingWeekdays: [1, 2, 4, 5], // Mon, Tue, Thu, Fri
    autoDetectWorkout: true,
    trainingGoal: { calories: trainKcal, protein: trainP, carbs: trainC, fats: trainF },
    restGoal: { calories: restKcal, protein: restP, carbs: restC, fats: restF },
  };
}

export function resolveEffectiveDailyGoal(
  dateStr: string,
  profile: UserProfile,
  dailyGoals: Record<string, DailyGoal>,
  workouts: WorkoutSession[] = [],
  goalCycle?: GoalCycleConfig
): ResolvedDailyGoal {
  if (dailyGoals && dailyGoals[dateStr]) {
    return {
      goal: dailyGoals[dateStr],
      source: 'override',
      badgeLabel: '當日自訂',
    };
  }

  if (goalCycle?.enabled) {
    const [y, m, d] = dateStr.split('-').map(Number);
    const weekday = new Date(y, (m || 1) - 1, d || 1).getDay();
    const hasLoggedWorkout =
      goalCycle.autoDetectWorkout !== false &&
      workouts.some((w) => workoutLocalDateKey(w.date) === dateStr);
    const isScheduledTraining = (goalCycle.trainingWeekdays || []).includes(weekday);

    if (hasLoggedWorkout || isScheduledTraining) {
      return {
        goal: goalCycle.trainingGoal,
        source: 'cycle-training',
        badgeLabel: '訓練日',
      };
    }
    return {
      goal: goalCycle.restGoal,
      source: 'cycle-rest',
      badgeLabel: '休息日',
    };
  }

  return {
    goal: {
      calories: profile.goalCalories,
      protein: profile.goalProtein,
      carbs: profile.goalCarbs,
      fats: profile.goalFats,
    },
    source: 'default',
  };
}

export function mergeGymPrefs(
  current: GymPreferences | undefined,
  incoming: GymPreferences | undefined
): GymPreferences | undefined {
  if (!current && !incoming) return undefined;
  if (!current) return incoming;
  if (!incoming) return current;

  const branchStars: Record<string, string[]> = { ...(current.branchStars || {}) };
  for (const [branchId, stars] of Object.entries(incoming.branchStars || {})) {
    const mergedSet = new Set([...(branchStars[branchId] || []), ...(stars || [])]);
    branchStars[branchId] = Array.from(mergedSet);
  }

  const curBranches = current.customBranches || [];
  const curBranchIds = new Set(curBranches.map((b) => b.id));
  const customBranches = [
    ...curBranches,
    ...(incoming.customBranches || []).filter((b) => !curBranchIds.has(b.id)),
  ];

  const curMachines = current.customMachines || [];
  const curMachineIds = new Set(curMachines.map((m) => m.id));
  const customMachines = [
    ...curMachines,
    ...(incoming.customMachines || []).filter((m) => !curMachineIds.has(m.id)),
  ];

  return {
    activeGymId: incoming.activeGymId || current.activeGymId,
    onlyStarred: incoming.onlyStarred ?? current.onlyStarred,
    branchStars,
    seatNotes: { ...(current.seatNotes || {}), ...(incoming.seatNotes || {}) },
    customBranches,
    customMachines,
    exerciseDiagramOverrides: {
      ...(current.exerciseDiagramOverrides || {}),
      ...(incoming.exerciseDiagramOverrides || {}),
    },
  };
}

/** Drop any client-saved model key. The live key stays in Netlify env. */
export function withoutClientApiKey(settings: AppSettings | null | undefined): AppSettings {
  const next: AppSettings & { geminiApiKey?: string } = { ...(settings || {}) };
  delete next.geminiApiKey;
  return next;
}

export enum ActivityLevelMultiplier {
  Sedentary = 1.2,
  LightlyActive = 1.375,
  ModeratelyActive = 1.55,
  VeryActive = 1.725,
  ExtraActive = 1.9
}