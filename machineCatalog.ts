import { AtlasMuscleId, CustomGymBranch, CustomGymMachine, GymPreferences, MachineLoadType } from './types';

export interface AtlasMuscleMeta {
  id: AtlasMuscleId;
  label: string;
  en: string;
  muscleGroup: 'Chest' | 'Back' | 'Shoulders' | 'Arms' | 'Legs' | 'Core';
  side: 'front' | 'back';
  tip: string;
  frontPaths?: string;
  backPaths?: string;
}

export interface GymCatalogItem {
  id: string;
  muscle: AtlasMuscleId;
  secondaryMuscles?: AtlasMuscleId[];
  brand: string;
  series: string;
  code: string;
  /** Model / Exercise English name */
  name: string;
  /** Canonical name stored in WorkoutSession Exercise.name (preserves compatibility with existing DB history) */
  workoutName: string;
  /** Cantonese common name */
  zh: string;
  load: MachineLoadType;
  /** True if plates are loaded independently per arm/leg */
  unilateral?: boolean;
  /** Default starred in EFX24 core branches */
  efxCore?: boolean;
  videoUrl: string;
  isCustom?: boolean;
}

export interface GymBranchPreset {
  id: string;
  name: string;
  group: 'EFX24 分店' | '其他香港 Gym 房' | '全部 / 自訂';
  /** Allowed commercial machine brands for `plate` and `pin` items (`null` = all brands). Cable & Free Weight always included. */
  machineBrands: string[] | null;
  /** Default starred flag strategy */
  defaultEfxStars?: boolean;
}

export const ATLAS_MUSCLES: AtlasMuscleMeta[] = [
  {
    id: 'upper-chest',
    label: '上胸',
    en: 'Upper Chest',
    muscleGroup: 'Chest',
    side: 'front',
    tip: '鎖骨束纖維：30°–45° 上斜推舉及低至高夾胸刺激最集中。',
    frontPaths: 'M80,71 Q90,71 98,74 L98,84 L74,84 Q75,75 80,71 Z M120,71 Q110,71 102,74 L102,84 L126,84 Q125,75 120,71 Z',
  },
  {
    id: 'mid-chest',
    label: '中／下胸',
    en: 'Mid & Lower Chest',
    muscleGroup: 'Chest',
    side: 'front',
    tip: '胸骨束主體：水平推胸、雙臂聚攏軌跡 (Converging)、蝴蝶夾胸與下斜推壓。',
    frontPaths: 'M74,84 L98,84 L98,94 Q88,100 76,95 Q73,90 74,84 Z M126,84 L102,84 L102,94 Q112,100 124,95 Q127,90 126,84 Z',
  },
  {
    id: 'front-delt',
    label: '前膊',
    en: 'Front Delts',
    muscleGroup: 'Shoulders',
    side: 'front',
    tip: '肩前束：推肩機與啞鈴/槓鈴肩推，手肘微內收約 30° 保護肩關節。',
    frontPaths: 'M72,68 Q79,71 81,78 L73,88 Q68,89 67,85 Q68,75 72,68 Z M128,68 Q121,71 119,78 L127,88 Q132,89 133,85 Q132,75 128,68 Z',
  },
  {
    id: 'side-delt',
    label: '中膊',
    en: 'Side Delts',
    muscleGroup: 'Shoulders',
    side: 'front',
    tip: '決定肩寬視覺關鍵：企身或坐姿側平舉機、低位單手 Cable 側平舉。',
    frontPaths: 'M69,68 Q60,74 61,88 Q63,94 67,92 Q69,82 74,73 Z M131,68 Q140,74 139,88 Q137,94 133,92 Q131,82 126,73 Z',
  },
  {
    id: 'rear-delt',
    label: '後膊',
    en: 'Rear Delts',
    muscleGroup: 'Shoulders',
    side: 'back',
    tip: '反向飛鳥機、繩索面拉 (Face Pull) 及寬肘外展拉，固定肩胛防斜方代償。',
    backPaths: 'M66,65 Q76,65 82,73 L72,86 Q62,88 60,78 Q61,69 66,65 Z M134,65 Q124,65 118,73 L128,86 Q138,88 140,78 Q139,69 134,65 Z',
  },
  {
    id: 'traps',
    label: '斜方肌',
    en: 'Traps',
    muscleGroup: 'Shoulders',
    side: 'back',
    tip: '站姿聳肩機與啞鈴/六角槓聳肩強化上斜方，寬握胸托划船刺激中下斜方。',
    frontPaths: 'M91,59 L82,66 L73,68 L85,71 L93,71 Z M109,59 L118,66 L127,68 L115,71 L107,71 Z',
    backPaths: 'M92,52 L108,52 L117,60 L127,65 L117,71 L100,104 L83,71 L73,65 L83,60 Z',
  },
  {
    id: 'lats',
    label: '背闊肌',
    en: 'Lats',
    muscleGroup: 'Back',
    side: 'back',
    tip: '決定倒三角寬度：手肘貼近身體軌跡嘅前置下拉、單手下拉與 Pullover 機。',
    backPaths: 'M74,91 L88,97 L96,109 L86,125 L77,118 Q73,104 74,91 Z M126,91 L112,97 L104,109 L114,125 L123,118 Q127,104 126,91 Z',
  },
  {
    id: 'mid-back',
    label: '中背／菱形肌',
    en: 'Mid Back',
    muscleGroup: 'Back',
    side: 'back',
    tip: '決定背部立體厚度：胸托 T-Bar、DY Row、弧線划船機與坐姿水平拉背。',
    backPaths: 'M73,84 L84,74 L98,104 L87,104 L74,90 Z M127,84 L116,74 L102,104 L113,104 L126,90 Z',
  },
  {
    id: 'lower-back',
    label: '下背／豎脊肌',
    en: 'Lower Back',
    muscleGroup: 'Back',
    side: 'back',
    tip: '45° 羅馬椅背伸展、坐姿背伸展機與傳統硬舉建立後鏈支撐力。',
    backPaths: 'M88,108 L100,105 L112,108 L116,132 L100,141 L84,132 Z',
  },
  {
    id: 'biceps',
    label: '二頭肌',
    en: 'Biceps',
    muscleGroup: 'Arms',
    side: 'front',
    tip: '牧師凳彎舉機鎖定肩前側、身後 Cable 彎舉拉長長頭、錘式彎舉加厚肱肌。',
    frontPaths: 'M65,91 Q71,87 74,92 L69,115 Q63,118 59,113 Q60,100 65,91 Z M135,91 Q129,87 126,92 L131,115 Q137,118 141,113 Q140,100 135,91 Z',
  },
  {
    id: 'triceps',
    label: '三頭肌',
    en: 'Triceps',
    muscleGroup: 'Arms',
    side: 'back',
    tip: '佔上臂圍度 2/3：坐姿雙槓下壓機衝大重量，配搭過頭繩索臂屈伸練長頭。',
    backPaths: 'M64,86 Q70,84 73,90 L69,115 Q63,117 59,112 Q60,97 64,86 Z M136,86 Q130,84 127,90 L131,115 Q137,117 141,112 Q140,97 136,86 Z',
  },
  {
    id: 'forearms',
    label: '前臂',
    en: 'Forearms',
    muscleGroup: 'Arms',
    side: 'front',
    tip: '反握彎舉練肱橈肌、正反腕彎舉與農夫行走全面強化握力。',
    frontPaths: 'M58,115 Q64,114 69,118 L54,151 L46,148 Q51,129 58,115 Z M142,115 Q136,114 131,118 L146,151 L154,148 Q149,129 142,115 Z',
    backPaths: 'M58,116 Q64,115 69,119 L54,152 L46,149 Q52,131 58,116 Z M142,116 Q136,115 131,119 L146,152 L154,149 Q148,131 142,116 Z',
  },
  {
    id: 'abs',
    label: '腹直肌',
    en: 'Abs',
    muscleGroup: 'Core',
    side: 'front',
    tip: '負重捲腹機、跪姿繩索捲腹及懸垂舉腿，專注胸椎向骨盆捲曲。',
    frontPaths: 'M88,99 Q94,97 99,98 L99,149 Q93,144 89,134 L88,99 Z M112,99 Q106,97 101,98 L101,149 Q107,144 111,134 L112,99 Z',
  },
  {
    id: 'obliques',
    label: '腹斜肌',
    en: 'Obliques',
    muscleGroup: 'Core',
    side: 'front',
    tip: '坐姿轉體機 (Rotary Torso)、龍門架伐木轉體與側平板支撐。',
    frontPaths: 'M75,97 L87,100 L88,136 L78,133 Q77,114 75,97 Z M125,97 L113,100 L112,136 L122,133 Q123,114 125,97 Z',
  },
  {
    id: 'quads',
    label: '股四頭肌',
    en: 'Quads',
    muscleGroup: 'Legs',
    side: 'front',
    tip: '鐘擺深蹲 (Pendulum)、哈克深蹲、45° 蹬腿（腳放偏低）與坐姿腿屈伸。',
    frontPaths: 'M76,142 L89,153 L95,187 Q92,202 86,204 Q77,196 74,174 Q72,156 76,142 Z M124,142 L111,153 L105,187 Q108,202 114,204 Q123,196 126,174 Q128,156 124,142 Z',
  },
  {
    id: 'adductors',
    label: '內收肌',
    en: 'Adductors',
    muscleGroup: 'Legs',
    side: 'front',
    tip: '坐姿夾腿機 (Hip Adductor) 與寬站距深蹲提升大腿內側圍度與蹲舉穩定度。',
    frontPaths: 'M89,154 L99,161 L96,192 L91,182 Z M111,154 L101,161 L104,192 L109,182 Z',
  },
  {
    id: 'glutes',
    label: '臀大／臀中肌',
    en: 'Glutes',
    muscleGroup: 'Legs',
    side: 'back',
    tip: 'Booty/Glute Builder 臀推機練臀大肌上圍，站姿/坐姿外展機練臀中肌線條。',
    backPaths: 'M79,134 Q90,136 99,146 L99,161 Q88,167 76,161 Q73,146 79,134 Z M121,134 Q110,136 101,146 L101,161 Q112,167 124,161 Q127,146 121,134 Z',
  },
  {
    id: 'hamstrings',
    label: '膕繩肌',
    en: 'Hamstrings',
    muscleGroup: 'Legs',
    side: 'back',
    tip: '坐姿腿彎舉（髖屈曲拉長位增肌效率極高）配搭俯臥/跪姿彎舉及 RDL。',
    backPaths: 'M76,163 Q88,167 98,163 L95,204 L81,204 Q74,185 76,163 Z M124,163 Q112,167 102,163 L105,204 L119,204 Q126,185 124,163 Z',
  },
  {
    id: 'calves',
    label: '小腿',
    en: 'Calves',
    muscleGroup: 'Legs',
    side: 'back',
    tip: '直膝站姿提踵主攻腓腸肌，屈膝坐姿提踵主攻比目魚肌，底部停頓 1 秒防反彈。',
    frontPaths: 'M79,216 L93,218 Q95,234 91,254 L83,254 Q77,235 79,216 Z M121,216 L107,218 Q105,234 109,254 L117,254 Q123,235 121,216 Z',
    backPaths: 'M78,214 Q86,208 94,216 Q96,234 91,250 L82,250 Q75,234 78,214 Z M122,214 Q114,208 106,216 Q104,234 109,250 L118,250 Q125,234 122,214 Z',
  },
];

export const ATLAS_MUSCLE_MAP: Record<AtlasMuscleId, AtlasMuscleMeta> = ATLAS_MUSCLES.reduce(
  (acc, m) => {
    acc[m.id] = m;
    return acc;
  },
  {} as Record<AtlasMuscleId, AtlasMuscleMeta>
);

const EFX24_BRANDS = [
  'Hammer Strength',
  'Panatta',
  'gym80',
  'Newtech',
  'Booty Builder',
  'Glute Builder',
  'Life Fitness',
  'Freemotion',
];

