import { FoodItem } from './types';

/**
 * Hong Kong Style Skewers (港式串燒 / 串燒) Database
 * Includes popular street food and "Siu Ngao" (宵夜) staples.
 * Values are estimates per skewer (approx. 40g-80g depending on item).
 * Caloric values account for typical glazes (honey, soy, cumin, or satay sauce).
 */
export const HK_SKEWERS_DB: FoodItem[] = [
  // --- Meats (肉類) ---
  { id: 'hk_sk_01', name: 'Grilled Beef Skewer 串燒牛肉', calories: 145, protein: 12.5, carbs: 2.1, fats: 9.8, isFavorite: false, category: 'Protein', baseAmount: 1, unit: 'skewer' },
  { id: 'hk_sk_02', name: 'Grilled Beef Short Ribs 串燒牛小排', calories: 210, protein: 14.2, carbs: 1.5, fats: 16.5, isFavorite: false, category: 'Protein', baseAmount: 1, unit: 'skewer' },
  { id: 'hk_sk_03', name: 'Grilled Pork Neck 串燒豬頸肉', calories: 185, protein: 9.8, carbs: 2.5, fats: 15.2, isFavorite: false, category: 'Protein', baseAmount: 1, unit: 'skewer' },
  { id: 'hk_sk_04', name: 'Grilled Pork Belly 串燒五花肉', calories: 235, protein: 8.5, carbs: 1.8, fats: 21.4, isFavorite: false, category: 'Protein', baseAmount: 1, unit: 'skewer' },
  { id: 'hk_sk_05', name: 'Grilled Lamb Skewer (Cumin) 孜然羊肉串', calories: 160, protein: 11.2, carbs: 1.2, fats: 12.5, isFavorite: false, category: 'Protein', baseAmount: 1, unit: 'skewer' },
  { id: 'hk_sk_06', name: 'Grilled Chicken Thigh 串燒雞腿肉', calories: 135, protein: 13.5, carbs: 1.8, fats: 8.2, isFavorite: false, category: 'Protein', baseAmount: 1, unit: 'skewer' },
  { id: 'hk_sk_07', name: 'Grilled Chicken Wing (2pcs) 串燒雞翼', calories: 190, protein: 15.8, carbs: 3.5, fats: 12.4, isFavorite: false, category: 'Protein', baseAmount: 1, unit: 'skewer' },
  { id: 'hk_sk_08', name: 'Grilled Chicken Soft Bone 雞軟骨', calories: 85, protein: 7.2, carbs: 1.5, fats: 5.8, isFavorite: false, category: 'Protein', baseAmount: 1, unit: 'skewer' },
  { id: 'hk_sk_09', name: 'Grilled Chicken Skin 雞皮', calories: 220, protein: 4.5, carbs: 0.5, fats: 22.0, isFavorite: false, category: 'Protein', baseAmount: 1, unit: 'skewer' },
  { id: 'hk_sk_10', name: 'Grilled Chicken Gizzard 雞腎', calories: 75, protein: 12.1, carbs: 0.8, fats: 2.4, isFavorite: false, category: 'Protein', baseAmount: 1, unit: 'skewer' },
  { id: 'hk_sk_11', name: 'Grilled Chicken Heart 雞心', calories: 95, protein: 8.8, carbs: 0.5, fats: 6.4, isFavorite: false, category: 'Protein', baseAmount: 1, unit: 'skewer' },

  // --- Seafood (海鮮類) ---
  { id: 'hk_sk_12', name: 'Grilled White Eel 鹽燒白鱔', calories: 245, protein: 14.5, carbs: 2.8, fats: 19.5, isFavorite: false, category: 'Protein', baseAmount: 1, unit: 'skewer' },
  { id: 'hk_sk_13', name: 'Grilled Squid Tentacles 燒魷魚鬚', calories: 95, protein: 15.2, carbs: 1.5, fats: 2.8, isFavorite: false, category: 'Protein', baseAmount: 1, unit: 'skewer' },
  { id: 'hk_sk_14', name: 'Grilled Whole Squid 燒全隻魷魚', calories: 210, protein: 32.5, carbs: 3.2, fats: 5.4, isFavorite: false, category: 'Protein', baseAmount: 1, unit: 'pcs' },
  { id: 'hk_sk_15', name: 'Grilled Prawn (2pcs) 燒大蝦', calories: 85, protein: 16.8, carbs: 0.5, fats: 1.5, isFavorite: false, category: 'Protein', baseAmount: 1, unit: 'skewer' },
  { id: 'hk_sk_16', name: 'Grilled Scallop (w/ Garlic) 蒜蓉燒扇貝', calories: 65, protein: 8.5, carbs: 3.4, fats: 1.8, isFavorite: false, category: 'Protein', baseAmount: 1, unit: 'pcs' },
  { id: 'hk_sk_17', name: 'Grilled Oyster (w/ Garlic) 蒜蓉燒生蠔', calories: 75, protein: 6.2, carbs: 4.5, fats: 3.8, isFavorite: false, category: 'Protein', baseAmount: 1, unit: 'pcs' },
  { id: 'hk_sk_18', name: 'Grilled Cuttlefish Ball 燒墨魚丸', calories: 92, protein: 8.5, carbs: 6.8, fats: 3.2, isFavorite: false, category: 'Protein', baseAmount: 1, unit: 'skewer' },
  { id: 'hk_sk_19', name: 'Grilled Fish Ball 燒魚蛋', calories: 55, protein: 6.2, carbs: 4.2, fats: 1.5, isFavorite: false, category: 'Protein', baseAmount: 1, unit: 'skewer' },

  // --- Vegetables (蔬菜類) ---
  { id: 'hk_sk_20', name: 'Grilled Eggplant w/ Garlic 蒜蓉燒茄子', calories: 160, protein: 2.1, carbs: 12.5, fats: 11.4, isFavorite: false, category: 'Vegetables', baseAmount: 1, unit: 'portion' },
  { id: 'hk_sk_21', name: 'Grilled Corn 燒粟米', calories: 145, protein: 4.2, carbs: 28.5, fats: 1.8, isFavorite: false, category: 'Vegetables', baseAmount: 1, unit: 'pcs' },
  { id: 'hk_sk_22', name: 'Grilled Shiitake Mushroom 燒冬菇', calories: 35, protein: 2.4, carbs: 5.8, fats: 0.2, isFavorite: false, category: 'Vegetables', baseAmount: 1, unit: 'skewer' },
  { id: 'hk_sk_23', name: 'Grilled King Oyster Mushroom 燒雞髀菇', calories: 45, protein: 2.8, carbs: 7.2, fats: 0.3, isFavorite: false, category: 'Vegetables', baseAmount: 1, unit: 'skewer' },
  { id: 'hk_sk_24', name: 'Enoki Mushroom w/ Bacon 煙肉金菇卷', calories: 175, protein: 8.5, carbs: 4.2, fats: 14.2, isFavorite: false, category: 'Protein', baseAmount: 1, unit: 'skewer' },
  { id: 'hk_sk_25', name: 'Grilled Green Pepper 燒青椒', calories: 25, protein: 0.8, carbs: 4.5, fats: 0.1, isFavorite: false, category: 'Vegetables', baseAmount: 1, unit: 'skewer' },
  { id: 'hk_sk_26', name: 'Grilled Pineapple 燒菠蘿', calories: 65, protein: 0.5, carbs: 15.8, fats: 0.1, isFavorite: false, category: 'Fruits', baseAmount: 1, unit: 'skewer' },
  { id: 'hk_sk_27', name: 'Grilled Asparagus 燒蘆筍', calories: 30, protein: 2.2, carbs: 3.8, fats: 0.1, isFavorite: false, category: 'Vegetables', baseAmount: 1, unit: 'skewer' },

  // --- Processed & Snacks (加工類及小食) ---
  { id: 'hk_sk_28', name: 'Grilled Taiwanese Sausage 燒台灣腸', calories: 185, protein: 8.2, carbs: 9.5, fats: 12.8, isFavorite: false, category: 'Snacks', baseAmount: 1, unit: 'pcs' },
  { id: 'hk_sk_29', name: 'Grilled Cheese Sausage 燒芝士腸', calories: 120, protein: 6.5, carbs: 2.4, fats: 9.2, isFavorite: false, category: 'Snacks', baseAmount: 1, unit: 'skewer' },
  { id: 'hk_sk_30', name: 'Grilled Fish Cake 燒魚板', calories: 85, protein: 7.8, carbs: 10.5, fats: 1.2, isFavorite: false, category: 'Snacks', baseAmount: 1, unit: 'skewer' },
  { id: 'hk_sk_31', name: 'Grilled Luncheon Meat 燒餐肉', calories: 210, protein: 9.5, carbs: 4.8, fats: 16.5, isFavorite: false, category: 'Snacks', baseAmount: 1, unit: 'skewer' },
  { id: 'hk_sk_32', name: 'Grilled Dried Pufferfish 燒雞泡魚干', calories: 125, protein: 18.5, carbs: 8.5, fats: 1.5, isFavorite: false, category: 'Snacks', baseAmount: 1, unit: 'portion' },
  { id: 'hk_sk_33', name: 'Grilled Dried Squid 燒魷魚乾', calories: 110, protein: 22.0, carbs: 2.5, fats: 1.2, isFavorite: false, category: 'Snacks', baseAmount: 1, unit: 'portion' },
  { id: 'hk_sk_34', name: 'Grilled Cervelat Sausage 燒司華力腸', calories: 320, protein: 16.5, carbs: 6.2, fats: 25.8, isFavorite: false, category: 'Snacks', baseAmount: 1, unit: 'pcs' },
  { id: 'hk_sk_35', name: 'Grilled Mantou 燒饅頭', calories: 180, protein: 4.5, carbs: 35.0, fats: 2.5, isFavorite: false, category: 'Grains', baseAmount: 1, unit: 'skewer' }
];
