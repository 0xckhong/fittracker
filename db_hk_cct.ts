import { FoodItem } from './types';

/**
 * Hong Kong Cha Chaan Teng (港式茶餐廳) Database
 * Covers "Tesla" (phonetic shorthand/slang) style restaurant staples.
 * Focuses on Grilled Steaks (雞扒, 牛扒, 豬扒) and iconic set meals.
 * Values include typical sauces (Black Pepper, Onion, Swiss).
 */
export const HK_CCT_DB: FoodItem[] = [
  // --- Grilled Steaks (煎扒類) ---
  { id: 'hk_cct_01', name: 'Grilled Chicken Steak (Plain) 煎雞扒', calories: 280, protein: 32.0, carbs: 1.5, fats: 16.5, isFavorite: false, category: 'Protein', baseAmount: 1, unit: 'portion' },
  { id: 'hk_cct_02', name: 'Black Pepper Chicken Steak 黑椒雞扒', calories: 310, protein: 32.5, carbs: 4.8, fats: 17.2, isFavorite: false, category: 'Protein', baseAmount: 1, unit: 'portion' },
  { id: 'hk_cct_03', name: 'Onion Sauce Chicken Steak 洋蔥汁雞扒', calories: 325, protein: 31.8, carbs: 8.5, fats: 18.0, isFavorite: false, category: 'Protein', baseAmount: 1, unit: 'portion' },
  { id: 'hk_cct_04', name: 'Grilled Beef Steak (Plain) 煎牛扒', calories: 340, protein: 38.0, carbs: 0.5, fats: 20.4, isFavorite: false, category: 'Protein', baseAmount: 1, unit: 'portion' },
  { id: 'hk_cct_05', name: 'Black Pepper Beef Steak 黑椒牛扒', calories: 375, protein: 38.5, carbs: 5.2, fats: 21.8, isFavorite: false, category: 'Protein', baseAmount: 1, unit: 'portion' },
  { id: 'hk_cct_06', name: 'Onion Sauce Beef Steak 洋蔥汁牛扒', calories: 390, protein: 37.8, carbs: 9.5, fats: 22.5, isFavorite: false, category: 'Protein', baseAmount: 1, unit: 'portion' },
  { id: 'hk_cct_07', name: 'Grilled Pork Chop (2pcs) 煎豬扒 (2塊)', calories: 420, protein: 35.0, carbs: 2.1, fats: 30.5, isFavorite: false, category: 'Protein', baseAmount: 1, unit: 'portion' },
  { id: 'hk_cct_08', name: 'Mixed Grill Plate 雜扒餐 (雞/豬/牛/腸/腿)', calories: 850, protein: 55.0, carbs: 12.0, fats: 65.0, isFavorite: false, category: 'Main', baseAmount: 1, unit: 'plate' },

  // --- Breakfast Sides & Staples (早餐及配菜) ---
  { id: 'hk_cct_24', name: 'Fried Sausages (2pcs) 煎腸仔 (2條)', calories: 190, protein: 9.5, carbs: 2.8, fats: 16.2, isFavorite: false, category: 'Protein', baseAmount: 2, unit: 'pcs' },
  { id: 'hk_cct_25', name: 'CCT Scrambled Eggs 港式炒蛋', calories: 210, protein: 12.8, carbs: 1.5, fats: 17.5, isFavorite: false, category: 'Protein', baseAmount: 1, unit: 'portion' },
  { id: 'hk_cct_26', name: 'Fried Egg (1pc) 煎大蛋 (1隻)', calories: 105, protein: 6.3, carbs: 0.6, fats: 8.5, isFavorite: false, category: 'Protein', baseAmount: 1, unit: 'pcs' },
  { id: 'hk_cct_27', name: 'Pan-fried Ham (2 slices) 煎火腿 (2片)', calories: 65, protein: 8.2, carbs: 1.2, fats: 3.5, isFavorite: false, category: 'Protein', baseAmount: 2, unit: 'pcs' },
  { id: 'hk_cct_28', name: 'Fried Luncheon Meat (1pc) 煎午餐肉 (1片)', calories: 165, protein: 6.5, carbs: 2.1, fats: 14.8, isFavorite: false, category: 'Protein', baseAmount: 1, unit: 'pcs' },
  { id: 'hk_cct_29', name: 'Buttered Thick Toast 奶油厚多士', calories: 280, protein: 6.5, carbs: 32.0, fats: 14.2, isFavorite: false, category: 'Snacks', baseAmount: 1, unit: 'pcs' },

  // --- Noodle Sets (麵食類) ---
  { id: 'hk_cct_09', name: 'Satay Beef Instant Noodles 沙嗲牛肉公仔麵', calories: 580, protein: 22.5, carbs: 62.0, fats: 26.8, isFavorite: false, category: 'Main', baseAmount: 1, unit: 'bowl' },
  { id: 'hk_cct_10', name: 'Luncheon Meat & Egg Noodles 餐蛋公仔麵', calories: 620, protein: 24.0, carbs: 58.5, fats: 32.5, isFavorite: false, category: 'Main', baseAmount: 1, unit: 'bowl' },
  { id: 'hk_cct_11', name: 'Sausage & Egg Instant Noodles 腸蛋公仔麵', calories: 560, protein: 21.5, carbs: 58.0, fats: 28.4, isFavorite: false, category: 'Main', baseAmount: 1, unit: 'bowl' },
  { id: 'hk_cct_12', name: 'Shredded Pork w/ Preserved Veg Noodles 雪菜肉絲米粉', calories: 380, protein: 18.5, carbs: 48.2, fats: 12.4, isFavorite: false, category: 'Main', baseAmount: 1, unit: 'bowl' },
  { id: 'hk_cct_13', name: 'Spiced Pork Cubes Noodles 回鍋肉/五香肉丁公仔麵', calories: 640, protein: 22.8, carbs: 59.5, fats: 35.2, isFavorite: false, category: 'Main', baseAmount: 1, unit: 'bowl' },

  // --- Traditional Noodle Shop Staples (麵家精選) ---
  { id: 'hk_cct_36', name: 'Beef Brisket Noodles 牛腩麵', calories: 550, protein: 32.0, carbs: 58.0, fats: 22.0, isFavorite: false, category: 'Main', baseAmount: 1, unit: 'bowl' },
  { id: 'hk_cct_37', name: 'Beef Brisket Rice Vermicelli 牛腩米', calories: 480, protein: 31.0, carbs: 52.0, fats: 21.0, isFavorite: false, category: 'Main', baseAmount: 1, unit: 'bowl' },
  { id: 'hk_cct_38', name: 'Wonton Noodles 雲吞麵', calories: 380, protein: 22.0, carbs: 54.0, fats: 8.5, isFavorite: false, category: 'Main', baseAmount: 1, unit: 'bowl' },
  { id: 'hk_cct_39', name: 'Wonton Rice Vermicelli 雲吞米', calories: 340, protein: 21.0, carbs: 48.0, fats: 8.0, isFavorite: false, category: 'Main', baseAmount: 1, unit: 'bowl' },
  { id: 'hk_cct_40', name: 'Shrimp Dumpling Noodles 水餃麵', calories: 420, protein: 24.0, carbs: 56.0, fats: 10.5, isFavorite: false, category: 'Main', baseAmount: 1, unit: 'bowl' },
  { id: 'hk_cct_41', name: 'Fish Ball Noodles 魚蛋麵', calories: 320, protein: 18.0, carbs: 52.0, fats: 4.5, isFavorite: false, category: 'Main', baseAmount: 1, unit: 'bowl' },
  { id: 'hk_cct_42', name: 'Cuttlefish Ball Noodles 墨魚丸麵', calories: 360, protein: 20.0, carbs: 54.0, fats: 6.5, isFavorite: false, category: 'Main', baseAmount: 1, unit: 'bowl' },
  { id: 'hk_cct_43', name: 'Beef Ball Noodles 牛肉丸麵', calories: 410, protein: 25.0, carbs: 54.0, fats: 10.0, isFavorite: false, category: 'Main', baseAmount: 1, unit: 'bowl' },
  { id: 'hk_cct_44', name: 'Tossed Noodles w/ Ginger & Scallion 薑蔥撈麵', calories: 450, protein: 10.0, carbs: 65.0, fats: 16.0, isFavorite: false, category: 'Main', baseAmount: 1, unit: 'bowl' },
  { id: 'hk_cct_45', name: 'Tossed Noodles w/ Shrimp Roe 蝦子撈麵', calories: 480, protein: 15.0, carbs: 68.0, fats: 18.0, isFavorite: false, category: 'Main', baseAmount: 1, unit: 'bowl' },
  { id: 'hk_cct_46', name: 'Chu Hou Beef Brisket (Portion) 柱侯牛腩 (一份)', calories: 420, protein: 35.0, carbs: 8.0, fats: 28.0, isFavorite: false, category: 'Protein', baseAmount: 1, unit: 'portion' },
  { id: 'hk_cct_47', name: 'Net Wonton (6pcs) 淨雲吞 (6粒)', calories: 240, protein: 18.0, carbs: 12.0, fats: 14.0, isFavorite: false, category: 'Snacks', baseAmount: 6, unit: 'pcs' },
  { id: 'hk_cct_48', name: 'Net Shrimp Dumplings (5pcs) 淨水餃 (5粒)', calories: 280, protein: 20.0, carbs: 15.0, fats: 16.0, isFavorite: false, category: 'Snacks', baseAmount: 5, unit: 'pcs' },
  { id: 'hk_cct_49', name: 'Boiled Veg w/ Oyster Sauce 油菜 (加蠔油)', calories: 85, protein: 3.5, carbs: 8.2, fats: 4.5, isFavorite: false, category: 'Vegetables', baseAmount: 1, unit: 'portion' },

  // --- Rice Dishes (飯類) ---
  { id: 'hk_cct_14', name: 'Minced Beef Rice w/ Egg 窩蛋免治牛肉飯', calories: 720, protein: 32.5, carbs: 98.0, fats: 22.4, isFavorite: false, category: 'Main', baseAmount: 1, unit: 'plate' },
  { id: 'hk_cct_15', name: 'Scrambled Egg w/ Shrimp Rice 滑蛋蝦仁飯', calories: 650, protein: 35.2, carbs: 92.5, fats: 15.8, isFavorite: false, category: 'Main', baseAmount: 1, unit: 'plate' },
  { id: 'hk_cct_16', name: 'Beef Scrambled Egg Rice 滑蛋牛肉飯', calories: 680, protein: 38.4, carbs: 94.2, fats: 18.5, isFavorite: false, category: 'Main', baseAmount: 1, unit: 'plate' },
  { id: 'hk_cct_17', name: 'Portuguese Style Chicken Rice 葡國雞飯', calories: 780, protein: 42.5, carbs: 88.0, fats: 28.4, isFavorite: false, category: 'Main', baseAmount: 1, unit: 'plate' },
  { id: 'hk_cct_18', name: 'Curry Beef Brisket Rice 咖哩/伽喱牛腩飯', calories: 850, protein: 38.2, carbs: 102.0, fats: 32.5, isFavorite: false, category: 'Main', baseAmount: 1, unit: 'plate' },
  { id: 'hk_cct_30', name: 'Curry Chicken Rice 咖哩/伽喱雞飯', calories: 800, protein: 35.0, carbs: 100.0, fats: 28.0, isFavorite: false, category: 'Main', baseAmount: 1, unit: 'plate' },
  { id: 'hk_cct_31', name: 'Curry Pork Chop Rice 咖哩/伽喱豬扒飯', calories: 920, protein: 32.0, carbs: 105.0, fats: 42.0, isFavorite: false, category: 'Main', baseAmount: 1, unit: 'plate' },
  { id: 'hk_cct_32', name: 'Curry Fish Fillet Rice 咖哩/伽喱魚柳飯', calories: 880, protein: 28.0, carbs: 110.0, fats: 38.0, isFavorite: false, category: 'Main', baseAmount: 1, unit: 'plate' },
  { id: 'hk_cct_33', name: 'Curry Vegetable Rice 咖哩/伽喱雜菜飯', calories: 650, protein: 12.0, carbs: 115.0, fats: 15.0, isFavorite: false, category: 'Main', baseAmount: 1, unit: 'plate' },
  { id: 'hk_cct_34', name: 'Curry Beef Rice 咖哩/伽喱牛肉飯', calories: 820, protein: 36.0, carbs: 100.0, fats: 30.0, isFavorite: false, category: 'Main', baseAmount: 1, unit: 'plate' },
  { id: 'hk_cct_35', name: 'Curry Fried Rice 咖哩/伽喱炒飯', calories: 880, protein: 22.0, carbs: 120.0, fats: 35.0, isFavorite: false, category: 'Main', baseAmount: 1, unit: 'plate' },

  // --- Snacks & Others (小食及其他) ---
  { id: 'hk_cct_19', name: 'Swiss Sauce Chicken Wings (4pcs) 瑞士汁雞翼 (4隻)', calories: 360, protein: 28.5, carbs: 12.4, fats: 22.0, isFavorite: false, category: 'Snacks', baseAmount: 4, unit: 'pcs' },
  { id: 'hk_cct_20', name: 'Deep Fried Chicken Leg 炸大雞腿', calories: 450, protein: 32.0, carbs: 8.5, fats: 32.4, isFavorite: false, category: 'Snacks', baseAmount: 1, unit: 'pcs' },
  { id: 'hk_cct_21', name: 'HK Style French Toast (Deep Fried) 西多士', calories: 515, protein: 12.5, carbs: 42.5, fats: 32.5, isFavorite: false, category: 'Snacks', baseAmount: 1, unit: 'pcs' },
  { id: 'hk_cct_22', name: 'Ham & Egg Sandwich 腿蛋治', calories: 340, protein: 16.5, carbs: 32.4, fats: 15.8, isFavorite: false, category: 'Main', baseAmount: 1, unit: 'pcs' },
  { id: 'hk_cct_23', name: 'Luncheon Meat & Egg Sandwich 餐蛋治', calories: 410, protein: 15.8, carbs: 33.5, fats: 24.2, isFavorite: false, category: 'Main', baseAmount: 1, unit: 'pcs' }
];