export const GYM_BRANCH_PRESETS: GymBranchPreset[] = [
  { id: 'efx-lohas', name: 'EFX24 · 康城 The LOHAS', group: 'EFX24 分店', machineBrands: EFX24_BRANDS, defaultEfxStars: true },
  { id: 'efx-taiwai', name: 'EFX24 · 大圍圍方 The Wai', group: 'EFX24 分店', machineBrands: EFX24_BRANDS, defaultEfxStars: true },
  { id: 'efx-kwuntong', name: 'EFX24 · 觀塘 AIA 旗艦', group: 'EFX24 分店', machineBrands: EFX24_BRANDS, defaultEfxStars: true },
  { id: 'efx-telford', name: 'EFX24 · 九龍灣德福', group: 'EFX24 分店', machineBrands: EFX24_BRANDS, defaultEfxStars: true },
  { id: 'efx-shatin', name: 'EFX24 · 沙田新城市', group: 'EFX24 分店', machineBrands: EFX24_BRANDS, defaultEfxStars: true },
  { id: 'efx-elements', name: 'EFX24 · 圓方 ELEMENTS', group: 'EFX24 分店', machineBrands: EFX24_BRANDS, defaultEfxStars: true },
  { id: 'efx-gopark', name: 'EFX24 · 西沙 GO PARK', group: 'EFX24 分店', machineBrands: EFX24_BRANDS, defaultEfxStars: true },
  { id: 'efx-yoho', name: 'EFX24 · 元朗 YOHO', group: 'EFX24 分店', machineBrands: EFX24_BRANDS, defaultEfxStars: true },
  { id: 'efx-tuenmun', name: 'EFX24 · 屯門市廣場', group: 'EFX24 分店', machineBrands: EFX24_BRANDS, defaultEfxStars: true },
  { id: 'efx-sanpokong', name: 'EFX24 · 新蒲崗 The Burrow', group: 'EFX24 分店', machineBrands: EFX24_BRANDS, defaultEfxStars: true },
  { id: 'efx-fanling', name: 'EFX24 · 粉嶺中心', group: 'EFX24 分店', machineBrands: EFX24_BRANDS, defaultEfxStars: true },
  {
    id: 'hk-247',
    name: '24/7 Fitness（Matrix / Life Fitness / Hammer / Panatta）',
    group: '其他香港 Gym 房',
    machineBrands: ['Matrix', 'Life Fitness', 'Hammer Strength', 'Panatta', 'Booty Builder', 'Hoist'],
  },
  {
    id: 'hk-anytime',
    name: 'Anytime Fitness（Precor / Life Fitness / Hammer）',
    group: '其他香港 Gym 房',
    machineBrands: ['Precor', 'Life Fitness', 'Hammer Strength', 'Booty Builder'],
  },
  {
    id: 'hk-pure',
    name: 'PURE Fitness（Technogym / Panatta / Gymleco / Arsenal / Prime）',
    group: '其他香港 Gym 房',
    machineBrands: ['Technogym', 'Panatta', 'Gymleco', 'Arsenal Strength', 'Prime Fitness', 'Hammer Strength', 'Life Fitness', 'Booty Builder'],
  },
  {
    id: 'hk-go24',
    name: 'GO24 Fitness（Life Fitness / Hammer / Cybex）',
    group: '其他香港 Gym 房',
    machineBrands: ['Life Fitness', 'Hammer Strength', 'Cybex', 'Nautilus'],
  },
  {
    id: 'hk-lcsd',
    name: '康文署 LCSD 健身室（插銷基礎機 + 自由重量）',
    group: '其他香港 Gym 房',
    machineBrands: ['Life Fitness', 'Cybex', 'Technogym', 'Matrix'],
  },
  {
    id: 'global-all',
    name: '全部 15+ 商用品牌總庫（All Commercial Models）',
    group: '全部 / 自訂',
    machineBrands: null,
  },
];

const ytSearch = (q: string) =>
  `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`;

type CompactRow = [
  id: string,
  muscle: AtlasMuscleId,
  brand: string,
  series: string,
  code: string,
  name: string,
  zh: string,
  load: MachineLoadType,
  efxCore: boolean,
  unilateral?: boolean,
  workoutNameOverride?: string
];

