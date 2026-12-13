import { FoodItem } from './types';

/**
 * Data sourced from CFS: Nutrient Values of Non-alcoholic Beverages in Hong Kong
 * All values are per 100ml unless otherwise specified.
 */
export const CFS_BEVERAGES: FoodItem[] = [
  // --- Tea with Milk (HK Style) ---
  { id: 'cfs_bv_01', name: 'HK Style Milk Tea (Regular) 港式奶茶 (普通)', calories: 58, protein: 1.3, carbs: 7.7, fats: 2.6, isFavorite: false, category: 'Drinks', baseAmount: 100, unit: 'ml' },
  { id: 'cfs_bv_02', name: 'HK Style Milk Tea (No Sugar) 港式奶茶 (走甜)', calories: 33, protein: 1.3, carbs: 1.8, fats: 2.6, isFavorite: false, category: 'Drinks', baseAmount: 100, unit: 'ml' },
  { id: 'cfs_bv_03', name: 'Yuen Yeung (Regular) 鴛鴦 (普通)', calories: 60, protein: 1.4, carbs: 8.0, fats: 2.6, isFavorite: false, category: 'Drinks', baseAmount: 100, unit: 'ml' },
  { id: 'cfs_bv_04', name: 'Yuen Yeung (No Sugar) 鴛鴦 (走甜)', calories: 35, protein: 1.4, carbs: 1.9, fats: 2.6, isFavorite: false, category: 'Drinks', baseAmount: 100, unit: 'ml' },

  // --- Coffee ---
  { id: 'cfs_bv_05', name: 'Coffee with Milk (Regular) 咖啡連奶 (普通)', calories: 63, protein: 1.3, carbs: 8.5, fats: 2.7, isFavorite: false, category: 'Drinks', baseAmount: 100, unit: 'ml' },
  { id: 'cfs_bv_06', name: 'Coffee with Milk (No Sugar) 咖啡連奶 (走甜)', calories: 38, protein: 1.3, carbs: 2.4, fats: 2.7, isFavorite: false, category: 'Drinks', baseAmount: 100, unit: 'ml' },

  // --- Lemon Drinks ---
  { id: 'cfs_bv_07', name: 'Iced Lemon Tea (Regular) 凍檸檬茶 (普通)', calories: 33, protein: 0.1, carbs: 8.2, fats: 0.0, isFavorite: false, category: 'Drinks', baseAmount: 100, unit: 'ml' },
  { id: 'cfs_bv_08', name: 'Iced Lemon Tea (No Sugar) 凍檸檬茶 (走甜)', calories: 2, protein: 0.1, carbs: 0.4, fats: 0.0, isFavorite: false, category: 'Drinks', baseAmount: 100, unit: 'ml' },
  { id: 'cfs_bv_09', name: 'Iced Lemon Water (Regular) 凍檸檬水 (普通)', calories: 30, protein: 0.1, carbs: 7.5, fats: 0.0, isFavorite: false, category: 'Drinks', baseAmount: 100, unit: 'ml' },
  { id: 'cfs_bv_10', name: 'Iced Lemon Water (No Sugar) 凍檸檬水 (走甜)', calories: 1, protein: 0.1, carbs: 0.2, fats: 0.0, isFavorite: false, category: 'Drinks', baseAmount: 100, unit: 'ml' },

  // --- Malt and Chocolate Drinks ---
  { id: 'cfs_bv_11', name: 'Chocolate Drink (Hot) 朱古力飲品 (熱)', calories: 73, protein: 1.6, carbs: 10.0, fats: 3.2, isFavorite: false, category: 'Drinks', baseAmount: 100, unit: 'ml' },
  { id: 'cfs_bv_12', name: 'Horlicks (Hot, Regular) 呵叻 (普通)', calories: 65, protein: 1.5, carbs: 11.0, fats: 1.8, isFavorite: false, category: 'Drinks', baseAmount: 100, unit: 'ml' },
  { id: 'cfs_bv_13', name: 'Ovaltine (Hot, Regular) 阿華田 (普通)', calories: 68, protein: 1.4, carbs: 12.0, fats: 1.6, isFavorite: false, category: 'Drinks', baseAmount: 100, unit: 'ml' },

  // --- Other Local Favorites ---
  { id: 'cfs_bv_14', name: 'Honey Lemon (Hot) 檸檬蜜 (熱)', calories: 48, protein: 0.1, carbs: 12.0, fats: 0.0, isFavorite: false, category: 'Drinks', baseAmount: 100, unit: 'ml' },
  { id: 'cfs_bv_15', name: 'Watercress Honey (Hot) 西洋菜蜜 (熱)', calories: 45, protein: 0.1, carbs: 11.0, fats: 0.0, isFavorite: false, category: 'Drinks', baseAmount: 100, unit: 'ml' },
  { id: 'cfs_bv_16', name: 'Citron Tea (Hot) 柚子茶 (熱)', calories: 55, protein: 0.1, carbs: 13.5, fats: 0.0, isFavorite: false, category: 'Drinks', baseAmount: 100, unit: 'ml' },
  { id: 'cfs_bv_17', name: 'Red Bean Ice 紅豆冰 (1杯)', calories: 260, protein: 4.5, carbs: 52.0, fats: 4.0, isFavorite: false, category: 'Drinks', baseAmount: 1, unit: 'cup' },

  // --- Soy Milk and Others ---
  { id: 'cfs_bv_18', name: 'Soy Milk (Pre-packaged) 豆漿 (包裝)', calories: 52, protein: 2.8, carbs: 6.5, fats: 1.6, isFavorite: false, category: 'Drinks', baseAmount: 100, unit: 'ml' },
  { id: 'cfs_bv_19', name: 'Soy Milk (Low Sugar) 豆漿 (低糖)', calories: 35, protein: 2.8, carbs: 3.5, fats: 1.6, isFavorite: false, category: 'Drinks', baseAmount: 100, unit: 'ml' },
  { id: 'cfs_bv_20', name: 'Black Soy Milk 黑豆漿', calories: 48, protein: 3.0, carbs: 5.5, fats: 1.5, isFavorite: false, category: 'Drinks', baseAmount: 100, unit: 'ml' },

  // --- Soft Drinks and Juices ---
  { id: 'cfs_bv_21', name: 'Cola 可樂', calories: 42, protein: 0.0, carbs: 10.6, fats: 0.0, isFavorite: false, category: 'Drinks', baseAmount: 100, unit: 'ml' },
  { id: 'cfs_bv_22', name: 'Orange Juice 橙汁', calories: 45, protein: 0.7, carbs: 10.4, fats: 0.1, isFavorite: false, category: 'Drinks', baseAmount: 100, unit: 'ml' },
  { id: 'cfs_bv_23', name: 'Apple Juice 蘋果汁', calories: 46, protein: 0.1, carbs: 11.3, fats: 0.1, isFavorite: false, category: 'Drinks', baseAmount: 100, unit: 'ml' },
  { id: 'cfs_bv_24', name: 'Sugarcane Juice 蔗汁', calories: 55, protein: 0.2, carbs: 13.5, fats: 0.1, isFavorite: false, category: 'Drinks', baseAmount: 100, unit: 'ml' },
  { id: 'cfs_bv_25', name: 'Distilled Water 蒸餾水', calories: 0, protein: 0.0, carbs: 0.0, fats: 0.0, isFavorite: false, category: 'Drinks', baseAmount: 100, unit: 'ml' }
];