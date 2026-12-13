import { FoodItem } from './types';
import { CFS_GRAINS } from './db_cfs_grains';
import { CFS_PORK } from './db_cfs_pork';
import { CFS_BEEF_LAMB } from './db_cfs_beef_lamb';
import { CFS_POULTRY } from './db_cfs_poultry';
import { CFS_EGGS } from './db_cfs_eggs';
import { CFS_FISH } from './db_cfs_fish';
import { CFS_SHELLFISH } from './db_cfs_shellfish';
import { CFS_VEG_LEAFY } from './db_cfs_veg_leafy';
import { CFS_VEG_OTHER } from './db_cfs_veg_other';
import { CFS_LEGUMES_SOY } from './db_cfs_legumes_soy';
import { CFS_FRUITS } from './db_cfs_fruits';
import { CFS_DAIRY } from './db_cfs_dairy';
import { CFS_FATS_OILS } from './db_cfs_fats_oils';
import { CFS_DIMSUM } from './db_cfs_dimsum';
import { CFS_SIUMEI } from './db_cfs_siumei';
import { CFS_COOKED_CHINESE } from './db_cfs_cooked_chinese';
import { CFS_COOKED_WESTERN } from './db_cfs_cooked_western';
import { CFS_BEVERAGES } from './db_cfs_beverages';
import { CFS_BAKERY } from './db_cfs_bakery';
import { CFS_SNACKS_DESSERTS } from './db_cfs_snacks_desserts';
import { CFS_SOUPS_SAUCES } from './db_cfs_soups_sauces';
import { CFS_SOUPS_DETAILED } from './db_cfs_soups_detailed';

/**
 * HK Centre for Food Safety (CFS) Consolidated Database
 * Aggregates all 22+ specialized modules.
 */
export const HK_CFS_DB: FoodItem[] = [
  ...CFS_GRAINS,
  ...CFS_PORK,
  ...CFS_BEEF_LAMB,
  ...CFS_POULTRY,
  ...CFS_EGGS,
  ...CFS_FISH,
  ...CFS_SHELLFISH,
  ...CFS_VEG_LEAFY,
  ...CFS_VEG_OTHER,
  ...CFS_LEGUMES_SOY,
  ...CFS_FRUITS,
  ...CFS_DAIRY,
  ...CFS_FATS_OILS,
  ...CFS_DIMSUM,
  ...CFS_SIUMEI,
  ...CFS_COOKED_CHINESE,
  ...CFS_COOKED_WESTERN,
  ...CFS_BEVERAGES,
  ...CFS_BAKERY,
  ...CFS_SNACKS_DESSERTS,
  ...CFS_SOUPS_SAUCES,
  ...CFS_SOUPS_DETAILED
];