const RAW_CATALOG: CompactRow[] = [
  // ==================== 1. UPPER CHEST (上胸) ====================
  ['hs-il-ip', 'upper-chest', 'Hammer Strength', 'ISO-Lateral', 'IL-IP', 'ISO-Lateral Incline Press', '獨立臂掛片上斜推胸機', 'plate', true, true, 'Hammer Strength Incline Press'],
  ['hs-il-sip', 'upper-chest', 'Hammer Strength', 'ISO-Lateral', 'IL-SIP', 'ISO-Lateral Super Incline Press', '高角度大上斜掛片推胸機', 'plate', true, true],
  ['hs-mts-ip', 'upper-chest', 'Hammer Strength', 'MTS', 'MTS-IP', 'MTS Incline Press (Dual Stack)', '雙插銷獨立臂上斜推胸機', 'pin', true, true],
  ['pn-1fw002', 'upper-chest', 'Panatta', 'FreeWeight Special', '1FW002', 'Super Incline Chest Press', '意製掛片超上斜推胸機', 'plate', true, true],
  ['pn-1fe002', 'upper-chest', 'Panatta', 'Fit Evo', '1FE002', 'Incline Chest Press (Pin)', '意製插銷上斜推胸機', 'pin', true, false],
  ['g80-4002', 'upper-chest', 'gym80', 'Pure Kraft', '4342', 'Pure Kraft Incline Chest Press', '德製掛片重裝上斜推胸機', 'plate', true, true],
  ['g80-sy-ic', 'upper-chest', 'gym80', 'Sygnum', '3017', 'Sygnum Dual Incline Bench Press', '德製插銷上斜推胸機', 'pin', false, false],
  ['nt-mt-ic', 'upper-chest', 'Newtech', 'M Torture', 'MT-IC', 'M Torture Incline Chest Press', '韓製 M Torture 掛片上斜推胸', 'plate', true, true],
  ['nt-on-ic', 'upper-chest', 'Newtech', 'ONHIM', 'ON-IC', 'ONHIM Incline Chest Press', '韓製 ONHIM 插銷上斜推胸', 'pin', true, false],
  ['tg-pg03', 'upper-chest', 'Technogym', 'Pure Strength', 'PG03', 'Pure Incline Chest Press', 'Technogym 掛片聚攏上斜推胸', 'plate', false, true],
  ['mx-pl14', 'upper-chest', 'Matrix', 'Magnum', 'MG-PL14', 'Magnum Supine / Incline Bench Press', 'Matrix 掛片上斜推胸機', 'plate', false, true],
  ['pr-dpl0541', 'upper-chest', 'Precor', 'Discovery', 'DPL0541', 'Discovery Incline Press', 'Precor 掛片上斜推胸機', 'plate', false, true],
  ['pr-sm-ip', 'upper-chest', 'Prime Fitness', 'SmartStrength', 'SS-IP', 'Prime Plate-Loaded Incline Press', 'Prime 可變阻力曲線掛片上斜推胸', 'plate', false, true],
  ['ar-rl-ip', 'upper-chest', 'Arsenal Strength', 'Reloaded', 'RL-IP', 'Reloaded ISO Incline Chest Press', 'Arsenal 鐵館重裝上斜推胸', 'plate', false, true],
  ['lf-sm-ip', 'upper-chest', 'Life Fitness', 'Smith', 'SM-IP', 'Smith Machine Incline Bench Press', '史密夫架 30° 上斜推胸', 'plate', true, false],
  ['cb-low-fly', 'upper-chest', 'Cable', 'Dual Pulley', 'CBL-LHF', 'Cable Chest Fly (Low-to-High)', '低位龍門架由下而上夾胸', 'cable', true, false, 'Cable Chest Fly (Low-to-High)'],
  ['cb-inc-fly', 'upper-chest', 'Cable', 'Bench + Dual Pulley', 'CBL-IBF', 'Cable Incline Bench Fly', '龍門架上斜凳飛鳥夾胸', 'cable', true, false, 'Cable Incline Bench Fly'],
  ['fw-inc-db', 'upper-chest', 'Free Weight', 'Dumbbell', 'FW-IDBP', 'Incline Dumbbell Press', '30° 上斜啞鈴臥推', 'free', true, false, 'Incline Dumbbell Press'],
  ['fw-inc-bb', 'upper-chest', 'Free Weight', 'Barbell', 'FW-IBBP', 'Incline Barbell Press', '上斜槓鈴臥推', 'free', true, false, 'Incline Barbell Press'],
  ['fw-inc-fly', 'upper-chest', 'Free Weight', 'Dumbbell', 'FW-IDBF', 'Incline Dumbbell Fly', '上斜啞鈴飛鳥', 'free', true, false, 'Incline Dumbbell Fly'],

  // ==================== 2. MID & LOWER CHEST (中／下胸) ====================
  ['hs-il-bp', 'mid-chest', 'Hammer Strength', 'ISO-Lateral', 'IL-BP', 'ISO-Lateral Horizontal Bench Press', '臥式獨立臂平板推胸機', 'plate', true, true, 'Hammer Strength Flat Press'],
  ['hs-il-cp', 'mid-chest', 'Hammer Strength', 'ISO-Lateral', 'IL-CP', 'ISO-Lateral Chest Press (Seated)', '坐姿獨立臂水平推胸機', 'plate', true, true],
  ['hs-il-wc', 'mid-chest', 'Hammer Strength', 'ISO-Lateral', 'IL-WC', 'ISO-Lateral Wide Chest', '寬距聚攏坐姿掛片推胸機', 'plate', true, true],
  ['hs-il-dp', 'mid-chest', 'Hammer Strength', 'ISO-Lateral', 'IL-DP', 'ISO-Lateral Decline Press', '獨立臂掛片下斜推胸機', 'plate', true, true],
  ['hs-mts-cp', 'mid-chest', 'Hammer Strength', 'MTS', 'MTS-CP', 'MTS Iso-Lateral Chest Press', '雙插銷獨立臂坐姿推胸機', 'pin', true, true],
  ['hs-sel-pf', 'mid-chest', 'Hammer Strength', 'Select', 'HS-FLY', 'Select Pectoral Fly / Rear Delt', 'Hammer 插銷蝴蝶夾胸機', 'pin', true, false, 'Pec Deck Machine'],
  ['pn-1fw001', 'mid-chest', 'Panatta', 'FreeWeight Special', '1FW001', 'Super Horizontal Bench Press', 'Panatta 臥式掛片平板推胸', 'plate', true, true],
  ['pn-1fw003', 'mid-chest', 'Panatta', 'FreeWeight Special', '1FW041', 'Super Declined Chest Press', 'Panatta 掛片下斜推胸機', 'plate', true, true],
  ['pn-1fw004', 'mid-chest', 'Panatta', 'FreeWeight Special', '1FW004', 'Super Vertical Chest Press', 'Panatta 坐姿聚攏掛片推胸', 'plate', true, true],
  ['pn-1fw007', 'mid-chest', 'Panatta', 'FreeWeight Special', '1FW007', 'Super Peck Deck (Plate-Loaded)', 'Panatta 皇牌掛片蝴蝶夾胸神機', 'plate', true, true],
  ['pn-1mo001', 'mid-chest', 'Panatta', 'Monolith', '1MO001', 'Monolith Convergent Chest Press', 'Panatta 插銷聚攏推胸機', 'pin', true, false],
  ['g80-4341', 'mid-chest', 'gym80', 'Pure Kraft', '4341', 'Pure Kraft Chest Press', 'gym80 德製掛片坐姿推胸', 'plate', true, true],
  ['g80-3029', 'mid-chest', 'gym80', 'Sygnum', '3029', 'Sygnum Butterfly / Pec Deck', 'gym80 插銷蝴蝶夾胸機', 'pin', true, false],
  ['nt-mt-cp', 'mid-chest', 'Newtech', 'M Torture', 'MT-CP', 'M Torture Chest Press', 'Newtech 掛片水平推胸機', 'plate', true, true],
  ['nt-mt-wc', 'mid-chest', 'Newtech', 'M Torture', 'MT-WC', 'M Torture Wide Chest / Decline', 'Newtech 掛片寬距下胸推舉', 'plate', true, true],
  ['nt-on-pf', 'mid-chest', 'Newtech', 'ONHIM', 'ON-PF', 'ONHIM Pec Fly / Rear Delt', 'Newtech 插銷蝴蝶夾胸機', 'pin', true, false],
  ['nt-on-cp', 'mid-chest', 'Newtech', 'ONHIM', 'ON-CP', 'ONHIM Seated Chest Press', 'Newtech 插銷坐姿推胸機', 'pin', true, false, 'Chest Press Machine (Seated)'],
  ['lf-ins-cp', 'mid-chest', 'Life Fitness', 'Insignia', 'SS-CP', 'Insignia Converging Chest Press', 'Life Fitness 插銷聚攏推胸機', 'pin', true, false, 'Converging Chest Press Machine'],
  ['lf-sig-fly', 'mid-chest', 'Life Fitness', 'Signature', 'FZPEC', 'Signature Pec Fly / Rear Delt', 'Life Fitness 插銷蝴蝶機', 'pin', true, false, 'Seated Machine Chest Fly'],
  ['fm-gen-cp', 'mid-chest', 'Freemotion', 'Genesis', 'G624', 'Genesis Dual Cable Chest Press', 'Freemotion 雙滑輪自由軌跡推胸', 'cable', true, false],
  ['tg-pg01', 'mid-chest', 'Technogym', 'Pure Strength', 'PG01', 'Pure Chest Press', 'Technogym 掛片水平推胸機', 'plate', false, true],
  ['tg-mnbc', 'mid-chest', 'Technogym', 'Selection 900', 'MNBC', 'Selection 900 Chest Press', 'Technogym 插銷坐姿推胸機', 'pin', false, false],
  ['tg-mnbd', 'mid-chest', 'Technogym', 'Selection 900', 'MNBD', 'Selection 900 Pectoral', 'Technogym 插銷蝴蝶夾胸機', 'pin', false, false],
  ['mx-g7s13', 'mid-chest', 'Matrix', 'Ultra', 'G7-S13', 'Ultra Converging Chest Press', 'Matrix 插銷聚攏推胸機', 'pin', false, false],
  ['mx-g7s22', 'mid-chest', 'Matrix', 'Ultra', 'G7-S22', 'Ultra Pectoral Fly / Rear Delt', 'Matrix 插銷蝴蝶夾胸機', 'pin', false, false],
  ['pr-rsl0414', 'mid-chest', 'Precor', 'Resolute', 'RSL0414', 'Resolute Converging Chest Press', 'Precor 插銷推胸機', 'pin', false, false],
  ['cy-enx-cp', 'mid-chest', 'Cybex', 'Eagle NX', '20010', 'Eagle NX Chest Press', 'Cybex 插銷推胸機', 'pin', false, false],
  ['ho-roc-cp', 'mid-chest', 'Hoist', 'ROC-IT', 'RS-1301', 'ROC-IT Dynamic Chest Press', 'Hoist 動態搖擺坐姿推胸機', 'pin', false, false],
  ['gl-pec', 'mid-chest', 'Gymleco', '300 Series', '321', 'Gymleco Seated Chest Fly', '瑞典 Gymleco 緊湊蝴蝶夾胸機', 'pin', false, false],
  ['cb-mid-fly', 'mid-chest', 'Cable', 'Dual Pulley', 'CBL-MF', 'Cable Chest Fly (Middle)', '龍門架中胸水平夾胸', 'cable', true, false, 'Cable Chest Fly (Middle)'],
  ['cb-hi-fly', 'mid-chest', 'Cable', 'Dual Pulley', 'CBL-HLF', 'Cable Chest Fly (High-to-Low)', '高位龍門架下胸夾胸', 'cable', true, false, 'Cable Chest Fly (High-to-Low)'],
  ['fw-bb-bp', 'mid-chest', 'Free Weight', 'Barbell', 'FW-BBP', 'Barbell Bench Press', '平板槓鈴臥推', 'free', true, false, 'Barbell Bench Press'],
  ['fw-db-bp', 'mid-chest', 'Free Weight', 'Dumbbell', 'FW-DBP', 'Dumbbell Bench Press', '平板啞鈴臥推', 'free', true, false, 'Dumbbell Bench Press'],
  ['fw-dec-bp', 'mid-chest', 'Free Weight', 'Barbell', 'FW-DCBP', 'Decline Barbell Press', '下斜槓鈴臥推', 'free', true, false, 'Decline Barbell Press'],
  ['fw-db-fly', 'mid-chest', 'Free Weight', 'Dumbbell', 'FW-DBF', 'Flat Dumbbell Fly', '平板啞鈴飛鳥', 'free', true, false, 'Flat Dumbbell Fly'],
  ['bw-chest-dip', 'mid-chest', 'Bodyweight', 'Parallel Bars', 'BW-DIP', 'Chest Dips (Forward Lean)', '前傾雙槓臂屈伸（下胸）', 'bodyweight', true, false],
  ['bw-pushup', 'mid-chest', 'Bodyweight', 'Floor', 'BW-PU', 'Push-Ups', '標準掌上壓', 'bodyweight', true, false],

  // ==================== 3. FRONT DELT (前膊) ====================
  ['hs-il-sp', 'front-delt', 'Hammer Strength', 'ISO-Lateral', 'IL-SP', 'ISO-Lateral Shoulder Press', '獨立臂坐姿掛片推肩機', 'plate', true, true, 'Hammer Strength Shoulder Press'],
  ['hs-mts-sp', 'front-delt', 'Hammer Strength', 'MTS', 'MTS-SP', 'MTS Iso-Lateral Shoulder Press', '雙插銷獨立臂坐姿推肩機', 'pin', true, true],
  ['pn-1fw011', 'front-delt', 'Panatta', 'FreeWeight Special', '1FW011', 'Super Shoulder Press', 'Panatta 掛片多握距推肩機', 'plate', true, true],
  ['pn-1mo005', 'front-delt', 'Panatta', 'Monolith', '1MO005', 'Monolith Deltoid Press', 'Panatta 插銷聚攏推肩機', 'pin', true, false],
  ['g80-4345', 'front-delt', 'gym80', 'Pure Kraft', '4345', 'Pure Kraft Shoulder Press', 'gym80 德製掛片坐姿推肩機', 'plate', true, true],
  ['nt-mt-sp', 'front-delt', 'Newtech', 'M Torture', 'MT-SP', 'M Torture Shoulder Press', 'Newtech 掛片坐姿推肩機', 'plate', true, true],
  ['nt-on-sp', 'front-delt', 'Newtech', 'ONHIM', 'ON-SP', 'ONHIM Shoulder Press', 'Newtech 插銷坐姿推肩機', 'pin', true, false, 'Shoulder Press Machine'],
  ['lf-ins-sp', 'front-delt', 'Life Fitness', 'Insignia', 'SS-SP', 'Insignia Shoulder Press', 'Life Fitness 插銷對握/正握推肩機', 'pin', true, false],
  ['tg-pg04', 'front-delt', 'Technogym', 'Pure Strength', 'PG04', 'Pure Shoulder Press', 'Technogym 掛片推肩機', 'plate', false, true],
  ['mx-g7s23', 'front-delt', 'Matrix', 'Ultra', 'G7-S23', 'Ultra Converging Shoulder Press', 'Matrix 插銷聚攏推肩機', 'pin', false, false],
  ['pr-dpl0550', 'front-delt', 'Precor', 'Discovery', 'DPL0550', 'Discovery Shoulder Press', 'Precor 掛片推肩機', 'plate', false, true],
  ['ar-rl-sp', 'front-delt', 'Arsenal Strength', 'Reloaded', 'RL-SP', 'Reloaded Linear Shoulder Press', 'Arsenal 鐵館線性推肩機', 'plate', false, true],
  ['lf-sm-ohp', 'front-delt', 'Life Fitness', 'Smith', 'SM-OHP', 'Smith Machine Overhead Press', '史密夫架坐姿推肩', 'plate', true, false, 'Smith Machine Overhead Press'],
  ['cb-fr-raise', 'front-delt', 'Cable', 'Low Pulley', 'CBL-FR', 'Cable Front Raise', '低位龍門架前平舉', 'cable', true, false, 'Cable Front Raise'],
  ['fw-bb-ohp', 'front-delt', 'Free Weight', 'Barbell', 'FW-OHP', 'Overhead Press (Barbell)', '站姿槓鈴肩上推舉 (OHP)', 'free', true, false, 'Overhead Press (Barbell)'],
  ['fw-db-sp', 'front-delt', 'Free Weight', 'Dumbbell', 'FW-DBSP', 'Dumbbell Shoulder Press', '坐姿啞鈴推肩', 'free', true, false, 'Dumbbell Shoulder Press'],
  ['fw-arnold', 'front-delt', 'Free Weight', 'Dumbbell', 'FW-ARN', 'Arnold Press (Dumbbell)', '阿諾旋轉啞鈴推肩', 'free', true, false],

  // ==================== 4. SIDE DELT (中膊) ====================
  ['pn-1hp565', 'side-delt', 'Panatta', 'FreeWeight Special', '1HP565', 'Standing Multi Flight', 'Panatta 皇牌企身掛片側平舉神機', 'plate', true, true],
  ['pn-1mo043', 'side-delt', 'Panatta', 'Monolith', '1MO043', 'Monolith Deltoid Lateral Raise', 'Panatta 坐姿插銷側平舉機', 'pin', true, false],
  ['g80-3037', 'side-delt', 'gym80', 'Sygnum', '3037', 'Sygnum Lateral Raise Machine', 'gym80 肘推式坐姿側平舉機', 'pin', true, false],
  ['nt-on-lr', 'side-delt', 'Newtech', 'ONHIM', 'ON-LR', 'ONHIM Standing / Seated Lateral Raise', 'Newtech 插銷側平舉機', 'pin', true, false],
  ['hs-sel-lr', 'side-delt', 'Hammer Strength', 'Select', 'HS-LR', 'Select Lateral Raise Machine', 'Hammer 坐姿肘推側平舉機', 'pin', true, false, 'Lateral Raise Machine'],
  ['lf-ins-lr', 'side-delt', 'Life Fitness', 'Insignia', 'SS-LR', 'Insignia Lateral Raise', 'Life Fitness 插銷坐姿側平舉', 'pin', true, false],
  ['tg-mnbh', 'side-delt', 'Technogym', 'Selection 900', 'MNBH', 'Selection 900 Delts Machine', 'Technogym 插銷中膊側平舉機', 'pin', false, false],
  ['mx-g7s21', 'side-delt', 'Matrix', 'Ultra', 'G7-S21', 'Ultra Lateral Raise', 'Matrix 插銷側平舉機', 'pin', false, false],
  ['gl-325', 'side-delt', 'Gymleco', '300 Series', '325', 'Gymleco Standing Side Lateral', 'Gymleco 經典企身插銷側平舉神機', 'pin', false, false],
  ['ar-st-lr', 'side-delt', 'Arsenal Strength', 'Reloaded', 'RL-SLR', 'Reloaded Standing Lateral Raise', 'Arsenal 企身掛片側平舉機', 'plate', false, true],
  ['cb-lat-r', 'side-delt', 'Cable', 'Low Pulley', 'CBL-LR', 'Cable Lateral Raise', '龍門架單手側平舉（腕帶/D把）', 'cable', true, false, 'Cable Lateral Raise'],
  ['cb-y-raise', 'side-delt', 'Cable', 'Dual Pulley', 'CBL-YR', 'Cable Y-Raise', '雙滑輪交叉 Y 字平舉', 'cable', true, false, 'Cable Y-Raise'],
  ['fw-db-lr', 'side-delt', 'Free Weight', 'Dumbbell', 'FW-DBLR', 'Dumbbell Lateral Raise', '站姿/坐姿啞鈴側平舉', 'free', true, false, 'Dumbbell Lateral Raise'],
  ['fw-lean-lr', 'side-delt', 'Free Weight', 'Dumbbell', 'FW-LLR', 'Egyptian Leaning Dumbbell Lateral Raise', '單手扶架斜身啞鈴側平舉', 'free', true, false],

  // ==================== 5. REAR DELT (後膊) ====================
  ['hs-sel-rd', 'rear-delt', 'Hammer Strength', 'Select', 'HS-RDF', 'Select Rear Delt Fly', 'Hammer 插銷反向飛鳥後膊機', 'pin', true, false, 'Rear Delt Fly Machine'],
  ['pn-1fe042', 'rear-delt', 'Panatta', 'Fit Evo', '1FE042', 'Fit Evo Rear Deltoid Machine', 'Panatta 專項後膊反向飛鳥機', 'pin', true, false],
  ['g80-3030', 'rear-delt', 'gym80', 'Sygnum', '3030', 'Sygnum Rear Delt / Reverse Butterfly', 'gym80 插銷反向蝴蝶後膊機', 'pin', true, false],
  ['nt-on-rd', 'rear-delt', 'Newtech', 'ONHIM', 'ON-RD', 'ONHIM Rear Delt Reverse Fly', 'Newtech 插銷後膊反向飛鳥', 'pin', true, false],
  ['tg-mnbd-r', 'rear-delt', 'Technogym', 'Selection 900', 'MNBD-R', 'Selection Rear Delt Reverse Fly', 'Technogym 插銷反向飛鳥', 'pin', false, false],
  ['mx-g7s22-r', 'rear-delt', 'Matrix', 'Ultra', 'G7-S22R', 'Ultra Rear Delt Fly', 'Matrix 插銷後膊反飛鳥', 'pin', false, false],
  ['cb-facepull', 'rear-delt', 'Cable', 'High Pulley', 'CBL-FP', 'Cable Face Pull', '高位繩索面拉（後膊+肩外旋）', 'cable', true, false, 'Cable Face Pull'],
  ['cb-rd-fly', 'rear-delt', 'Cable', 'Dual Pulley', 'CBL-RDF', 'Cable Rear Delt Fly', '龍門架交叉無把手後膊反飛鳥', 'cable', true, false, 'Cable Rear Delt Fly'],
  ['fw-db-rd', 'rear-delt', 'Free Weight', 'Dumbbell', 'FW-DBRD', 'Chest-Supported Dumbbell Rear Delt Fly', '上斜凳俯臥啞鈴反向飛鳥', 'free', true, false],

  // ==================== 6. TRAPS (斜方肌) ====================
  ['hs-gb-shrug', 'traps', 'Hammer Strength', 'Ground Base', 'GB-SD', 'Ground Base Squat / Shrug', 'Hammer 站姿掛片聳肩機', 'plate', true, true, 'Machine Shrugs'],
  ['pn-shrug', 'traps', 'Panatta', 'FreeWeight Special', '1FW035', 'Super Shrug Machine', 'Panatta 掛片站姿聳肩機', 'plate', true, true],
  ['nt-mt-shrug', 'traps', 'Newtech', 'M Torture', 'MT-SH', 'M Torture Standing Shrug', 'Newtech 掛片站姿聳肩機', 'plate', true, true],
  ['cb-shrug', 'traps', 'Cable', 'Low Pulley', 'CBL-SH', 'Cable Straight-Bar Shrug', '龍門架直桿斜拉聳肩', 'cable', true, false],
  ['fw-db-shrug', 'traps', 'Free Weight', 'Dumbbell', 'FW-DBSH', 'Dumbbell Shrugs', '站姿啞鈴聳肩（頂峰停頓）', 'free', true, false],
  ['fw-bb-shrug', 'traps', 'Free Weight', 'Barbell / Trap Bar', 'FW-BBSH', 'Barbell / Trap-Bar Shrugs', '槓鈴 / 六角槓重負重聳肩', 'free', true, false],

  // ==================== 7. LATS (背闊肌) ====================
  ['hs-il-pd', 'lats', 'Hammer Strength', 'ISO-Lateral', 'IL-PD', 'ISO-Lateral Front Lat Pulldown', '獨立臂掛片前置背闊下拉機', 'plate', true, true, 'Hammer Strength Front Pulldown'],
  ['hs-il-hr', 'lats', 'Hammer Strength', 'ISO-Lateral', 'IL-HR', 'ISO-Lateral High Row', '獨立臂掛片高位斜下拉划船', 'plate', true, true],
  ['hs-mts-fp', 'lats', 'Hammer Strength', 'MTS', 'MTS-FP', 'MTS Iso-Lateral Front Pulldown', '雙插銷獨立臂背闊下拉機', 'pin', true, true],
  ['hs-mts-hr', 'lats', 'Hammer Strength', 'MTS', 'MTS-HR', 'MTS Iso-Lateral High Row', '雙插銷獨立臂高位下拉', 'pin', true, true],
  ['hs-pullover', 'lats', 'Hammer Strength', 'MTS / Plate', 'PL-PO', 'Plate-Loaded / MTS Pullover', 'Hammer 經典背闊孤立直臂下壓神機', 'plate', true, false, 'Machine Pullover'],
  ['pn-1fw016', 'lats', 'Panatta', 'FreeWeight Special', '1FW016', 'Super Lat Machine Convergent', 'Panatta 掛片聚攏弧線下拉神機', 'plate', true, true],
  ['pn-1fw017', 'lats', 'Panatta', 'FreeWeight Special', '1FW003', 'Super High Row', 'Panatta 掛片高位斜拉背機', 'plate', true, true],
  ['pn-1fw021', 'lats', 'Panatta', 'FreeWeight Special', '1FW021', 'Super Pullover Machine', 'Panatta 掛片背闊孤立 Pullover', 'plate', true, false],
  ['g80-4347', 'lats', 'gym80', 'Pure Kraft', '4347', 'Pure Kraft Lat Pulldown', 'gym80 德製掛片背闊下拉機', 'plate', true, true],
  ['g80-po', 'lats', 'gym80', 'Sygnum', '3024', 'Sygnum Pullover Machine', 'gym80 插銷背闊孤立下壓機', 'pin', true, false],
  ['nt-mt-pd', 'lats', 'Newtech', 'M Torture', 'MT-PD', 'M Torture Front Lat Pulldown', 'Newtech 掛片前置背闊下拉', 'plate', true, true],
  ['nt-mt-hr', 'lats', 'Newtech', 'M Torture', 'MT-HR', 'M Torture High Row', 'Newtech 掛片高位斜拉背機', 'plate', true, true],
  ['nt-on-pd', 'lats', 'Newtech', 'ONHIM', 'ON-PD', 'ONHIM Lat Pulldown (MAG Grip)', 'Newtech 插銷高位下拉架', 'pin', true, false, 'Lat Pulldown (Wide Grip)'],
  ['lf-ins-pd', 'lats', 'Life Fitness', 'Insignia', 'SS-PD', 'Insignia Lat Pulldown', 'Life Fitness 插銷高位下拉機', 'pin', true, false],
  ['lf-ass-pu', 'lats', 'Life Fitness', 'Signature', 'FZCHIN', 'Assisted Chin / Dip Machine', '輔助引體上升插銷機', 'pin', true, false, 'Pull Up Machine (Assisted)'],
  ['tg-pg06', 'lats', 'Technogym', 'Pure Strength', 'PG06', 'Pure Pulldown', 'Technogym 掛片背闊下拉機', 'plate', false, true],
  ['mx-pl33', 'lats', 'Matrix', 'Magnum', 'MG-PL33', 'Magnum Lat Pulldown', 'Matrix 掛片背闊下拉機', 'plate', false, true],
  ['pr-dpl0582', 'lats', 'Precor', 'Discovery', 'DPL0582', 'Discovery Angled Lat Pulldown', 'Precor 掛片下拉機', 'plate', false, true],
  ['na-po', 'lats', 'Nautilus', 'Inspiration', 'IPPO3', 'Nautilus Pullover Machine', 'Nautilus 始祖級背闊孤立 Pullover', 'pin', false, false],
  ['ho-roc-pd', 'lats', 'Hoist', 'ROC-IT', 'RS-1201', 'ROC-IT Lat Pulldown', 'Hoist 動態搖擺高位下拉機', 'pin', false, false],
  ['cb-close-pd', 'lats', 'Cable', 'Lat Station', 'CBL-CGPD', 'Lat Pulldown (Close Grip)', '窄握對握 V 把/MAG 把下拉（下背闊）', 'cable', true, false, 'Lat Pulldown (Close Grip)'],
  ['cb-str-pd', 'lats', 'Cable', 'High Pulley', 'CBL-SAPD', 'Straight Arm Cable Pulldown', '龍門架直臂下壓（背闊孤立）', 'cable', true, false, 'Straight Arm Cable Pulldown'],
  ['cb-sa-pd', 'lats', 'Cable', 'High Pulley', 'CBL-1APD', 'Single-Arm Kneeling Cable Pulldown', '單手跪姿龍門架背闊下拉', 'cable', true, false],
  ['bw-pullup', 'lats', 'Bodyweight', 'Pull-Up Bar', 'BW-PU', 'Pull-Ups / Weighted Pull-Ups', '正握引體上升（徒手/負重）', 'bodyweight', true, false],
  ['bw-chinup', 'lats', 'Bodyweight', 'Pull-Up Bar', 'BW-CU', 'Chin-Ups (Supinated Grip)', '反握引體上升', 'bodyweight', true, false],

  // ==================== 8. MID BACK / RHOMBOIDS (中背／菱形肌) ====================
  ['hs-il-dy', 'mid-back', 'Hammer Strength', 'ISO-Lateral', 'IL-DY', 'ISO-Lateral D.Y. Row', '多里安耶茨反握掛片划船機', 'plate', true, true],
  ['hs-il-lr', 'mid-back', 'Hammer Strength', 'ISO-Lateral', 'IL-LR', 'ISO-Lateral Low Row', '獨立臂低位掛片坐姿划船', 'plate', true, true, 'Hammer Strength Low Row'],
  ['hs-il-row', 'mid-back', 'Hammer Strength', 'ISO-Lateral', 'IL-ROW', 'ISO-Lateral Rowing (Horizontal)', '獨立臂水平胸托掛片划船機', 'plate', true, true],
  ['hs-mts-row', 'mid-back', 'Hammer Strength', 'MTS', 'MTS-ROW', 'MTS Iso-Lateral Row', '雙插銷獨立臂胸托划船機', 'pin', true, true],
  ['pn-1fw018', 'mid-back', 'Panatta', 'FreeWeight Special', '1FW018', 'Super Rowing Circular', 'Panatta 弧形軌道掛片超級划船', 'plate', true, true, 'Super Rowing Machine (Circular)'],
  ['pn-1fw019', 'mid-back', 'Panatta', 'FreeWeight Special', '1FW019', 'Super Low Row', 'Panatta 掛片低位拉背機', 'plate', true, true],
  ['pn-1fw020', 'mid-back', 'Panatta', 'FreeWeight Special', '1FW020', 'Super Dorian Row / T-Bar', 'Panatta 胸托掛片 T-Bar 划船', 'plate', true, false],
  ['g80-tbar', 'mid-back', 'gym80', 'Pure Kraft', '4349', 'Pure Kraft Chest-Supported T-Bar Row', 'gym80 德製胸托掛片 T-Bar 划船', 'plate', true, false],
  ['g80-row', 'mid-back', 'gym80', 'Pure Kraft', '4348', 'Pure Kraft Low / Mid Row', 'gym80 德製掛片坐姿划船機', 'plate', true, true],
  ['nt-mt-lr', 'mid-back', 'Newtech', 'M Torture', 'MT-LR', 'M Torture Low Row', 'Newtech 掛片低位划船機', 'plate', true, true],
  ['nt-mt-tb', 'mid-back', 'Newtech', 'M Torture', 'MT-TB', 'M Torture Chest-Supported T-Bar Row', 'Newtech 掛片胸托 T-Bar 划船', 'plate', true, false],
  ['nt-on-sr', 'mid-back', 'Newtech', 'ONHIM', 'ON-SR', 'ONHIM Seated Row / Long Pull', 'Newtech 插銷坐姿水平拉背', 'pin', true, false],
  ['lf-ins-rw', 'mid-back', 'Life Fitness', 'Insignia', 'SS-RW', 'Insignia Seated Row', 'Life Fitness 插銷胸托坐姿划船', 'pin', true, false, 'Seated Machine Row (Vertical Grip)'],
  ['tg-pg05', 'mid-back', 'Technogym', 'Pure Strength', 'PG05', 'Pure Low Row', 'Technogym 掛片低位划船機', 'plate', false, true],
  ['tg-pg02', 'mid-back', 'Technogym', 'Pure Strength', 'PG02', 'Pure Row (Chest Supported)', 'Technogym 掛片胸托水平划船', 'plate', false, true],
  ['mx-pl34', 'mid-back', 'Matrix', 'Magnum', 'MG-PL34', 'Magnum Seated Row', 'Matrix 掛片胸托划船機', 'plate', false, true],
  ['pr-sm-row', 'mid-back', 'Prime Fitness', 'SmartStrength', 'SS-ROW', 'Prime Extreme Row', 'Prime 可調力矩胸托划船神機', 'plate', false, true],
  ['ar-tbar', 'mid-back', 'Arsenal Strength', 'Reloaded', 'RL-TBR', 'Reloaded Chest-Supported T-Bar Row', 'Arsenal 鐵館胸托 T-Bar 划船', 'plate', false, false],
  ['gl-row', 'mid-back', 'Gymleco', '300 Series', '342', 'Gymleco Seated Row', 'Gymleco 插銷胸托划船機', 'pin', false, false],
  ['cb-seat-row', 'mid-back', 'Cable', 'Low Row Station', 'CBL-SR', 'Seated Cable Row', '坐姿滑輪水平划船（窄握/寬握 MAG）', 'cable', true, false, 'Seated Cable Row'],
  ['cb-sa-row', 'mid-back', 'Cable', 'Low Pulley', 'CBL-1AR', 'Single Arm Seated Cable Row', '單手坐姿滑輪划船', 'cable', true, false, 'Single Arm Seated Cable Row'],
  ['fw-bb-row', 'mid-back', 'Free Weight', 'Barbell', 'FW-BBR', 'Barbell Bent Over Row', '俯身槓鈴划船', 'free', true, false, 'Barbell Bent Over Row'],
  ['fw-pendlay', 'mid-back', 'Free Weight', 'Barbell', 'FW-PR', 'Pendlay Row (Barbell)', '爆發力落地槓鈴划船', 'free', true, false],
  ['fw-tbar', 'mid-back', 'Free Weight', 'Landmine', 'FW-TBR', 'T-Bar Row (Plate Loaded)', '地雷管 T-Bar 划船', 'free', true, false, 'T-Bar Row (Plate Loaded)'],
  ['fw-cs-dbrow', 'mid-back', 'Free Weight', 'Dumbbell', 'FW-CSDB', 'Chest Supported Dumbbell Row', '上斜凳俯臥雙啞鈴划船', 'free', true, false, 'Chest Supported Dumbbell Row'],
  ['fw-1a-dbrow', 'mid-back', 'Free Weight', 'Dumbbell', 'FW-1ADB', 'Single-Arm Dumbbell Row', '單手扶凳啞鈴划船', 'free', true, false],

  // ==================== 9. LOWER BACK (下背／豎脊肌) ====================
  ['gb-45-be', 'lower-back', 'Glute Builder', 'Bench', 'GB-45BE', 'Glute Builder 45° Back Extension', '45° 羅馬椅背伸展（下背/後鏈）', 'free', true, false],
  ['bb-be', 'lower-back', 'Booty Builder', 'Plate-Loaded', 'BB-BE', 'Booty Builder Back Extension Machine', 'Booty Builder 掛片背伸展機', 'plate', true, false],
  ['hs-sel-be', 'lower-back', 'Hammer Strength', 'Select', 'HS-BE', 'Select Back Extension Machine', 'Hammer 坐姿插銷背伸展機', 'pin', true, false, 'Back Extension Machine'],
  ['tg-mnbe', 'lower-back', 'Technogym', 'Selection 900', 'MNBE', 'Selection Lower Back', 'Technogym 插銷下背伸展機', 'pin', false, false],
  ['fw-deadlift', 'lower-back', 'Free Weight', 'Barbell', 'FW-DL', 'Deadlift (Conventional)', '傳統槓鈴硬舉', 'free', true, false, 'Deadlift (Conventional)'],
  ['fw-goodmorn', 'lower-back', 'Free Weight', 'Barbell', 'FW-GM', 'Barbell Good Morning', '槓鈴早安式屈體', 'free', true, false],

  // ==================== 10. BICEPS (二頭肌) ====================
  ['hs-il-bc', 'biceps', 'Hammer Strength', 'Plate-Loaded', 'PL-BC', 'Seated Bicep Curl (Plate-Loaded)', 'Hammer 掛片牧師凳二頭彎舉機', 'plate', true, false, 'Hammer Strength Bicep Curl'],
  ['hs-mts-bc', 'biceps', 'Hammer Strength', 'MTS', 'MTS-BC', 'MTS Iso-Lateral Biceps Curl', '雙插銷獨立臂二頭彎舉機', 'pin', true, true],
  ['pn-1fw031', 'biceps', 'Panatta', 'FreeWeight Special', '1FW031', 'Super Biceps Curl Machine', 'Panatta 掛片牧師凳二頭機', 'plate', true, true],
  ['pn-1mo011', 'biceps', 'Panatta', 'Monolith', '1MO011', 'Monolith Arm Curl', 'Panatta 插銷二頭彎舉機', 'pin', true, false],
  ['g80-3011', 'biceps', 'gym80', 'Sygnum', '3011', 'Sygnum Scott Biceps Curl', 'gym80 插銷牧師凳二頭彎舉機', 'pin', true, false, 'Preacher Curl Machine'],
  ['nt-on-bc', 'biceps', 'Newtech', 'ONHIM', 'ON-BC', 'ONHIM Arm Curl Machine', 'Newtech 插銷坐姿二頭彎舉機', 'pin', true, false, 'Bicep Curl Machine'],
  ['lf-ins-bc', 'biceps', 'Life Fitness', 'Insignia', 'SS-BC', 'Insignia Biceps Curl', 'Life Fitness 插銷二頭彎舉機', 'pin', true, false],
  ['tg-mnba', 'biceps', 'Technogym', 'Selection 900', 'MNBA', 'Selection Arm Curl', 'Technogym 插銷二頭彎舉機', 'pin', false, false],
  ['mx-g7s40', 'biceps', 'Matrix', 'Ultra', 'G7-S40', 'Ultra Independent Biceps Curl', 'Matrix 插銷獨立臂二頭機', 'pin', false, false],
  ['cb-bic-curl', 'biceps', 'Cable', 'Low Pulley', 'CBL-BC', 'Cable Bicep Curl', '低位龍門架直桿/曲桿二頭彎舉', 'cable', true, false, 'Cable Bicep Curl'],
  ['cb-bayesian', 'biceps', 'Cable', 'Low Pulley', 'CBL-BAY', 'Bayesian Behind-the-Back Cable Curl', '身後拉長位單手龍門架二頭彎舉', 'cable', true, false],
  ['cb-ham-curl', 'biceps', 'Cable', 'Low Pulley', 'CBL-HC', 'Cable Hammer Curl (Rope)', '龍門架繩索錘式彎舉', 'cable', true, false, 'Cable Hammer Curl (Rope)'],
  ['fw-ez-curl', 'biceps', 'Free Weight', 'EZ-Bar / Barbell', 'FW-EZC', 'EZ-Bar / Barbell Curl', '曲桿 / 直槓站姿二頭彎舉', 'free', true, false],
  ['fw-inc-curl', 'biceps', 'Free Weight', 'Dumbbell', 'FW-IDBC', 'Incline Dumbbell Curl', '上斜凳仰臥啞鈴彎舉（拉長長頭）', 'free', true, false],
  ['fw-db-ham', 'biceps', 'Free Weight', 'Dumbbell', 'FW-DBHC', 'Dumbbell Hammer Curl', '啞鈴錘式彎舉（肱肌/短頭）', 'free', true, false],
  ['fw-preacher', 'biceps', 'Free Weight', 'EZ-Bar / Dumbbell', 'FW-PRC', 'Preacher Bench EZ-Bar Curl', '牧師凳自由重量曲桿彎舉', 'free', true, false],

  // ==================== 11. TRICEPS (三頭肌) ====================
  ['hs-pl-dip', 'triceps', 'Hammer Strength', 'Plate-Loaded', 'PL-SD', 'Seated Dip Machine (Plate-Loaded)', 'Hammer 坐姿掛片下壓雙槓機', 'plate', true, false, 'Dip Machine (Seated)'],
  ['hs-mts-te', 'triceps', 'Hammer Strength', 'MTS', 'MTS-TE', 'MTS Iso-Lateral Triceps Extension', '雙插銷獨立臂三頭伸展機', 'pin', true, true],
  ['pn-1fw025', 'triceps', 'Panatta', 'FreeWeight Special', '1FW025', 'Super Triceps Dip Machine', 'Panatta 掛片坐姿三頭下壓機', 'plate', true, true],
  ['pn-1mo012', 'triceps', 'Panatta', 'Monolith', '1MO012', 'Monolith Triceps Extension', 'Panatta 插銷三頭臂屈伸機', 'pin', true, false],
  ['g80-3012', 'triceps', 'gym80', 'Sygnum', '3012', 'Sygnum Triceps Press / Dip', 'gym80 插銷坐姿三頭下壓機', 'pin', true, false],
  ['nt-on-te', 'triceps', 'Newtech', 'ONHIM', 'ON-TE', 'ONHIM Triceps Extension', 'Newtech 插銷三頭臂屈伸機', 'pin', true, false, 'Tricep Extension Machine'],
  ['lf-ins-te', 'triceps', 'Life Fitness', 'Insignia', 'SS-TE', 'Insignia Triceps Press', 'Life Fitness 插銷坐姿三頭下壓機', 'pin', true, false],
  ['tg-mnbb', 'triceps', 'Technogym', 'Selection 900', 'MNBB', 'Selection Arm Extension', 'Technogym 插銷三頭伸展機', 'pin', false, false],
  ['mx-g7s42', 'triceps', 'Matrix', 'Ultra', 'G7-S42', 'Ultra Triceps Press', 'Matrix 插銷坐姿三頭下壓機', 'pin', false, false],
  ['cb-rope-pd', 'triceps', 'Cable', 'High Pulley', 'CBL-TPD', 'Tricep Rope Pushdown', '高位龍門架繩索/直桿三頭下壓', 'cable', true, false, 'Tricep Rope Pushdown'],
  ['cb-oh-ext', 'triceps', 'Cable', 'Mid/Low Pulley', 'CBL-OHE', 'Cable Overhead Tricep Extension', '龍門架過頭繩索三頭臂屈伸（長頭）', 'cable', true, false, 'Cable Overhead Tricep Extension'],
  ['cb-x-pd', 'triceps', 'Cable', 'Dual Pulley', 'CBL-XPD', 'Cross-Body Dual Cable Tricep Extension', '雙滑輪交叉斜向下壓（無把手）', 'cable', true, false],
  ['fw-skull', 'triceps', 'Free Weight', 'EZ-Bar', 'FW-SKC', 'EZ-Bar Skullcrusher', '仰臥曲桿碎顱者臂屈伸', 'free', true, false],
  ['fw-db-ohe', 'triceps', 'Free Weight', 'Dumbbell', 'FW-DBOHE', 'Dumbbell Overhead Extension (Two Arms)', '雙手頸後啞鈴臂屈伸', 'free', true, false, 'Dumbbell Overhead Extension (Two Arms)'],
  ['fw-cg-bp', 'triceps', 'Free Weight', 'Barbell', 'FW-CGBP', 'Close-Grip Barbell Bench Press', '窄握槓鈴臥推（三頭複合）', 'free', true, false],
  ['bw-tri-dip', 'triceps', 'Bodyweight', 'Parallel Bars', 'BW-TDIP', 'Upright Parallel Bar Tricep Dips', '直身雙槓臂屈伸（三頭主導）', 'bodyweight', true, false],

  // ==================== 12. FOREARMS (前臂) ====================
  ['hs-grip', 'forearms', 'Hammer Strength', 'Plate-Loaded', 'PL-GRP', 'Hammer Strength Gripper', '掛片握力前臂訓練機', 'plate', true, false],
  ['cb-rev-curl', 'forearms', 'Cable', 'Low Pulley', 'CBL-RVC', 'Cable Reverse Straight-Bar Curl', '龍門架反握彎舉（肱橈肌）', 'cable', true, false],
  ['fw-ez-rev', 'forearms', 'Free Weight', 'EZ-Bar', 'FW-EZRC', 'EZ-Bar Reverse Curl', '曲桿反握站姿彎舉', 'free', true, false],
  ['fw-wrist', 'forearms', 'Free Weight', 'Dumbbell / Barbell', 'FW-WC', 'Seated Wrist Curl & Extension', '凳邊正反握腕彎舉', 'free', true, false],
  ['fw-farmer', 'forearms', 'Free Weight', 'Dumbbell / Trap Bar', 'FW-FC', 'Farmer Carry', '重啞鈴 / 六角槓農夫行走', 'free', true, false, 'Farmer Carry'],

  // ==================== 13. ABS (腹直肌) ====================
  ['hs-mts-ab', 'abs', 'Hammer Strength', 'MTS', 'MTS-AB', 'MTS Iso-Lateral Abdominal Crunch', 'Hammer 雙插銷捲腹機', 'pin', true, false],
  ['pn-1fw051', 'abs', 'Panatta', 'FreeWeight Special', '1FW051', 'Super Abdominal Crunch', 'Panatta 掛片重負重捲腹機', 'plate', true, false],
  ['g80-3033', 'abs', 'gym80', 'Sygnum', '3033', 'Sygnum Abdominal Crunch', 'gym80 插銷坐姿捲腹機', 'pin', true, false],
  ['nt-on-ab', 'abs', 'Newtech', 'ONHIM', 'ON-AB', 'ONHIM Abdominal Crunch', 'Newtech 插銷捲腹機', 'pin', true, false],
  ['lf-ins-ab', 'abs', 'Life Fitness', 'Insignia', 'SS-AB', 'Insignia Abdominal', 'Life Fitness 插銷捲腹機', 'pin', true, false],
  ['tg-mnbi', 'abs', 'Technogym', 'Selection 900', 'MNBI', 'Selection Total Abdominal', 'Technogym 插銷全腹捲腹機', 'pin', false, false],
  ['ho-roc-ab', 'abs', 'Hoist', 'ROC-IT', 'RS-1601', 'ROC-IT Abdominal', 'Hoist 動態雙向捲腹機', 'pin', false, false],
  ['cb-crunch', 'abs', 'Cable', 'High Pulley', 'CBL-CR', 'Kneeling Cable Rope Crunch', '高位龍門架跪姿繩索捲腹', 'cable', true, false],
  ['bw-hlr', 'abs', 'Bodyweight', 'Pull-Up Bar / Captain Chair', 'BW-HLR', 'Hanging Leg Raise', '懸垂舉腿（下腹核心）', 'bodyweight', true, false],
  ['bw-abwheel', 'abs', 'Bodyweight', 'Ab Wheel', 'BW-AW', 'Ab Wheel Rollout', '健腹輪前推', 'bodyweight', true, false],
  ['bw-plank', 'abs', 'Bodyweight', 'Mat', 'BW-PLK', 'Plank', '平板支撐', 'bodyweight', true, false, 'Plank'],

  // ==================== 14. OBLIQUES (腹斜肌) ====================
  ['hs-sel-rt', 'obliques', 'Hammer Strength', 'Select', 'HS-RT', 'Select Rotary Torso Machine', 'Hammer 插銷坐姿轉體腹斜肌機', 'pin', true, false],
  ['pn-rot-t', 'obliques', 'Panatta', 'Fit Evo', '1FE055', 'Fit Evo Rotary Torso', 'Panatta 插銷旋轉軀幹機', 'pin', true, false],
  ['nt-on-rt', 'obliques', 'Newtech', 'ONHIM', 'ON-RT', 'ONHIM Torso Rotation', 'Newtech 插銷轉體腹斜肌機', 'pin', true, false],
  ['tg-mnbj', 'obliques', 'Technogym', 'Selection 900', 'MNBJ', 'Selection Rotary Torso', 'Technogym 插銷轉體機', 'pin', false, false],
  ['cb-woodchop', 'obliques', 'Cable', 'Mid/High Pulley', 'CBL-WC', 'Cable Woodchopper & Pallof Press', '龍門架斜向伐木轉體 / 抗旋轉推', 'cable', true, false],
  ['bw-sideplk', 'obliques', 'Bodyweight', 'Mat', 'BW-SPLK', 'Side Plank / Russian Twist', '側平板支撐 / 負重俄羅斯轉體', 'bodyweight', true, false],

  // ==================== 15. QUADS (股四頭肌) ====================
  ['pn-1fw087', 'quads', 'Panatta', 'FreeWeight Special', '1FW087', 'Super Pendulum Squat', 'Panatta 皇牌掛片鐘擺深蹲神機', 'plate', true, false],
  ['pn-1fw082', 'quads', 'Panatta', 'FreeWeight Special', '1FW082', 'Super Hack Squat', 'Panatta 掛片哈克深蹲機', 'plate', true, false],
  ['pn-1fw080', 'quads', 'Panatta', 'FreeWeight Special', '1FW080', 'Super Leg Press 45°', 'Panatta 掛片 45° 斜蹬腿機', 'plate', true, false],
  ['hs-pl-llp', 'quads', 'Hammer Strength', 'Plate-Loaded', 'PL-LLP', 'Linear Leg Press (45°)', 'Hammer 45° 線性掛片斜蹬腿機', 'plate', true, false, 'Leg Press (45 Degree)'],
  ['hs-v-squat', 'quads', 'Hammer Strength', 'Plate-Loaded', 'PL-VSQ', 'V-Squat Machine', 'Hammer 掛片弧線 V-Squat 深蹲機', 'plate', true, false, 'V-Squat Machine'],
  ['hs-pend-sq', 'quads', 'Hammer Strength', 'Plate-Loaded', 'PL-PSQ', 'Pendulum Squat', 'Hammer 掛片鐘擺深蹲機', 'plate', true, false],
  ['hs-belt-sq', 'quads', 'Hammer Strength', 'Plate-Loaded', 'PL-BSQ', 'Belt Squat Machine', 'Hammer 掛片腰帶深蹲機（零壓脊柱）', 'plate', true, false],
  ['hs-mts-le', 'quads', 'Hammer Strength', 'MTS', 'MTS-LE', 'MTS Iso-Lateral Leg Extension', '雙插銷單雙腳獨立腿屈伸機', 'pin', true, true],
  ['hs-sel-le', 'quads', 'Hammer Strength', 'Select', 'HS-LE', 'Select Leg Extension', 'Hammer 插銷坐姿腿屈伸機', 'pin', true, false, 'Leg Extension Machine'],
  ['g80-hack', 'quads', 'gym80', 'Pure Kraft', '4360', 'Pure Kraft Hack Squat', 'gym80 德製重裝掛片哈克深蹲', 'plate', true, false, 'Hack Squat Machine'],
  ['g80-lp45', 'quads', 'gym80', 'Pure Kraft', '4358', 'Pure Kraft 45° Leg Press', 'gym80 德製重裝 45° 蹬腿機', 'plate', true, false],
  ['g80-pend', 'quads', 'gym80', 'Pure Kraft', '4365', 'Pure Kraft Pendulum Squat', 'gym80 德製掛片鐘擺深蹲', 'plate', true, false],
  ['nt-mt-psq', 'quads', 'Newtech', 'M Torture', 'MT-PSQ', 'M Torture Power Squat / Hack Squat', 'Newtech 掛片哈克/力量深蹲機', 'plate', true, false],
  ['nt-mt-lp', 'quads', 'Newtech', 'M Torture', 'MT-LP', 'M Torture 45° Leg Press', 'Newtech 掛片 45° 蹬腿機', 'plate', true, false],
  ['nt-on-le', 'quads', 'Newtech', 'ONHIM', 'ON-LE', 'ONHIM Leg Extension', 'Newtech 插銷坐姿腿屈伸機', 'pin', true, false],
  ['bb-belt-sq', 'quads', 'Booty Builder', 'Plate-Loaded', 'BB-BSQ', 'Booty Builder Belt Squat', 'Booty Builder 掛片腰帶深蹲機', 'plate', true, false],
  ['lf-ins-le', 'quads', 'Life Fitness', 'Insignia', 'SS-LE', 'Insignia Leg Extension', 'Life Fitness 插銷腿屈伸機', 'pin', true, false],
  ['lf-ins-lp', 'quads', 'Life Fitness', 'Insignia', 'SS-SLP', 'Insignia Seated Leg Press', 'Life Fitness 插銷水平蹬腿機', 'pin', true, false],
  ['lf-smith-sq', 'quads', 'Life Fitness', 'Smith', 'SM-SQ', 'Smith Machine Squat', '史密夫架深蹲', 'plate', true, false, 'Smith Machine Squat'],
  ['tg-pg07', 'quads', 'Technogym', 'Pure Strength', 'PG07', 'Pure Leg Press', 'Technogym 掛片 45° 蹬腿機', 'plate', false, true],
  ['tg-pg22', 'quads', 'Technogym', 'Pure Strength', 'PG22', 'Pure Hack Squat', 'Technogym 掛片哈克深蹲機', 'plate', false, false],
  ['tg-mnbl', 'quads', 'Technogym', 'Selection 900', 'MNBL', 'Selection Leg Extension', 'Technogym 插銷腿屈伸機', 'pin', false, false],
  ['mx-pl70', 'quads', 'Matrix', 'Magnum', 'MG-PL70', 'Magnum 45° Leg Press', 'Matrix 掛片 45° 蹬腿機', 'plate', false, false],
  ['mx-pl71', 'quads', 'Matrix', 'Magnum', 'MG-PL71', 'Magnum Hack Squat', 'Matrix 掛片哈克深蹲機', 'plate', false, false],
  ['cy-sq-pr', 'quads', 'Cybex', 'Plate-Loaded', '16120', 'Cybex Squat Press', 'Cybex 經典弧形軌跡 Squat Press 神機', 'plate', false, false],
  ['ar-pend', 'quads', 'Arsenal Strength', 'Reloaded', 'RL-PSQ', 'Reloaded Pendulum Squat', 'Arsenal 鐵館重型鐘擺深蹲', 'plate', false, false],
  ['gl-hack', 'quads', 'Gymleco', 'Plate-Loaded', '051', 'Gymleco Hack Lift / Squat', 'Gymleco 超深幅度哈克深蹲機', 'plate', false, false],
  ['fw-bb-sq', 'quads', 'Free Weight', 'Barbell', 'FW-BBSQ', 'Barbell Squat', '槓鈴背深蹲 (High/Low Bar)', 'free', true, false, 'Barbell Squat'],
  ['fw-fr-sq', 'quads', 'Free Weight', 'Barbell', 'FW-FSQ', 'Barbell Front Squat', '槓鈴前深蹲（股四頭主導）', 'free', true, false],
  ['fw-gob-sq', 'quads', 'Free Weight', 'Dumbbell / Kettlebell', 'FW-GSQ', 'Goblet Squat', '高腳杯啞鈴/壺鈴深蹲', 'free', true, false, 'Goblet Squat'],
  ['fw-bss', 'quads', 'Free Weight', 'Dumbbell', 'FW-BSS', 'Bulgarian Split Squat (Dumbbell)', '保加利亞啞鈴單腿分腿蹲', 'free', true, false],
  ['fw-lunge', 'quads', 'Free Weight', 'Dumbbell', 'FW-WL', 'Walking Lunge', '啞鈴跨步弓箭步', 'free', true, false, 'Walking Lunge'],

  // ==================== 16. ADDUCTORS (內收肌) ====================
  ['hs-sel-add', 'adductors', 'Hammer Strength', 'Select', 'HS-ADD', 'Select Hip Adduction Machine', 'Hammer 插銷坐姿大腿內收夾腿機', 'pin', true, false, 'Hip Adductor Machine'],
  ['pn-1mo061', 'adductors', 'Panatta', 'Monolith', '1MO061', 'Monolith Adductor Machine', 'Panatta 插銷坐姿內收夾腿機', 'pin', true, false],
  ['g80-3043', 'adductors', 'gym80', 'Sygnum', '3043', 'Sygnum Adduction Machine', 'gym80 插銷內收夾腿機', 'pin', true, false],
  ['nt-on-add', 'adductors', 'Newtech', 'ONHIM', 'ON-ADD', 'ONHIM Hip Adductor / Abductor Dual', 'Newtech 插銷內收/外展二合一機', 'pin', true, false],
  ['lf-ins-add', 'adductors', 'Life Fitness', 'Insignia', 'SS-ADD', 'Insignia Hip Adduction', 'Life Fitness 插銷內收夾腿機', 'pin', true, false],
  ['tg-mnbp', 'adductors', 'Technogym', 'Selection 900', 'MNBP', 'Selection Adductor', 'Technogym 插銷內收夾腿機', 'pin', false, false],
  ['cb-hip-add', 'adductors', 'Cable', 'Low Pulley + Ankle Strap', 'CBL-ADD', 'Cable Standing Hip Adduction', '龍門架腳踝扣站姿內收拉腿', 'cable', true, false],
  ['bw-copenhagen', 'adductors', 'Bodyweight', 'Bench', 'BW-CPH', 'Copenhagen Adductor Plank', '哥本哈根內收肌側支撐', 'bodyweight', true, false],

  // ==================== 17. GLUTES (臀大／臀中肌) ====================
  ['bb-plat-v8', 'glutes', 'Booty Builder', 'Platinum', 'BB-V8', 'Booty Builder Platinum / V8 Hip Thrust', 'Booty Builder 專利掛片臀推神機', 'plate', true, false, 'Hip Thrust (Machine)'],
  ['bb-st-ht', 'glutes', 'Booty Builder', 'Selectorized', 'BB-SHT', 'Booty Builder Standing Hip Thrust', 'Booty Builder 企身插銷臀推機', 'pin', true, false],
  ['bb-st-abd', 'glutes', 'Booty Builder', 'Selectorized', 'BB-SAB', 'Booty Builder Standing Abductor', 'Booty Builder 企身臀中肌外展機', 'pin', true, false],
  ['gb-dual-ht', 'glutes', 'Glute Builder', 'Plate-Loaded', 'GB-HT', 'Glute Builder Dual-Action Hip Thrust', 'Glute Builder 雙軌跡掛片臀推機', 'plate', true, false],
  ['gb-kneel-kb', 'glutes', 'Glute Builder', 'Plate-Loaded', 'GB-KKB', 'Glute Builder Kneeling Glute Kickback', 'Glute Builder 跪姿單腳後踢美臀機', 'plate', true, true],
  ['pn-1fw091', 'glutes', 'Panatta', 'FreeWeight Special', '1FW091', 'Super Glute Press / Hip Thrust', 'Panatta 掛片專項臀推/後踢機', 'plate', true, false],
  ['pn-1fw093', 'glutes', 'Panatta', 'FreeWeight Special', '1FW093', 'Super Standing / Seated Abductor', 'Panatta 掛片3D臀中肌外展機', 'plate', true, false],
  ['g80-glute', 'glutes', 'gym80', 'Pure Kraft', '4372', 'Pure Kraft Glute Booster / Hip Thrust', 'gym80 德製掛片臀推機', 'plate', true, false],
  ['hs-sel-abd', 'glutes', 'Hammer Strength', 'Select', 'HS-ABD', 'Select Hip Abduction Machine', 'Hammer 插銷坐姿臀外展機', 'pin', true, false, 'Hip Abductor Machine'],
  ['nt-mt-ht', 'glutes', 'Newtech', 'M Torture', 'MT-HT', 'M Torture Hip Thrust Machine', 'Newtech 掛片臀推機', 'plate', true, false],
  ['na-gl-dr', 'glutes', 'Nautilus', 'Plate-Loaded', 'NP-GD', 'Nautilus Glute Drive', 'Nautilus 經典掛片臀推機', 'plate', false, false],
  ['tg-pg20', 'glutes', 'Technogym', 'Pure Strength', 'PG20', 'Pure Hip Thrust', 'Technogym 掛片臀推機', 'plate', false, false],
  ['lf-sm-ht', 'glutes', 'Life Fitness', 'Smith', 'SM-HT', 'Hip Thrust (Smith Machine)', '史密夫架臀推', 'plate', true, false, 'Hip Thrust (Smith Machine)'],
  ['cb-kickback', 'glutes', 'Cable', 'Low Pulley + Ankle Strap', 'CBL-GKB', 'Cable Glute Kickback', '龍門架腳踝扣後踢臀大肌', 'cable', true, false, 'Cable Glute Kickback'],
  ['cb-hip-abd', 'glutes', 'Cable', 'Low Pulley + Ankle Strap', 'CBL-ABD', 'Cable Hip Abduction', '龍門架腳踝扣側向臀中肌外展', 'cable', true, false, 'Cable Hip Abduction'],
  ['cb-pullthru', 'glutes', 'Cable', 'Low Pulley Rope', 'CBL-PT', 'Cable Pull Through', '龍門架胯下繩索頂髖', 'cable', true, false, 'Cable Pull Through'],
  ['fw-bb-ht', 'glutes', 'Free Weight', 'Barbell', 'FW-BBHT', 'Hip Thrust (Barbell)', '槓鈴臀推', 'free', true, false, 'Hip Thrust (Barbell)'],
  ['fw-sumo-dl', 'glutes', 'Free Weight', 'Barbell', 'FW-SDL', 'Sumo Deadlift (Barbell)', '相撲寬站距硬舉（臀腿）', 'free', true, false],

  // ==================== 18. HAMSTRINGS (膕繩肌) ====================
  ['hs-sel-slc', 'hamstrings', 'Hammer Strength', 'Select', 'HS-SLC', 'Select Seated Leg Curl', 'Hammer 插銷坐姿腿彎舉機（拉長位首選）', 'pin', true, false, 'Seated Leg Curl Machine'],
  ['hs-sel-llc', 'hamstrings', 'Hammer Strength', 'Select', 'HS-LLC', 'Select Prone / Lying Leg Curl', 'Hammer 插銷俯臥腿彎舉機', 'pin', true, false, 'Lying Leg Curl Machine'],
  ['hs-il-klc', 'hamstrings', 'Hammer Strength', 'ISO-Lateral', 'IL-KLC', 'ISO-Lateral Kneeling Leg Curl', 'Hammer 單腳跪姿掛片腿彎舉機', 'plate', true, true],
  ['pn-1mo063', 'hamstrings', 'Panatta', 'Monolith', '1MO063', 'Monolith Seated Leg Curl', 'Panatta 插銷坐姿腿彎舉機', 'pin', true, false],
  ['pn-1fw085', 'hamstrings', 'Panatta', 'FreeWeight Special', '1FW085', 'Super Lying / Standing Leg Curl', 'Panatta 掛片腿後肌彎舉機', 'plate', true, true],
  ['g80-3041', 'hamstrings', 'gym80', 'Sygnum', '3041', 'Sygnum Lying Leg Curl', 'gym80 插銷俯臥腿彎舉機', 'pin', true, false],
  ['g80-3040', 'hamstrings', 'gym80', 'Sygnum', '3040', 'Sygnum Seated Leg Curl', 'gym80 插銷坐姿腿彎舉機', 'pin', true, false],
  ['nt-on-slc', 'hamstrings', 'Newtech', 'ONHIM', 'ON-SLC', 'ONHIM Seated Leg Curl', 'Newtech 插銷坐姿腿彎舉機', 'pin', true, false],
  ['nt-on-llc', 'hamstrings', 'Newtech', 'ONHIM', 'ON-LLC', 'ONHIM Lying Leg Curl', 'Newtech 插銷俯臥腿彎舉機', 'pin', true, false],
  ['lf-ins-slc', 'hamstrings', 'Life Fitness', 'Insignia', 'SS-SLC', 'Insignia Seated Leg Curl', 'Life Fitness 插銷坐姿腿彎舉機', 'pin', true, false],
  ['tg-mnbm', 'hamstrings', 'Technogym', 'Selection 900', 'MNBM', 'Selection Seated Leg Curl', 'Technogym 插銷坐姿腿彎舉機', 'pin', false, false],
  ['mx-g7s72', 'hamstrings', 'Matrix', 'Ultra', 'G7-S72', 'Ultra Seated Leg Curl', 'Matrix 插銷坐姿腿彎舉機', 'pin', false, false],
  ['pr-rsl0615', 'hamstrings', 'Precor', 'Resolute', 'RSL0615', 'Resolute Seated Leg Curl', 'Precor 插銷坐姿腿彎舉機', 'pin', false, false],
  ['fw-bb-rdl', 'hamstrings', 'Free Weight', 'Barbell', 'FW-RDL', 'Romanian Deadlift (Barbell)', '槓鈴羅馬尼亞硬舉 (RDL)', 'free', true, false, 'Romanian Deadlift (Barbell)'],
  ['fw-db-rdl', 'hamstrings', 'Free Weight', 'Dumbbell', 'FW-DBRDL', 'Romanian Deadlift (Dumbbell)', '啞鈴羅馬尼亞硬舉', 'free', true, false, 'Romanian Deadlift (Dumbbell)'],
  ['bw-nordic', 'hamstrings', 'Bodyweight', 'Pad / Bench', 'BW-NHC', 'Nordic Hamstring Curl', '北歐離心腿後彎舉', 'bodyweight', true, false],

  // ==================== 19. CALVES (小腿) ====================
  ['hs-pl-sc', 'calves', 'Hammer Strength', 'Plate-Loaded', 'PL-SCR', 'Seated Calf Raise (Plate-Loaded)', 'Hammer 掛片坐姿提踵機（比目魚肌）', 'plate', true, false, 'Seated Calf Raise Machine'],
  ['hs-sel-stc', 'calves', 'Hammer Strength', 'Select', 'HS-STCR', 'Standing Calf Raise Machine', 'Hammer 插銷站姿提踵機（腓腸肌）', 'pin', true, false, 'Standing Calf Raise Machine'],
  ['pn-1fw095', 'calves', 'Panatta', 'FreeWeight Special', '1FW095', 'Super Donkey / Standing Calf', 'Panatta 掛片驢式/站姿提踵機', 'plate', true, false],
  ['g80-calf', 'calves', 'gym80', 'Pure Kraft', '4368', 'Pure Kraft Standing / Seated Calf', 'gym80 德製重裝小腿提踵機', 'plate', true, false],
  ['nt-mt-calf', 'calves', 'Newtech', 'M Torture', 'MT-CR', 'M Torture Seated Calf Raise', 'Newtech 掛片坐姿小腿提踵機', 'plate', true, false],
  ['tg-mnbq', 'calves', 'Technogym', 'Selection 900', 'MNBQ', 'Selection Rotary Calf', 'Technogym 插銷小腿蹬舉機', 'pin', false, false],
  ['lp-calf', 'calves', 'Hammer Strength', 'Leg Press', 'LP-CR', 'Leg Press Calf Press', '45° 蹬腿機直膝腳尖推小腿', 'plate', true, false, 'Leg Press Calf Press'],
  ['fw-db-calf', 'calves', 'Free Weight', 'Dumbbell / Smith', 'FW-CR', 'Single-Leg Dumbbell / Smith Calf Raise', '單腳手持啞鈴 / 史密夫架站姿提踵', 'free', true, false],
];

