import type { BusinessCategory } from '@/lib/api/types';

/**
 * The food photo behind Setup for each kind of place (Clarke, 1 Dec 2026: a backdrop that changes
 * with the kind picked). They ship with the app, not with the demo data.
 */
export const BACKDROPS: Record<BusinessCategory, number> = {
  restaurant: require('../../../../../assets/onboarding/jollof.jpg'),
  chop_bar: require('../../../../../assets/onboarding/fufu.jpg'),
  cafe: require('../../../../../assets/onboarding/latte.jpg'),
  bakery: require('../../../../../assets/onboarding/pastry.jpg'),
  fast_food: require('../../../../../assets/onboarding/kelewele.jpg'),
  bar: require('../../../../../assets/onboarding/sobolo.jpg'),
  lounge: require('../../../../../assets/onboarding/banku-tilapia.jpg'),
  catering: require('../../../../../assets/onboarding/kenkey.jpg'),
};
