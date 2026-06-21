import { Pirate, PirateStats, AbilityEffect } from '../types/pirate';

export type EnemyPirateType = 'squashbuckler' | 'miss_tick' | 'rowbot' | 'speedy_mon';

interface EnemyArchetype {
  name: string;
  baseStats: PirateStats;
  statGrowth: PirateStats;
  abilityName: string;
  effects: AbilityEffect[];
  cooldown: number;
  offensiveStat: keyof PirateStats;
  defensiveStat: keyof PirateStats;
}

const ARCHETYPES: Record<EnemyPirateType, EnemyArchetype> = {
  squashbuckler: {
    name: 'Squashbuckler',
    baseStats: { SWA: 70, SEA: 40, FRD: 40, TCH: 40, LOR: 40 },
    statGrowth: { SWA: 5, SEA: 1, FRD: 1, TCH: 1, LOR: 1 },
    abilityName: 'Cutlass Flurry',
    effects: [{ type: 'damage', power: 80 }],
    cooldown: 2,
    offensiveStat: 'SWA',
    defensiveStat: 'SWA',
  },
  miss_tick: {
    name: 'Miss Tick',
    baseStats: { SWA: 40, SEA: 40, FRD: 40, TCH: 40, LOR: 70 },
    statGrowth: { SWA: 1, SEA: 1, FRD: 1, TCH: 1, LOR: 5 },
    abilityName: 'Hex Bolt',
    effects: [{ type: 'damage', power: 75 }],
    cooldown: 2,
    offensiveStat: 'LOR',
    defensiveStat: 'LOR',
  },
  rowbot: {
    name: 'Rowbot',
    baseStats: { SWA: 40, SEA: 40, FRD: 40, TCH: 70, LOR: 40 },
    statGrowth: { SWA: 1, SEA: 2, FRD: 1, TCH: 5, LOR: 1 },
    abilityName: 'Iron Volley',
    effects: [{ type: 'damage', power: 85 }],
    cooldown: 3,
    offensiveStat: 'TCH',
    defensiveStat: 'TCH',
  },
  speedy_mon: {
    name: 'Speedy Mon',
    baseStats: { SWA: 40, SEA: 70, FRD: 40, TCH: 40, LOR: 40 },
    statGrowth: { SWA: 1, SEA: 5, FRD: 1, TCH: 1, LOR: 2 },
    abilityName: 'Quick Jab',
    effects: [
      { type: 'damage', power: 35 },
      { type: 'meter_gain', amount: 30 },
    ],
    cooldown: 2,
    offensiveStat: 'SEA',
    defensiveStat: 'SEA',
  },
};

function randVariance(base: number, variance = 8): number {
  return base + Math.floor(Math.random() * (variance * 2 + 1)) - variance;
}

export function instantiateEnemyPirate(
  type: EnemyPirateType,
  level: number,
  slot: number
): Pirate {
  const arch = ARCHETYPES[type];
  const levelBonus = level - 1;

  const stats: PirateStats = {
    SWA: Math.max(1, randVariance(arch.baseStats.SWA + arch.statGrowth.SWA * levelBonus)),
    SEA: Math.max(1, randVariance(arch.baseStats.SEA + arch.statGrowth.SEA * levelBonus)),
    FRD: Math.max(1, randVariance(arch.baseStats.FRD + arch.statGrowth.FRD * levelBonus)),
    TCH: Math.max(1, randVariance(arch.baseStats.TCH + arch.statGrowth.TCH * levelBonus)),
    LOR: Math.max(1, randVariance(arch.baseStats.LOR + arch.statGrowth.LOR * levelBonus)),
  };

  return {
    id: `enemy_${type}_${slot}`,
    name: arch.name,
    rarity: 'common',
    stats,
    statGrowth: { ...arch.statGrowth },
    ability: {
      id: `enemy_ability_${type}_${slot}`,
      name: arch.abilityName,
      effects: arch.effects,
      offensiveStat: arch.offensiveStat,
      defensiveStat: arch.defensiveStat,
      cooldown: arch.cooldown,
      description: '',
    },
    level,
    xp: 0,
    growthRate: 'medium_fast' as const,
  };
}