export const COMMERCIAL_MACHINE_CATALOG: GymCatalogItem[] = RAW_CATALOG.map(
  ([id, muscle, brand, series, code, name, zh, load, efxCore, unilateral, workoutNameOverride]) => {
    const isUniversalLoad = load === 'cable' || load === 'free' || load === 'bodyweight';
    const workoutName =
      workoutNameOverride ||
      (isUniversalLoad ? name : `${brand} ${name}`);
    return {
      id,
      muscle,
      brand,
      series,
      code,
      name,
      workoutName,
      zh,
      load,
      efxCore,
      unilateral: Boolean(unilateral),
      videoUrl: ytSearch(`${brand === 'Free Weight' || brand === 'Bodyweight' || brand === 'Cable' ? '' : brand + ' '}${name} form`),
    };
  }
);

export function customMachineToCatalogItem(cm: CustomGymMachine): GymCatalogItem {
  const isUniversal = cm.load === 'cable' || cm.load === 'free' || cm.load === 'bodyweight';
  const cleanBrand = (cm.brand || 'Custom').trim();
  const cleanName = (cm.name || cm.zh || 'Custom Machine').trim();
  const workoutName = isUniversal
    ? cleanName
    : cleanName.toLowerCase().startsWith(cleanBrand.toLowerCase())
    ? cleanName
    : `${cleanBrand} ${cleanName}`;
  return {
    id: cm.id,
    muscle: cm.muscle || 'mid-chest',
    secondaryMuscles: cm.secondaryMuscles,
    brand: cleanBrand,
    series: cm.series || 'AI / Custom',
    code: cm.code || 'CUSTOM',
    name: cleanName,
    workoutName,
    zh: cm.zh || cleanName,
    load: cm.load || 'pin',
    unilateral: cm.unilateral,
    efxCore: true,
    videoUrl: cm.videoUrl || ytSearch(`${cleanBrand} ${cleanName}`),
    isCustom: true,
  };
}

