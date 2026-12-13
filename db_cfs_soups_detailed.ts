import { FoodItem } from './types';

/**
 * Data derived from CFS RAFS No. 23: Sodium, Sugar and Fat Content in Non-prepackaged Soup in Hong Kong.
 * Values are estimates per 100g based on average nutritional profiles of analyzed samples.
 */
export const CFS_SOUPS_DETAILED: FoodItem[] = [
  // --- Western Style Soups ---
  { id: 'cfs_sd_s01', name: 'Borscht (Western style) 羅宋湯', calories: 38, protein: 1.4, carbs: 5.2, fats: 1.2, isFavorite: false, category: 'Soups', baseAmount: 100, unit: 'g' },
  { id: 'cfs_sd_s02', name: 'Minestrone 意大利菜湯', calories: 32, protein: 1.1, carbs: 5.8, fats: 0.5, isFavorite: false, category: 'Soups', baseAmount: 100, unit: 'g' },
  { id: 'cfs_sd_s03', name: 'Cream of Mushroom Soup 蘑菇忌廉湯', calories: 68, protein: 1.6, carbs: 4.8, fats: 4.8, isFavorite: false, category: 'Soups', baseAmount: 100, unit: 'g' },
  { id: 'cfs_sd_s04', name: 'Cream of Pumpkin Soup 南瓜忌廉湯', calories: 55, protein: 1.2, carbs: 7.5, fats: 2.2, isFavorite: false, category: 'Soups', baseAmount: 100, unit: 'g' },
  { id: 'cfs_sd_s05', name: 'Cream of Corn Soup 粟米忌廉湯', calories: 62, protein: 1.8, carbs: 8.4, fats: 2.4, isFavorite: false, category: 'Soups', baseAmount: 100, unit: 'g' },
  { id: 'cfs_sd_s06', name: 'Tomato Soup 番茄湯', calories: 42, protein: 0.9, carbs: 8.2, fats: 0.6, isFavorite: false, category: 'Soups', baseAmount: 100, unit: 'g' },
  { id: 'cfs_sd_s07', name: 'Clam Chowder 忌廉蜆湯', calories: 85, protein: 3.5, carbs: 7.2, fats: 4.8, isFavorite: false, category: 'Soups', baseAmount: 100, unit: 'g' },

  // --- Chinese Style Thick Soups ---
  { id: 'cfs_sd_s08', name: 'Hot and Sour Soup 酸辣湯', calories: 46, protein: 2.8, carbs: 4.2, fats: 2.0, isFavorite: false, category: 'Soups', baseAmount: 100, unit: 'g' },
  { id: 'cfs_sd_s09', name: 'Corn and Chicken Thick Soup 粟米雞絲羹', calories: 52, protein: 3.2, carbs: 6.8, fats: 1.3, isFavorite: false, category: 'Soups', baseAmount: 100, unit: 'g' },
  { id: 'cfs_sd_s10', name: 'Shark\'s Fin Soup, Imitation 碗仔翅', calories: 44, protein: 2.4, carbs: 7.0, fats: 0.7, isFavorite: false, category: 'Soups', baseAmount: 100, unit: 'g' },
  { id: 'cfs_sd_s11', name: 'West Lake Beef Soup 西湖牛肉羹', calories: 48, protein: 4.5, carbs: 3.2, fats: 1.8, isFavorite: false, category: 'Soups', baseAmount: 100, unit: 'g' },

  // --- Chinese Style Clear Soups (Broths) ---
  { id: 'cfs_sd_s12', name: 'Green and Red Carrot with Pork Bone Soup 青紅蘿蔔豬骨湯', calories: 22, protein: 0.8, carbs: 2.1, fats: 1.2, isFavorite: false, category: 'Soups', baseAmount: 100, unit: 'g' },
  { id: 'cfs_sd_s13', name: 'Winter Melon with Pork Bone Soup 冬瓜豬骨湯', calories: 18, protein: 0.6, carbs: 1.5, fats: 1.0, isFavorite: false, category: 'Soups', baseAmount: 100, unit: 'g' },
  { id: 'cfs_sd_s14', name: 'Lotus Root with Pork Bone Soup 蓮藕豬骨湯', calories: 28, protein: 0.9, carbs: 3.8, fats: 1.0, isFavorite: false, category: 'Soups', baseAmount: 100, unit: 'g' },

  // --- Japanese Style Soups ---
  { id: 'cfs_sd_s15', name: 'Miso Soup 味噌湯', calories: 25, protein: 1.9, carbs: 2.8, fats: 0.8, isFavorite: false, category: 'Soups', baseAmount: 100, unit: 'g' }
];
