import { FoodItem } from './types';

export const CFS_OTHERS_DB: FoodItem[] = [
  // Dairy
  { id: 'cfs_o1', name: 'Whole Milk 全脂奶', calories: 61, protein: 3.2, carbs: 4.8, fats: 3.3, isFavorite: false, category: 'Dairy', baseAmount: 100, unit: 'ml' },
  { id: 'cfs_o2', name: 'Condensed Milk (Sweetened) 煉奶', calories: 321, protein: 7.9, carbs: 54.0, fats: 8.7, isFavorite: false, category: 'Dairy', baseAmount: 100, unit: 'g' },
  { id: 'cfs_o3', name: 'Evaporated Milk 花奶', calories: 135, protein: 6.8, carbs: 9.5, fats: 7.8, isFavorite: false, category: 'Dairy', baseAmount: 100, unit: 'g' },
  { id: 'cfs_o4', name: 'Soya Milk (with sugar) 豆漿', calories: 52, protein: 2.8, carbs: 6.5, fats: 1.6, isFavorite: false, category: 'Drinks', baseAmount: 100, unit: 'ml' },

  // Fats & Oils
  { id: 'cfs_o5', name: 'Peanut Oil 花生油', calories: 884, protein: 0.0, carbs: 0.0, fats: 100.0, isFavorite: false, category: 'Fats', baseAmount: 100, unit: 'ml' },
  { id: 'cfs_o6', name: 'Butter (Unsalted) 牛油', calories: 717, protein: 0.8, carbs: 0.1, fats: 81.0, isFavorite: false, category: 'Fats', baseAmount: 100, unit: 'g' },
  { id: 'cfs_o7', name: 'Lard 豬油', calories: 900, protein: 0.0, carbs: 0.0, fats: 100.0, isFavorite: false, category: 'Fats', baseAmount: 100, unit: 'g' },

  // Local Drinks
  { id: 'cfs_o8', name: 'HK Style Milk Tea 港式奶茶', calories: 140, protein: 3.0, carbs: 18.0, fats: 6.0, isFavorite: false, category: 'Drinks', baseAmount: 1, unit: 'cup' },
  { id: 'cfs_o9', name: 'Iced Lemon Tea (with sugar) 凍檸茶', calories: 120, protein: 0.1, carbs: 30.0, fats: 0.1, isFavorite: false, category: 'Drinks', baseAmount: 1, unit: 'cup' },
  { id: 'cfs_o10', name: 'Yuen Yeung (Coffee & Tea mix) 鴛鴦', calories: 145, protein: 3.2, carbs: 19.0, fats: 6.0, isFavorite: false, category: 'Drinks', baseAmount: 1, unit: 'cup' },
  { id: 'cfs_o11', name: 'Ovaltine (Hot) 阿華田', calories: 155, protein: 4.5, carbs: 28.0, fats: 2.8, isFavorite: false, category: 'Drinks', baseAmount: 1, unit: 'cup' }
];