export function getAllCatalogItems(gymPrefs?: GymPreferences): GymCatalogItem[] {
  const custom = (gymPrefs?.customMachines || []).map(customMachineToCatalogItem);
  return [...custom, ...COMMERCIAL_MACHINE_CATALOG];
}

export function getAllGymBranches(gymPrefs?: GymPreferences): GymBranchPreset[] {
  const custom: GymBranchPreset[] = (gymPrefs?.customBranches || []).map((b: CustomGymBranch) => ({
    id: b.id,
    name: b.name,
    group: '全部 / 自訂',
    machineBrands: b.brands && b.brands.length > 0 ? b.brands : null,
    defaultEfxStars: false,
  }));
  return [...GYM_BRANCH_PRESETS, ...custom];
}

/**
 * Determine whether a machine is marked `★ 本店有` for the active branch.
 * Supports explicit user overrides (`id` = starred, `!id` = unstarred from default).
 */
export function isMachineStarredInBranch(
  item: GymCatalogItem,
  branchId: string,
  gymPrefs?: GymPreferences
): boolean {
  const list = gymPrefs?.branchStars?.[branchId] || [];
  if (list.includes(`!${item.id}`)) return false;
  if (list.includes(item.id)) return true;
  if (item.isCustom) return true;
  const preset = GYM_BRANCH_PRESETS.find((b) => b.id === branchId);
  if (preset?.defaultEfxStars && (item.load === 'plate' || item.load === 'pin')) {
    return Boolean(item.efxCore);
  }
  return false;
}

