
import { FoodItem } from './types';

/**
 * Thai Cuisine Database
 * Includes popular restaurant staples and street food.
 * Values are estimates for standard restaurant portions.
 */
export const THAI_DB: FoodItem[] = [
  // --- Stir-Fried Noodles & Rice ---
  { id: 'thai_1', name: 'Pad Thai with Shrimp 泰式炒金邊粉', calories: 560, protein: 22.0, carbs: 75.0, fats: 18.5, isFavorite: false, category: 'Main', baseAmount: 1, unit: 'plate' },
  { id: 'thai_2', name: 'Pad Kra Pao (Basil Pork) with Rice 泰式羅勒葉肉碎飯', calories: 520, protein: 28.5, carbs: 62.0, fats: 15.8, isFavorite: false, category: 'Main', baseAmount: 1, unit: 'plate' },
  { id: 'thai_3', name: 'Pineapple Fried Rice 菠蘿炒飯', calories: 580, protein: 18.5, carbs: 88.0, fats: 14.2, isFavorite: false, category: 'Main', baseAmount: 1, unit: 'plate' },
  { id: 'thai_4', name: 'Pad See Ew (Beef) 泰式乾炒牛河', calories: 650, protein: 26.4, carbs: 78.5, fats: 25.0, isFavorite: false, category: 'Main', baseAmount: 1, unit: 'plate' },
  { id: 'thai_5', name: 'Khao Pad (Chicken Fried Rice) 泰式雞肉炒飯', calories: 540, protein: 24.2, carbs: 72.5, fats: 16.5, isFavorite: false, category: 'Main', baseAmount: 1, unit: 'plate' },

  // --- Curries (served without rice, approx 300ml) ---
  { id: 'thai_6', name: 'Green Curry Chicken 泰式青咖哩雞', calories: 420, protein: 22.5, carbs: 12.5, fats: 32.0, isFavorite: false, category: 'Main', baseAmount: 1, unit: 'bowl' },
  { id: 'thai_7', name: 'Red Curry Duck 泰式紅咖哩鴨', calories: 480, protein: 24.0, carbs: 14.2, fats: 38.5, isFavorite: false, category: 'Main', baseAmount: 1, unit: 'bowl' },
  { id: 'thai_8', name: 'Massaman Beef Curry 馬沙文咖哩牛', calories: 510, protein: 26.5, carbs: 22.0, fats: 35.8, isFavorite: false, category: 'Main', baseAmount: 1, unit: 'bowl' },
  { id: 'thai_9', name: 'Panang Chicken Curry 泰式帕能咖哩雞', calories: 390, protein: 21.8, carbs: 10.5, fats: 28.5, isFavorite: false, category: 'Main', baseAmount: 1, unit: 'bowl' },

  // --- Soups ---
  { id: 'thai_10', name: 'Tom Yum Goong (Clear) 冬蔭功 (清湯)', calories: 120, protein: 14.5, carbs: 8.2, fats: 3.5, isFavorite: false, category: 'Soups', baseAmount: 1, unit: 'bowl' },
  { id: 'thai_11', name: 'Tom Yum Goong (Creamy) 冬蔭功 (濃湯)', calories: 180, protein: 15.2, carbs: 12.5, fats: 8.5, isFavorite: false, category: 'Soups', baseAmount: 1, unit: 'bowl' },
  { id: 'thai_12', name: 'Tom Kha Gai (Coconut Chicken Soup) 椰奶雞湯', calories: 320, protein: 18.5, carbs: 15.0, fats: 22.4, isFavorite: false, category: 'Soups', baseAmount: 1, unit: 'bowl' },

  // --- Salads & Appetizers ---
  { id: 'thai_13', name: 'Som Tum (Papaya Salad) 泰式青木瓜沙律', calories: 125, protein: 3.5, carbs: 24.0, fats: 2.1, isFavorite: false, category: 'Vegetables', baseAmount: 1, unit: 'portion' },
  { id: 'thai_14', name: 'Larb Moo (Minced Pork Salad) 泰式生菜包肉碎', calories: 280, protein: 24.5, carbs: 8.5, fats: 16.5, isFavorite: false, category: 'Protein', baseAmount: 1, unit: 'portion' },
  { id: 'thai_15', name: 'Yum Woon Sen (Glass Noodle Salad) 泰式粉絲沙律', calories: 310, protein: 12.5, carbs: 45.0, fats: 8.5, isFavorite: false, category: 'Main', baseAmount: 1, unit: 'portion' },
  { id: 'thai_16', name: 'Chicken Satay (4 skewers) 沙嗲雞肉串', calories: 320, protein: 28.0, carbs: 8.5, fats: 18.5, isFavorite: false, category: 'Protein', baseAmount: 4, unit: 'pcs' },
  { id: 'thai_17', name: 'Thai Fish Cakes (4pcs) 泰式炸魚餅', calories: 240, protein: 16.2, carbs: 10.5, fats: 14.8, isFavorite: false, category: 'Snacks', baseAmount: 4, unit: 'pcs' },

  // --- Desserts & Drinks ---
  { id: 'thai_18', name: 'Mango Sticky Rice 芒果糯米飯', calories: 520, protein: 6.5, carbs: 85.0, fats: 18.5, isFavorite: false, category: 'Snacks', baseAmount: 1, unit: 'portion' },
  { id: 'thai_19', name: 'Thai Milk Tea (Standard) 泰式奶茶', calories: 280, protein: 3.2, carbs: 45.0, fats: 9.5, isFavorite: false, category: 'Drinks', baseAmount: 1, unit: 'cup' },
  { id: 'thai_20', name: 'Thai Milk Tea (No Sugar) 泰式奶茶 (走甜)', calories: 110, protein: 3.2, carbs: 8.5, fats: 7.2, isFavorite: false, category: 'Drinks', baseAmount: 1, unit: 'cup' },
  { id: 'thai_21', name: 'Thai Coconut Water 泰式椰青水', calories: 65, protein: 0.5, carbs: 15.0, fats: 0.1, isFavorite: false, category: 'Drinks', baseAmount: 1, unit: 'cup' }
];
