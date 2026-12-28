import { AtlasMuscleId, ExerciseType } from './types';
import { GymCatalogItem } from './machineCatalog';

export type DiagramCategory =
  | 'Chest'
  | 'Back'
  | 'Shoulders'
  | 'Arms'
  | 'Legs'
  | 'Core'
  | 'Cardio';

export interface ExerciseDiagramMeta {
  slug: string;
  labelZh: string;
  labelEn: string;
  category: DiagramCategory;
  musclesZh: string;
  imageUrl: string;
}

export const DIAGRAM_CATEGORY_LABELS: Record<DiagramCategory | 'ALL', string> = {
  ALL: '全部',
  Chest: '胸',
  Back: '背',
  Shoulders: '肩',
  Arms: '手臂',
  Legs: '腳臀',
  Core: '核心',
  Cardio: '帶氧',
};

const DIAGRAM_ASSET_REV: Record<string, number> = {
  'high-row-machine': 2,
};

const mk = (
  slug: string,
  labelZh: string,
  labelEn: string,
  category: DiagramCategory,
  musclesZh: string
): ExerciseDiagramMeta => ({
  slug,
  labelZh,
  labelEn,
  category,
  musclesZh,
  imageUrl: DIAGRAM_ASSET_REV[slug]
    ? `./exercises/${slug}.jpg?v=${DIAGRAM_ASSET_REV[slug]}`
    : `./exercises/${slug}.jpg`,
});