export function toggleMachineStarForBranch(
  prefs: GymPreferences | undefined,
  branchId: string,
  item: GymCatalogItem
): GymPreferences {
  const cur = prefs || {};
  const list = new Set(cur.branchStars?.[branchId] || []);
  const currentlyStarred = isMachineStarredInBranch(item, branchId, cur);

  if (currentlyStarred) {
    list.delete(item.id);
    list.add(`!${item.id}`);
  } else {
    list.delete(`!${item.id}`);
    list.add(item.id);
  }

  return {
    ...cur,
    branchStars: {
      ...(cur.branchStars || {}),
      [branchId]: Array.from(list),
    },
  };
}

export function getSeatNoteForExercise(
  nameOrId: string,
  gymPrefs?: GymPreferences
): string {
  if (!gymPrefs?.seatNotes) return '';
  const direct = gymPrefs.seatNotes[nameOrId];
  if (direct) return direct;
  const lower = nameOrId.trim().toLowerCase();
  const match = getAllCatalogItems(gymPrefs).find(
    (m) => m.workoutName.toLowerCase() === lower || m.name.toLowerCase() === lower || m.id === lower
  );
  if (match && gymPrefs.seatNotes[match.id]) return gymPrefs.seatNotes[match.id];
  if (match && gymPrefs.seatNotes[match.workoutName]) return gymPrefs.seatNotes[match.workoutName];
  return '';
}

