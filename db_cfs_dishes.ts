import { FoodItem } from './types';

export const CFS_DISHES_DB: FoodItem[] = [
  // Siu Mei
  { id: 'cfs_d1', name: 'Char Siu (Roasted Pork) 叉燒', calories: 240, protein: 22.0, carbs: 6.0, fats: 14.0, isFavorite: false, category: 'Protein', baseAmount: 100, unit: 'g' },
  { id: 'cfs_d2', name: 'Roasted Goose 燒鵝', calories: 300, protein: 18.0, carbs: 2.0, fats: 24.0, isFavorite: false, category: 'Protein', baseAmount: 100, unit: 'g' },
  { id: 'cfs_d3', name: 'Roasted Pork (Siu Yuk) 燒肉', calories: 360, protein: 15.0, carbs: 1.0, fats: 32.0, isFavorite: false, category: 'Protein', baseAmount: 100, unit: 'g' },

  // Dim Sum
  { id: 'cfs_d4', name: 'Shrimp Dumpling (Har Gow) 蝦餃', calories: 40, protein: 2.0, carbs: 4.5, fats: 1.5, isFavorite: false, category: 'Snacks', baseAmount: 1, unit: 'pcs' },
  { id: 'cfs_d5', name: 'Pork Siu Mai 燒賣', calories: 45, protein: 2.5, carbs: 3.0, fats: 2.8, isFavorite: false, category: 'Snacks', baseAmount: 1, unit: 'pcs' },
  { id: 'cfs_d6', name: 'Char Siu Bun (Steamed) 叉燒包', calories: 150, protein: 5.5, carbs: 25.0, fats: 3.5, isFavorite: false, category: 'Snacks', baseAmount: 1, unit: 'pcs' },
  { id: 'cfs_d7', name: 'Turnip Cake (Pan Fried) 煎蘿蔔糕', calories: 130, protein: 3.0, carbs: 14.0, fats: 7.0, isFavorite: false, category: 'Snacks', baseAmount: 1, unit: 'pcs' },
  
  // Cooked Dishes
  { id: 'cfs_d8', name: 'Beef Ho Fun (Dry Fried) 乾炒牛河', calories: 970, protein: 28.0, carbs: 105.0, fats: 48.0, isFavorite: false, category: 'Main', baseAmount: 1, unit: 'plate' },
  { id: 'cfs_d9', name: 'Baked Pork Chop Rice 焗豬扒飯', calories: 1300, protein: 45.0, carbs: 140.0, fats: 62.0, isFavorite: false, category: 'Main', baseAmount: 1, unit: 'plate' },
  { id: 'cfs_d10', name: 'Wonton Noodles in Soup 雲吞麵', calories: 360, protein: 18.0, carbs: 54.0, fats: 8.0, isFavorite: false, category: 'Main', baseAmount: 1, unit: 'bowl' },
  { id: 'cfs_d11', name: 'Sweet and Sour Pork 咕嚕肉', calories: 420, protein: 16.0, carbs: 32.0, fats: 25.0, isFavorite: false, category: 'Main', baseAmount: 100, unit: 'g' },
  { id: 'cfs_d12', name: 'Mapo Tofu 麻婆豆腐', calories: 120, protein: 8.5, carbs: 6.0, fats: 7.0, isFavorite: false, category: 'Main', baseAmount: 100, unit: 'g' }
];