export const EXERCISE_DIAGRAMS: ExerciseDiagramMeta[] = [
  // ==================== CHEST (14) ====================
  mk('incline-chest-press-machine', '上斜推胸機', 'Incline Chest Press Machine', 'Chest', '上胸・前束三角肌'),
  mk('seated-chest-press-machine', '坐姿平推胸機', 'Seated Chest Press Machine', 'Chest', '中胸・三頭肌'),
  mk('decline-chest-press-machine', '下斜推胸機', 'Decline Chest Press Machine', 'Chest', '下胸・三頭肌'),
  mk('incline-smith-chest-press', '史密夫上斜推胸', 'Smith Incline Chest Press', 'Chest', '上胸・前束三角肌'),
  mk('barbell-bench-press', '平板槓鈴臥推', 'Barbell Bench Press', 'Chest', '胸大肌・前束・三頭肌'),
  mk('incline-barbell-press', '上斜槓鈴臥推', 'Incline Barbell Press', 'Chest', '上胸・前束三角肌'),
  mk('incline-dumbbell-press', '上斜啞鈴推胸', 'Incline Dumbbell Press', 'Chest', '上胸・前束三角肌'),
  mk('dumbbell-bench-press', '平凳啞鈴推胸', 'Dumbbell Bench Press', 'Chest', '胸大肌・三頭肌'),
  mk('pec-deck-chest-fly', '蝴蝶機夾胸', 'Seated Machine Chest Fly', 'Chest', '中胸・內胸'),
  mk('dumbbell-chest-fly', '平板啞鈴飛鳥', 'Dumbbell Chest Fly', 'Chest', '胸大肌・內胸'),
  mk('cable-chest-fly-high-to-low', '龍門架高至低夾胸', 'Cable Chest Fly (High-to-Low)', 'Chest', '下胸・中胸'),
  mk('cable-chest-fly-low-to-high', '龍門架低至高夾胸', 'Cable Chest Fly (Low-to-High)', 'Chest', '上胸・鎖骨束'),
  mk('chest-dips-parallel-bars', '雙槓臂屈伸', 'Parallel Bar Chest Dips', 'Chest', '下胸・前束・三頭肌'),
  mk('push-ups', '標準掌上壓', 'Push-Ups', 'Chest', '胸大肌・三頭肌・前束'),

  // ==================== BACK (21) ====================
  mk('lat-pulldown-wide', '寬握高位下拉', 'Lat Pulldown (Wide Grip)', 'Back', '背闊肌・大圓肌'),
  mk('lat-pulldown-close', '窄握 V 把高位下拉', 'Lat Pulldown (Close Grip)', 'Back', '下背闊肌・中背'),
  mk('single-arm-lat-pulldown', '單臂獨立下拉機', 'Single-Arm Lat Pulldown Machine', 'Back', '單側背闊肌'),
  mk('pull-up-wide', '寬握引體上升', 'Pull Up (Wide Grip)', 'Back', '背闊肌・大圓肌・上背'),
  mk('chin-up-supinated', '反握引體上升', 'Chin-Up (Supinated Grip)', 'Back', '背闊肌・肱二頭肌'),
  mk('assisted-pull-up-machine', '輔助引體上升機', 'Assisted Pull-Up Machine', 'Back', '背闊肌・上背'),
  mk('straight-arm-cable-pulldown', '龍門架直臂下壓', 'Straight-Arm Cable Pulldown', 'Back', '背闊肌孤立'),
  mk('seated-machine-row-vertical', '坐姿器械划船（直握）', 'Seated Machine Row (Vertical Grip)', 'Back', '背闊肌・中斜方肌'),
  mk('seated-machine-row-horizontal', '坐姿器械划船（橫握）', 'Seated Machine Row (Horizontal Grip)', 'Back', '上背・菱形肌・後束'),
  mk('single-arm-machine-row', '單臂坐姿划船機', 'Single-Arm Machine Row', 'Back', '單側背闊肌・菱形肌'),
  mk('high-row-machine', '高位下拉式划船機', 'Super High Row Machine', 'Back', '背闊肌・大圓肌・中背'),
  mk('low-row-machine', '低位掛片划船機', 'Plate-Loaded Low Row Machine', 'Back', '下背闊肌・中背'),
  mk('seated-cable-row', '坐姿龍門架划船', 'Seated Cable Row', 'Back', '背闊肌・菱形肌・中斜方'),
  mk('single-arm-cable-row', '單臂坐姿龍門架划船', 'Single-Arm Seated Cable Row', 'Back', '單側背闊肌・中背'),
  mk('tbar-row-chest-supported', '俯臥支撐 T-Bar 划船', 'Chest-Supported T-Bar Row', 'Back', '中斜方肌・菱形肌・背闊'),
  mk('barbell-bent-over-row', '俯身槓鈴划船', 'Barbell Bent-Over Row', 'Back', '背闊肌・菱形肌・中斜方'),
  mk('single-arm-dumbbell-row', '單手扶凳啞鈴划船', 'Single-Arm Dumbbell Row', 'Back', '單側背闊肌・菱形肌'),
  mk('chest-supported-dumbbell-row', '上斜凳胸托啞鈴划船', 'Chest-Supported Dumbbell Row', 'Back', '中背・菱形肌・後束'),
  mk('machine-pullover', '坐姿仰臥上拉機（Pullover）', 'Seated Pullover Machine', 'Back', '背闊肌・前鋸肌'),
  mk('back-extension-machine', '45° 羅馬椅背伸展', 'Back Extension', 'Back', '豎脊肌・下背・臀大肌'),
  mk('barbell-conventional-deadlift', '傳統槓鈴硬舉', 'Conventional Barbell Deadlift', 'Back', '豎脊肌・臀大肌・膕繩肌・斜方'),

  // ==================== SHOULDERS (14) ====================
  mk('dumbbell-lateral-raise', '啞鈴側平舉', 'Dumbbell Lateral Raise', 'Shoulders', '中束三角肌'),
  mk('cable-lateral-raise', '龍門架單手側平舉', 'Cable Lateral Raise', 'Shoulders', '單側中束三角肌'),
  mk('standing-lateral-raise-machine', '企身側平舉機（Multi Flight）', 'Standing Lateral Raise Machine', 'Shoulders', '中束三角肌'),
  mk('seated-lateral-raise-machine', '坐姿側平舉機', 'Seated Lateral Raise Machine', 'Shoulders', '中束三角肌'),
  mk('shoulder-press-machine', '坐姿推肩機', 'Shoulder Press Machine', 'Shoulders', '前束・中束三角肌'),
  mk('dumbbell-shoulder-press', '坐姿啞鈴推肩', 'Dumbbell Shoulder Press', 'Shoulders', '前束・中束三角肌'),
  mk('barbell-overhead-press', '站姿槓鈴肩推（OHP）', 'Barbell Overhead Press', 'Shoulders', '前束・中束三角肌・三頭肌'),
  mk('dumbbell-shrugs', '站姿啞鈴／器械聳肩', 'Standing Shrugs', 'Shoulders', '上斜方肌'),
  mk('rear-delt-fly-machine', '反向蝴蝶機後束飛鳥', 'Rear Delt Fly Machine', 'Shoulders', '後束三角肌・中斜方'),
  mk('cable-rear-delt-fly', '龍門架交叉後束飛鳥', 'Cable Rear Delt Cross Fly', 'Shoulders', '後束三角肌・菱形肌・中斜方'),
  mk('cable-face-pull', '龍門架拉面（Face Pull）', 'Cable Face Pull', 'Shoulders', '後束三角肌・中斜方・外旋肌'),
  mk('dumbbell-rear-delt-fly', '俯身啞鈴後束飛鳥', 'Dumbbell Rear Delt Fly', 'Shoulders', '後束三角肌・菱形肌'),
  mk('incline-dumbbell-rear-delt-fly', '上斜凳俯臥啞鈴後束飛鳥', 'Incline DB Rear Delt Fly', 'Shoulders', '後束三角肌・上背'),
  mk('single-arm-cable-front-raise', '龍門架單手前平舉', 'Single-Arm Cable Front Raise', 'Shoulders', '前束三角肌'),

  // ==================== ARMS (15) ====================
  mk('cable-bicep-curl', '龍門架二頭彎舉', 'Cable Bicep Curl', 'Arms', '肱二頭肌'),
  mk('bayesian-cable-curl', '身後拉長位單手龍門架彎舉', 'Bayesian Cable Curl', 'Arms', '肱二頭肌長頭'),
  mk('bicep-curl-machine', '牧師凳二頭彎舉機', 'Bicep Curl Machine', 'Arms', '肱二頭肌・肱肌'),
  mk('ez-bar-bicep-curl', '曲桿／槓鈴站姿彎舉', 'EZ-Bar / Barbell Curl', 'Arms', '肱二頭肌'),
  mk('dumbbell-bicep-curl', '啞鈴二頭彎舉', 'Dumbbell Bicep Curl', 'Arms', '肱二頭肌'),
  mk('incline-dumbbell-curl', '上斜凳仰臥啞鈴彎舉', 'Incline Dumbbell Curl', 'Arms', '肱二頭肌長頭'),
  mk('dumbbell-hammer-curl', '啞鈴錘式彎舉', 'Dumbbell Hammer Curl', 'Arms', '肱肌・肱橈肌・二頭肌'),
  mk('seated-dip-machine', '坐姿掛片三頭下壓機', 'Seated Tricep Dip Machine', 'Arms', '肱三頭肌'),
  mk('tricep-rope-pushdown', '龍門架繩索三頭下壓', 'Tricep Rope Pushdown', 'Arms', '肱三頭肌'),
  mk('cable-tricep-kickback', '龍門架三頭後伸（Kickback）', 'Cable Tricep Kickback', 'Arms', '肱三頭肌'),
  mk('dumbbell-skull-crusher', '仰臥啞鈴臂屈伸（Skull Crusher）', 'Dumbbell Skull Crusher', 'Arms', '肱三頭肌長頭・外側頭'),
  mk('cable-overhead-tricep-extension', '龍門架過頭三頭臂屈伸', 'Cable Overhead Tricep Extension', 'Arms', '肱三頭肌長頭'),
  mk('dumbbell-overhead-tricep-extension', '頸後啞鈴過頭三頭臂屈伸', 'Dumbbell Overhead Tricep Extension', 'Arms', '肱三頭肌長頭'),
  mk('reverse-barbell-curl', '反握槓鈴前臂彎舉', 'Reverse-Grip Barbell Curl', 'Arms', '肱橈肌・前臂伸肌'),
  mk('seated-wrist-curl', '坐姿凳邊手腕彎舉', 'Seated Wrist Curl', 'Arms', '前臂屈肌群'),

  // ==================== LEGS & GLUTES (19) ====================
  mk('pendulum-squat-machine', '掛片鐘擺深蹲機', 'Pendulum Squat Machine', 'Legs', '股四頭肌・臀大肌'),
  mk('hack-squat-machine', '45° 掛片哈克深蹲機', 'Hack Squat Machine', 'Legs', '股四頭肌・臀大肌'),
  mk('belt-squat-machine', '掛片腰帶深蹲機', 'Belt Squat Machine', 'Legs', '股四頭肌・臀大肌'),
  mk('barbell-back-squat', '槓鈴背深蹲', 'Barbell Back Squat', 'Legs', '股四頭肌・臀大肌'),
  mk('barbell-front-squat', '槓鈴前深蹲', 'Barbell Front Squat', 'Legs', '股四頭肌・臀大肌・上背'),
  mk('bulgarian-split-squat-db', '啞鈴保加利亞分腿蹲', 'Bulgarian Split Squat (Dumbbell)', 'Legs', '股四頭肌・臀大肌'),
  mk('bulgarian-split-squat-smith', '史密夫保加利亞分腿蹲', 'Bulgarian Split Squat (Smith)', 'Legs', '股四頭肌・臀大肌'),
  mk('dumbbell-walking-lunge', '啞鈴跨步弓箭步', 'Dumbbell Walking Lunge', 'Legs', '股四頭肌・臀大肌'),
  mk('leg-press-45', '45° 斜板腿推機', '45° Leg Press Machine', 'Legs', '股四頭肌・臀大肌'),
  mk('leg-extension-machine', '坐姿腿伸展機', 'Leg Extension Machine', 'Legs', '股四頭肌孤立'),
  mk('seated-leg-curl-machine', '坐姿腿彎舉機', 'Seated Leg Curl Machine', 'Legs', '膕繩肌（大腿後側）'),
  mk('lying-leg-curl-machine', '俯臥腿彎舉機', 'Lying Leg Curl Machine', 'Legs', '膕繩肌（大腿後側）'),
  mk('hip-abductor-machine', '坐姿髖外展機', 'Hip Abductor Machine', 'Legs', '臀中肌・臀外側'),
  mk('hip-adductor-machine', '坐姿大腿內收夾腿機', 'Hip Adductor Machine', 'Legs', '大腿內收肌群'),
  mk('smith-hip-thrust', '史密夫臀推（Hip Thrust）', 'Hip Thrust (Smith Machine)', 'Legs', '臀大肌・膕繩肌'),
  mk('glute-kickback-machine', '臀部後踢機', 'Glute Kickback Machine', 'Legs', '臀大肌'),
  mk('barbell-rdl', '槓鈴羅馬尼亞硬拉（RDL）', 'Barbell Romanian Deadlift', 'Legs', '膕繩肌・臀大肌'),
  mk('seated-calf-raise-machine', '坐姿掛片提踵機', 'Seated Calf Raise Machine', 'Legs', '比目魚肌・小腿'),
  mk('standing-calf-raise-machine', '站姿提踵機', 'Standing Calf Raise Machine', 'Legs', '腓腸肌・小腿'),

  // ==================== CORE (6) ====================
  mk('hanging-leg-raise', '懸垂／羅馬架舉腿', 'Hanging / Vertical Leg Raise', 'Core', '腹直肌下腹・屈髖肌'),
  mk('abdominal-crunch-machine', '坐姿捲腹機', 'Abdominal Crunch Machine', 'Core', '腹直肌'),
  mk('kneeling-cable-crunch', '跪姿龍門架繩索捲腹', 'Kneeling Cable Rope Crunch', 'Core', '腹直肌'),
  mk('rotary-torso-machine', '坐姿旋轉軀幹腹斜肌機', 'Rotary Torso Machine', 'Core', '腹內外斜肌'),
  mk('ab-wheel-rollout', '健腹輪前推', 'Ab Wheel Rollout', 'Core', '腹直肌・深層核心'),
  mk('forearm-plank', '平板支撐', 'Forearm Plank', 'Core', '腹直肌・核心・腹斜肌'),

  // ==================== CARDIO (5) ====================
  mk('cardio-running', '跑步／跑步機慢跑', 'Running / Treadmill', 'Cardio', '下肢肌群・心肺耐力'),
  mk('cardio-swimming', '自由式游泳', 'Swimming (Laps)', 'Cardio', '背闊肌・肩部・全身心肺'),
  mk('cardio-cycling', '健身單車', 'Stationary Bike Cycling', 'Cardio', '股四頭肌・小腿・心肺'),
  mk('cardio-rowing', '室內划船機（Cardio）', 'Indoor Rowing Ergometer', 'Cardio', '背部・腿部・全身有氧'),
  mk('cardio-stairmaster', '樓梯機（StairMaster）', 'StairMaster Climber', 'Cardio', '臀大肌・股四頭肌・小腿'),
];

