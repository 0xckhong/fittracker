
import { FoodItem } from './types';

export const TAMJAI_SAMGOR_DB: FoodItem[] = [
  // --- Bases (Additions to Mixian) ---
  { id: 'tj_b1', name: 'Rice Noodle (Standard) 譚仔三哥米線 (正常)', calories: 352, protein: 6.2, carbs: 74.8, fats: 1.8, isFavorite: false, category: 'Grains', baseAmount: 1, unit: 'bowl' },
  { id: 'tj_b3', name: 'Rice Noodle (Small) 米線 (細)', calories: 235, protein: 4.1, carbs: 49.9, fats: 1.2, isFavorite: false, category: 'Grains', baseAmount: 1, unit: 'bowl' },
  
  // --- Soup Bases (Additional kcal per bowl) ---
  { id: 'tj_s1', name: 'Ma La Soup Base 麻辣湯底', calories: 158, protein: 4.2, carbs: 8.5, fats: 12.4, isFavorite: false, category: 'Soups', baseAmount: 1, unit: 'bowl' },
  { id: 'tj_s2', name: 'Wu La Soup Base 煳辣湯底', calories: 182, protein: 4.5, carbs: 9.2, fats: 14.8, isFavorite: false, category: 'Soups', baseAmount: 1, unit: 'bowl' },
  { id: 'tj_s3', name: 'San Su Soup Base 三哥酸辣湯底', calories: 124, protein: 3.8, carbs: 12.5, fats: 6.2, isFavorite: false, category: 'Soups', baseAmount: 1, unit: 'bowl' },
  { id: 'tj_s4', name: 'Tomato Soup Base 番茄湯底', calories: 110, protein: 2.4, carbs: 18.2, fats: 3.5, isFavorite: false, category: 'Soups', baseAmount: 1, unit: 'bowl' },
  { id: 'tj_s5', name: 'Clear Soup Base 清湯底', calories: 45, protein: 3.1, carbs: 2.4, fats: 2.1, isFavorite: false, category: 'Soups', baseAmount: 1, unit: 'bowl' },

  // --- Toppings (Meat/Protein) ---
  { id: 'tj_t1', name: 'Minced Pork 炸醬', calories: 156, protein: 8.4, carbs: 4.2, fats: 11.8, isFavorite: false, category: 'Protein', baseAmount: 1, unit: 'portion' },
  { id: 'tj_t2', name: 'Sliced Chicken 雞肉', calories: 82, protein: 15.4, carbs: 0.8, fats: 1.9, isFavorite: false, category: 'Protein', baseAmount: 1, unit: 'portion' },
  { id: 'tj_t3', name: 'Sliced Beef 牛肉', calories: 104, protein: 16.2, carbs: 1.1, fats: 3.8, isFavorite: false, category: 'Protein', baseAmount: 1, unit: 'portion' },
  { id: 'tj_t4', name: 'Pork Slices 豬肉片', calories: 112, protein: 14.8, carbs: 0.5, fats: 5.2, isFavorite: false, category: 'Protein', baseAmount: 1, unit: 'portion' },
  { id: 'tj_t10', name: 'Pork Liver 豬肝', calories: 85, protein: 14.2, carbs: 2.1, fats: 2.4, isFavorite: false, category: 'Protein', baseAmount: 1, unit: 'portion' },
  { id: 'tj_t16', name: 'Pork Intestine 豬大腸', calories: 195, protein: 12.1, carbs: 1.5, fats: 15.8, isFavorite: false, category: 'Protein', baseAmount: 1, unit: 'portion' },
  { id: 'tj_t17', name: 'Beef Tripe 牛柏葉', calories: 65, protein: 11.2, carbs: 0.8, fats: 1.9, isFavorite: false, category: 'Protein', baseAmount: 1, unit: 'portion' },

  // --- Toppings (Balls) ---
  { id: 'tj_t5', name: 'Cuttlefish Balls 墨魚丸', calories: 92, protein: 10.2, carbs: 6.5, fats: 2.8, isFavorite: false, category: 'Protein', baseAmount: 1, unit: 'portion' },
  { id: 'tj_t8', name: 'Fish Balls 魚蛋', calories: 55, protein: 7.2, carbs: 3.4, fats: 1.1, isFavorite: false, category: 'Protein', baseAmount: 1, unit: 'portion' },
  { id: 'tj_t11', name: 'Beef Balls 牛肉丸', calories: 98, protein: 12.5, carbs: 4.2, fats: 3.8, isFavorite: false, category: 'Protein', baseAmount: 1, unit: 'portion' },
  { id: 'tj_t18', name: 'Shrimp Balls 蝦丸', calories: 78, protein: 9.5, carbs: 5.4, fats: 2.1, isFavorite: false, category: 'Protein', baseAmount: 1, unit: 'portion' },
  { id: 'tj_t19', name: 'Meat Balls 肉丸', calories: 115, protein: 9.8, carbs: 6.2, fats: 5.5, isFavorite: false, category: 'Protein', baseAmount: 1, unit: 'portion' },

  // --- Toppings (Other) ---
  { id: 'tj_t6', name: 'Bean Curd Skin 腐皮', calories: 68, protein: 5.8, carbs: 1.2, fats: 4.5, isFavorite: false, category: 'Other', baseAmount: 1, unit: 'portion' },
  { id: 'tj_t7', name: 'Fresh Lettuce 生菜', calories: 8, protein: 0.6, carbs: 1.5, fats: 0.1, isFavorite: false, category: 'Vegetables', baseAmount: 1, unit: 'portion' },
  { id: 'tj_t9', name: 'Fresh Mushrooms 鮮冬菇', calories: 25, protein: 2.1, carbs: 4.5, fats: 0.3, isFavorite: false, category: 'Vegetables', baseAmount: 1, unit: 'portion' },
  { id: 'tj_t20', name: 'Pickled Cabbage 酸菜', calories: 15, protein: 0.4, carbs: 2.5, fats: 0.2, isFavorite: false, category: 'Vegetables', baseAmount: 1, unit: 'portion' },
  { id: 'tj_t21', name: 'Bamboo Shoots 筍片', calories: 18, protein: 1.5, carbs: 3.2, fats: 0.1, isFavorite: false, category: 'Vegetables', baseAmount: 1, unit: 'portion' },
  { id: 'tj_t22', name: 'Wood Ear Fungus 木耳', calories: 12, protein: 1.1, carbs: 2.8, fats: 0.1, isFavorite: false, category: 'Vegetables', baseAmount: 1, unit: 'portion' },

  // --- Sides ---
  { id: 'tj_k1', name: 'Tufei Chicken Wings (3pcs) 土匪雞翼 3隻', calories: 285, protein: 24.2, carbs: 1.8, fats: 19.8, isFavorite: false, category: 'Snacks', baseAmount: 1, unit: 'portion' },
  { id: 'tj_k2', name: 'Garlic Sliced Pork (Small) 蒜泥白肉 (細)', calories: 312, protein: 12.4, carbs: 5.2, fats: 26.8, isFavorite: false, category: 'Snacks', baseAmount: 1, unit: 'portion' },
  { id: 'tj_k3', name: 'Century Egg with Pepper 尖椒皮蛋', calories: 145, protein: 9.8, carbs: 6.2, fats: 9.1, isFavorite: false, category: 'Snacks', baseAmount: 1, unit: 'portion' },
  { id: 'tj_k6', name: 'Chilled Cucumber 涼拌青瓜', calories: 45, protein: 1.2, carbs: 5.5, fats: 2.1, isFavorite: false, category: 'Snacks', baseAmount: 1, unit: 'portion' },
  { id: 'tj_k7', name: 'Poached Lettuce with Soy Sauce 郊外油菜', calories: 65, protein: 1.5, carbs: 3.8, fats: 4.5, isFavorite: false, category: 'Vegetables', baseAmount: 1, unit: 'portion' }
];
