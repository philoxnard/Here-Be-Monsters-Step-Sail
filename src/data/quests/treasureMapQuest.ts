import { QuestDef } from '../../types/questDef';

export const TREASURE_MAP_QUESTS: QuestDef[] = [
  {
    id: 'treasure_map',
    title: 'Treasure Map',
    description: 'Follow the ancient map to buried treasure!',
    chain: 'treasure_hunts',
    chainTitle: 'Treasure Hunts',
    story: 'A weathered map has found its way into your hands...',
    repeatable: true,
    repeatCooldownSteps: 2000,
    triggers: [
      { type: 'flag_set', flag: 'encounters_enabled' },
      { type: 'min_total_steps', steps: 10000 },
    ],
    objective: { type: 'walk', steps: 50000 },
    reward: {
      monsterBucks: 500,
      xpPerPirate: 100,
    },
    activationDialogue: {
      label: 'A weathered map pokes through the sand...',
      lines: [
        { line: 'A corner of parchment catches your eye, half-buried in the sand.' },
        { line: 'You brush it off to reveal a treasure map! X marks a spot far from here...' },
        { line: "It'll be a long journey, but the promise of buried treasure beckons." },
      ],
    },
    completionDialogue: {
      label: 'Dig up the buried treasure!',
      lines: [
        { line: 'You arrive at the spot marked on the map and start digging...' },
        { line: 'Your shovel strikes something solid. A treasure chest!' },
        { line: 'The chest is overflowing with Monster Bucks. A fine haul!' },
      ],
    },
    activationNotification: { title: 'Treasure Map Found!', body: 'A mysterious map has appeared...' },
    completionNotification: { title: 'Treasure Found!', body: 'You dug up the buried treasure!' },
  },
];
