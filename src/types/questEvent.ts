export interface GameStartEvent {
  type: 'game_start';
}

export interface StepsUpdatedEvent {
  type: 'steps_updated';
  totalSteps: number;
}

export interface BattleWonEvent {
  type: 'battle_won';
}

export interface BattleLostEvent {
  type: 'battle_lost';
}

export interface DialogueDismissedEvent {
  type: 'dialogue_dismissed';
  questId: string;
  dialoguePhase: 'activation' | 'completion';
}

export interface ChoiceMadeEvent {
  type: 'choice_made';
  choiceId: string;
  optionId: string;
}

export interface SessionResumedEvent {
  type: 'session_resumed';
}

export interface ShipPurchasedEvent {
  type: 'ship_purchased';
  shipId: string;
}

export interface FlagPurchasedEvent {
  type: 'flag_purchased';
  flagId: string;
}

export type QuestEvent =
  | GameStartEvent
  | StepsUpdatedEvent
  | BattleWonEvent
  | BattleLostEvent
  | DialogueDismissedEvent
  | ChoiceMadeEvent
  | SessionResumedEvent
  | ShipPurchasedEvent
  | FlagPurchasedEvent;
