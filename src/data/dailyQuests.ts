import { DailyQuest } from '../types/dailyQuest';
import { PlayerData } from '../types/player';

export interface DailyNotification {
  title: string;
  body: string;
}

export interface DailyResult {
  player: PlayerData;
  notifications: DailyNotification[];
}

export function getLocalDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function generateDailyQuests(player: PlayerData): DailyQuest[] {
  // Pick a random pirate from the player's collection for the special quest
  const fallback = { id: 'sword_beast', name: 'Sword Beast' };
  const chosen = player.pirateCollection.length > 0
    ? player.pirateCollection[Math.floor(Math.random() * player.pirateCollection.length)]
    : fallback;

  const pirateName = chosen.name;

  return [
    {
      id: 'daily_walk',
      title: 'Daily Walk',
      description: 'Walk to earn Monster Bucks!',
      type: 'walk',
      tiers: [
        { target: 3000, rewardMB: 100 },
        { target: 6000, rewardMB: 250 },
        { target: 10000, rewardMB: 500 },
      ],
      currentTier: 0,
      progress: 0,
      completed: false,
    },
    {
      id: 'daily_combat',
      title: 'Daily Combat',
      description: 'Win battles to earn Monster Bucks!',
      type: 'battle_win',
      tiers: [
        { target: 2, rewardMB: 100 },
        { target: 5, rewardMB: 250 },
        { target: 10, rewardMB: 500 },
      ],
      currentTier: 0,
      progress: 0,
      completed: false,
    },
    {
      id: 'daily_special',
      title: `${pirateName}'s Challenge`,
      description: `Win battles with ${pirateName} in your crew!`,
      type: 'battle_win_with_pirate',
      pirateId: chosen.id,
      tiers: [
        { target: 2, rewardMB: 100 },
        { target: 3, rewardMB: 250 },
        { target: 4, rewardMB: 500 },
      ],
      currentTier: 0,
      progress: 0,
      completed: false,
    },
  ];
}

/**
 * Check if dailies need to be reset (new day or first time).
 * Returns updated player data if reset happened, otherwise returns as-is.
 */
export function checkAndResetDailies(player: PlayerData): { player: PlayerData; isFirstTime: boolean; notifications: DailyNotification[] } {
  if (!player.flags.includes('dailies_unlocked')) {
    return { player, isFirstTime: false, notifications: [] };
  }

  const today = getLocalDateString();
  if (player.dailyQuestDate === today) {
    return { player, isFirstTime: false, notifications: [] };
  }

  const isFirstTime = player.dailyQuestDate === null;
  const notifications: DailyNotification[] = [];

  if (!isFirstTime) {
    notifications.push({
      title: 'New Daily Quests!',
      body: 'Fresh daily quests are ready. Check the quest log!',
    });
  }

  return {
    player: {
      ...player,
      dailyQuests: generateDailyQuests(player),
      dailyQuestDate: today,
      dailyStepsAtStart: player.totalSteps,
      dailyBattleWins: 0,
    },
    isFirstTime,
    notifications,
  };
}

/**
 * Update daily quest progress after steps change.
 * Returns updated player with any tier rewards applied.
 */
export function processDailySteps(player: PlayerData): DailyResult {
  if (!player.flags.includes('dailies_unlocked') || player.dailyQuests.length === 0) {
    return { player, notifications: [] };
  }

  const stepsToday = player.totalSteps - player.dailyStepsAtStart;
  let updated = player;
  const notifications: DailyNotification[] = [];

  updated = {
    ...updated,
    dailyQuests: updated.dailyQuests.map(q => {
      if (q.type !== 'walk') return q;
      return advanceProgress(q, stepsToday);
    }),
  };

  // Grant tier rewards
  const walkQuest = updated.dailyQuests.find(q => q.type === 'walk');
  const oldWalkQuest = player.dailyQuests.find(q => q.type === 'walk');
  if (walkQuest && oldWalkQuest) {
    const newRewards = getTierRewards(oldWalkQuest, walkQuest);
    if (newRewards > 0) {
      updated = { ...updated, monsterBucks: updated.monsterBucks + newRewards };
    }
    notifications.push(...getTierNotifications(oldWalkQuest, walkQuest));
  }

  return { player: clearTrackedIfDailyCompleted(updated), notifications };
}

