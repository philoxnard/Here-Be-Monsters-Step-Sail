export interface QuestObjective {
  type: 'walk' | 'battle_win' | 'purchase' | 'ship_count';
  target: number;
  current: number;
}

export interface QuestReward {
  pirateId?: string;
  monsterBucks?: number;
  xpPerPirate?: number;
}

export interface Quest {
  id: string;
  title: string;
  description: string;
  objective: QuestObjective;
  reward: QuestReward;
  giver?: string;
  story?: string;
  status?: 'active' | 'completed';
  chain?: string; // chain ID to group related quests
  chainTitle?: string; // display name for the chain (set on at least one quest in the chain)
  isDaily?: boolean;
  completionCount?: number;
}
