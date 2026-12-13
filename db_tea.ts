import { FoodItem } from './types';

/**
 * Tea & Bubble Tea Database
 * Includes Heytea (喜茶) signature drinks and classic Taiwan-style milk teas.
 * Values are estimates for a standard medium/large cup (approx 500ml).
 * Note: Sugars vary significantly based on customization.
 */
export const TEA_DB: FoodItem[] = [
  // --- Heytea (喜茶) Signatures ---
  { id: 'tea_ht_01', name: 'Heytea Very Grape Cheese (Large) 多肉葡萄', calories: 420, protein: 4.5, carbs: 62.0, fats: 16.5, isFavorite: false, category: 'Drinks', baseAmount: 1, unit: 'cup' },
  { id: 'tea_ht_02', name: 'Heytea Mango Grapefruit Sago (Cheese) 芝芝芒芒', calories: 450, protein: 5.2, carbs: 68.5, fats: 18.2, isFavorite: false, category: 'Drinks', baseAmount: 1, unit: 'cup' },
  { id: 'tea_ht_03', name: 'Heytea Strawberry Peach Cheese 芝芝莓莓', calories: 380, protein: 4.8, carbs: 54.2, fats: 15.8, isFavorite: false, category: 'Drinks', baseAmount: 1, unit: 'cup' },
  { id: 'tea_ht_04', name: 'Heytea Roasted Brown Sugar Bobo Milk 烤黑糖波波牛乳', calories: 510, protein: 8.5, carbs: 75.0, fats: 20.4, isFavorite: false, category: 'Drinks', baseAmount: 1, unit: 'cup' },
  { id: 'tea_ht_05', name: 'Heytea Aqua Green Cheese 芝芝綠妍', calories: 280, protein: 3.5, carbs: 32.5, fats: 14.8, isFavorite: false, category: 'Drinks', baseAmount: 1, unit: 'cup' },

  // --- Classic Taiwan Milk Tea ---
  { id: 'tea_tw_01', name: 'Pearl Milk Tea (Standard Sugar) 珍珠奶茶', calories: 480, protein: 3.2, carbs: 78.0, fats: 18.5, isFavorite: false, category: 'Drinks', baseAmount: 1, unit: 'cup' },
  { id: 'tea_tw_02', name: 'Brown Sugar Pearl Milk (Tiger Sugar Style) 黑糖珍珠鮮奶', calories: 550, protein: 7.8, carbs: 88.0, fats: 19.2, isFavorite: false, category: 'Drinks', baseAmount: 1, unit: 'cup' },
  { id: 'tea_tw_03', name: 'Taro Milk Tea with Taro Balls 芋圓芋泥奶茶', calories: 520, protein: 4.5, carbs: 92.5, fats: 15.1, isFavorite: false, category: 'Drinks', baseAmount: 1, unit: 'cup' },
  { id: 'tea_tw_04', name: 'Oolong Milk Tea (No Sugar) 烏龍奶茶 (走甜)', calories: 210, protein: 3.0, carbs: 12.5, fats: 16.5, isFavorite: false, category: 'Drinks', baseAmount: 1, unit: 'cup' },
  { id: 'tea_tw_05', name: 'Grass Jelly Roasted Milk Tea 仙草凍奶茶', calories: 360, protein: 3.8, carbs: 52.4, fats: 14.8, isFavorite: false, category: 'Drinks', baseAmount: 1, unit: 'cup' },

  // --- Taiwan Fruit Teas ---
  { id: 'tea_fr_01', name: 'Passion Fruit Green Tea with Boba 百香果雙響炮', calories: 340, protein: 1.2, carbs: 82.5, fats: 0.5, isFavorite: false, category: 'Drinks', baseAmount: 1, unit: 'cup' },
  { id: 'tea_fr_02', name: 'Yi Fang Fruit Tea 一芳水果茶', calories: 280, protein: 0.8, carbs: 68.4, fats: 0.2, isFavorite: false, category: 'Drinks', baseAmount: 1, unit: 'cup' },
  { id: 'tea_fr_03', name: 'Grapefruit Green Tea 滿杯紅柚', calories: 240, protein: 0.6, carbs: 58.5, fats: 0.1, isFavorite: false, category: 'Drinks', baseAmount: 1, unit: 'cup' },
  { id: 'tea_fr_04', name: 'Lemon Winter Melon Tea 檸檬冬瓜茶', calories: 190, protein: 0.2, carbs: 46.5, fats: 0.1, isFavorite: false, category: 'Drinks', baseAmount: 1, unit: 'cup' },

  // --- Toppings (Add-ons per portion) ---
  { id: 'tea_top_01', name: 'Tapioca Pearls (Boba) 珍珠', calories: 120, protein: 0.1, carbs: 30.0, fats: 0.1, isFavorite: false, category: 'Snacks', baseAmount: 1, unit: 'portion' },
  { id: 'tea_top_02', name: 'Cheese Foam 芝士奶蓋', calories: 160, protein: 2.1, carbs: 6.5, fats: 14.5, isFavorite: false, category: 'Snacks', baseAmount: 1, unit: 'portion' },
  { id: 'tea_top_03', name: 'Coconut Jelly 椰果', calories: 75, protein: 0, carbs: 18.5, fats: 0, isFavorite: false, category: 'Snacks', baseAmount: 1, unit: 'portion' },
  { id: 'tea_top_04', name: 'Pudding 布丁', calories: 110, protein: 2.5, carbs: 16.2, fats: 4.2, isFavorite: false, category: 'Snacks', baseAmount: 1, unit: 'portion' },
  { id: 'tea_top_05', name: 'Red Bean 紅豆', calories: 90, protein: 2.2, carbs: 20.1, fats: 0.2, isFavorite: false, category: 'Snacks', baseAmount: 1, unit: 'portion' }
];