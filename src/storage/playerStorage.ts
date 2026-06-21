import AsyncStorage from '@react-native-async-storage/async-storage';
import { PlayerData } from '../types/player';
import { STARTER_PIRATES } from '../data/pirates';
import { rehydrateCollection } from '../services/leveling';

const PLAYER_DATA_KEY = '@pirate_game_player_v1';

export function getDefaultPlayerData(): PlayerData {
  // const sword_beast = STARTER_PIRATES.find((p) => p.id === 'sword_beast')!;
  return {
    totalSteps: 0,
    stepsConverted: 0,
    stepsConvertedXp: 0,
    monsterBucks: 0,
    level: 1,
    // pirateCollection: [{ ...sword_beast }],
    // activeCrew: ['sword_beast'],
    pirateCollection: [],
    activeCrew: [],
    lastEncounterStep: 0,
    nextEncounterThreshold: 0,
    lastQuestGiverStep: 0,
    nextQuestGiverThreshold: 0,
    pendingEncounter: null,
    pendingInteractions: [],
    inBattle: false,
    lastSessionStart: new Date().toISOString(),
    lastSavedAt: new Date().toISOString(),
    quests: [],
    flags: [],
    choices: {},
    questLog: [],
    pendingBattleResult: null,
    trackedQuestId: null,
    shipId: 'starter_sloop',
    ownedShips: ['starter_sloop'],
    dailyQuests: [],
    dailyQuestDate: null,
    dailyStepsAtStart: 0,
    dailyBattleWins: 0,
    activeAreaFlag: null,
    areaFlagExpireStep: null,
    ownedFlags: ['wimpy'],
    pendingGenericDialogues: [],
    activeLure: null,
    totalBattleWins: 0,
    lifetimeMBEarned: 0,
    highestDamageDealt: 0,
    joinedAt: new Date().toISOString(),
  };
}

export async function savePlayerData(data: PlayerData): Promise<void> {
  const toSave: PlayerData = {
    ...data,
    lastSavedAt: new Date().toISOString(),
  };
  await AsyncStorage.setItem(PLAYER_DATA_KEY, JSON.stringify(toSave));
}

