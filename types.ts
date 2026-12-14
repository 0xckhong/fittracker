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

export interface AppSettings {
  preferredAiProvider?: 'gemini' | 'google_search';
  includeAppleHealthBurnInNet?: boolean;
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