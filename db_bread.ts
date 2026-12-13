import { FoodItem } from './types';

/**
 * Bread & Bakery Staples Database
 * Sourced from approximate USDA standard reference values.
 * Values are primarily per 100g for accurate scaling in the app.
 */
export const BREAD_DB: FoodItem[] = [
  // --- Sliced Breads ---
  { id: 'brd_01', name: 'White Bread (Sliced) 白麵包', calories: 265, protein: 9.0, carbs: 49.0, fats: 3.2, isFavorite: false, category: 'Grains', baseAmount: 100, unit: 'g' },
  { id: 'brd_02', name: 'Whole Wheat Bread 全麥麵包', calories: 247, protein: 13.0, carbs: 41.0, fats: 3.4, isFavorite: false, category: 'Grains', baseAmount: 100, unit: 'g' },
  { id: 'brd_03', name: 'Multi-Grain Bread 雜糧麵包', calories: 265, protein: 10.0, carbs: 43.0, fats: 4.2, isFavorite: false, category: 'Grains', baseAmount: 100, unit: 'g' },
  { id: 'brd_04', name: 'Rye Bread 黑麥麵包', calories: 259, protein: 8.5, carbs: 48.0, fats: 3.3, isFavorite: false, category: 'Grains', baseAmount: 100, unit: 'g' },
  { id: 'brd_05', name: 'Pumpernickel Bread 德式黑麵包', calories: 250, protein: 9.0, carbs: 48.0, fats: 3.1, isFavorite: false, category: 'Grains', baseAmount: 100, unit: 'g' },

  // --- Artisan & Rolls ---
  { id: 'brd_06', name: 'Sourdough Bread 酸種麵包', calories: 289, protein: 12.0, carbs: 56.0, fats: 1.2, isFavorite: false, category: 'Grains', baseAmount: 100, unit: 'g' },
  { id: 'brd_07', name: 'Baguette / French Bread 法式長棍麵包', calories: 272, protein: 11.0, carbs: 52.0, fats: 1.5, isFavorite: false, category: 'Grains', baseAmount: 100, unit: 'g' },
  { id: 'brd_08', name: 'Ciabatta 意式拖鞋麵包', calories: 260, protein: 9.0, carbs: 51.0, fats: 2.5, isFavorite: false, category: 'Grains', baseAmount: 100, unit: 'g' },
  { id: 'brd_09', name: 'Focaccia (Plain) 意式香草麵包', calories: 249, protein: 8.8, carbs: 36.0, fats: 7.9, isFavorite: false, category: 'Grains', baseAmount: 100, unit: 'g' },
  { id: 'brd_10', name: 'Brioche 布里歐修麵包', calories: 350, protein: 9.0, carbs: 45.0, fats: 14.0, isFavorite: false, category: 'Grains', baseAmount: 100, unit: 'g' },

  // --- Bagels & English Muffins ---
  { id: 'brd_11', name: 'Bagel (Plain) 貝果', calories: 250, protein: 10.0, carbs: 49.0, fats: 1.5, isFavorite: false, category: 'Grains', baseAmount: 100, unit: 'g' },
  { id: 'brd_12', name: 'English Muffin (Plain) 英式瑪芬', calories: 235, protein: 8.0, carbs: 46.0, fats: 1.8, isFavorite: false, category: 'Grains', baseAmount: 100, unit: 'g' },
  { id: 'brd_13', name: 'Croissant (Plain) 牛角包', calories: 406, protein: 8.2, carbs: 45.8, fats: 21.0, isFavorite: false, category: 'Grains', baseAmount: 100, unit: 'g' },

  // --- Wraps & Flatbreads ---
  { id: 'brd_14', name: 'Pita Bread (Whole Wheat) 彼得包', calories: 232, protein: 9.0, carbs: 45.0, fats: 1.2, isFavorite: false, category: 'Grains', baseAmount: 100, unit: 'g' },
  { id: 'brd_15', name: 'Flour Tortilla 墨西哥薄餅', calories: 312, protein: 8.0, carbs: 50.0, fats: 8.5, isFavorite: false, category: 'Grains', baseAmount: 100, unit: 'g' },
  { id: 'brd_16', name: 'Naan (Plain) 印度烤餅', calories: 310, protein: 9.0, carbs: 51.0, fats: 7.5, isFavorite: false, category: 'Grains', baseAmount: 100, unit: 'g' }
];