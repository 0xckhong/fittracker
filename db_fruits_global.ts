import { FoodItem } from './types';

/**
 * Global Fruit Nutrition Database
 * Standardized to 100g portions for precision logging.
 */
export const FRUITS_GLOBAL_DB: FoodItem[] = [
  // --- Berries ---
  { id: 'f_glo_1', name: 'Strawberries 草莓', calories: 32, protein: 0.7, carbs: 7.7, fats: 0.3, isFavorite: false, category: 'Fruits', baseAmount: 100, unit: 'g' },
  { id: 'f_glo_2', name: 'Blueberries 藍莓', calories: 57, protein: 0.7, carbs: 14.5, fats: 0.3, isFavorite: false, category: 'Fruits', baseAmount: 100, unit: 'g' },
  { id: 'f_glo_3', name: 'Raspberries 紅桑子', calories: 52, protein: 1.2, carbs: 11.9, fats: 0.7, isFavorite: false, category: 'Fruits', baseAmount: 100, unit: 'g' },
  { id: 'f_glo_4', name: 'Blackberries 黑莓', calories: 43, protein: 1.4, carbs: 9.6, fats: 0.5, isFavorite: false, category: 'Fruits', baseAmount: 100, unit: 'g' },
  { id: 'f_glo_5', name: 'Cranberries 小紅莓', calories: 46, protein: 0.4, carbs: 12.2, fats: 0.1, isFavorite: false, category: 'Fruits', baseAmount: 100, unit: 'g' },

  // --- Tropical & Exotic ---
  { id: 'f_glo_6', name: 'Mango (Honey) 芒果 (呂宋芒)', calories: 60, protein: 0.8, carbs: 15.0, fats: 0.4, isFavorite: false, category: 'Fruits', baseAmount: 100, unit: 'g' },
  { id: 'f_glo_7', name: 'Pineapple 菠蘿', calories: 50, protein: 0.5, carbs: 13.1, fats: 0.1, isFavorite: false, category: 'Fruits', baseAmount: 100, unit: 'g' },
  { id: 'f_glo_8', name: 'Kiwi Fruit 奇異果', calories: 61, protein: 1.1, carbs: 14.7, fats: 0.5, isFavorite: false, category: 'Fruits', baseAmount: 100, unit: 'g' },
  { id: 'f_glo_9', name: 'Dragon Fruit (Red) 紅肉火龍果', calories: 60, protein: 1.2, carbs: 13.0, fats: 0.4, isFavorite: false, category: 'Fruits', baseAmount: 100, unit: 'g' },
  { id: 'f_glo_10', name: 'Durian 榴槤', calories: 147, protein: 1.5, carbs: 27.1, fats: 5.3, isFavorite: false, category: 'Fruits', baseAmount: 100, unit: 'g' },
  { id: 'f_glo_11', name: 'Mangosteen 山竹', calories: 73, protein: 0.4, carbs: 17.9, fats: 0.6, isFavorite: false, category: 'Fruits', baseAmount: 100, unit: 'g' },
  { id: 'f_glo_12', name: 'Lychee 荔枝', calories: 66, protein: 0.8, carbs: 16.5, fats: 0.4, isFavorite: false, category: 'Fruits', baseAmount: 100, unit: 'g' },
  { id: 'f_glo_13', name: 'Longan 龍眼', calories: 60, protein: 1.3, carbs: 15.1, fats: 0.1, isFavorite: false, category: 'Fruits', baseAmount: 100, unit: 'g' },
  { id: 'f_glo_14', name: 'Passion Fruit 百香果', calories: 97, protein: 2.2, carbs: 23.4, fats: 0.7, isFavorite: false, category: 'Fruits', baseAmount: 100, unit: 'g' },
  { id: 'f_glo_15', name: 'Papaya 木瓜', calories: 43, protein: 0.5, carbs: 10.8, fats: 0.3, isFavorite: false, category: 'Fruits', baseAmount: 100, unit: 'g' },
  { id: 'f_glo_16', name: 'Guava 番石榴', calories: 68, protein: 2.6, carbs: 14.3, fats: 1.0, isFavorite: false, category: 'Fruits', baseAmount: 100, unit: 'g' },
  { id: 'f_glo_17', name: 'Starfruit 楊桃', calories: 31, protein: 1.0, carbs: 6.7, fats: 0.3, isFavorite: false, category: 'Fruits', baseAmount: 100, unit: 'g' },

  // --- Stone Fruits ---
  { id: 'f_glo_18', name: 'Peach 桃', calories: 39, protein: 0.9, carbs: 9.5, fats: 0.3, isFavorite: false, category: 'Fruits', baseAmount: 100, unit: 'g' },
  { id: 'f_glo_19', name: 'Plum 李子', calories: 46, protein: 0.7, carbs: 11.4, fats: 0.3, isFavorite: false, category: 'Fruits', baseAmount: 100, unit: 'g' },
  { id: 'f_glo_20', name: 'Nectarine 油桃', calories: 44, protein: 1.1, carbs: 10.6, fats: 0.3, isFavorite: false, category: 'Fruits', baseAmount: 100, unit: 'g' },
  { id: 'f_glo_21', name: 'Cherry (Sweet) 櫻桃', calories: 63, protein: 1.1, carbs: 16.0, fats: 0.2, isFavorite: false, category: 'Fruits', baseAmount: 100, unit: 'g' },
  { id: 'f_glo_22', name: 'Apricot 杏子', calories: 48, protein: 1.4, carbs: 11.1, fats: 0.4, isFavorite: false, category: 'Fruits', baseAmount: 100, unit: 'g' },

  // --- Citrus ---
  { id: 'f_glo_23', name: 'Orange 橙', calories: 47, protein: 0.9, carbs: 11.8, fats: 0.1, isFavorite: false, category: 'Fruits', baseAmount: 100, unit: 'g' },
  { id: 'f_glo_24', name: 'Grapefruit 葡萄柚', calories: 42, protein: 0.8, carbs: 10.7, fats: 0.1, isFavorite: false, category: 'Fruits', baseAmount: 100, unit: 'g' },
  { id: 'f_glo_25', name: 'Pomelo 沙田柚', calories: 38, protein: 0.8, carbs: 9.6, fats: 0.0, isFavorite: false, category: 'Fruits', baseAmount: 100, unit: 'g' },
  { id: 'f_glo_26', name: 'Lemon 檸檬', calories: 29, protein: 1.1, carbs: 9.3, fats: 0.3, isFavorite: false, category: 'Fruits', baseAmount: 100, unit: 'g' },
  { id: 'f_glo_27', name: 'Lime 青檸', calories: 30, protein: 0.7, carbs: 10.5, fats: 0.2, isFavorite: false, category: 'Fruits', baseAmount: 100, unit: 'g' },
  { id: 'f_glo_28', name: 'Tangerine / Mandarin 柑橘', calories: 53, protein: 0.8, carbs: 13.3, fats: 0.3, isFavorite: false, category: 'Fruits', baseAmount: 100, unit: 'g' },

  // --- Melons ---
  { id: 'f_glo_29', name: 'Watermelon 西瓜', calories: 30, protein: 0.6, carbs: 7.6, fats: 0.2, isFavorite: false, category: 'Fruits', baseAmount: 100, unit: 'g' },
  { id: 'f_glo_30', name: 'Cantaloupe 哈密瓜', calories: 34, protein: 0.8, carbs: 8.2, fats: 0.2, isFavorite: false, category: 'Fruits', baseAmount: 100, unit: 'g' },
  { id: 'f_glo_31', name: 'Honeydew 蜜瓜', calories: 36, protein: 0.5, carbs: 9.1, fats: 0.1, isFavorite: false, category: 'Fruits', baseAmount: 100, unit: 'g' },

  // --- Others ---
  { id: 'f_glo_32', name: 'Apple (Gala/Fuji) 蘋果', calories: 52, protein: 0.3, carbs: 13.8, fats: 0.2, isFavorite: false, category: 'Fruits', baseAmount: 100, unit: 'g' },
  { id: 'f_glo_33', name: 'Pear (Green/Anjou) 梨', calories: 57, protein: 0.4, carbs: 15.2, fats: 0.1, isFavorite: false, category: 'Fruits', baseAmount: 100, unit: 'g' },
  { id: 'f_glo_34', name: 'Grapes (Seedless) 提子', calories: 67, protein: 0.6, carbs: 17.2, fats: 0.4, isFavorite: false, category: 'Fruits', baseAmount: 100, unit: 'g' },
  { id: 'f_glo_35', name: 'Banana 香蕉', calories: 89, protein: 1.1, carbs: 22.8, fats: 0.3, isFavorite: false, category: 'Fruits', baseAmount: 100, unit: 'g' },
  { id: 'f_glo_36', name: 'Pomegranate 石榴', calories: 83, protein: 1.7, carbs: 18.7, fats: 1.2, isFavorite: false, category: 'Fruits', baseAmount: 100, unit: 'g' },
  { id: 'f_glo_37', name: 'Persimmon 柿子', calories: 70, protein: 0.6, carbs: 18.6, fats: 0.2, isFavorite: false, category: 'Fruits', baseAmount: 100, unit: 'g' },
  { id: 'f_glo_38', name: 'Figs (Fresh) 無花果', calories: 74, protein: 0.8, carbs: 19.2, fats: 0.3, isFavorite: false, category: 'Fruits', baseAmount: 100, unit: 'g' },
  { id: 'f_glo_39', name: 'Dates (Medjool) 海棗 (椰棗)', calories: 277, protein: 1.8, carbs: 75.0, fats: 0.2, isFavorite: false, category: 'Fruits', baseAmount: 100, unit: 'g' },
  { id: 'f_glo_40', name: 'Coconut Meat 椰子肉', calories: 354, protein: 3.3, carbs: 15.2, fats: 33.5, isFavorite: false, category: 'Fruits', baseAmount: 100, unit: 'g' }
];