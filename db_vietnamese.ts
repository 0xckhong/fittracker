
import { FoodItem } from './types';

/**
 * Vietnamese Cuisine Database
 * Includes staples from street food to restaurant classics.
 * Values are estimates for standard serving sizes.
 */
export const VIETNAMESE_DB: FoodItem[] = [
  // --- Pho & Noodle Soups ---
  { id: 'vn_1', name: 'Beef Pho (Tai) 越式生牛肉粉', calories: 450, protein: 32.5, carbs: 65.2, fats: 8.4, isFavorite: false, category: 'Main', baseAmount: 1, unit: 'bowl' },
  { id: 'vn_2', name: 'Chicken Pho (Ga) 越式雞絲粉', calories: 410, protein: 35.8, carbs: 62.4, fats: 6.2, isFavorite: false, category: 'Main', baseAmount: 1, unit: 'bowl' },
  { id: 'vn_3', name: 'Special Beef Pho (Train) 越式火車頭粉', calories: 580, protein: 42.5, carbs: 68.2, fats: 14.5, isFavorite: false, category: 'Main', baseAmount: 1, unit: 'bowl' },
  { id: 'vn_4', name: 'Spicy Hue Beef Noodle (Bun Bo Hue) 順化辣豬手牛肉粉', calories: 520, protein: 34.2, carbs: 58.5, fats: 18.2, isFavorite: false, category: 'Main', baseAmount: 1, unit: 'bowl' },
  { id: 'vn_18', name: 'Tomato Vermicelli (Bun Rieu) 越式番茄蟹膏檬粉', calories: 420, protein: 22.0, carbs: 65.0, fats: 12.0, isFavorite: false, category: 'Main', baseAmount: 1, unit: 'bowl' },
  
  // --- Banh Mi (Vietnamese Baguettes) ---
  { id: 'vn_5', name: 'Classic Banh Mi (Pork/Pate) 越式法包 (招牌)', calories: 540, protein: 22.4, carbs: 62.5, fats: 24.8, isFavorite: false, category: 'Main', baseAmount: 1, unit: 'pcs' },
  { id: 'vn_6', name: 'Grilled Pork Banh Mi 越式烤肉法包', calories: 510, protein: 25.8, carbs: 60.2, fats: 19.5, isFavorite: false, category: 'Main', baseAmount: 1, unit: 'pcs' },
  { id: 'vn_7', name: 'Lemongrass Chicken Banh Mi 香茅雞法包', calories: 485, protein: 28.2, carbs: 59.8, fats: 16.4, isFavorite: false, category: 'Main', baseAmount: 1, unit: 'pcs' },

  // --- Vermicelli Bowls & Rice ---
  { id: 'vn_8', name: 'Grilled Pork Vermicelli (Bun Thit Nuong) 越式烤肉撈蒙', calories: 490, protein: 24.5, carbs: 75.2, fats: 12.8, isFavorite: false, category: 'Main', baseAmount: 1, unit: 'bowl' },
  { id: 'vn_9', name: 'Broken Rice w/ Pork Chop (Com Tam) 香茅豬扒碎米飯', calories: 620, protein: 38.5, carbs: 82.4, fats: 16.5, isFavorite: false, category: 'Main', baseAmount: 1, unit: 'plate' },
  { id: 'vn_10', name: 'Shaking Beef w/ Rice (Bo Luc Lac) 法式牛柳粒飯', calories: 680, protein: 45.2, carbs: 72.5, fats: 22.4, isFavorite: false, category: 'Main', baseAmount: 1, unit: 'plate' },

  // --- Skewers & Satay (串燒) ---
  { id: 'vn_19', name: 'Grilled Pork Skewers (2pcs) 越式串燒豬肉 (2串)', calories: 240, protein: 18.0, carbs: 4.5, fats: 16.0, isFavorite: false, category: 'Protein', baseAmount: 2, unit: 'pcs' },
  { id: 'vn_20', name: 'Lemongrass Beef Skewers (2pcs) 越式香茅串燒牛肉 (2串)', calories: 210, protein: 22.0, carbs: 3.2, fats: 12.5, isFavorite: false, category: 'Protein', baseAmount: 2, unit: 'pcs' },
  { id: 'vn_21', name: 'Grilled Shrimp Skewers (2pcs) 越式串燒大蝦 (2串)', calories: 120, protein: 20.5, carbs: 2.1, fats: 3.5, isFavorite: false, category: 'Protein', baseAmount: 2, unit: 'pcs' },
  { id: 'vn_22', name: 'Grilled Chicken Skewers (2pcs) 越式串燒雞肉 (2串)', calories: 190, protein: 24.0, carbs: 2.5, fats: 9.0, isFavorite: false, category: 'Protein', baseAmount: 2, unit: 'pcs' },

  // --- Appetizers & Sides ---
  { id: 'vn_11', name: 'Fresh Spring Rolls (Goi Cuon - 2pcs) 越式米紙卷 (2條)', calories: 150, protein: 12.2, carbs: 22.4, fats: 1.8, isFavorite: false, category: 'Snacks', baseAmount: 2, unit: 'pcs' },
  { id: 'vn_12', name: 'Fried Spring Rolls (Cha Gio - 3pcs) 越式炸春卷 (3條)', calories: 320, protein: 9.5, carbs: 28.4, fats: 18.5, isFavorite: false, category: 'Snacks', baseAmount: 3, unit: 'pcs' },
  { id: 'vn_13', name: 'Lemongrass Chicken Wings (4pcs) 香茅炸雞翼 (4隻)', calories: 380, protein: 26.4, carbs: 5.2, fats: 28.5, isFavorite: false, category: 'Snacks', baseAmount: 4, unit: 'pcs' },
  { id: 'vn_14', name: 'Green Papaya Salad 越式青木瓜沙律', calories: 110, protein: 4.5, carbs: 21.2, fats: 0.8, isFavorite: false, category: 'Vegetables', baseAmount: 1, unit: 'bowl' },

  // --- Drinks & Sweets ---
  { id: 'vn_15', name: 'Vietnamese Drip Coffee (w/ Milk) 越式煉奶咖啡', calories: 185, protein: 3.5, carbs: 28.5, fats: 6.5, isFavorite: false, category: 'Drinks', baseAmount: 1, unit: 'cup' },
  { id: 'vn_16', name: 'Salted Lemon Soda 鹹檸檬梳打', calories: 85, protein: 0, carbs: 21.0, fats: 0, isFavorite: false, category: 'Drinks', baseAmount: 1, unit: 'cup' },
  { id: 'vn_17', name: 'Three-Color Dessert (Che Ba Mau) 三色冰', calories: 320, protein: 4.8, carbs: 62.5, fats: 7.2, isFavorite: false, category: 'Snacks', baseAmount: 1, unit: 'cup' }
];