export function inferAtlasMuscleFromName(
  rawName: string,
  gymPrefs?: GymPreferences
): AtlasMuscleId {
  const s = (rawName || '').trim().toLowerCase();
  if (!s) return 'upper-chest';

  const all = getAllCatalogItems(gymPrefs);
  const exact = all.find(
    (m) => m.workoutName.toLowerCase() === s || m.name.toLowerCase() === s
  );
  if (exact) return exact.muscle;

  if (s.includes('high row') || s.includes('pulldown') || s.includes('pull up') || s.includes('pull-up') || s.includes('chin up') || s.includes('chin-up') || s.includes('pullover') || s.includes('lat ')) {
    return 'lats';
  }
  if (s.includes('back extension') || (s.includes('deadlift') && !s.includes('romanian') && !s.includes('rdl') && !s.includes('sumo')) || s.includes('good morning') || s.includes('lower back')) {
    return 'lower-back';
  }
  if (s.includes('row') || s.includes('t-bar') || s.includes('rhomboid')) {
    return 'mid-back';
  }
  if (s.includes('incline') && (s.includes('chest') || s.includes('press') || s.includes('fly') || s.includes('bench'))) {
    return 'upper-chest';
  }
  if (s.includes('low-to-high') || s.includes('low to high') || s.includes('upper chest')) {
    return 'upper-chest';
  }
  if (s.includes('chest') || s.includes('bench') || s.includes('pec') || s.includes('butterfly') || s.includes('push-up') || s.includes('push up')) {
    return 'mid-chest';
  }
  if (s.includes('rear delt') || s.includes('face pull') || s.includes('reverse fly') || s.includes('reverse butterfly')) {
    return 'rear-delt';
  }
  if (s.includes('lateral') || s.includes('side delt') || s.includes('multi flight') || s.includes('y-raise')) {
    return 'side-delt';
  }
  if (s.includes('shrug') || s.includes('trap')) {
    return 'traps';
  }
  if (s.includes('shoulder') || s.includes('overhead') || s.includes('ohp') || s.includes('arnold') || s.includes('front raise') || s.includes('deltoid press')) {
    return 'front-delt';
  }
  if (s.includes('leg curl') || s.includes('rdl') || s.includes('romanian') || s.includes('hamstring') || s.includes('nordic')) {
    return 'hamstrings';
  }
  if (s.includes('adduct')) {
    return 'adductors';
  }
  if (s.includes('glute') || s.includes('hip thrust') || s.includes('booty') || s.includes('abduct') || s.includes('kickback') || s.includes('pull through') || s.includes('sumo')) {
    return 'glutes';
  }
  if (s.includes('calf') || s.includes('calves')) {
    return 'calves';
  }
  if (s.includes('squat') || s.includes('leg press') || s.includes('leg ext') || s.includes('lunge')) {
    return 'quads';
  }
  if (s.includes('forearm') || s.includes('wrist') || s.includes('reverse curl') || s.includes('farmer') || s.includes('gripper')) {
    return 'forearms';
  }
  if (s.includes('tricep') || s.includes('pushdown') || s.includes('skull') || s.includes('dip')) {
    return 'triceps';
  }
  if (s.includes('bicep') || s.includes('preacher') || s.includes('scott') || s.includes('curl')) {
    return 'biceps';
  }
  if (s.includes('rotary') || s.includes('torso') || s.includes('woodchop') || s.includes('oblique') || s.includes('twist')) {
    return 'obliques';
  }
  if (s.includes('ab') || s.includes('crunch') || s.includes('plank') || s.includes('leg raise')) {
    return 'abs';
  }
  return 'upper-chest';
}

