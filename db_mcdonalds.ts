import { FoodItem } from './types';

export const MCDONALDS_HK_DB: FoodItem[] = [
  // --- Burgers & Mains ---
  { id: 'mcd_1', name: 'Big Mac 巨無霸', calories: 508, protein: 26.2, carbs: 41.5, fats: 25.4, isFavorite: false, category: 'Main', baseAmount: 1, unit: 'pcs' },
  { id: 'mcd_2', name: 'Filet-O-Fish 魚柳飽', calories: 337, protein: 14.2, carbs: 34.6, fats: 14.4, isFavorite: false, category: 'Main', baseAmount: 1, unit: 'pcs' },
  { id: 'mcd_3', name: 'McChicken 麥香雞', calories: 382, protein: 14.1, carbs: 39.8, fats: 18.2, isFavorite: false, category: 'Main', baseAmount: 1, unit: 'pcs' },
  { id: 'mcd_6', name: 'Double Cheeseburger 雙層芝士漢堡', calories: 452, protein: 25.1, carbs: 33.6, fats: 24.3, isFavorite: false, category: 'Main', baseAmount: 1, unit: 'pcs' },
  { id: 'mcd_9', name: 'Quarter Pounder w/ Cheese 足三兩', calories: 532, protein: 30.8, carbs: 36.8, fats: 28.1, isFavorite: false, category: 'Main', baseAmount: 1, unit: 'pcs' },
  { id: 'mcd_10', name: 'Mushroom Angus 蘑菇安格斯', calories: 636, protein: 32.5, carbs: 39.1, fats: 38.3, isFavorite: false, category: 'Main', baseAmount: 1, unit: 'pcs' },
  { id: 'mcd_13', name: 'Hamburger 漢堡飽', calories: 253, protein: 13.0, carbs: 29.8, fats: 8.5, isFavorite: false, category: 'Main', baseAmount: 1, unit: 'pcs' },
  { id: 'mcd_14', name: 'Cheeseburger 芝士漢堡', calories: 302, protein: 15.6, carbs: 30.7, fats: 12.5, isFavorite: false, category: 'Main', baseAmount: 1, unit: 'pcs' },
  { id: 'mcd_15', name: 'GCB 脆雞堡', calories: 421, protein: 21.6, carbs: 39.3, fats: 19.4, isFavorite: false, category: 'Main', baseAmount: 1, unit: 'pcs' },
  { id: 'mcd_16', name: 'Original Angus 芝士安格斯', calories: 582, protein: 30.2, carbs: 38.5, fats: 33.1, isFavorite: false, category: 'Main', baseAmount: 1, unit: 'pcs' },
  { id: 'mcd_34', name: 'McSpicy Chicken Filet 脆辣雞腿飽', calories: 472, protein: 20.5, carbs: 45.1, fats: 23.4, isFavorite: false, category: 'Main', baseAmount: 1, unit: 'pcs' },
  
  // --- Chicken & Nuggets ---
  { id: 'mcd_4', name: '6pc McNuggets 麥樂雞 6件', calories: 270, protein: 14.8, carbs: 16.4, fats: 15.6, isFavorite: false, category: 'Snacks', baseAmount: 1, unit: 'pcs' },
  { id: 'mcd_18', name: '9pc McNuggets 麥樂雞 9件', calories: 405, protein: 22.2, carbs: 24.6, fats: 23.4, isFavorite: false, category: 'Snacks', baseAmount: 1, unit: 'pcs' },
  { id: 'mcd_19', name: 'McWings 2pcs 脆香雞翼 2隻', calories: 226, protein: 15.1, carbs: 11.2, fats: 13.5, isFavorite: false, category: 'Snacks', baseAmount: 1, unit: 'pcs' },
  { id: 'mcd_32', name: 'McWings 4pcs 脆香雞翼 4隻', calories: 452, protein: 30.2, carbs: 22.4, fats: 27.0, isFavorite: false, category: 'Snacks', baseAmount: 1, unit: 'pcs' },
  { id: 'mcd_35', name: 'Crispy Thighs 1pc 麥炸雞(大腿) 1件', calories: 315, protein: 18.2, carbs: 12.5, fats: 21.3, isFavorite: false, category: 'Snacks', baseAmount: 1, unit: 'pcs' },
  { id: 'mcd_36', name: 'Crispy Drumstick 1pc 麥炸雞(雞鎚) 1件', calories: 245, protein: 16.5, carbs: 10.8, fats: 15.2, isFavorite: false, category: 'Snacks', baseAmount: 1, unit: 'pcs' },
  
  // --- Breakfast ---
  { id: 'mcd_7', name: 'Sausage McMuffin w/ Egg 豬柳蛋漢堡', calories: 427, protein: 20.1, carbs: 28.5, fats: 25.4, isFavorite: false, category: 'Main', baseAmount: 1, unit: 'pcs' },
  { id: 'mcd_24', name: 'Sausage McMuffin 豬柳漢堡', calories: 339, protein: 14.1, carbs: 27.8, fats: 19.1, isFavorite: false, category: 'Main', baseAmount: 1, unit: 'pcs' },
  { id: 'mcd_25', name: 'Egg McMuffin 煙肉蛋漢堡', calories: 297, protein: 17.5, carbs: 28.5, fats: 12.1, isFavorite: false, category: 'Main', baseAmount: 1, unit: 'pcs' },
  { id: 'mcd_8', name: 'Hot Cakes 3pcs 熱香餅 3塊', calories: 320, protein: 6.3, carbs: 56.0, fats: 8.2, isFavorite: false, category: 'Main', baseAmount: 1, unit: 'pcs' },
  { id: 'mcd_26', name: 'Hash Brown 薯餅', calories: 150, protein: 1.1, carbs: 14.6, fats: 9.3, isFavorite: false, category: 'Snacks', baseAmount: 1, unit: 'pcs' },
  { id: 'mcd_37', name: 'Ham N\' Egg Twisty Pasta 火腿蛋扭扭粉', calories: 312, protein: 18.5, carbs: 32.4, fats: 12.1, isFavorite: false, category: 'Main', baseAmount: 1, unit: 'pcs' },
  { id: 'mcd_38', name: 'Sausage N\' Egg Twisty Pasta 豬柳蛋扭扭粉', calories: 445, protein: 22.1, carbs: 34.2, fats: 24.5, isFavorite: false, category: 'Main', baseAmount: 1, unit: 'pcs' },
  { id: 'mcd_44', name: 'Grilled Chicken Twisty Pasta 板燒雞腿扭扭粉', calories: 345, protein: 24.8, carbs: 34.5, fats: 11.2, isFavorite: false, category: 'Main', baseAmount: 1, unit: 'pcs' },
  { id: 'mcd_45', name: 'Tonkotsu Grilled Chicken Twisty Pasta 豬骨湯板燒雞腿扭扭粉', calories: 353, protein: 24.9, carbs: 35.0, fats: 12.6, isFavorite: false, category: 'Main', baseAmount: 1, unit: 'pcs' },
  
  // --- Sides & Veggies ---
  { id: 'mcd_5', name: 'Medium Fries 薯條 (中)', calories: 313, protein: 3.4, carbs: 37.7, fats: 15.1, isFavorite: false, category: 'Snacks', baseAmount: 1, unit: 'pcs' },
  { id: 'mcd_22', name: 'Large Fries 薯條 (大)', calories: 432, protein: 4.7, carbs: 51.9, fats: 20.8, isFavorite: false, category: 'Snacks', baseAmount: 1, unit: 'pcs' },
  { id: 'mcd_11', name: 'Corn Cup Large 粒粒粟米 (大)', calories: 122, protein: 3.9, carbs: 22.1, fats: 1.9, isFavorite: false, category: 'Vegetables', baseAmount: 1, unit: 'pcs' },
  { id: 'mcd_12', name: 'Grilled Chicken Salad 脆雞沙律 (烤)', calories: 116, protein: 21.6, carbs: 3.4, fats: 1.8, isFavorite: false, category: 'Vegetables', baseAmount: 1, unit: 'pcs' },
  
  // --- McCafé & Drinks ---
  { id: 'mcd_39', name: 'McCafé Latte (M) 鮮奶咖啡 (中)', calories: 115, protein: 7.2, carbs: 10.5, fats: 5.1, isFavorite: false, category: 'Drinks', baseAmount: 1, unit: 'pcs' },
  { id: 'mcd_40', name: 'McCafé Cappuccino (M) 泡沫咖啡 (中)', calories: 110, protein: 6.8, carbs: 9.8, fats: 4.9, isFavorite: false, category: 'Drinks', baseAmount: 1, unit: 'pcs' },
  { id: 'mcd_41', name: 'McCafé Flat White (M) 意式鮮奶咖啡 (中)', calories: 120, protein: 7.5, carbs: 11.2, fats: 5.4, isFavorite: false, category: 'Drinks', baseAmount: 1, unit: 'pcs' },
  { id: 'mcd_42', name: 'Coke (M) 可口可樂 (中)', calories: 148, protein: 0, carbs: 37.0, fats: 0, isFavorite: false, category: 'Drinks', baseAmount: 1, unit: 'pcs' },
  { id: 'mcd_43', name: 'Orange Juice (M) 橙汁 (中)', calories: 152, protein: 1.5, carbs: 36.5, fats: 0.2, isFavorite: false, category: 'Drinks', baseAmount: 1, unit: 'pcs' },
  
  // --- Desserts ---
  { id: 'mcd_28', name: 'Apple Pie 蘋果脆批', calories: 236, protein: 1.8, carbs: 32.1, fats: 10.9, isFavorite: false, category: 'Snacks', baseAmount: 1, unit: 'pcs' },
  { id: 'mcd_29', name: 'Oreo McFlurry Oreo 麥旋風', calories: 332, protein: 6.4, carbs: 51.5, fats: 11.1, isFavorite: false, category: 'Snacks', baseAmount: 1, unit: 'pcs' },
  { id: 'mcd_30', name: 'Chocolate Sundae 朱古力新地', calories: 312, protein: 6.1, carbs: 49.3, fats: 9.8, isFavorite: false, category: 'Snacks', baseAmount: 1, unit: 'pcs' }
];