export async function loadPlayerData(): Promise<PlayerData | null> {
  const raw = await AsyncStorage.getItem(PLAYER_DATA_KEY);
  if (!raw) return null;
  const data = JSON.parse(raw) as any;

  let needsSave = false;

  // Ensure pirateCollection is an array before migration
  if (!Array.isArray(data.pirateCollection)) {
    data.pirateCollection = getDefaultPlayerData().pirateCollection;
    data.activeCrew = getDefaultPlayerData().activeCrew;
    needsSave = true;
  }

  // Migrate pirates from old type/power format to effects array
  for (const pirate of data.pirateCollection) {
    const a = pirate.ability as any;
    if (!a.effects && a.type) {
      needsSave = true;
      if (a.type === 'damage' || a.type === 'heal') {
        a.effects = [{ type: a.type, power: a.power }];
      } else if (a.type === 'buff') {
        a.effects = [{ type: 'buff', stat: 'attack', amount: a.power, turns: 3 }];
      } else if (a.type === 'debuff') {
        a.effects = [{ type: 'debuff', stat: 'attack', amount: a.power, turns: 3 }];
      }
      delete a.type;
      delete a.power;
    }
  }

  // Migrate: add growthRate to pirates if missing, or convert old numeric → string track
  const GROWTH_RATE_BY_ID: Record<string, string> = {
    coconaut: 'fast',
    sword_beast: 'medium_slow',
    jolly_rodish: 'medium_fast',
    mystic_morgan: 'medium_slow',
    barnacle_bill: 'medium_slow',
  };
  for (const pirate of data.pirateCollection) {
    if (typeof pirate.growthRate !== 'string') {
      pirate.growthRate = GROWTH_RATE_BY_ID[pirate.id] ?? 'medium_fast';
      needsSave = true;
    }
  }

  // Migrate: add questLog if missing
  if (!data.questLog) {
    data.questLog = [];
    needsSave = true;
  }

  // Migrate: add pendingInteractions if missing
  if (!data.pendingInteractions) {
    data.pendingInteractions = [];
    needsSave = true;
  }

  // ── V2 Migration: tutorialStage → quest engine ──
  if ('tutorialStage' in data && !data.quests) {
    needsSave = true;
    const stage = data.tutorialStage ?? 0;
    const now = data.lastSessionStart || new Date().toISOString();

    data.quests = [];
    data.flags = [];
    data.choices = {};
    data.pendingBattleResult = null;

    // Reconstruct quest instances based on tutorial stage
    if (stage >= 1) {
      data.quests.push({
        id: 'tutorial_welcome',
        status: 'completed',
        stepsAtActivation: 0,
        battleWinsSinceActivation: 0,
        activatedAt: now,
        completedAt: now,
      });
    }

    if (stage >= 2) {
      data.quests.push({
        id: 'tutorial_find_the_bladeheim',
        status: 'completed',
        stepsAtActivation: 0,
        battleWinsSinceActivation: 0,
        activatedAt: now,
        completedAt: now,
      });
    } else if (stage === 1) {
      data.quests.push({
        id: 'tutorial_find_the_bladeheim',
        status: 'active',
        stepsAtActivation: 0,
        battleWinsSinceActivation: 0,
        activatedAt: now,
      });
    }

    if (stage >= 3) {
      data.quests.push({
        id: 'tutorial_first_battle',
        status: 'completed',
        stepsAtActivation: 0,
        battleWinsSinceActivation: 1,
        activatedAt: now,
        completedAt: now,
      });
    } else if (stage === 2) {
      data.quests.push({
        id: 'tutorial_first_battle',
        status: 'active',
        stepsAtActivation: 0,
        battleWinsSinceActivation: data.battleWinsSinceTutorialQuest ?? 0,
        activatedAt: now,
      });
    }

    if (stage >= 4) {
      data.quests.push({
        id: 'tutorial_quest_choice',
        status: 'completed',
        stepsAtActivation: 0,
        battleWinsSinceActivation: 0,
        activatedAt: now,
        completedAt: now,
      });
    } else if (stage === 3) {
      data.quests.push({
        id: 'tutorial_quest_choice',
        status: 'active',
        stepsAtActivation: 0,
        battleWinsSinceActivation: 0,
        activatedAt: now,
      });
    }

    if (stage >= 4 && data.tutorialChoice) {
      const isWalkPath = data.tutorialChoice === 'tutorial_quest_walk';
      data.choices['tutorial_path'] = isWalkPath ? 'walk_path' : 'battle_path';

      const chosenQuestId = data.tutorialChoice;
      if (stage === 4) {
        data.quests.push({
          id: chosenQuestId,
          status: 'active',
          stepsAtActivation: data.activeQuest?.objective?.current ?? data.totalSteps,
          battleWinsSinceActivation: data.battleWinsSinceTutorialQuest ?? 0,
          activatedAt: now,
        });
      } else {
        data.quests.push({
          id: chosenQuestId,
          status: 'completed',
          stepsAtActivation: 0,
          battleWinsSinceActivation: chosenQuestId === 'tutorial_quest_battle' ? 1 : 0,
          activatedAt: now,
          completedAt: now,
        });
      }
    }

    if (stage >= 5) {
      data.flags.push('encounters_enabled');
      data.quests.push({
        id: 'tutorial_complete',
        status: 'completed',
        stepsAtActivation: 0,
        battleWinsSinceActivation: 0,
        activatedAt: now,
        completedAt: now,
      });
    }

    // Migrate pendingInteractions to new format
    const oldInteractions = data.pendingInteractions || [];
    data.pendingInteractions = [];
    // Old interactions had type/dialogueKey; we drop them and let the engine re-derive on load

    // Clean up deprecated fields
    delete data.tutorialStage;
    delete data.activeQuest;
    delete data.completedQuests;
    delete data.tutorialChoice;
    delete data.battleWinsSinceTutorialQuest;
  }

  // Ensure new fields exist for partial migrations
  if (!data.quests) { data.quests = []; needsSave = true; }
  if (!data.flags) { data.flags = []; needsSave = true; }
  if (!data.choices) { data.choices = {}; needsSave = true; }
  if (data.pendingBattleResult === undefined) { data.pendingBattleResult = null; needsSave = true; }
  if (data.trackedQuestId === undefined) { data.trackedQuestId = null; needsSave = true; }
  if (!data.dailyQuests) { data.dailyQuests = []; needsSave = true; }
  if (data.dailyQuestDate === undefined) { data.dailyQuestDate = null; needsSave = true; }
  if (data.dailyStepsAtStart === undefined) { data.dailyStepsAtStart = 0; needsSave = true; }
  if (data.dailyBattleWins === undefined) { data.dailyBattleWins = 0; needsSave = true; }
  if (data.nextEncounterThreshold === undefined) { data.nextEncounterThreshold = 0; needsSave = true; }
  if (data.lastQuestGiverStep === undefined) { data.lastQuestGiverStep = 0; needsSave = true; }
  if (data.nextQuestGiverThreshold === undefined) { data.nextQuestGiverThreshold = 0; needsSave = true; }
  if (data.stepsConvertedXp === undefined) { data.stepsConvertedXp = data.stepsConverted ?? 0; needsSave = true; }
  if (!data.shipId) { data.shipId = 'starter_sloop'; needsSave = true; }
  if (!data.ownedShips) { data.ownedShips = [data.shipId || 'starter_sloop']; needsSave = true; }
  if (data.activeAreaFlag === undefined) { data.activeAreaFlag = null; needsSave = true; }
  if (data.areaFlagExpireStep === undefined) { data.areaFlagExpireStep = null; needsSave = true; }
  // Migrate: ownedFlags — also carry over any flag that was already equipped
  if (!data.ownedFlags) {
    const owned = ['wimpy'];
    if (data.activeAreaFlag && data.activeAreaFlag !== 'wimpy') owned.push(data.activeAreaFlag);
    data.ownedFlags = owned;
    needsSave = true;
  }
  // Flags no longer expire — clear any legacy expiry step
  if (data.areaFlagExpireStep !== null) { data.areaFlagExpireStep = null; needsSave = true; }
  if (!data.pendingGenericDialogues) { data.pendingGenericDialogues = []; needsSave = true; }
  if (data.totalBattleWins === undefined) { data.totalBattleWins = 0; needsSave = true; }
  if (data.lifetimeMBEarned === undefined) { data.lifetimeMBEarned = data.monsterBucks ?? 0; needsSave = true; }
  if (data.highestDamageDealt === undefined) { data.highestDamageDealt = 0; needsSave = true; }
  if (!data.joinedAt) { data.joinedAt = data.lastSessionStart || new Date().toISOString(); needsSave = true; }
  // Migrate encounterBaseOverride (old permanent upgrade) → activeLure (consumable)
  if ('encounterBaseOverride' in data) { delete data.encounterBaseOverride; needsSave = true; }
  if (data.activeLure === undefined) { data.activeLure = null; needsSave = true; }

  // Migrate: remove HRT/GUM from pirate stats and abilities
  for (const pirate of data.pirateCollection) {
    if ('HRT' in pirate.stats || 'GUM' in pirate.stats) {
      delete pirate.stats.HRT;
      delete pirate.stats.GUM;
      needsSave = true;
    }
    if (pirate.statGrowth && ('HRT' in pirate.statGrowth || 'GUM' in pirate.statGrowth)) {
      delete pirate.statGrowth.HRT;
      delete pirate.statGrowth.GUM;
      needsSave = true;
    }
    // Migrate scaleStat → offensiveStat/defensiveStat
    const a = pirate.ability as any;
    if ('scaleStat' in a && !a.offensiveStat) {
      a.offensiveStat = a.scaleStat;
      a.defensiveStat = a.scaleStat;
      delete a.scaleStat;
      needsSave = true;
    }
  }

  // Migrate: add enemyShipId to pending encounter if missing
  if (data.pendingEncounter && !data.pendingEncounter.enemyShipId) {
    data.pendingEncounter.enemyShipId = 'enemy_sloop';
    needsSave = true;
  }

  // Recover from crash/refresh mid-battle
  if (data.inBattle) {
    // If the battle result was already saved (early save succeeded), preserve it
    if (data.pendingBattleResult) {
      data.inBattle = false;
    } else {
      // Check if any active quest has a battle config (tutorial/quest battle)
      const hasActiveBattleQuest = data.quests?.some(
        (q: any) => q.status === 'active' && (
          q.id === 'tutorial_first_battle' ||
          q.id === 'tutorial_quest_battle'
        )
      );

      if (hasActiveBattleQuest) {
        // Tutorial/quest battle: just reset the flag so they can re-fight
        data.inBattle = false;
      } else {
        // Non-tutorial battle: treat as a loss (no rewards)
        data.pendingEncounter = null;
        data.inBattle = false;
      }
    }
    needsSave = true;
  }

  // Rehydrate pirate stats from templates (ensures balance tweaks propagate)
  data.pirateCollection = rehydrateCollection(data.pirateCollection);

  if (needsSave) await savePlayerData(data as PlayerData);

  return data as PlayerData;
}
