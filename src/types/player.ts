import { Pirate } from './pirate';
import { Encounter } from './encounter';
import { Quest } from './quest';
import { QuestInstance, QuestChoiceDef, DialogueLine } from './questDef';
import { DailyQuest } from './dailyQuest';

export interface GenericDialogueEntry {
  id: string;
  speaker?: string;
  lines: DialogueLine[];
}

export interface PendingInteraction {
  id: string;
  label: string;
  speaker?: string;
  questId: string;
  dialoguePhase: 'activation' | 'completion';
  dialogueLines: DialogueLine[];
  choiceDef?: QuestChoiceDef;
}

export interface PlayerData {
  totalSteps: number;
  stepsConverted: number;
  stepsConvertedXp: number;
  monsterBucks: number;
  level: number;
  pirateCollection: Pirate[];
  activeCrew: string[]; // up to 4 pirate IDs
  lastEncounterStep: number;
  nextEncounterThreshold: number;
  lastQuestGiverStep: number;
  nextQuestGiverThreshold: number;
  pendingEncounter: Encounter | null;
  pendingInteractions: PendingInteraction[];
  inBattle: boolean;
  lastSessionStart: string;
  lastSavedAt: string;

  // Quest engine fields
  quests: QuestInstance[];
  flags: string[];
  choices: Record<string, string>;
  questLog: Quest[];
  pendingBattleResult: 'win' | 'loss' | null;
  trackedQuestId: string | null;
  shipId: string;
  ownedShips: string[];

  // Daily quest fields
  dailyQuests: DailyQuest[];
  dailyQuestDate: string | null;   // 'YYYY-MM-DD' of current dailies
  dailyStepsAtStart: number;        // totalSteps when today's dailies were generated
  dailyBattleWins: number;          // battle wins today (resets with dailies)

  // Area flag system
  activeAreaFlag: string | null;   // null = wimpy (default); one of the AREA_FLAG_DEFS keys
  areaFlagExpireStep: number | null;           // legacy field — always null, flags no longer expire
  ownedFlags: string[];            // flag IDs the player has purchased; 'wimpy' always included
  pendingGenericDialogues: GenericDialogueEntry[];

  // Active lure (consumable — expires after N steps)
  activeLure: { name: string; base: number; expiresAtStep: number } | null;

  // Lifetime stats
  totalBattleWins: number;
  lifetimeMBEarned: number;
  highestDamageDealt: number;
  joinedAt: string;                 // ISO date string
}