export const EXERCISE_DIAGRAM_MAP: Record<string, ExerciseDiagramMeta> = EXERCISE_DIAGRAMS.reduce(
  (acc, item) => {
    acc[item.slug] = item;
    return acc;
  },
  {} as Record<string, ExerciseDiagramMeta>
);

export function normalizeExerciseVisualKey(name: string): string {
  return (name || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

const MUSCLE_FALLBACK_SLUG: Record<AtlasMuscleId, string> = {
  'upper-chest': 'incline-chest-press-machine',
  'mid-chest': 'seated-chest-press-machine',
  'front-delt': 'shoulder-press-machine',
  'side-delt': 'dumbbell-lateral-raise',
  'rear-delt': 'rear-delt-fly-machine',
  traps: 'dumbbell-shrugs',
  lats: 'lat-pulldown-wide',
  'mid-back': 'seated-machine-row-vertical',
  'lower-back': 'back-extension-machine',
  biceps: 'cable-bicep-curl',
  triceps: 'tricep-rope-pushdown',
  forearms: 'seated-wrist-curl',
  abs: 'abdominal-crunch-machine',
  obliques: 'rotary-torso-machine',
  quads: 'leg-extension-machine',
  adductors: 'hip-adductor-machine',
  glutes: 'smith-hip-thrust',
  hamstrings: 'seated-leg-curl-machine',
  calves: 'standing-calf-raise-machine',
};

function pickDiagramSlugByText(
  rawName: string,
  exerciseType?: ExerciseType,
  catalogItem?: GymCatalogItem
): string {
  const s = `${rawName} ${catalogItem?.name || ''} ${catalogItem?.zh || ''}`.toLowerCase();
  const nameOnly = rawName.toLowerCase();

  // ---- 0. CARDIO / SPORT ----
  if (
    exerciseType === 'cardio' ||
    exerciseType === 'sport' ||
    s.includes('swim') ||
    s.includes('游水') ||
    s.includes('游泳')
  ) {
    if (s.includes('swim') || s.includes('游水') || s.includes('游泳')) return 'cardio-swimming';
    if (
      s.includes('bike') ||
      s.includes('cycl') ||
      s.includes('spin') ||
      s.includes('單車') ||
      s.includes('腳踏車')
    ) {
      return 'cardio-cycling';
    }
    if (s.includes('stair') || s.includes('stepmill') || s.includes('樓梯')) {
      return 'cardio-stairmaster';
    }
    if (s.includes('row') || s.includes('erg') || s.includes('划船')) {
      return 'cardio-rowing';
    }
    return 'cardio-running';
  }
  if (
    nameOnly.includes('running') ||
    nameOnly.includes('jogging') ||
    nameOnly.includes('treadmill') ||
    nameOnly.includes('跑步')
  ) {
    return 'cardio-running';
  }
  if (nameOnly.includes('stairmaster') || nameOnly.includes('stepmill')) {
    return 'cardio-stairmaster';
  }

  // ---- 1. SHOULDERS & TRAPS ----
  if (s.includes('shrug') || s.includes('聳肩')) {
    return 'dumbbell-shrugs';
  }
  if (s.includes('face pull') || s.includes('拉面') || s.includes('面拉')) {
    return 'cable-face-pull';
  }
  if (s.includes('rear delt') || s.includes('reverse fly') || s.includes('reverse pec') || s.includes('後束')) {
    if (s.includes('incline') && (s.includes('dumbbell') || s.includes('db') || s.includes('啞鈴'))) {
      return 'incline-dumbbell-rear-delt-fly';
    }
    if (s.includes('dumbbell') || s.includes('db') || s.includes('bent') || s.includes('啞鈴')) {
      return 'dumbbell-rear-delt-fly';
    }
    if (s.includes('cable') || s.includes('龍門')) {
      return 'cable-rear-delt-fly';
    }
    return 'rear-delt-fly-machine';
  }
  if (s.includes('front raise') || s.includes('前平舉')) {
    return 'single-arm-cable-front-raise';
  }
  if (s.includes('multi flight') || s.includes('lateral raise') || s.includes('side lateral') || s.includes('side raise') || s.includes('delts machine') || s.includes('側平舉')) {
    if (s.includes('cable') || s.includes('龍門')) return 'cable-lateral-raise';
    const isMachine =
      s.includes('multi flight') ||
      s.includes('machine') ||
      s.includes('機') ||
      catalogItem?.load === 'plate' ||
      catalogItem?.load === 'pin';
    if (isMachine) {
      if (s.includes('multi flight') || s.includes('standing') || s.includes('企身')) {
        return 'standing-lateral-raise-machine';
      }
      return 'seated-lateral-raise-machine';
    }
    return 'dumbbell-lateral-raise';
  }
  if (
    s.includes('shoulder press') ||
    s.includes('overhead press') ||
    s.includes('deltoid press') ||
    s.includes('arnold') ||
    s.includes('military press') ||
    s.includes('ohp') ||
    s.includes('推肩') ||
    s.includes('肩推') ||
    s.includes('肩上推舉')
  ) {
    if (s.includes('dumbbell') || s.includes('db') || s.includes('arnold') || s.includes('啞鈴')) {
      return 'dumbbell-shoulder-press';
    }
    if (
      s.includes('barbell') ||
      s.includes('military') ||
      s.includes('ohp') ||
      s.includes('槓鈴') ||
      (s.includes('overhead press') && !s.includes('smith') && !s.includes('machine') && !s.includes('機'))
    ) {
      return 'barbell-overhead-press';
    }
    return 'shoulder-press-machine';
  }

  // ---- 2. CHEST ----
  if (s.includes('push-up') || s.includes('push up') || s.includes('pushup') || s.includes('掌上壓') || s.includes('俯臥撐')) {
    return 'push-ups';
  }
  if (
    (s.includes('chest dip') || s.includes('parallel bar') || s.includes('雙槓臂屈伸')) &&
    !s.includes('assisted') &&
    !s.includes('machine') &&
    !s.includes('機')
  ) {
    return 'chest-dips-parallel-bars';
  }
  if (s.includes('fly') || s.includes('pec deck') || s.includes('pec fly') || s.includes('crossover') || s.includes('夾胸') || s.includes('飛鳥')) {
    if (s.includes('cable') || s.includes('crossover') || s.includes('龍門')) {
      if (s.includes('low-to-high') || s.includes('low to high') || s.includes('低至高') || s.includes('incline')) {
        return 'cable-chest-fly-low-to-high';
      }
      return 'cable-chest-fly-high-to-low';
    }
    if (s.includes('dumbbell') || s.includes('db') || s.includes('啞鈴')) {
      return 'dumbbell-chest-fly';
    }
    return 'pec-deck-chest-fly';
  }
  if (
    s.includes('chest press') ||
    s.includes('bench press') ||
    s.includes('incline press') ||
    s.includes('incline barbell') ||
    s.includes('decline press') ||
    s.includes('decline barbell') ||
    s.includes('推胸') ||
    s.includes('臥推')
  ) {
    const isSmith = s.includes('smith') || s.includes('史密夫');
    const isDb = s.includes('dumbbell') || s.includes('db') || s.includes('啞鈴');
    const isBarbell =
      s.includes('barbell') ||
      s.includes('槓鈴') ||
      (s.includes('bench press') && !s.includes('machine') && !s.includes('機') && !isDb && !isSmith && catalogItem?.load !== 'plate' && catalogItem?.load !== 'pin');
    const isIncline = s.includes('incline') || s.includes('上斜');
    const isDecline = s.includes('decline') || s.includes('下斜');
    if (isSmith) return 'incline-smith-chest-press';
    if (isBarbell) return isIncline ? 'incline-barbell-press' : 'barbell-bench-press';
    if (isDb) return isIncline ? 'incline-dumbbell-press' : 'dumbbell-bench-press';
    if (isDecline) return 'decline-chest-press-machine';
    if (isIncline) return 'incline-chest-press-machine';
    return 'seated-chest-press-machine';
  }

  // ---- 3. BACK ----
  if (s.includes('straight arm') || s.includes('straight-arm') || s.includes('直臂下壓')) {
    return 'straight-arm-cable-pulldown';
  }
  if (s.includes('pullover') || s.includes('仰臥上拉')) {
    return 'machine-pullover';
  }
  if (s.includes('back extension') || s.includes('hyperextension') || s.includes('羅馬椅') || s.includes('背伸展')) {
    return 'back-extension-machine';
  }
  if (s.includes('pull up') || s.includes('pull-up') || s.includes('pullup') || s.includes('chin up') || s.includes('chin-up') || s.includes('引體')) {
    if (s.includes('assisted') || s.includes('machine') || s.includes('輔助')) {
      return 'assisted-pull-up-machine';
    }
    if (s.includes('chin') || s.includes('supinated') || s.includes('underhand') || s.includes('反握')) {
      return 'chin-up-supinated';
    }
    return 'pull-up-wide';
  }
  if (s.includes('pulldown') || s.includes('pull down') || s.includes('下拉')) {
    if (s.includes('single') || s.includes('unilateral') || s.includes('one arm') || s.includes('單臂') || s.includes('單手')) {
      return 'single-arm-lat-pulldown';
    }
    if (s.includes('close') || s.includes('narrow') || s.includes('v-bar') || s.includes('neutral') || s.includes('窄握')) {
      return 'lat-pulldown-close';
    }
    return 'lat-pulldown-wide';
  }
  if (s.includes('t-bar') || s.includes('t bar') || s.includes('tbar')) {
    return 'tbar-row-chest-supported';
  }
  if (s.includes('row') || s.includes('划船')) {
    if (s.includes('high row') || s.includes('super high')) return 'high-row-machine';
    if (s.includes('low row') || s.includes('dy row') || s.includes('d.y. row')) return 'low-row-machine';
    if (s.includes('barbell') || s.includes('pendlay') || s.includes('槓鈴')) {
      return 'barbell-bent-over-row';
    }
    if (s.includes('dumbbell') || s.includes('db') || s.includes('啞鈴')) {
      if (s.includes('chest supported') || s.includes('chest-supported') || s.includes('incline') || s.includes('俯臥') || s.includes('雙啞鈴')) {
        return 'chest-supported-dumbbell-row';
      }
      return 'single-arm-dumbbell-row';
    }
    if (s.includes('cable') || s.includes('龍門')) {
      if (s.includes('single') || s.includes('one arm') || s.includes('unilateral') || s.includes('單臂') || s.includes('單手')) {
        return 'single-arm-cable-row';
      }
      return 'seated-cable-row';
    }
    if (s.includes('horizontal') || s.includes('wide') || s.includes('橫握')) {
      return 'seated-machine-row-horizontal';
    }
    if (s.includes('single') || s.includes('unilateral') || s.includes('one arm') || s.includes('單臂') || s.includes('單手')) {
      return 'single-arm-machine-row';
    }
    return 'seated-machine-row-vertical';
  }

  // ---- 4. ARMS (TRICEPS, BICEPS & FOREARMS) ----
  if (s.includes('glute kickback') || s.includes('後踢') || (s.includes('kickback') && (s.includes('glute') || s.includes('臀') || catalogItem?.muscle === 'glutes'))) {
    return 'glute-kickback-machine';
  }
  if (
    s.includes('reverse curl') ||
    s.includes('reverse straight-bar curl') ||
    s.includes('reverse barbell curl') ||
    s.includes('反握彎舉') ||
    s.includes('反握站姿彎舉') ||
    s.includes('肱橈肌')
  ) {
    return 'reverse-barbell-curl';
  }
  if (s.includes('wrist curl') || s.includes('wrist extension') || s.includes('腕彎舉') || s.includes('前臂')) {
    return 'seated-wrist-curl';
  }
  if (s.includes('kickback') || s.includes('後伸')) {
    return 'cable-tricep-kickback';
  }
  if (s.includes('skull') || s.includes('french press') || s.includes('碎顱')) {
    return 'dumbbell-skull-crusher';
  }
  if (s.includes('overhead') && (s.includes('tricep') || s.includes('extension') || s.includes('三頭'))) {
    if (s.includes('dumbbell') || s.includes('db') || s.includes('啞鈴')) {
      return 'dumbbell-overhead-tricep-extension';
    }
    return 'cable-overhead-tricep-extension';
  }
  if (
    (s.includes('triceps dip') || s.includes('tricep dip') || s.includes('seated dip') || s.includes('triceps press') || s.includes('坐姿三頭') || s.includes('坐姿掛片下壓')) &&
    (s.includes('machine') || s.includes('seated') || s.includes('press') || s.includes('機') || catalogItem?.load === 'plate' || catalogItem?.load === 'pin')
  ) {
    return 'seated-dip-machine';
  }
  if (s.includes('pushdown') || s.includes('tricep') || s.includes('dip') || s.includes('三頭') || s.includes('下壓')) {
    return 'tricep-rope-pushdown';
  }
  if (s.includes('curl') || s.includes('bicep') || s.includes('preacher') || s.includes('二頭') || s.includes('彎舉')) {
    if (s.includes('leg curl') || s.includes('hamstring') || s.includes('腿彎舉')) {
      // handled in legs below
    } else {
      if (s.includes('bayesian') || s.includes('behind-the-back') || s.includes('身後')) return 'bayesian-cable-curl';
      if (s.includes('hammer') || s.includes('錘式')) return 'dumbbell-hammer-curl';
      if (s.includes('cable') || s.includes('龍門')) return 'cable-bicep-curl';
      if (s.includes('machine') || s.includes('preacher') || s.includes('scott') || s.includes('牧師')) return 'bicep-curl-machine';
      if (s.includes('incline') || s.includes('上斜')) return 'incline-dumbbell-curl';
      if (s.includes('ez-bar') || s.includes('ez bar') || s.includes('barbell') || s.includes('曲桿') || s.includes('直槓')) return 'ez-bar-bicep-curl';
      return 'dumbbell-bicep-curl';
    }
  }

  // ---- 5. LEGS & GLUTES ----
  if (s.includes('bulgarian') || s.includes('split squat') || s.includes('分腿蹲')) {
    if (s.includes('smith') || s.includes('史密夫')) return 'bulgarian-split-squat-smith';
    return 'bulgarian-split-squat-db';
  }
  if (s.includes('lunge') || s.includes('弓箭步') || s.includes('弓步')) {
    return 'dumbbell-walking-lunge';
  }
  if (s.includes('hip thrust') || s.includes('glute bridge') || s.includes('glute drive') || s.includes('pull through') || s.includes('臀推')) {
    return 'smith-hip-thrust';
  }
  if (s.includes('adduct') || s.includes('內收') || s.includes('夾腿')) {
    if ((s.includes('abduct') || s.includes('外展')) && catalogItem?.muscle === 'glutes') {
      return 'hip-abductor-machine';
    }
    return 'hip-adductor-machine';
  }
  if (s.includes('abduct') || s.includes('外展')) {
    return 'hip-abductor-machine';
  }
  if (s.includes('leg extension') || s.includes('腿伸展') || s.includes('踢腿')) {
    return 'leg-extension-machine';
  }
  if (s.includes('leg curl') || s.includes('腿彎舉') || s.includes('勾腿')) {
    if (s.includes('lying') || s.includes('prone') || s.includes('俯臥')) return 'lying-leg-curl-machine';
    return 'seated-leg-curl-machine';
  }
  if (s.includes('calf') || s.includes('提踵') || s.includes('小腿')) {
    if (s.includes('seated') || s.includes('坐姿')) return 'seated-calf-raise-machine';
    return 'standing-calf-raise-machine';
  }
  if (s.includes('leg press') || s.includes('腿推') || s.includes('腳推') || s.includes('蹬腿')) {
    return 'leg-press-45';
  }
  if (s.includes('rdl') || s.includes('romanian') || s.includes('stiff') || s.includes('羅馬尼亞')) {
    return 'barbell-rdl';
  }
  if (s.includes('deadlift') || s.includes('硬舉') || s.includes('硬拉')) {
    return 'barbell-conventional-deadlift';
  }
  if (s.includes('pendulum') || s.includes('鐘擺')) {
    return 'pendulum-squat-machine';
  }
  if (s.includes('hack') || s.includes('v-squat') || s.includes('power squat') || s.includes('哈克')) {
    return 'hack-squat-machine';
  }
  if (s.includes('belt squat') || s.includes('腰帶深蹲')) {
    return 'belt-squat-machine';
  }
  if (s.includes('front squat') || s.includes('goblet') || s.includes('前深蹲') || s.includes('高腳杯')) {
    return 'barbell-front-squat';
  }
  if (s.includes('squat') || s.includes('深蹲')) {
    return 'barbell-back-squat';
  }

  // ---- 6. CORE & OBLIQUES ----
  if (s.includes('rotary torso') || s.includes('torso rotation') || s.includes('woodchop') || s.includes('pallof') || s.includes('russian twist') || s.includes('轉體') || s.includes('旋轉軀幹') || s.includes('腹斜肌')) {
    return 'rotary-torso-machine';
  }
  if (s.includes('ab wheel') || s.includes('rollout') || s.includes('健腹輪')) {
    return 'ab-wheel-rollout';
  }
  if (s.includes('plank') || s.includes('平板支撐')) {
    return 'forearm-plank';
  }
  if (s.includes('leg raise') || s.includes('knee raise') || s.includes('舉腿')) {
    return 'hanging-leg-raise';
  }
  if (s.includes('crunch') || s.includes('ab ') || s.includes('abdominal') || s.includes('捲腹') || s.includes('腹')) {
    if (s.includes('cable') || s.includes('rope') || s.includes('kneeling') || s.includes('龍門') || s.includes('跪姿')) {
      return 'kneeling-cable-crunch';
    }
    return 'abdominal-crunch-machine';
  }

  // ---- 7. CATALOG MUSCLE FALLBACK ----
  if (catalogItem?.muscle && MUSCLE_FALLBACK_SLUG[catalogItem.muscle]) {
    return MUSCLE_FALLBACK_SLUG[catalogItem.muscle];
  }

  return 'dumbbell-bench-press';
}

export function resolveExerciseDiagram(
  exerciseName: string,
  options?: {
    exerciseType?: ExerciseType;
    catalogItem?: GymCatalogItem;
    overrides?: Record<string, string>;
  }
): { diagram: ExerciseDiagramMeta; isOverridden: boolean } {
  const key = normalizeExerciseVisualKey(exerciseName);
  const overrideSlug = options?.overrides?.[key];
  if (overrideSlug && EXERCISE_DIAGRAM_MAP[overrideSlug]) {
    return { diagram: EXERCISE_DIAGRAM_MAP[overrideSlug], isOverridden: true };
  }
  const autoSlug = pickDiagramSlugByText(
    exerciseName,
    options?.exerciseType,
    options?.catalogItem
  );
  return {
    diagram: EXERCISE_DIAGRAM_MAP[autoSlug] || EXERCISE_DIAGRAMS[0],
    isOverridden: false,
  };
}

export function buildExerciseYouTubeUrl(exerciseName: string, catalogItem?: GymCatalogItem): string {
  if (catalogItem?.videoUrl) return catalogItem.videoUrl;
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(
    `${exerciseName} proper form tutorial`
  )}`;
}

export function buildExerciseGooglePhotoUrl(exerciseName: string, catalogItem?: GymCatalogItem): string {
  const query = catalogItem
    ? `${catalogItem.brand} ${
        catalogItem.code !== 'CUSTOM' && catalogItem.code !== 'AI' ? catalogItem.code : ''
      } ${catalogItem.name} gym machine`
        .replace(/\s+/g, ' ')
        .trim()
    : `${exerciseName} gym exercise`;
  return `https://www.google.com/search?tbm=isch&q=${encodeURIComponent(query)}`;
}
