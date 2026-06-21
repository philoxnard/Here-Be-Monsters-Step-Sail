import { Pirate } from '../types/pirate';
import { Encounter } from '../types/encounter';
import { PlayerData, PendingInteraction } from '../types/player';
import { ShipDef } from '../types/ship';
import { QuestDef } from '../types/questDef';
import { calculateRewards } from './battleEngine';
import { checkLevelUps } from './leveling';
import { EnemyPirateType, instantiateEnemyPirate } from '../data/enemyPirates';

const ENCOUNTER_BASE = 1000;
const ENCOUNTER_VARIANCE = 0.1; // +-10%

export interface AreaFlagDef {
  tier: number;
  minLevel: number;
  maxLevel: number;
  /** XP each active crew pirate earns from a flag-scaled quest at this tier */
  questXpReward: number;
}

export const AREA_FLAG_DEFS: Record<string, AreaFlagDef> = {
  wimpy:       { tier:  1, minLevel:  1, maxLevel:  8, questXpReward:   150 },
  okay:        { tier:  2, minLevel:  6, maxLevel: 13, questXpReward:   350 },
  roughsail:   { tier:  3, minLevel: 11, maxLevel: 18, questXpReward:   500 },
  choppy:      { tier:  4, minLevel: 16, maxLevel: 23, questXpReward:   700 },
  stormward:   { tier:  5, minLevel: 21, maxLevel: 28, questXpReward:   900 },
  galeforce:   { tier:  6, minLevel: 26, maxLevel: 33, questXpReward:  1100 },
  tempest:     { tier:  7, minLevel: 31, maxLevel: 38, questXpReward:  1250 },
  maelstrom:   { tier:  8, minLevel: 36, maxLevel: 43, questXpReward:  1450 },
  deepblue:    { tier:  9, minLevel: 41, maxLevel: 48, questXpReward:  1600 },
  abyssal:     { tier: 10, minLevel: 46, maxLevel: 53, questXpReward:  1800 },
  krakenreach: { tier: 11, minLevel: 51, maxLevel: 58, questXpReward:  2000 },
  leviathan:   { tier: 12, minLevel: 56, maxLevel: 63, questXpReward:  2200 },
  dreadwater:  { tier: 13, minLevel: 61, maxLevel: 68, questXpReward:  2350 },
  titan:       { tier: 14, minLevel: 66, maxLevel: 73, questXpReward:  2550 },
  colossus:    { tier: 15, minLevel: 71, maxLevel: 78, questXpReward:  2700 },
  behemoth:    { tier: 16, minLevel: 76, maxLevel: 83, questXpReward:  2900 },
  worldsend:   { tier: 17, minLevel: 81, maxLevel: 88, questXpReward:  3100 },
  theabyss:    { tier: 18, minLevel: 86, maxLevel: 93, questXpReward:  3250 },
  oblivion:    { tier: 19, minLevel: 91, maxLevel: 100, questXpReward: 3500 },
};

export function getActiveAreaFlag(player: PlayerData): AreaFlagDef {
  const key = player.activeAreaFlag ?? 'wimpy';
  return AREA_FLAG_DEFS[key] ?? AREA_FLAG_DEFS.wimpy;
}

/** Returns the tier number (1–19) for the given flag ID, or 1 if null/unknown. */
export function getFlagTier(flagId: string | null): number {
  if (!flagId) return 1;
  return AREA_FLAG_DEFS[flagId]?.tier ?? 1;
}

/** @deprecated Flags no longer expire — kept for migration safety only. */
export function checkAreaFlagExpiry(_player: unknown): null {
  return null;
}

export function generateNextEncounterThreshold(base = ENCOUNTER_BASE): number {
  const min = Math.floor(base * (1 - ENCOUNTER_VARIANCE));
  const max = Math.floor(base * (1 + ENCOUNTER_VARIANCE));
  return min + Math.floor(Math.random() * (max - min + 1));
}

/** Returns the active lure's base step interval, or ENCOUNTER_BASE if no lure is active. */
export function getActiveLureBase(player: PlayerData): number {
  if (player.activeLure && player.totalSteps < player.activeLure.expiresAtStep) {
    return player.activeLure.base;
  }
  return ENCOUNTER_BASE;
}

export function checkForEncounter(player: PlayerData): Encounter | null {
  if (!player.flags.includes('encounters_enabled')) return null;

  const stepsSinceLast = player.totalSteps - player.lastEncounterStep;
  const base = getActiveLureBase(player);
  const threshold = player.nextEncounterThreshold || generateNextEncounterThreshold(base);
  if (stepsSinceLast < threshold) return null;

  return generateBattleEncounter(player);
}

export interface CatchUpResult {
  player: PlayerData;
  backgroundSteps: number;
  walkingMB: number;
  autoWins: number;
  totalMB: number;
  totalXP: number;
}

