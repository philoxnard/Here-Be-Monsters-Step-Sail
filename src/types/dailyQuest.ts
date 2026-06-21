export interface DailyQuestTier {
  target: number;
  rewardMB: number;
}

export interface DailyQuest {
  id: string;
  title: string;
  description: string;
  type: 'walk' | 'battle_win' | 'battle_win_with_pirate';
  pirateId?: string; // for battle_win_with_pirate type
  tiers: DailyQuestTier[];
  currentTier: number; // 0-2 index, 3 means all tiers done
  progress: number;
  completed: boolean; // all tiers done
}
