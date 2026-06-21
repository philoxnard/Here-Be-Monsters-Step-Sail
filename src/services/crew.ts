import { Pirate, PirateStats } from '../types/pirate';
import { BattleShipStats } from '../types/battle';
import { ShipDef } from '../types/ship';

export function aggregateCrewStats(shipDef: ShipDef, crew: Pirate[]): BattleShipStats {
  // Build contributions array (clone each pirate's stats)
  const contributions: PirateStats[] = crew.map((p) => ({ ...p.stats }));

  // Apply ship passives
  if (shipDef.passives) {
    for (const passive of shipDef.passives) {
      if (passive.type === 'double_top_stat') {
        const stat = passive.stat;
        let bestIdx = -1;
        let bestVal = 0;
        for (let i = 0; i < contributions.length; i++) {
          if (contributions[i][stat] > bestVal) {
            bestVal = contributions[i][stat];
            bestIdx = i;
          }
        }
        if (bestIdx >= 0) {
          contributions[bestIdx] = {
            ...contributions[bestIdx],
            [stat]: contributions[bestIdx][stat] * 2,
          };
        }
      }

      if (passive.type === 'double_top_two_stat') {
        const stat = passive.stat;
        const ranked = contributions
          .map((c, i) => ({ val: c[stat], i }))
          .sort((a, b) => b.val - a.val)
          .slice(0, 2);
        for (const { i } of ranked) {
          contributions[i] = {
            ...contributions[i],
            [stat]: contributions[i][stat] * 2,
          };
        }
      }
    }
  }

  let totalSWA = 0;
  let totalSEA = 0;
  let totalFRD = 0;
  let totalTCH = 0;
  let totalLOR = 0;
  let shipLevel = 0;

  for (let i = 0; i < crew.length; i++) {
    totalSWA += contributions[i].SWA;
    totalSEA += contributions[i].SEA;
    totalFRD += contributions[i].FRD;
    totalTCH += contributions[i].TCH;
    totalLOR += contributions[i].LOR;
    shipLevel += crew[i].level;
  }

  return {
    name: shipDef.name,
    maxHp: shipDef.baseHealth + shipDef.healthGrowth * shipLevel,
    shipLevel,
    speed: Math.round(shipDef.speed * totalSEA / 100),
    baseSpeed: Math.round(shipDef.speed * totalSEA / 100),
    cannonPower: shipDef.cannonPower,
    rigging: shipDef.rigging,
    portrait: shipDef.portrait,
    passives: shipDef.passives,
    totalSWA,
    totalTCH,
    totalLOR,
    totalSEA,
    totalFRD,
  };
}

export function getCrewFromCollection(
  collection: Pirate[],
  crewIds: string[]
): Pirate[] {
  return crewIds
    .map((id) => collection.find((p) => p.id === id))
    .filter((p): p is Pirate => p !== undefined);
}