export function processCatchUpBattles(player: PlayerData, backgroundSteps: number): CatchUpResult {
  if (!player.flags.includes('encounters_enabled')) {
    return { player, backgroundSteps, walkingMB: 0, autoWins: 0, totalMB: 0, totalXP: 0 };
  }

  let current = { ...player };
  let autoWins = 0;
  let totalMB = 0;
  let totalXP = 0;

  // Walk through background steps, resolving encounters as we go
  const startSteps = current.totalSteps - backgroundSteps;
  let simulatedSteps = startSteps;
  const endSteps = current.totalSteps;

  // Collect all encounter thresholds that would have been crossed
  const catchUpBase = getActiveLureBase(player);
  const encounters: number[] = [];
  let lastEncStep = current.lastEncounterStep;
  let threshold = current.nextEncounterThreshold || generateNextEncounterThreshold(catchUpBase);

  while (true) {
    const nextEncAt = lastEncStep + threshold;
    if (nextEncAt > endSteps) break;
    encounters.push(nextEncAt);
    lastEncStep = nextEncAt;
    threshold = generateNextEncounterThreshold(catchUpBase);
  }

  if (encounters.length === 0) {
    return { player: current, backgroundSteps, walkingMB: 0, autoWins: 0, totalMB: 0, totalXP: 0 };
  }

  // Auto-resolve all but the last encounter at 20% rewards
  const flagDef = getActiveAreaFlag(player);
  const autoResolveLevel = Math.floor((flagDef.minLevel + flagDef.maxLevel) / 2);
  const autoResolveCount = encounters.length - 1;
  for (let i = 0; i < autoResolveCount; i++) {
    const rewards = calculateRewards(true, autoResolveLevel);
    const mb = Math.floor(rewards.monsterBucks * 0.2);
    const xp = Math.floor(rewards.xpPerPirate * 0.2);
    totalMB += mb;
    totalXP += xp;
    autoWins++;
  }

  // Apply auto-resolved rewards
  if (autoWins > 0) {
    const xpPirates = current.pirateCollection.map((p) => {
      if (current.activeCrew.includes(p.id)) {
        return { ...p, xp: p.xp + totalXP };
      }
      return p;
    });
    const levelResult = checkLevelUps(xpPirates, current.activeCrew);
    current = {
      ...current,
      monsterBucks: current.monsterBucks + totalMB,
      pirateCollection: levelResult.pirates,
      totalBattleWins: (current.totalBattleWins ?? 0) + autoWins,
      lifetimeMBEarned: (current.lifetimeMBEarned ?? 0) + totalMB,
    };
  }

  // The last encounter becomes a pending encounter
  const lastEncounterAt = encounters[encounters.length - 1];
  const pendingEnc = generateBattleEncounter(current);
  current = {
    ...current,
    pendingEncounter: pendingEnc,
    lastEncounterStep: lastEncounterAt,
    nextEncounterThreshold: threshold, // the threshold for the *next* one after the pending
  };

  return { player: current, backgroundSteps, walkingMB: 0, autoWins, totalMB, totalXP };
}

const ALL_ARCHETYPES: EnemyPirateType[] = ['squashbuckler', 'miss_tick', 'rowbot', 'speedy_mon'];

function rollSlotArchetype(): EnemyPirateType | null {
  for (let attempt = 0; attempt < 5; attempt++) {
    const roll = Math.floor(Math.random() * 100);
    if (roll < 10) return null;            // 0–9  (10%): empty slot
    if (roll < 30) return 'squashbuckler'; // 10–29 (20%)
    if (roll < 50) return 'miss_tick';     // 30–49 (20%)
    if (roll < 70) return 'rowbot';        // 50–69 (20%)
    if (roll < 85) return 'speedy_mon';   // 70–84 (15%)
    // 85–99 (15%): reroll — loop
  }
  // Fallback after max reroll attempts
  return ALL_ARCHETYPES[Math.floor(Math.random() * ALL_ARCHETYPES.length)];
}

export function generateEnemyCrew(minLevel: number, maxLevel: number): Pirate[] {
  const results: Array<EnemyPirateType | null> = [null, null, null, null];
  for (let slot = 0; slot < 4; slot++) {
    results[slot] = rollSlotArchetype();
  }

  // Failsafe: ensure at least one pirate
  if (results.every(r => r === null)) {
    const fallback = ALL_ARCHETYPES[Math.floor(Math.random() * ALL_ARCHETYPES.length)];
    (results as Array<EnemyPirateType | null>)[0] = fallback;
  }

  return results
    .map((type, slot) => {
      if (type === null) return null;
      const level = minLevel + Math.floor(Math.random() * (maxLevel - minLevel + 1));
      return instantiateEnemyPirate(type, level, slot);
    })
    .filter((p): p is Pirate => p !== null);
}

