import { MealType } from './types';

export type OccasionLevel = 'light' | 'normal' | 'heavy';

export interface OccasionTierMacros {
  label: string;
  desc: string;
  calories: number;
  protein: number;
  carbs: number;
  fats: number;
}

export interface HkOccasionPreset {
  id: string;
  name: string;
  shortLabel: string;
  category: '宴會聚餐' | '火鍋燒肉' | '茶記街坊' | '飲酒應酬';
  defaultMeal: MealType;
  includesHint: string;
  tip: string;
  tiers: Record<OccasionLevel, OccasionTierMacros>;
}

export const ALCOHOL_ADDONS = [
  { id: 'none', label: '無飲酒', calories: 0, carbs: 0 },
  { id: 'some', label: '飲咗 1–2 杯 (+210)', calories: 210, carbs: 14 },
  { id: 'lots', label: '飲咗 3–4 杯 (+430)', calories: 430, carbs: 28 },
] as const;

export type AlcoholAddonId = (typeof ALCOHOL_ADDONS)[number]['id'];

export const HK_OCCASION_PRESETS: HkOccasionPreset[] = [
  {
    id: 'hk_banquet',
    name: '中式飲宴／婚宴（圍餐）',
    shortLabel: '飲宴 / 婚宴',
    category: '宴會聚餐',
    defaultMeal: 'Dinner',
    includesHint: '乳豬拼盤、燉湯/翅、鮑魚冬菇、蒸魚、炸子雞、炒飯伊麵、甜品',
    tip: '多夾蒸魚、海味同去皮雞；少汁、免炒飯/伊麵可慳約 500–700 kcal。',
    tiers: {
      light: {
        label: '節制食',
        desc: '走炸皮、湯餸為主、免炒飯伊麵甜品',
        calories: 1150,
        protein: 68,
        carbs: 78,
        fats: 60,
      },
      normal: {
        label: '正常食',
        desc: '每道菜夾 1–2 啖、少許炒飯或甜品',
        calories: 1650,
        protein: 82,
        carbs: 125,
        fats: 88,
      },
      heavy: {
        label: '放開食',
        desc: '每樣照食＋埋炒飯、伊麵、糖水糕點',
        calories: 2250,
        protein: 95,
        carbs: 210,
        fats: 112,
      },
    },
  },
  {
    id: 'hk_buffet',
    name: '酒店自助餐（Buffet）',
    shortLabel: '自助餐',
    category: '宴會聚餐',
    defaultMeal: 'Dinner',
    includesHint: '刺身冷盤、燒牛肉、熱盤炸物、湯麵、甜品雪糕',
    tip: '先攻刺身、海鮮同烤肉，甜品同朋友 share 細件試味最抵玩。',
    tiers: {
      light: {
        label: '節制食',
        desc: '主攻刺身冷盤烤肉＋1 細件甜品',
        calories: 1050,
        protein: 82,
        carbs: 65,
        fats: 48,
      },
      normal: {
        label: '正常食',
        desc: '刺身熟食約 2 轉＋2 件甜品／雪糕',
        calories: 1680,
        protein: 92,
        carbs: 145,
        fats: 78,
      },
      heavy: {
        label: '放開食',
        desc: '3–4 轉連炸物、意粉及多款甜品雪糕',
        calories: 2500,
        protein: 108,
        carbs: 255,
        fats: 116,
      },
    },
  },
  {
    id: 'hk_hotpot',
    name: '打邊爐／港式火鍋',
    shortLabel: '打邊爐',
    category: '火鍋燒肉',
    defaultMeal: 'Dinner',
    includesHint: '肥牛／牛頸脊、丸餃、響鈴豆皮、菜菇、烏冬公仔麵、蘸醬',
    tip: '清湯／皮蛋芫茜鍋底差好遠，沙茶醬同響鈴係最大隱藏炸彈。',
    tiers: {
      light: {
        label: '節制食',
        desc: '清湯底、瘦牛海鮮菜菇、少豉油蘸醬',
        calories: 720,
        protein: 62,
        carbs: 48,
        fats: 28,
      },
      normal: {
        label: '正常食',
        desc: '肥牛丸餃＋半個麵／烏冬＋正常蘸醬',
        calories: 1280,
        protein: 72,
        carbs: 102,
        fats: 64,
      },
      heavy: {
        label: '放開食',
        desc: '沙嗲/麻辣鍋、響鈴肥牛、公仔麵食到飽',
        calories: 1950,
        protein: 86,
        carbs: 158,
        fats: 106,
      },
    },
  },
  {
    id: 'hk_kbbq',
    name: '韓燒／日式燒肉／放題',
    shortLabel: '燒肉 / 韓燒',
    category: '火鍋燒肉',
    defaultMeal: 'Dinner',
    includesHint: '五花腩、牛舌、牛肩肉、泡菜小菜、包飯醬、白飯/甜品',
    tip: '多包生菜配瘦牛肩或海產，五花腩同醃甜牛肉好快爆脂肪同糖。',
    tiers: {
      light: {
        label: '節制食',
        desc: '瘦牛/雞/海鮮配生菜、少醬、少飯',
        calories: 850,
        protein: 68,
        carbs: 56,
        fats: 38,
      },
      normal: {
        label: '正常食',
        desc: '五花牛舌mix瘦肉、小菜配大半碗飯',
        calories: 1420,
        protein: 78,
        carbs: 105,
        fats: 74,
      },
      heavy: {
        label: '放開食',
        desc: '任食和牛五花、芝士粟米、炸物甜品',
        calories: 2150,
        protein: 95,
        carbs: 175,
        fats: 116,
      },
    },
  },
  {
    id: 'hk_dimsum',
    name: '飲茶／點心聚餐',
    shortLabel: '飲茶點心',
    category: '茶記街坊',
    defaultMeal: 'Lunch',
    includesHint: '蝦餃、燒賣、鳳爪、腸粉、叉燒包、蘿蔔糕、炒粉麵',
    tip: '蒸點（蝦餃/牛肉球/白灼菜）最穩陣，避開鹹水角、春捲、鳳爪汁。',
    tiers: {
      light: {
        label: '節制食',
        desc: '蝦餃燒賣牛肉各少許＋灼菜走油',
        calories: 580,
        protein: 34,
        carbs: 62,
        fats: 20,
      },
      normal: {
        label: '正常食',
        desc: '約 4–5 款點心（連叉燒包／鳳爪／腸粉）',
        calories: 920,
        protein: 40,
        carbs: 102,
        fats: 38,
      },
      heavy: {
        label: '放開食',
        desc: '多款煎炸點心＋埋干炒牛河或炒麵',
        calories: 1420,
        protein: 48,
        carbs: 165,
        fats: 62,
      },
    },
  },
  {
    id: 'hk_poontchoi',
    name: '團年飯／盆菜／做節圍餐',
    shortLabel: '盆菜 / 做節',
    category: '宴會聚餐',
    defaultMeal: 'Dinner',
    includesHint: '白切雞、燒肉、燜腩仔、冬菇鮑魚、枝竹芋頭、南乳濃汁',
    tip: '底層蘿蔔芋頭會吸晒上層油汁，上層海產同去皮白切雞優先夾。',
    tiers: {
      light: {
        label: '節制食',
        desc: '去皮雞、蒸魚、上層瘦肉為主少汁',
        calories: 880,
        protein: 58,
        carbs: 62,
        fats: 42,
      },
      normal: {
        label: '正常食',
        desc: '盆菜多層各夾幾件配半碗飯',
        calories: 1380,
        protein: 68,
        carbs: 108,
        fats: 74,
      },
      heavy: {
        label: '放開食',
        desc: '連燒肉腩仔＋吸汁蘿蔔芋頭多碗飯',
        calories: 1980,
        protein: 80,
        carbs: 170,
        fats: 108,
      },
    },
  },
  {
    id: 'hk_daipaidong',
    name: '大牌檔／茶餐廳鑊氣小炒',
    shortLabel: '大牌檔小炒',
    category: '茶記街坊',
    defaultMeal: 'Dinner',
    includesHint: '咕嚕肉、椒鹽鮮魷、干炒牛河、小炒皇、西蘭花肉片、白飯',
    tip: '餐廳炒菜底油多；少點汁煮／炸漿類，每人最多 1 碗白飯。',
    tiers: {
      light: {
        label: '節制食',
        desc: '蒸蛋／清炒時菜瘦肉少油＋半碗飯',
        calories: 740,
        protein: 46,
        carbs: 78,
        fats: 26,
      },
      normal: {
        label: '正常食',
        desc: '2–3 款小炒 share＋1 碗白飯',
        calories: 1180,
        protein: 50,
        carbs: 110,
        fats: 58,
      },
      heavy: {
        label: '放開食',
        desc: '濃汁炸炒類（椒鹽/咕嚕/薯仔牛柳粒）',
        calories: 1680,
        protein: 58,
        carbs: 155,
        fats: 90,
      },
    },
  },
  {
    id: 'hk_two_dish',
    name: '兩餸飯／三餸飯（外賣盒）',
    shortLabel: '兩餸飯',
    category: '茶記街坊',
    defaultMeal: 'Lunch',
    includesHint: '蒸水蛋、炒時菜、咕嚕肉、梅菜扣肉、辣子雞、大盒白飯汁',
    tip: '記得講「少飯、走汁」；兩餸揀一蒸一瘦炒，同濃油炸炒可以差 400+ kcal。',
    tiers: {
      light: {
        label: '節制食',
        desc: '蒸水蛋／時菜瘦肉、少飯走汁',
        calories: 680,
        protein: 42,
        carbs: 78,
        fats: 20,
      },
      normal: {
        label: '正常食',
        desc: '一般兩餸（1 肉 1 菜）連正常白飯',
        calories: 980,
        protein: 46,
        carbs: 112,
        fats: 38,
      },
      heavy: {
        label: '放開食',
        desc: '三餸炸炒濃汁＋多汁大盒白飯',
        calories: 1420,
        protein: 56,
        carbs: 148,
        fats: 66,
      },
    },
  },
  {
    id: 'hk_bbq',
    name: '港式燒烤 BBQ（燒嘢食）',
    shortLabel: '港式 BBQ',
    category: '火鍋燒肉',
    defaultMeal: 'Dinner',
    includesHint: '蜜糖雞翼、腸仔、魚蛋、牛扒、金菇菜、方包、汽水',
    tip: '少搽幾層蜜糖＋主攻牛扒/雞扒/粟米，慳到超過 300 kcal 糖同油。',
    tiers: {
      light: {
        label: '節制食',
        desc: '瘦牛扒雞扒菜串、少蜜糖、走糖飲品',
        calories: 760,
        protein: 56,
        carbs: 52,
        fats: 34,
      },
      normal: {
        label: '正常食',
        desc: '雞翼腸仔丸類＋2 片方包塗蜜糖',
        calories: 1280,
        protein: 58,
        carbs: 108,
        fats: 68,
      },
      heavy: {
        label: '放開食',
        desc: '大量雞翼腸仔丸類＋連汽水多士',
        calories: 1850,
        protein: 70,
        carbs: 168,
        fats: 98,
      },
    },
  },
  {
    id: 'hk_sushi',
    name: '日本料理／壽司／Omakase',
    shortLabel: '壽司 / Omakase',
    category: '宴會聚餐',
    defaultMeal: 'Dinner',
    includesHint: '刺身、握壽司（醋飯）、茶碗蒸、麵豉湯、炸物甜品',
    tip: '壽司醋飯比想像中密（每件約 40–65 kcal），刺身＋白身魚蛋白質比例高。',
    tiers: {
      light: {
        label: '節制食',
        desc: '刺身為主＋6–8 件壽司、免炸物',
        calories: 620,
        protein: 48,
        carbs: 68,
        fats: 16,
      },
      normal: {
        label: '正常食',
        desc: '12–14 件壽司＋蒸蛋/湯（或完整 Omakase）',
        calories: 960,
        protein: 56,
        carbs: 122,
        fats: 26,
      },
      heavy: {
        label: '放開食',
        desc: '多件炙燒壽司＋天婦羅/拉麵/甜品',
        calories: 1550,
        protein: 68,
        carbs: 188,
        fats: 56,
      },
    },
  },
  {
    id: 'hk_western_party',
    name: '西式聚餐／Pizza 意粉',
    shortLabel: '西餐 / Pizza',
    category: '宴會聚餐',
    defaultMeal: 'Dinner',
    includesHint: '凱撒沙律、意粉/燉飯、Pizza、炸薯條雞翼、甜品',
    tip: '紅醬或清炒意粉較忌廉汁輕好多，頭盤炸物同朋友分一份就好。',
    tiers: {
      light: {
        label: '節制食',
        desc: '烤雞／牛扒配沙律少醬、少量薯菜',
        calories: 680,
        protein: 54,
        carbs: 48,
        fats: 28,
      },
      normal: {
        label: '正常食',
        desc: '半份意粉／2 片 Pizza＋少量頭盤',
        calories: 1150,
        protein: 48,
        carbs: 118,
        fats: 52,
      },
      heavy: {
        label: '放開食',
        desc: '3–4 片 Pizza＋炸物小食＋甜品',
        calories: 1720,
        protein: 62,
        carbs: 178,
        fats: 82,
      },
    },
  },
  {
    id: 'hk_happy_hour',
    name: 'Happy Hour／飲酒應酬（酒＋小食）',
    shortLabel: '飲酒應酬',
    category: '飲酒應酬',
    defaultMeal: 'Snack',
    includesHint: '啤酒、紅白酒、威士忌梳打、炸薯條、雞翼、花生果仁',
    tip: '酒精熱量約 7 kcal/g，揀威士忌梳打或 Dry Wine 較雞尾酒／啤酒易控。',
    tiers: {
      light: {
        label: '淺酌',
        desc: '2 杯啤酒／紅酒＋少量果仁或無小食',
        calories: 360,
        protein: 6,
        carbs: 26,
        fats: 8,
      },
      normal: {
        label: '正常聚飲',
        desc: '3–4 杯酒＋share 炸薯條／小食',
        calories: 780,
        protein: 18,
        carbs: 64,
        fats: 32,
      },
      heavy: {
        label: '飲大少少',
        desc: '多杯雞尾酒／啤酒＋大量佐酒炸物',
        calories: 1350,
        protein: 28,
        carbs: 112,
        fats: 58,
      },
    },
  },
];
