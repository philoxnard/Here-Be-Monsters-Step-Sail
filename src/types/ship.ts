export type Rigging = 'SWA' | 'TCH' | 'LOR' | 'standard';

export interface PassiveDoubleTopStat {
  type: 'double_top_stat';
  stat: 'SWA' | 'TCH' | 'LOR' | 'SEA' | 'FRD';
  description: string;
}

/** Double the stat of the top 2 crew members for the given stat. */
export interface PassiveDoubleTopTwoStat {
  type: 'double_top_two_stat';
  stat: 'SWA' | 'TCH' | 'LOR' | 'SEA' | 'FRD';
  description: string;
}

/** When a pirate ability with exactly 1 effect is used, gain ATB. */
export interface PassiveAtbOnSingleEffect {
  type: 'atb_on_single_effect';
  amount: number;
  description: string;
}

/** When cannons fire, apply a stat debuff to the enemy ship. */
export interface PassiveCannonDebuffStat {
  type: 'cannon_debuff_stat';
  stat: 'SWA' | 'TCH' | 'LOR' | 'SEA' | 'FRD';
  amount: number;  // % reduction
  turns: number;
  description: string;
}

/** When cannons fire, reduce one random crew cooldown by 1. */
export interface PassiveCannonReduceRandomCd {
  type: 'cannon_reduce_random_cd';
  amount: number;  // turns to reduce
  description: string;
}

export type ShipPassive =
  | PassiveDoubleTopStat
  | PassiveDoubleTopTwoStat
  | PassiveAtbOnSingleEffect
  | PassiveCannonDebuffStat
  | PassiveCannonReduceRandomCd;

export interface ShipDef {
  id: string;
  name: string;
  baseHealth: number;
  healthGrowth: number; // HP gain per cumulative crew level
  speed: number;        // SPD - base ATB rate
  cannonPower: number;  // base power used for Fire Cannons ability
  rigging: Rigging;
  passives?: ShipPassive[];
  aiStrategy?: string;  // key into AI_STRATEGIES registry; defaults to 'standard'
  portrait?: number;    // require() asset id
}