/**
 * Update daily quest progress after a battle win.
 * Returns updated player with any tier rewards applied.
 */
export function processDailyBattleWin(player: PlayerData): DailyResult {
  if (!player.flags.includes('dailies_unlocked') || player.dailyQuests.length === 0) {
    return { player, notifications: [] };
  }

  const newBattleWins = player.dailyBattleWins + 1;
  let updated = { ...player, dailyBattleWins: newBattleWins };
  const notifications: DailyNotification[] = [];

  updated = {
    ...updated,
    dailyQuests: updated.dailyQuests.map(q => {
      if (q.type === 'battle_win') {
        return advanceProgress(q, newBattleWins);
      }
      if (q.type === 'battle_win_with_pirate') {
        // Look up the pirateId from this quest instance
        const requiredPirateId = q.pirateId ?? 'sword_beast';
        if (player.activeCrew.includes(requiredPirateId)) {
          return advanceProgress(q, q.progress + 1);
        }
      }
      return q;
    }),
  };

  // Grant tier rewards for combat quest
  const combatQuest = updated.dailyQuests.find(q => q.type === 'battle_win');
  const oldCombatQuest = player.dailyQuests.find(q => q.type === 'battle_win');
  if (combatQuest && oldCombatQuest) {
    const newRewards = getTierRewards(oldCombatQuest, combatQuest);
    if (newRewards > 0) {
      updated = { ...updated, monsterBucks: updated.monsterBucks + newRewards };
    }
    notifications.push(...getTierNotifications(oldCombatQuest, combatQuest));
  }

  // Grant tier rewards for special quest
  const specialQuest = updated.dailyQuests.find(q => q.type === 'battle_win_with_pirate');
  const oldSpecialQuest = player.dailyQuests.find(q => q.type === 'battle_win_with_pirate');
  if (specialQuest && oldSpecialQuest) {
    const newRewards = getTierRewards(oldSpecialQuest, specialQuest);
    if (newRewards > 0) {
      updated = { ...updated, monsterBucks: updated.monsterBucks + newRewards };
    }
    notifications.push(...getTierNotifications(oldSpecialQuest, specialQuest));
  }

  return { player: clearTrackedIfDailyCompleted(updated), notifications };
}

// ── Helpers ──

function clearTrackedIfDailyCompleted(player: PlayerData): PlayerData {
  if (!player.trackedQuestId) return player;
  const tracked = player.dailyQuests.find(q => q.id === player.trackedQuestId);
  if (tracked?.completed) {
    return { ...player, trackedQuestId: null };
  }
  return player;
}

function advanceProgress(quest: DailyQuest, newProgress: number): DailyQuest {
  if (quest.completed) return quest;

  let currentTier = quest.currentTier;

  // Advance through tiers (cumulative)
  while (currentTier < quest.tiers.length && newProgress >= quest.tiers[currentTier].target) {
    currentTier++;
  }

  return {
    ...quest,
    progress: newProgress,
    currentTier,
    completed: currentTier >= quest.tiers.length,
  };
}

function getTierRewards(oldQuest: DailyQuest, newQuest: DailyQuest): number {
  let rewards = 0;
  for (let i = oldQuest.currentTier; i < newQuest.currentTier; i++) {
    rewards += newQuest.tiers[i].rewardMB;
  }
  return rewards;
}

function getTierNotifications(oldQuest: DailyQuest, newQuest: DailyQuest): DailyNotification[] {
  if (newQuest.currentTier <= oldQuest.currentTier) return [];

  // Only send notification for the highest tier reached
  const highestTier = newQuest.currentTier;
  if (newQuest.completed) {
    return [{
      title: `${newQuest.title} Complete!`,
      body: `All tiers done! +${getTierRewards(oldQuest, newQuest)} MB`,
    }];
  }
  return [{
    title: `${newQuest.title} — Tier ${highestTier}!`,
    body: `+${getTierRewards(oldQuest, newQuest)} MB earned`,
  }];
}