export function generateEnemyShipDef(): ShipDef {
  const riggings = ['SWA', 'TCH', 'LOR', 'standard'] as const;
  const rigging = riggings[Math.floor(Math.random() * riggings.length)];

  const nameByRigging: Record<string, string> = {
    SWA: "Cutthroat Cutter",
    TCH: "Tinker's Trawler",
    LOR: "Hex Galleon",
    standard: "Scallywag Sloop",
  };

  return {
    id: `gen_enemy_${Date.now()}`,
    name: nameByRigging[rigging],
    baseHealth: 15 + Math.floor(Math.random() * 11),
    healthGrowth: 2 + Math.floor(Math.random() * 2),
    speed: 35 + Math.floor(Math.random() * 21),
    cannonPower: 35 + Math.floor(Math.random() * 26), // 35–60
    rigging,
    aiStrategy: 'standard',
  };
}

export function generateBattleEncounter(player: PlayerData): Encounter {
  const areaFlag = getActiveAreaFlag(player);
  const crew = generateEnemyCrew(areaFlag.minLevel, areaFlag.maxLevel);
  const shipDef = generateEnemyShipDef();

  return {
    id: `enc_${Date.now()}`,
    type: 'battle',
    enemyCrew: crew,
    enemyShipId: 'generated',
    enemyShipDef: shipDef,
    spawnedAtStep: player.totalSteps,
  };
}

// ── Quest Giver Spawn System ──────────────────────────────────────────────────

const QUEST_GIVER_BASE = 2000;       // target steps between NPC spawns
const QUEST_GIVER_VARIANCE = 0.20;  // ±20%  →  1600–2400 steps

export function generateNextQuestGiverThreshold(): number {
  const min = Math.floor(QUEST_GIVER_BASE * (1 - QUEST_GIVER_VARIANCE));
  const max = Math.floor(QUEST_GIVER_BASE * (1 + QUEST_GIVER_VARIANCE));
  return min + Math.floor(Math.random() * (max - min + 1));
}

function pickWeightedQuest(defs: QuestDef[]): QuestDef | null {
  const total = defs.reduce((sum, d) => sum + (d.spawnWeight ?? 0), 0);
  if (total === 0) return defs[Math.floor(Math.random() * defs.length)] ?? null;
  let rand = Math.random() * total;
  for (const def of defs) {
    rand -= (def.spawnWeight ?? 0);
    if (rand <= 0) return def;
  }
  return defs[defs.length - 1] ?? null;
}

/**
 * Check whether a quest giver NPC should spawn based on step count.
 * Returns a PendingInteraction to inject into player.pendingInteractions, or null.
 *
 * Gated behind the 'quest_givers_enabled' flag — set this via a quest reward's
 * setsFlags when the tutorial / main story is ready to open the world.
 *
 * Eligibility rules for a quest to enter the pool:
 *   - def.spawnWeight is set (opts the quest in)
 *   - def.activationDialogue is set (the NPC needs something to say)
 *   - Quest is not already active, objective_complete, or completed (non-repeatable)
 *   - Quest is not already sitting in pendingInteractions
 */
export function checkForQuestGiver(
  player: PlayerData,
  allQuestDefs: QuestDef[],
): PendingInteraction | null {
  if (!player.flags.includes('quest_givers_enabled')) return null;

  // Don't pile on while there's already an activation dialogue waiting
  if (player.pendingInteractions.some((i) => i.dialoguePhase === 'activation')) return null;

  const stepsSinceLast = player.totalSteps - player.lastQuestGiverStep;
  const threshold = player.nextQuestGiverThreshold || generateNextQuestGiverThreshold();
  if (stepsSinceLast < threshold) return null;

  const eligible = allQuestDefs.filter((def) => {
    if (!def.spawnWeight || !def.activationDialogue) return false;
    const instance = player.quests.find((q) => q.id === def.id);
    if (instance) {
      if (instance.status !== 'completed') return false; // already in progress
      if (!def.repeatable) return false;                 // done and non-repeatable
    }
    if (player.pendingInteractions.some((i) => i.questId === def.id)) return false;
    return true;
  });

  if (eligible.length === 0) return null;

  const picked = pickWeightedQuest(eligible);
  if (!picked?.activationDialogue) return null;

  const dlg = picked.activationDialogue;
  return {
    id: `quest_activate_${picked.id}`,
    label: dlg.label ?? (dlg.speaker ? `Talk to ${dlg.speaker}` : picked.title),
    speaker: dlg.speaker,
    questId: picked.id,
    dialoguePhase: 'activation',
    dialogueLines: dlg.lines,
    choiceDef: picked.choice,
  };
}

// ─────────────────────────────────────────────────────────────────────────────

const ENEMY_TYPES: EnemyPirateType[] = ['squashbuckler', 'miss_tick', 'rowbot', 'speedy_mon'];

export function generateWeakEnemyCrew(crewSize: number): Pirate[] {
  // Tutorial battle — match the player's crew size, random archetypes at level 1
  return Array.from({ length: crewSize }, (_, i) => {
    const type = ENEMY_TYPES[Math.floor(Math.random() * ENEMY_TYPES.length)];
    return instantiateEnemyPirate(type, 1, i);
  });
}