export interface MachineVisualMeta {
  archetype: string;
  imageUrl: string;
  visualCue: string;
  googlePhotoUrl: string;
}

export function getMachineVisualMeta(item: GymCatalogItem): MachineVisualMeta {
  const s = `${item.name} ${item.series} ${item.zh}`.toLowerCase();
  const isUniversal =
    item.brand === 'Free Weight' || item.brand === 'Bodyweight' || item.brand === 'Cable';
  const googleQuery = isUniversal
    ? `${item.name} gym exercise`
    : `${item.brand} ${item.code !== 'CUSTOM' && item.code !== 'AI' ? item.code : ''} ${item.name} gym machine`.replace(/\s+/g, ' ').trim();
  const googlePhotoUrl = `https://www.google.com/search?tbm=isch&q=${encodeURIComponent(googleQuery)}`;

  const pick = (archetype: string, visualCue: string): MachineVisualMeta => ({
    archetype,
    imageUrl: `./machines/${archetype}.jpg`,
    visualCue,
    googlePhotoUrl,
  });

  // 1. Cable / Pulley Systems
  if (item.load === 'cable') {
    return pick('cable-crossover', '雙柱或單柱可調高低滑輪龍門架，配搭 D 把、直桿、繩索或腳踝扣。');
  }

  // 2. Bodyweight Stations
  if (item.load === 'bodyweight') {
    if (s.includes('copenhagen') || s.includes('nordic')) {
      return pick('back-extension', '利用長凳或軟墊固定下肢進行自重離心/等長核心及後鏈訓練。');
    }
    return pick('power-tower', '引體上升／雙槓臂屈伸／懸垂舉腿綜合直立鐵架（Power Tower）。');
  }

  // 3. Free Weights (Barbell / Dumbbell / Roman Chair)
  if (item.load === 'free') {
    if (s.includes('back extension') || s.includes('45°') || s.includes('45 ')) {
      return pick('back-extension', '45° 羅馬椅背伸展台：雙腳小腿扣實滾輪墊，骨盆貼緊前斜墊屈伸。');
    }
    if (
      s.includes('dumbbell') ||
      s.includes('arnold') ||
      s.includes('goblet') ||
      s.includes('lunge') ||
      s.includes('split squat') ||
      s.includes('wrist') ||
      s.includes('farmer')
    ) {
      return pick('dumbbell-bench', '自由重量啞鈴區：配搭可調角度重訓長凳或站姿雙手啞鈴操作。');
    }
    return pick('barbell-rack', '自由重量奧林匹克槓鈴／Power Rack 深蹲臥推架（或 EZ 曲桿）。');
  }

  // 4. Smith Machine variations
  if (s.includes('smith')) {
    return pick('barbell-rack', '固定垂直／微斜導軌史密夫架（Smith Machine），安全扣轉腕即鎖。');
  }

  // 5. Commercial Plate-Loaded & Pin-Loaded Machines by Anatomy & Kinematics
  if (s.includes('multi flight') || (item.muscle === 'side-delt' && s.includes('standing'))) {
    return pick('standing-lateral', '企身無座椅設計：前胸貼直立軟墊，雙側低位掛片擺臂向外上方揚起。');
  }
  if (item.muscle === 'side-delt') {
    return pick('seated-lateral', '坐姿側平舉機：後置插銷配重塔，雙臂外側手肘頂住軟墊向外上方抬起。');
  }
  if (item.muscle === 'rear-delt' || s.includes('pec fly') || s.includes('pec deck') || s.includes('butterfly') || s.includes('pectoral')) {
    return pick('pec-deck', '坐姿蝴蝶夾胸／反向飛鳥機：上方雙凸輪轉盤，雙臂可調前後起始格數開合。');
  }
  if (item.muscle === 'upper-chest') {
    return pick('incline-press', '上斜推胸機：30°–40° 斜靠背配高位轉軸獨立推臂，向斜上方聚攏推出。');
  }
  if (item.muscle === 'mid-chest') {
    if (item.load === 'plate') {
      return pick('incline-press', '掛片獨立臂推胸機：左右分開掛奧林匹克鐵片，雙臂呈聚攏弧線推出。');
    }
    return pick('seated-chest-press', '坐姿插銷聚攏推胸機：側置配重鐵片塔，胸口高度雙握把向前推出。');
  }
  if (item.muscle === 'front-delt') {
    return pick('shoulder-press', '坐姿過頭推肩機：微傾靠背支撐上背，雙側對握／正握把手向頭頂推舉。');
  }
  if (item.muscle === 'traps') {
    return pick('standing-lateral', '站姿掛片聳肩機：人企中間握兩側低位平行把手，帶動雙肩垂直向上聳起。');
  }
  if (item.muscle === 'lats') {
    if (s.includes('assisted')) {
      return pick('power-tower', '插銷配重輔助引體／雙槓機：跪墊提供向上托力抵消部分體重。');
    }
    if (s.includes('super high row') || (item.brand === 'Panatta' && s.includes('high row'))) {
      return pick('lat-pulldown', 'Panatta Super High Row（1FW003）：背向後方 X 型主架與掛片架向外坐，胸口頂前方獨立胸墊、大腿鎖入滾軸下方，頭頂獨立拉臂由前上方拉入。');
    }
    return pick('lat-pulldown', '高位背闊下拉／High Row 機：配壓大腿鎖墊，頭頂獨立拉臂由上向下拉入。');
  }
  if (item.muscle === 'mid-back') {
    if (s.includes('t-bar') || s.includes('dorian')) {
      return pick('tbar-row', '45° 俯臥胸托 T-Bar 划船機：雙腳踩防滑踏板、胸貼斜墊，拉起前方掛片桿。');
    }
    return pick('chest-row', '坐姿胸托划船機（Row / DY Row）：前傾胸墊固定軀幹，雙手將前方掛片／插銷臂拉向腰際。');
  }
  if (item.muscle === 'lower-back') {
    return pick('back-extension', '45° 背伸展台／坐姿下背伸展機：固定下肢與骨盆，針對豎脊肌與後鏈伸展。');
  }
  if (item.muscle === 'biceps' || item.muscle === 'forearms') {
    return pick('preacher-curl', '坐姿牧師凳二頭彎舉機：45° 斜墊托實上臂防借力，肘關節對準轉軸向上彎舉。');
  }
  if (item.muscle === 'triceps') {
    return pick('seated-dip', '坐姿三頭下壓／雙槓機：配大腿壓墊防止身體浮起，雙手握側把向下壓直手肘。');
  }
  if (item.muscle === 'abs' || item.muscle === 'obliques') {
    return pick('ab-crunch', '坐姿插銷捲腹／旋轉軀幹機：雙腳勾實滾輪、手握上方胸肩軟墊向前下捲腹收縮。');
  }
  if (item.muscle === 'quads') {
    if (s.includes('pendulum') || s.includes('v-squat') || s.includes('belt')) {
      return pick('pendulum-squat', '鐘擺深蹲／弧線深蹲機：大斜腳踏板配後方高轉軸搖臂肩墊，呈圓弧極深蹲軌跡。');
    }
    if (s.includes('hack')) {
      return pick('hack-squat', '45° 線性導軌哈克深蹲機：雙肩頂實滑車厚墊、背貼斜板，雙腳踩下方大斜板推起。');
    }
    if (s.includes('extension')) {
      return pick('leg-extension', '坐姿插銷腿屈伸機：膝蓋對準側邊轉軸，小腿前側滾輪向上踢直孤立股四頭肌。');
    }
    return pick('leg-press-45', '45° 斜蹬腿機（Leg Press）：人坐低位斜椅，雙腳向斜上方導軌大踏板推出。');
  }
  if (item.muscle === 'adductors') {
    return pick('hip-abductor', '坐姿插銷大腿內收夾腿機：雙膝內側貼住旋轉厚墊，向中間夾攏收縮內收肌。');
  }
  if (item.muscle === 'glutes') {
    if (s.includes('abduct')) {
      return pick('hip-abductor', '坐姿／企身臀中肌外展機：雙膝外側頂住旋轉軟墊，向兩側推開刺激上臀線條。');
    }
    return pick('hip-thrust', '專利臀推／後踢美臀機（Booty / Glute Builder）：上背靠滾墊、腳踩前斜台，骨盆滾墊向上頂髖。');
  }
  if (item.muscle === 'hamstrings') {
    return pick('leg-curl', '坐姿／俯臥腿彎舉機：大腿上方壓墊鎖實防浮起，腳踝滾輪向凳底彎入收縮膕繩肌。');
  }
  if (item.muscle === 'calves') {
    if (s.includes('leg press')) {
      return pick('leg-press-45', '利用 45° 蹬腿機踏板下緣：前腳掌踩邊、膝蓋微彎固定，做大重量腳踝提踵。');
    }
    return pick('calf-raise', '坐姿／站姿小腿提踵機：前腳掌踩防滑橫樑、膝上軟墊加壓，腳跟大幅度上下提踵。');
  }

  return pick('seated-chest-press', '商用重訓器械：請對照機身銘牌及紅色發力軌跡調整座椅高度。');
}

export function findCatalogItemByExerciseName(
  rawName: string,
  gymPrefs?: GymPreferences
): GymCatalogItem | undefined {
  const s = (rawName || '').trim().toLowerCase();
  if (!s) return undefined;
  return getAllCatalogItems(gymPrefs).find(
    (m) => m.workoutName.toLowerCase() === s || m.name.toLowerCase() === s
  );
}
