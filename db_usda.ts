
import { FoodItem } from './types';

export const USDA_STAPLES_DB: FoodItem[] = [
  // --- Proteins (Meats & Fish) ---
  { id: 'us_p1', name: 'Chicken Breast (Roasted) 雞胸肉', calories: 165, protein: 31, carbs: 0, fats: 3.6, isFavorite: false, category: 'Protein', baseAmount: 100, unit: 'g' },
  { id: 'us_p2', name: 'Salmon (Atlantic, Cooked) 三文魚', calories: 206, protein: 22.1, carbs: 0, fats: 12.3, isFavorite: false, category: 'Protein', baseAmount: 100, unit: 'g' },
  { id: 'us_p3', name: 'Ground Beef (90% Lean, Cooked) 碎牛肉', calories: 217, protein: 26.1, carbs: 0, fats: 11.8, isFavorite: false, category: 'Protein', baseAmount: 100, unit: 'g' },
  { id: 'us_p8', name: 'Turkey Breast (Cooked) 火雞胸', calories: 135, protein: 30.1, carbs: 0, fats: 0.7, isFavorite: false, category: 'Protein', baseAmount: 100, unit: 'g' },
  { id: 'us_p9', name: 'Pork Tenderloin (Roasted) 豬里脊', calories: 143, protein: 26.2, carbs: 0, fats: 3.5, isFavorite: false, category: 'Protein', baseAmount: 100, unit: 'g' },
  { id: 'us_p10', name: 'Tilapia (Cooked) 鯛魚', calories: 128, protein: 26.2, carbs: 0, fats: 2.7, isFavorite: false, category: 'Protein', baseAmount: 100, unit: 'g' },
  { id: 'us_p11', name: 'Egg (Whole, Large, Boiled) 雞蛋', calories: 155, protein: 12.6, carbs: 1.1, fats: 10.6, isFavorite: false, category: 'Protein', baseAmount: 100, unit: 'g' },
  { id: 'us_p7', name: 'Tofu (Firm) 豆腐', calories: 83, protein: 10, carbs: 1.2, fats: 4.8, isFavorite: false, category: 'Protein', baseAmount: 100, unit: 'g' },
  
  // --- Grains & Starches ---
  { id: 'us_g1', name: 'Quinoa (Cooked) 藜麥', calories: 120, protein: 4.4, carbs: 21.3, fats: 1.9, isFavorite: false, category: 'Grains', baseAmount: 100, unit: 'g' },
  { id: 'us_g2', name: 'Oats (Rolled, Dry) 燕麥片', calories: 379, protein: 13.2, carbs: 67.7, fats: 6.5, isFavorite: false, category: 'Grains', baseAmount: 100, unit: 'g' },
  { id: 'us_g5', name: 'Brown Rice (Cooked) 糙米', calories: 112, protein: 2.3, carbs: 23.5, fats: 0.8, isFavorite: false, category: 'Grains', baseAmount: 100, unit: 'g' },
  { id: 'us_g6', name: 'White Rice (Cooked) 白米', calories: 130, protein: 2.7, carbs: 28.2, fats: 0.3, isFavorite: false, category: 'Grains', baseAmount: 100, unit: 'g' },
  { id: 'us_g7', name: 'Sweet Potato (Baked) 蕃薯', calories: 90, protein: 2.0, carbs: 20.7, fats: 0.2, isFavorite: false, category: 'Grains', baseAmount: 100, unit: 'g' },
  { id: 'us_g8', name: 'Potato (Boiled) 馬鈴薯', calories: 87, protein: 1.9, carbs: 20.1, fats: 0.1, isFavorite: false, category: 'Grains', baseAmount: 100, unit: 'g' },
  { id: 'us_g9', name: 'Pasta (Wheat, Cooked) 意粉', calories: 157, protein: 5.8, carbs: 30.7, fats: 0.9, isFavorite: false, category: 'Grains', baseAmount: 100, unit: 'g' },
  
  // --- Fruits ---
  { id: 'us_f2', name: 'Avocado 牛油果', calories: 160, protein: 2.0, carbs: 8.5, fats: 14.7, isFavorite: false, category: 'Fruits', baseAmount: 100, unit: 'g' },
  { id: 'us_f4', name: 'Apple (with skin) 蘋果', calories: 52, protein: 0.3, carbs: 13.8, fats: 0.2, isFavorite: false, category: 'Fruits', baseAmount: 100, unit: 'g' },
  { id: 'us_f5', name: 'Banana 香蕉', calories: 89, protein: 1.1, carbs: 22.8, fats: 0.3, isFavorite: false, category: 'Fruits', baseAmount: 100, unit: 'g' },
  { id: 'us_f6', name: 'Blueberries 藍莓', calories: 57, protein: 0.7, carbs: 14.5, fats: 0.3, isFavorite: false, category: 'Fruits', baseAmount: 100, unit: 'g' },
  { id: 'us_f7', name: 'Orange 橙', calories: 47, protein: 0.9, carbs: 11.8, fats: 0.1, isFavorite: false, category: 'Fruits', baseAmount: 100, unit: 'g' },
  
  // --- Vegetables ---
  { id: 'us_v1', name: 'Broccoli (Boiled) 西蘭花', calories: 35, protein: 2.4, carbs: 7.2, fats: 0.4, isFavorite: false, category: 'Vegetables', baseAmount: 100, unit: 'g' },
  { id: 'us_v2', name: 'Spinach (Raw) 菠菜', calories: 23, protein: 2.9, carbs: 3.6, fats: 0.4, isFavorite: false, category: 'Vegetables', baseAmount: 100, unit: 'g' },
  { id: 'us_v3', name: 'Asparagus (Boiled) 蘆筍', calories: 22, protein: 2.4, carbs: 4.1, fats: 0.2, isFavorite: false, category: 'Vegetables', baseAmount: 100, unit: 'g' },
  { id: 'us_v4', name: 'Carrots (Raw) 胡蘿蔔', calories: 41, protein: 0.9, carbs: 9.6, fats: 0.2, isFavorite: false, category: 'Vegetables', baseAmount: 100, unit: 'g' },
  { id: 'us_v5', name: 'Cucumber (with peel) 青瓜', calories: 15, protein: 0.7, carbs: 3.6, fats: 0.1, isFavorite: false, category: 'Vegetables', baseAmount: 100, unit: 'g' },
  
  // --- Dairy & Fats ---
  { id: 'us_ext_17', name: 'Whole Milk 全脂奶', calories: 61, protein: 3.2, carbs: 4.8, fats: 3.3, isFavorite: false, category: 'Dairy', baseAmount: 100, unit: 'ml' },
  { id: 'us_ext_18', name: 'Greek Yogurt (Plain, Low Fat) 希臘乳酪', calories: 73, protein: 10.0, carbs: 4.0, fats: 2.0, isFavorite: false, category: 'Dairy', baseAmount: 100, unit: 'g' },
  { id: 'us_ext_22', name: 'Olive Oil 橄欖油', calories: 884, protein: 0, carbs: 0, fats: 100.0, isFavorite: false, category: 'Fats', baseAmount: 100, unit: 'ml' },
  { id: 'us_ext_23', name: 'Peanut Butter 花生醬', calories: 588, protein: 25.1, carbs: 20.0, fats: 50.4, isFavorite: false, category: 'Fats', baseAmount: 100, unit: 'g' }
];
