// ── Trigger: when does this quest become available? ──

export interface TriggerGameStart {
  type: 'game_start';
}

export interface TriggerQuestCompleted {
  type: 'quest_completed';
  questId: string;
}

export interface TriggerFlagSet {
  type: 'flag_set';
  flag: string;
}

export interface TriggerChoiceMade {
  type: 'choice_made';
  choiceId: string;
  optionId: string;
}

export interface TriggerMinTotalSteps {
  type: 'min_total_steps';
  steps: number;
}

export type QuestTrigger =
  | TriggerGameStart
  | TriggerQuestCompleted
  | TriggerFlagSet
  | TriggerChoiceMade
  | TriggerMinTotalSteps;

// ── Objective: what must the player do? ──

export interface ObjectiveWalk {
  type: 'walk';
  steps: number;
}

export interface ObjectiveBattleWin {
  type: 'battle_win';
  count: number;
}

export interface ObjectiveDialogue {
  type: 'dialogue';
}

export interface ObjectiveShipPurchased {
  type: 'ship_purchased';
  shipId: string;
}

export interface ObjectiveFlagPurchased {
  type: 'flag_purchased';
  flagId: string;
}

export interface ObjectiveShipsOwned {
  type: 'ships_owned';
  count: number;
}

export type QuestObjectiveDef = ObjectiveWalk | ObjectiveBattleWin | ObjectiveDialogue | ObjectiveShipPurchased | ObjectiveFlagPurchased | ObjectiveShipsOwned;

// ── Reward ──

export interface QuestRewardDef {
  pirateId?: string;
  shipId?: string;
  monsterBucks?: number;
  xpPerPirate?: number;
}

// ── Dialogue ──

/** Delivery style for a dialogue line */
export type DialogueStyle = 'normal' | 'shout';

/** A line can be a plain string (uses the default speaker) or an object with its own speaker */
export type DialogueLine = string | { speaker?: string; line: string; style?: DialogueStyle };

export interface DialogueDef {
  speaker?: string;      // default speaker for plain string lines; omit for narration
  lines: DialogueLine[];
  label?: string;        // custom button label; defaults to "Talk to {speaker}" or required for narration
}

// ── Quest Choice (branching) ──

export interface QuestChoiceOptionDef {
  optionId: string;
  label: string;
  description: string;
  questId: string;
}

export interface QuestChoiceDef {
  id: string;
  header: string;
  subtitle: string;
  options: QuestChoiceOptionDef[];
}

// ── Battle Config ──

export interface QuestBattleConfig {
  type: 'weak_tutorial' | 'normal';
  forceBattleButton?: boolean;
  buttonLabel?: string;
}

// ── The main quest definition ──

export interface QuestDef {
  id: string;
  title: string;
  description: string;
  chain?: string;
  chainTitle?: string;
  giver?: string;
  story?: string;
  isDaily?: boolean;

  /** All triggers must be satisfied (AND logic) */
  triggers: QuestTrigger[];

  objective: QuestObjectiveDef;
  reward: QuestRewardDef;

  /** Reward given immediately when the player accepts the quest (activation dialogue dismissed) */
  activationReward?: QuestRewardDef;

  /** Dialogue shown when quest activates */
  activationDialogue?: DialogueDef;

  /** Dialogue shown when quest objective is met, before rewards */
  completionDialogue?: DialogueDef;

  /** Choice UI shown after activation dialogue (e.g. which quest branch to pursue) */
  choice?: QuestChoiceDef;

  /**
   * Choice UI shown after completion dialogue (e.g. pick your reward).
   * When present, `rewardsByChoice` should map each optionId to a QuestRewardDef.
   * Falls back to `reward` if no matching entry found.
   */
  completionChoice?: QuestChoiceDef;

  /**
   * Per-option rewards for completion choices.
   * Key is the optionId from `completionChoice`.
   */
  rewardsByChoice?: Record<string, QuestRewardDef>;

  /** Battle config for quests that need a battle button */
  battleConfig?: QuestBattleConfig;

  /** If true, quest won't appear in the quest log */
  hideFromLog?: boolean;

  /** If true, quest can be completed multiple times */
  repeatable?: boolean;

  /** Minimum steps after completion before re-activation */
  repeatCooldownSteps?: number;

  /** Flags set immediately when the activation dialogue is dismissed */
  setsActivationFlags?: string[];

  /** Flags set on completion */
  setsFlags?: string[];

  activationNotification?: { title: string; body: string };
  completionNotification?: { title: string; body: string };

  /**
   * If set, this quest can be offered by the random NPC spawn system.
   * Higher values = picked more often relative to other pool members.
   * Quest must also have `activationDialogue` for the NPC to have something to say.
   */
  spawnWeight?: number;

  /**
   * If true, the area flag active at activation is recorded on the QuestInstance.
   * The player must have that flag (or higher tier) equipped to make progress.
   * Rewards should scale with the flag tier — use the flag's questXpReward.
   */
  flagScaled?: boolean;
}

// ── Runtime quest instance (stored in PlayerData) ──

export interface QuestInstance {
  id: string;
  status: 'active' | 'objective_complete' | 'completed';
  stepsAtActivation: number;
  battleWinsSinceActivation: number;
  activatedAt: string;
  completedAt?: string;
  completionCount?: number;
  stepsAtCompletion?: number;
  /** Minimum flag tier required to make progress (set at activation for flagScaled quests) */
  requiredFlagTier?: number;
}
