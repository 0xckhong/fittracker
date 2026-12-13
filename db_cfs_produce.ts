import { FoodItem } from './types';

export const CFS_PRODUCE_DB: FoodItem[] = [
  // Vegetables
  { id: 'cfs_v1', name: 'Choy Sum (Boiled) 菜心', calories: 16, protein: 1.5, carbs: 2.5, fats: 0.2, isFavorite: false, category: 'Vegetables', baseAmount: 100, unit: 'g' },
  { id: 'cfs_v2', name: 'Bok Choy (Boiled) 白菜', calories: 12, protein: 1.2, carbs: 2.0, fats: 0.2, isFavorite: false, category: 'Vegetables', baseAmount: 100, unit: 'g' },
  { id: 'cfs_v3', name: 'Chinese Gai Lan (Boiled) 芥蘭', calories: 22, protein: 1.8, carbs: 3.8, fats: 0.4, isFavorite: false, category: 'Vegetables', baseAmount: 100, unit: 'g' },
  { id: 'cfs_v4', name: 'Broccoli (Boiled) 西蘭花', calories: 35, protein: 2.4, carbs: 7.0, fats: 0.4, isFavorite: false, category: 'Vegetables', baseAmount: 100, unit: 'g' },
  { id: 'cfs_v5', name: 'Chinese Cabbage (Siu Pak Choy) 小白菜', calories: 14, protein: 1.3, carbs: 2.2, fats: 0.2, isFavorite: false, category: 'Vegetables', baseAmount: 100, unit: 'g' },
  { id: 'cfs_v6', name: 'Water Spinach (Boiled) 蕹菜/通菜', calories: 19, protein: 2.0, carbs: 3.0, fats: 0.3, isFavorite: false, category: 'Vegetables', baseAmount: 100, unit: 'g' },

  // Fruits
  { id: 'cfs_f1', name: 'Apple (with skin) 蘋果', calories: 52, protein: 0.3, carbs: 14.0, fats: 0.2, isFavorite: false, category: 'Fruits', baseAmount: 100, unit: 'g' },
  { id: 'cfs_f2', name: 'Orange 橙', calories: 47, protein: 0.9, carbs: 12.0, fats: 0.1, isFavorite: false, category: 'Fruits', baseAmount: 100, unit: 'g' },
  { id: 'cfs_f3', name: 'Banana 香蕉', calories: 89, protein: 1.1, carbs: 23.0, fats: 0.3, isFavorite: false, category: 'Fruits', baseAmount: 100, unit: 'g' },
  { id: 'cfs_f4', name: 'Watermelon 西瓜', calories: 30, protein: 0.6, carbs: 7.5, fats: 0.1, isFavorite: false, category: 'Fruits', baseAmount: 100, unit: 'g' },
  { id: 'cfs_f5', name: 'Grapes 葡萄', calories: 69, protein: 0.7, carbs: 18.0, fats: 0.2, isFavorite: false, category: 'Fruits', baseAmount: 100, unit: 'g' },
  
  // Legumes/Soy
  { id: 'cfs_l1', name: 'Firm Tofu 豆腐 (硬)', calories: 85, protein: 10.0, carbs: 1.5, fats: 4.8, isFavorite: false, category: 'Protein', baseAmount: 100, unit: 'g' },
  { id: 'cfs_l2', name: 'Soft Tofu 豆腐 (嫩)', calories: 55, protein: 5.5, carbs: 1.2, fats: 3.2, isFavorite: false, category: 'Protein', baseAmount: 100, unit: 'g' },
  { id: 'cfs_l3', name: 'Soya Bean (Boiled) 黃豆', calories: 173, protein: 16.5, carbs: 10.0, fats: 9.0, isFavorite: false, category: 'Protein', baseAmount: 100, unit: 'g' }
];