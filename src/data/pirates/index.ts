import { Pirate } from '../../types/pirate';
import { COMMON_PIRATES } from './common';
import { RARE_PIRATES } from './rare';
import { LEGENDARY_PIRATES } from './legendary';

export { COMMON_PIRATES } from './common';
export { RARE_PIRATES } from './rare';
export { LEGENDARY_PIRATES } from './legendary';

export const ALL_PIRATES: Pirate[] = [
  ...COMMON_PIRATES,
  ...RARE_PIRATES,
  ...LEGENDARY_PIRATES,
];

/** Lookup map used for stat rehydration and quest rewards. */
export const PIRATE_DEFS_BY_ID: Record<string, Pirate> = Object.fromEntries(
  ALL_PIRATES.map((p) => [p.id, p])
);

export const DEFAULT_CREW_IDS = [
  'sword_beast',
  'barnacle_bill',
  'jolly_rodish',
  'coconaut',
];

// Legacy alias — prefer ALL_PIRATES for new code
export const STARTER_PIRATES = ALL_PIRATES;
