import { FoodItem } from './types';

export const NUTRIBITE_DB: FoodItem[] = [
  // --- High Protein / Signature Mains ---
  { id: 'nb_1', name: 'Peri Peri Chicken with Brown Rice', calories: 512, protein: 44.5, carbs: 58.2, fats: 11.4, isFavorite: false, category: 'Main', baseAmount: 1, unit: 'box' },
  { id: 'nb_2', name: 'Teriyaki Salmon with Soba Noodles', calories: 585, protein: 36.8, carbs: 64.5, fats: 19.2, isFavorite: false, category: 'Main', baseAmount: 1, unit: 'box' },
  { id: 'nb_3', name: 'Grass-Fed Beef Meatballs with Wholewheat Pasta', calories: 540, protein: 38.2, carbs: 55.4, fats: 18.5, isFavorite: false, category: 'Main', baseAmount: 1, unit: 'box' },
  { id: 'nb_4', name: 'Lemon Herb Roasted Chicken with Roasted Potatoes', calories: 485, protein: 42.1, carbs: 48.6, fats: 13.8, isFavorite: false, category: 'Main', baseAmount: 1, unit: 'box' },
  { id: 'nb_5', name: 'Thai Green Curry Chicken with Jasmine Rice', calories: 565, protein: 39.5, carbs: 62.1, fats: 17.4, isFavorite: false, category: 'Main', baseAmount: 1, unit: 'box' },
  
  // --- Low Carb / Performance ---
  { id: 'nb_6', name: 'Slow Cooked Beef Brisket with Cauliflower Mash', calories: 420, protein: 45.2, carbs: 12.8, fats: 22.4, isFavorite: false, category: 'Main', baseAmount: 1, unit: 'box' },
  { id: 'nb_7', name: 'Miso Glazed Cod with Stir-Fry Greens', calories: 380, protein: 34.5, carbs: 14.2, fats: 18.6, isFavorite: false, category: 'Main', baseAmount: 1, unit: 'box' },
  { id: 'nb_8', name: 'Tandoori Chicken with Sautéed Spinach', calories: 395, protein: 48.2, carbs: 8.5, fats: 16.2, isFavorite: false, category: 'Main', baseAmount: 1, unit: 'box' },
  { id: 'nb_9', name: 'Grilled Sea Bass with Asparagus', calories: 350, protein: 38.5, carbs: 6.2, fats: 18.1, isFavorite: false, category: 'Main', baseAmount: 1, unit: 'box' },
  { id: 'nb_10', name: 'Lean Pork Loin with Roasted Broccoli', calories: 410, protein: 43.8, carbs: 10.5, fats: 19.4, isFavorite: false, category: 'Main', baseAmount: 1, unit: 'box' },

  // --- Breakfast / Snacks ---
  { id: 'nb_11', name: 'Overnight Oats with Mixed Berries', calories: 320, protein: 12.5, carbs: 48.2, fats: 8.4, isFavorite: false, category: 'Grains', baseAmount: 1, unit: 'box' },
  { id: 'nb_12', name: 'Egg White Frittata with Smoked Salmon', calories: 280, protein: 28.4, carbs: 6.5, fats: 15.2, isFavorite: false, category: 'Protein', baseAmount: 1, unit: 'box' },
  { id: 'nb_13', name: 'High Protein Peanut Butter Cookies (2pcs)', calories: 240, protein: 14.0, carbs: 18.5, fats: 12.0, isFavorite: false, category: 'Snacks', baseAmount: 2, unit: 'pcs' },
  { id: 'nb_14', name: 'Greek Yogurt with Granola & Honey', calories: 295, protein: 18.2, carbs: 36.4, fats: 7.5, isFavorite: false, category: 'Dairy', baseAmount: 1, unit: 'box' }
];