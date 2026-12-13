
import { FoodItem } from './types';

/**
 * French Cuisine Database
 * Includes classic bistro staples and refined home cooking.
 * Values are estimates for standard restaurant-sized portions.
 */
export const FRENCH_DB: FoodItem[] = [
  // --- Classic Mains & Stews ---
  { id: 'fr_1', name: 'Poulet Rôti (French Roasted Chicken) 法式烤雞', calories: 420, protein: 42.0, carbs: 0.0, fats: 28.0, isFavorite: false, category: 'Main', baseAmount: 1, unit: 'portion' },
  { id: 'fr_2', name: 'Boeuf Bourguignon (Beef Stew in Red Wine) 法式紅酒燉牛肉', calories: 510, protein: 38.5, carbs: 12.0, fats: 32.5, isFavorite: false, category: 'Main', baseAmount: 300, unit: 'g' },
  { id: 'fr_3', name: 'Coq au Vin (Chicken in Red Wine) 紅酒燉雞', calories: 480, protein: 35.0, carbs: 14.5, fats: 26.0, isFavorite: false, category: 'Main', baseAmount: 300, unit: 'g' },
  { id: 'fr_4', name: 'Confit de Canard (Duck Confit) 油封鴨腿', calories: 580, protein: 28.0, carbs: 0.0, fats: 52.0, isFavorite: false, category: 'Main', baseAmount: 1, unit: 'pcs' },
  { id: 'fr_5', name: 'Steak Frites (Ribeye 250g + Fries) 肉眼牛扒伴薯條', calories: 920, protein: 55.0, carbs: 45.0, fats: 58.0, isFavorite: false, category: 'Main', baseAmount: 1, unit: 'plate' },
  { id: 'fr_6', name: 'Sole Meunière (Butter Pan-fried Fish) 香煎龍脷魚', calories: 340, protein: 24.5, carbs: 8.0, fats: 22.5, isFavorite: false, category: 'Main', baseAmount: 1, unit: 'portion' },
  { id: 'fr_7', name: 'Cassoulet (Bean and Meat Stew) 卡酥萊砂鍋', calories: 650, protein: 32.0, carbs: 45.0, fats: 38.0, isFavorite: false, category: 'Main', baseAmount: 400, unit: 'g' },

  // --- Bistro Favorites & Light Bites ---
  { id: 'fr_8', name: 'Croque Monsieur (Ham & Cheese Toast) 法式火腿芝士三文治', calories: 550, protein: 22.5, carbs: 32.0, fats: 36.5, isFavorite: false, category: 'Main', baseAmount: 1, unit: 'pcs' },
  { id: 'fr_9', name: 'Quiche Lorraine (Bacon & Egg Tart) 法式鹹批', calories: 480, protein: 16.5, carbs: 28.0, fats: 34.0, isFavorite: false, category: 'Main', baseAmount: 1, unit: 'portion' },
  { id: 'fr_10', name: 'Salade Niçoise (Tuna & Egg Salad) 尼斯沙律', calories: 310, protein: 24.0, carbs: 12.5, fats: 18.2, isFavorite: false, category: 'Vegetables', baseAmount: 1, unit: 'bowl' },
  { id: 'fr_11', name: 'Ratatouille (Provencal Vegetable Stew) 普羅旺斯燉菜', calories: 120, protein: 2.5, carbs: 14.0, fats: 6.5, isFavorite: false, category: 'Vegetables', baseAmount: 200, unit: 'g' },
  { id: 'fr_12', name: 'Escargots à la Bourguignonne (6pcs) 法式焗田螺', calories: 280, protein: 12.0, carbs: 3.5, fats: 24.5, isFavorite: false, category: 'Snacks', baseAmount: 6, unit: 'pcs' },

  // --- Soups ---
  { id: 'fr_13', name: 'Soupe à l\'Oignon (French Onion Soup) 法式洋蔥湯', calories: 320, protein: 14.5, carbs: 22.0, fats: 19.5, isFavorite: false, category: 'Soups', baseAmount: 1, unit: 'bowl' },
  { id: 'fr_14', name: 'Bouillabaisse (Provençal Fish Soup) 馬賽魚湯', calories: 380, protein: 32.0, carbs: 15.5, fats: 20.4, isFavorite: false, category: 'Soups', baseAmount: 1, unit: 'bowl' },
  { id: 'fr_15', name: 'Vichyssoise (Cold Potato Leek Soup) 忌廉薯仔大蔥湯', calories: 240, protein: 4.5, carbs: 18.2, fats: 16.5, isFavorite: false, category: 'Soups', baseAmount: 1, unit: 'bowl' },

  // --- Desserts & Sweets ---
  { id: 'fr_16', name: 'Crêpe au Sucre (Sugar Crepe) 砂糖薄餅', calories: 180, protein: 4.2, carbs: 28.5, fats: 6.2, isFavorite: false, category: 'Snacks', baseAmount: 1, unit: 'pcs' },
  { id: 'fr_17', name: 'Crème Brûlée 法式焦糖燉蛋', calories: 310, protein: 5.2, carbs: 24.5, fats: 21.0, isFavorite: false, category: 'Snacks', baseAmount: 1, unit: 'portion' },
  { id: 'fr_18', name: 'Mousse au Chocolat 朱古力慕斯', calories: 350, protein: 6.5, carbs: 32.0, fats: 22.5, isFavorite: false, category: 'Snacks', baseAmount: 1, unit: 'portion' },
  { id: 'fr_19', name: 'Macarons (Box of 3) 馬卡龍 (3件裝)', calories: 240, protein: 3.6, carbs: 36.0, fats: 9.0, isFavorite: false, category: 'Snacks', baseAmount: 3, unit: 'pcs' },
  { id: 'fr_20', name: 'Tarte Tatin (Upside-down Apple Tart) 翻轉蘋果塔', calories: 420, protein: 3.5, carbs: 58.0, fats: 20.5, isFavorite: false, category: 'Snacks', baseAmount: 1, unit: 'portion' }
];
