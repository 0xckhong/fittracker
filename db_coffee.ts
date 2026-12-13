import { FoodItem } from './types';

/**
 * Specialty Coffee & Cafe Database
 * Includes standard espresso-based drinks with common milk variants.
 * Values are averages for a standard "Small/Medium" (approx 240ml/8oz) serving.
 */
export const COFFEE_DB: FoodItem[] = [
  // --- Pure Coffee ---
  { id: 'coffee_01', name: 'Espresso (Single) 濃縮咖啡', calories: 2, protein: 0.1, carbs: 0, fats: 0, isFavorite: false, category: 'Drinks', baseAmount: 30, unit: 'ml' },
  { id: 'coffee_02', name: 'Americano (Black) 美式咖啡', calories: 5, protein: 0.3, carbs: 0, fats: 0, isFavorite: false, category: 'Drinks', baseAmount: 240, unit: 'ml' },
  { id: 'coffee_03', name: 'Cold Brew (Black) 冷萃咖啡', calories: 5, protein: 0.4, carbs: 0, fats: 0, isFavorite: false, category: 'Drinks', baseAmount: 240, unit: 'ml' },

  // --- Lattes (Various Milks) ---
  { id: 'coffee_04', name: 'Latte (Whole Milk) 鮮奶咖啡 (全脂奶)', calories: 120, protein: 6.5, carbs: 9.2, fats: 6.2, isFavorite: false, category: 'Drinks', baseAmount: 240, unit: 'ml' },
  { id: 'coffee_05', name: 'Latte (Skimmed Milk) 鮮奶咖啡 (脫脂奶)', calories: 75, protein: 6.6, carbs: 9.5, fats: 0.2, isFavorite: false, category: 'Drinks', baseAmount: 240, unit: 'ml' },
  { id: 'coffee_06', name: 'Latte (Oat Milk) 鮮奶咖啡 (燕麥奶)', calories: 130, protein: 2.1, carbs: 16.5, fats: 5.5, isFavorite: false, category: 'Drinks', baseAmount: 240, unit: 'ml' },
  { id: 'coffee_07', name: 'Latte (Soy Milk) 鮮奶咖啡 (豆奶)', calories: 95, protein: 5.5, carbs: 7.2, fats: 4.2, isFavorite: false, category: 'Drinks', baseAmount: 240, unit: 'ml' },

  // --- Cappuccino & Flat White ---
  { id: 'coffee_08', name: 'Cappuccino (Whole Milk) 泡沫咖啡', calories: 95, protein: 5.2, carbs: 7.8, fats: 5.1, isFavorite: false, category: 'Drinks', baseAmount: 240, unit: 'ml' },
  { id: 'coffee_09', name: 'Flat White (Whole Milk) 意式鮮奶咖啡', calories: 110, protein: 6.1, carbs: 8.5, fats: 5.8, isFavorite: false, category: 'Drinks', baseAmount: 240, unit: 'ml' },

  // --- Specialty / Sweetened ---
  { id: 'coffee_10', name: 'Caffe Mocha (Whole Milk) 朱古力咖啡', calories: 230, protein: 7.5, carbs: 28.5, fats: 8.5, isFavorite: false, category: 'Drinks', baseAmount: 240, unit: 'ml' },
  { id: 'coffee_11', name: 'Caramel Macchiato 焦糖瑪奇朵', calories: 190, protein: 5.8, carbs: 26.2, fats: 5.5, isFavorite: false, category: 'Drinks', baseAmount: 240, unit: 'ml' },
  { id: 'coffee_12', name: 'Dirty Coffee (Ristretto + Cold Milk)', calories: 145, protein: 6.8, carbs: 9.5, fats: 8.2, isFavorite: false, category: 'Drinks', baseAmount: 200, unit: 'ml' },

  // --- Instant & Mixes ---
  { id: 'coffee_13', name: 'Black Instant Coffee 即溶黑咖啡', calories: 4, protein: 0.2, carbs: 0.5, fats: 0, isFavorite: false, category: 'Drinks', baseAmount: 2, unit: 'g' },
  { id: 'coffee_14', name: '3-in-1 Coffee Mix (1 sachet) 三合一咖啡', calories: 75, protein: 0.8, carbs: 12.5, fats: 2.4, isFavorite: false, category: 'Drinks', baseAmount: 1, unit: 'pcs' },
  { id: 'coffee_15', name: 'Vietnamese Drip Coffee (w/ Condensed Milk) 越南咖啡', calories: 210, protein: 4.2, carbs: 32.5, fats: 7.5, isFavorite: false, category: 'Drinks', baseAmount: 180, unit: 'ml' }
];