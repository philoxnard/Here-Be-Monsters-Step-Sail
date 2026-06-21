import { QuestDef } from '../../types/questDef';

export const POST_TUTORIAL_QUESTS: QuestDef[] = [
  {
    id: 'buy_okay_flag',
    title: 'Seek Rougher Waters',
    description: 'Purchase the Okay Waters Flag from the Harbour Shop.',
    chain: 'post_tutorial',
    chainTitle: 'Open Seas',
    triggers: [{ type: 'quest_completed', questId: 'tutorial_end' }],
    objective: { type: 'flag_purchased', flagId: 'okay' },
    reward: { monsterBucks: 500, xpPerPirate: 100 },
    activationDialogue: {
      speaker: 'Old Captain',
      label: 'Talk to Old Captain',
      lines: [
        "You've done well in Wimpy Waters, but there's a whole ocean out there.",
        "Head to the Harbour Shop and pick up an Okay Waters Flag. Stronger monsters, better rewards.",
        "Fly it from your mast and the seas will answer.",
      ],
    },
  },

  {
    id: 'collect_tier1_ships',
    title: 'Fleet Builder',
    description: 'Purchase all 5 ships from the Harbour Shop.',
    triggers: [{ type: 'flag_set', flag: 'encounters_enabled' }],
    objective: { type: 'ships_owned', count: 5 },
    reward: { monsterBucks: 10000, xpPerPirate: 500 },
    setsFlags: ['tier1_ships_complete'],
    completionDialogue: {
      lines: [
        'A full fleet assembled! The seas have never seen such a collection.',
        'Rumours speak of even mightier vessels on the horizon...',
        'For now, these ships will serve you well.',
      ],
    },
  },
];
