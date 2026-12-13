import { FoodItem } from './types';
import { MCDONALDS_HK_DB } from './db_mcdonalds';
import { TAMJAI_SAMGOR_DB } from './db_tamjai';
import { USDA_STAPLES_DB } from './db_usda';
import { HK_CFS_DB } from './db_cfs';
import { KFC_HK_DB } from './db_kfc';
import { NUTRIBITE_DB } from './db_nutribite';
import { COFFEE_DB } from './db_coffee';
import { TEA_DB } from './db_tea';
import { PACKAGED_DRINKS_DB } from './db_packaged_drinks';
import { BREAD_DB } from './db_bread';
import { THAI_DB } from './db_thai';
import { FRUITS_GLOBAL_DB } from './db_fruits_global';
import { FRENCH_DB } from './db_french';
import { VIETNAMESE_DB } from './db_vietnamese';
import { HK_SKEWERS_DB } from './db_hk_skewers';
import { HK_CCT_DB } from './db_hk_cct';
import { WILLA_CHAIN_DB } from './db_willa_chain';

/**
 * Global Food Database Aggregator
 * Merges specialized modules into a single searchable entity.
 */
export const COMMON_FOOD_DATABASE: FoodItem[] = [
  ...MCDONALDS_HK_DB,
  ...TAMJAI_SAMGOR_DB,
  ...USDA_STAPLES_DB,
  ...HK_CFS_DB,
  ...KFC_HK_DB,
  ...NUTRIBITE_DB,
  ...COFFEE_DB,
  ...TEA_DB,
  ...PACKAGED_DRINKS_DB,
  ...BREAD_DB,
  ...THAI_DB,
  ...FRUITS_GLOBAL_DB,
  ...FRENCH_DB,
  ...VIETNAMESE_DB,
  ...HK_SKEWERS_DB,
  ...HK_CCT_DB,
  ...WILLA_CHAIN_DB
];
