import { QuestDef } from '../types/questDef';
import { TUTORIAL_QUESTS } from './quests/tutorialChain';
import { TREASURE_MAP_QUESTS } from './quests/treasureMapQuest';
import { POST_TUTORIAL_QUESTS } from './quests/postTutorialQuests';

export const ALL_QUEST_DEFS: QuestDef[] = [
  ...TUTORIAL_QUESTS,
  ...TREASURE_MAP_QUESTS,
  ...POST_TUTORIAL_QUESTS,
];
