import { FoodItem } from './types';

/**
 * Data derived from CFS RAFS No. 01/03: Nutrient Values of Chinese Dim Sum.
 * Values are standardized to 100g based on average nutritional profiles of analyzed samples.
 */
export const CFS_DIMSUM: FoodItem[] = [
  // --- Steamed Dim Sum ---
  { id: 'cfs_ds_01', name: 'Steamed Shrimp Dumpling (Har Gow) 蝦餃', calories: 170, protein: 8.8, carbs: 18.0, fats: 7.1, isFavorite: false, category: 'Snacks', baseAmount: 100, unit: 'g' },
  { id: 'cfs_ds_02', name: 'Steamed Pork Dumpling (Siu Mai) 燒賣', calories: 250, protein: 11.0, carbs: 7.8, fats: 19.0, isFavorite: false, category: 'Snacks', baseAmount: 100, unit: 'g' },
  { id: 'cfs_ds_03', name: 'Steamed BBQ Pork Bun (Char Siu Bao) 叉燒包', calories: 260, protein: 7.8, carbs: 44.0, fats: 5.8, isFavorite: false, category: 'Snacks', baseAmount: 100, unit: 'g' },
  { id: 'cfs_ds_04', name: 'Steamed Beef Ball (with bean curd skin) 山竹牛肉', calories: 160, protein: 12.0, carbs: 6.1, fats: 9.8, isFavorite: false, category: 'Snacks', baseAmount: 100, unit: 'g' },
  { id: 'cfs_ds_05', name: 'Steamed Chicken Claw with Black Bean Sauce 豉汁鳳爪', calories: 220, protein: 14.0, carbs: 5.0, fats: 16.0, isFavorite: false, category: 'Snacks', baseAmount: 100, unit: 'g' },
  { id: 'cfs_ds_06', name: 'Steamed Spare Rib with Black Bean Sauce 豉汁排骨', calories: 240, protein: 14.0, carbs: 1.4, fats: 20.0, isFavorite: false, category: 'Snacks', baseAmount: 100, unit: 'g' },
  { id: 'cfs_ds_07', name: 'Sticky Rice in Lotus Leaf (Lo Mai Gai) 糯米雞', calories: 210, protein: 6.4, carbs: 28.0, fats: 8.1, isFavorite: false, category: 'Snacks', baseAmount: 100, unit: 'g' },
  { id: 'cfs_ds_08', name: 'Steamed Cantonese Sponge Cake (Ma Lai Go) 馬拉糕', calories: 310, protein: 5.6, carbs: 48.0, fats: 11.0, isFavorite: false, category: 'Snacks', baseAmount: 100, unit: 'g' },
  { id: 'cfs_ds_09', name: 'Steamed Chiu Chow Dumpling 潮州粉果', calories: 170, protein: 4.8, carbs: 25.0, fats: 5.6, isFavorite: false, category: 'Snacks', baseAmount: 100, unit: 'g' },

  // --- Rice Rolls (Cheung Fun) ---
  { id: 'cfs_ds_10', name: 'Steamed Rice Roll with Shrimp 蝦腸', calories: 79, protein: 3.4, carbs: 14.0, fats: 1.0, isFavorite: false, category: 'Snacks', baseAmount: 100, unit: 'g' },
  { id: 'cfs_ds_11', name: 'Steamed Rice Roll with Beef 牛肉腸', calories: 100, protein: 4.3, carbs: 14.0, fats: 3.0, isFavorite: false, category: 'Snacks', baseAmount: 100, unit: 'g' },
  { id: 'cfs_ds_12', name: 'Steamed Rice Roll with BBQ Pork 叉燒腸', calories: 110, protein: 3.5, carbs: 18.0, fats: 2.7, isFavorite: false, category: 'Snacks', baseAmount: 100, unit: 'g' },

  // --- Fried / Baked / Other ---
  { id: 'cfs_ds_13', name: 'Deep-fried Spring Roll 春卷', calories: 300, protein: 5.3, carbs: 29.0, fats: 18.0, isFavorite: false, category: 'Snacks', baseAmount: 100, unit: 'g' },
  { id: 'cfs_ds_14', name: 'Deep-fried Taro Dumpling 蜂巢炸芋角', calories: 320, protein: 4.2, carbs: 25.0, fats: 23.0, isFavorite: false, category: 'Snacks', baseAmount: 100, unit: 'g' },
  { id: 'cfs_ds_15', name: 'Pan-fried Turnip Cake 煎蘿蔔糕', calories: 130, protein: 4.3, carbs: 14.0, fats: 6.2, isFavorite: false, category: 'Snacks', baseAmount: 100, unit: 'g' },
  { id: 'cfs_ds_16', name: 'Baked Egg Tart 蛋撻', calories: 310, protein: 4.8, carbs: 35.0, fats: 17.0, isFavorite: false, category: 'Snacks', baseAmount: 100, unit: 'g' },
  { id: 'cfs_ds_17', name: 'Deep-fried Sesame Ball (Jin Deui) 煎堆', calories: 380, protein: 4.7, carbs: 54.0, fats: 16.0, isFavorite: false, category: 'Snacks', baseAmount: 100, unit: 'g' }
];
