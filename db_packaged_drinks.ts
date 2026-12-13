import { FoodItem } from './types';

/**
 * Hong Kong Packaged Drinks Database
 * Includes Vitasoy, Vita Lemon Tea, Canned Coffees, and common Carbonated Soft Drinks.
 * Values are based on standard retail packaging (250ml tetra pack or 330ml can).
 */
export const PACKAGED_DRINKS_DB: FoodItem[] = [
  // --- Vitasoy (維他奶) Series ---
  { id: 'pk_vita_01', name: 'Vitasoy Soy Milk (Original) 維他奶 (原味)', calories: 130, protein: 5.3, carbs: 19.3, fats: 3.5, isFavorite: false, category: 'Drinks', baseAmount: 250, unit: 'ml' },
  { id: 'pk_vita_02', name: 'Vitasoy Soy Milk (Low Sugar) 低糖維他奶', calories: 95, protein: 5.5, carbs: 10.5, fats: 3.5, isFavorite: false, category: 'Drinks', baseAmount: 250, unit: 'ml' },
  { id: 'pk_vita_03', name: 'Vitasoy Malt Soy Milk 麥精維他奶', calories: 145, protein: 5.0, carbs: 23.5, fats: 3.5, isFavorite: false, category: 'Drinks', baseAmount: 250, unit: 'ml' },
  { id: 'pk_vita_04', name: 'Vitasoy Chocolate Milk (Pack) 維他朱古力奶', calories: 185, protein: 5.8, carbs: 28.5, fats: 5.5, isFavorite: false, category: 'Drinks', baseAmount: 250, unit: 'ml' },

  // --- Vita Tea Series ---
  { id: 'pk_vita_05', name: 'Vita Lemon Tea (Original) 維他檸檬茶', calories: 135, protein: 0, carbs: 33.8, fats: 0, isFavorite: false, category: 'Drinks', baseAmount: 250, unit: 'ml' },
  { id: 'pk_vita_06', name: 'Vita Lemon Tea (Low Sugar) 低糖檸檬茶', calories: 75, protein: 0, carbs: 18.5, fats: 0, isFavorite: false, category: 'Drinks', baseAmount: 250, unit: 'ml' },
  { id: 'pk_vita_07', name: 'Vita Chrysanthemum Tea 維他菊花茶', calories: 115, protein: 0, carbs: 28.5, fats: 0, isFavorite: false, category: 'Drinks', baseAmount: 250, unit: 'ml' },
  { id: 'pk_vita_08', name: 'Vita Honey Chrysanthemum Tea 蜂蜜菊花茶', calories: 120, protein: 0, carbs: 30.0, fats: 0, isFavorite: false, category: 'Drinks', baseAmount: 250, unit: 'ml' },
  { id: 'pk_vita_09', name: 'Vita Sugarcane Juice 竹蔗茅根', calories: 110, protein: 0, carbs: 27.5, fats: 0, isFavorite: false, category: 'Drinks', baseAmount: 250, unit: 'ml' },

  // --- Carbonated Soft Drinks (330ml Can) ---
  { id: 'pk_sd_01', name: 'Coca-Cola (Original) 可口可樂 (罐裝)', calories: 139, protein: 0, carbs: 35.0, fats: 0, isFavorite: false, category: 'Drinks', baseAmount: 330, unit: 'ml' },
  { id: 'pk_sd_02', name: 'Coke Zero Sugar 零度可口可樂', calories: 1, protein: 0, carbs: 0, fats: 0, isFavorite: false, category: 'Drinks', baseAmount: 330, unit: 'ml' },
  { id: 'pk_sd_03', name: 'Sprite 雪碧 (罐裝)', calories: 155, protein: 0, carbs: 38.0, fats: 0, isFavorite: false, category: 'Drinks', baseAmount: 330, unit: 'ml' },
  { id: 'pk_sd_04', name: 'Fanta Orange 芬達橙汁 (罐裝)', calories: 172, protein: 0, carbs: 42.0, fats: 0, isFavorite: false, category: 'Drinks', baseAmount: 330, unit: 'ml' },
  { id: 'pk_sd_05', name: 'Schweppes Cream Soda 玉泉忌廉', calories: 162, protein: 0, carbs: 39.5, fats: 0, isFavorite: false, category: 'Drinks', baseAmount: 330, unit: 'ml' },

  // --- Canned Coffee & Others ---
  { id: 'pk_coffee_01', name: 'Nescafe Regular (Can) 雀巢咖啡 (原味)', calories: 115, protein: 2.5, carbs: 18.5, fats: 3.5, isFavorite: false, category: 'Drinks', baseAmount: 250, unit: 'ml' },
  { id: 'pk_coffee_02', name: 'Nescafe Rich (Can) 雀巢咖啡 (濃郁)', calories: 125, protein: 2.8, carbs: 20.0, fats: 3.8, isFavorite: false, category: 'Drinks', baseAmount: 250, unit: 'ml' },
  { id: 'pk_misc_01', name: 'Pocari Sweat (Can) 寶礦力水特', calories: 86, protein: 0, carbs: 21.0, fats: 0, isFavorite: false, category: 'Drinks', baseAmount: 330, unit: 'ml' },
  { id: 'pk_misc_02', name: 'Oolong Tea (Canned, Unsweetened) 烏龍茶 (無糖)', calories: 0, protein: 0, carbs: 0, fats: 0, isFavorite: false, category: 'Drinks', baseAmount: 500, unit: 'ml' }
];