import { Pirate, PirateStats, GrowthRate } from '../types/pirate';
import { PIRATE_DEFS_BY_ID } from '../data/pirates';

export const MAX_LEVEL = 100;

/**
 * Total XP required to reach level `n` from level 1.
 * Uses the canonical Pokémon XP formulas:
 *
 *   fast        → ⌊4n³/5⌋                               (level 100 = 800,000)
 *   medium_fast → n³                                     (level 100 = 1,000,000)
 *   medium_slow → ⌊6n³/5 − 15n² + 100n − 140⌋          (level 100 = 1,059,860)
 *   slow        → ⌊5n³/4⌋                               (level 100 = 1,250,000)
 */
export function xpForLevel(n: number, growthRate: GrowthRate): number {
  if (n <= 1) return 0;
  switch (growthRate) {
    case 'fast':
      return Math.floor((4 * Math.pow(n, 3)) / 5);
    case 'medium_fast':
      return Math.floor(Math.pow(n, 3));
    case 'medium_slow':
      return Math.max(0, Math.floor((6 * Math.pow(n, 3)) / 5 - 15 * Math.pow(n, 2) + 100 * n - 140));
    case 'slow':
      return Math.floor((5 * Math.pow(n, 3)) / 4);
  }
}

/** XP needed to advance from `level` to `level + 1`. */
export function xpToNextLevel(level: number, growthRate: GrowthRate): number {
  return xpForLevel(level + 1, growthRate) - xpForLevel(level, growthRate);
}

/** XP progress info for a single pirate, used by UI. */
export function xpProgress(pirate: Pirate): {
  currentXp: number;
  xpNeeded: number;
  isMaxLevel: boolean;
} {
  if (pirate.level >= MAX_LEVEL) {
    return { currentXp: pirate.xp, xpNeeded: 0, isMaxLevel: true };
  }
  const levelFloor = xpForLevel(pirate.level, pirate.growthRate);
  const levelCeil  = xpForLevel(pirate.level + 1, pirate.growthRate);
  return {
    currentXp: pirate.xp - levelFloor,
    xpNeeded:  levelCeil - levelFloor,
    isMaxLevel: false,
  };
}

export interface LevelUpInfo {
  pirateId: string;
  pirateName: string;
  oldLevel: number;
  newLevel: number;
}

/**
 * Scans active crew pirates and applies any pending level-ups.
 * Returns the updated pirate collection and a list of level-up events.
 */
export function checkLevelUps(
  pirates: Pirate[],
  activeCrew: string[]
): { pirates: Pirate[]; levelUps: LevelUpInfo[] } {
  const levelUps: LevelUpInfo[] = [];
  const updatedPirates = pirates.map((p) => {
    if (!activeCrew.includes(p.id)) return p;
    if (p.level >= MAX_LEVEL) return p;

    let currentLevel = p.level;
    while (currentLevel < MAX_LEVEL) {
      if (p.xp >= xpForLevel(currentLevel + 1, p.growthRate)) {
        currentLevel++;
      } else {
        break;
      }
    }

    if (currentLevel > p.level) {
      levelUps.push({
        pirateId: p.id,
        pirateName: p.name,
        oldLevel: p.level,
        newLevel: currentLevel,
      });
      return rehydratePirate({ ...p, level: currentLevel });
    }
    return p;
  });

  return { pirates: updatedPirates, levelUps };
}

/** Compute effective stats: base + growth * (level - 1). */
export function computeEffectiveStats(
  baseStats: PirateStats,
  statGrowth: PirateStats,
  level: number
): PirateStats {
  const result = {} as PirateStats;
  for (const key of Object.keys(baseStats) as (keyof PirateStats)[]) {
    result[key] = baseStats[key] + statGrowth[key] * (level - 1);
  }
  return result;
}

/** Rehydrate a single pirate from its template definition. */
function rehydratePirate(pirate: Pirate): Pirate {
  const def = PIRATE_DEFS_BY_ID[pirate.id];
  if (!def || !def.statGrowth) return pirate;
  return {
    ...pirate,
    statGrowth: def.statGrowth,
    stats: computeEffectiveStats(def.stats, def.statGrowth, pirate.level),
    portrait: def.portrait,   // re-apply from template (require() ids don't survive JSON)
  };
}

/** Rehydrate all pirates in a collection from templates. Pirates without a matching template (enemies) are unchanged. */
export function rehydrateCollection(pirates: Pirate[]): Pirate[] {
  return pirates.map(rehydratePirate);
}
