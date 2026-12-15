import type { ImageSourcePropType } from 'react-native';
import type { BodyMode } from '../../shared/types';

export const APP_IMAGES = {
  heroDiningWoman: require('../../assets/images/hero-dining-woman.jpg') as ImageSourcePropType,
  coupleDining: require('../../assets/images/couple-dining.jpg') as ImageSourcePropType,
  freshProduceCollage: require('../../assets/images/fresh-produce-collage.jpg') as ImageSourcePropType,
  manDiningHealthy: require('../../assets/images/man-dining-healthy.jpg') as ImageSourcePropType,
  friendsTableMode: require('../../assets/images/friends-table-mode.jpg') as ImageSourcePropType,
  menuTable: require('../../assets/images/menu-table.jpg') as ImageSourcePropType,
  foodSalmon: require('../../assets/images/food-salmon.jpg') as ImageSourcePropType,
  foodBowl: require('../../assets/images/food-bowl.jpg') as ImageSourcePropType,
  foodSeabass: require('../../assets/images/food-seabass.jpg') as ImageSourcePropType,
  foodBurger: require('../../assets/images/food-burger.jpg') as ImageSourcePropType,
  foodRiceBowl: require('../../assets/images/food-rice-bowl.jpg') as ImageSourcePropType,
} as const;

export function getDishPhotoForMode(mode: BodyMode | undefined): ImageSourcePropType {
  switch (mode) {
    case 'pregnancy':
      return APP_IMAGES.foodSalmon;
    case 'period_cycle':
      return APP_IMAGES.foodBowl;
    case 'weight_loss_glp1':
      return APP_IMAGES.foodSeabass;
    case 'blood_sugar_pcos':
      return APP_IMAGES.foodRiceBowl;
    case 'allergies_gut':
      return APP_IMAGES.foodBurger;
    case 'clean_fitness':
    default:
      return APP_IMAGES.foodSalmon;
  }
}
