export interface PirateStats {
  SWA: number; // Swashbuckling - melee damage
  SEA: number; // Seafaring - cannons, ship speed
  FRD: number; // Friendship - buffs, healing
  TCH: number; // Technology - heavy weapons
  LOR: number; // Lore - magic, debuffs
}

export type StatKey = keyof PirateStats;

export type AbilityEffect =
  | { type: 'damage'; power: number }
  | { type: 'heal'; power: number }
  // Flat attack-power multiplier (existing — affects all damage output)
  | { type: 'buff';   stat: 'attack'; amount: number; turns: number }
  | { type: 'debuff'; stat: 'attack'; amount: number; turns: number }
  // Per-stat buffs: ship = whole ship's aggregate stat; self = only the using pirate
  | { type: 'stat_buff';   target: 'ship' | 'self'; stat: StatKey; amount: number; turns: number }
  // Per-stat debuffs: enemy_ship = enemy aggregate stat; enemy_self = one enemy pirate
  | { type: 'stat_debuff'; target: 'enemy_ship';     stat: StatKey; amount: number; turns: number }
  // Flat ATB meter boost for the user's own ship (0–100 scale)
  | { type: 'meter_gain'; amount: number };

export interface Ability {
  id: string;
  name: string;
  effects: AbilityEffect[];
  offensiveStat: StatKey;
  defensiveStat: StatKey;
  cooldown: number; // turns until reusable after use
  description: string;
}

export type GrowthRate = 'fast' | 'medium_fast' | 'medium_slow' | 'slow';

export interface Pirate {
  id: string;
  name: string;
  rarity: 'common' | 'rare' | 'legendary';
  stats: PirateStats;
  statGrowth?: PirateStats;
  ability: Ability;
  level: number;
  xp: number;
  growthRate: GrowthRate;
  portrait?: number; // require() asset id
}
