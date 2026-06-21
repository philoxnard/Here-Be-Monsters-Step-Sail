import { QuestDef } from '../../types/questDef';

export const TUTORIAL_QUESTS: QuestDef[] = [
  // ── Stage 1: Find The Bladeheim ──
  {
    id: 'tutorial_find_the_bladeheim',
    title: "A Lost Ship",
    description: 'Walk around to look for The Bladeheim.',
    chain: 'tutorial',
    chainTitle: 'Welcome to The Monster Coast!',
    giver: 'Sword Beast',
    story: "Sword Beast's ship is missing. Walk around to find The Bladeheim!",
    triggers: [{ type: 'game_start' }],
    objective: { type: 'walk', steps: 200 },
    activationReward: { pirateId: 'sword_beast' },
    reward: { xpPerPirate: 10 },
    activationDialogue: {
      speaker: 'Sword Beast',
      lines: [
        "...",
        "Crazy storm, huh.",
        "Blew my ship off its mooring.",
        "...",
        "Help me find my ship and I'll make it worth your while.",
      ],
    },
    completionDialogue: {
      label: "There's something in the distance...",
      lines: [
        { speaker: 'Sword Beast', line: "That's not my ship. That's..." },
        "Sword Beast facepalms."
      ],
    },
  },

  // ── Stage 2: Walk with Coconaut ──
  {
    id: 'tutorial_walk_with_coconaut',
    title: 'Set Sail Together',
    description: 'Walk 200 steps with your new crewmate.',
    chain: 'tutorial',
    giver: 'Coconaut',
    story: "Coconaut has joined your crew! Take a walk together to get your bearings.",
    triggers: [{ type: 'quest_completed', questId: 'tutorial_find_the_bladeheim' }],
    objective: { type: 'walk', steps: 200 },
    activationReward: { pirateId: "coconaut" },
    reward: { xpPerPirate: 25 },
    activationDialogue: {
      label: "Is that coconut waving?",
      speaker: "Coconaut",
      lines: [
        "Heya, Sword Beast!",
        { speaker: 'Sword Beast', line: '...' },
        "Yeah, good to see you, too.",
        { speaker: 'Sword Beast', line: '...' },
        "Sheesh, good thing I'm fluent in Condescending Glare. Anyway, that was some storm, huh? Saw your ship floating out to sea. Bummer.",
        { speaker: 'Sword Beast', line: '...' },
        "Okay, okay, relax, I'll come along with you and help you get it. Maybe if we do we can celebrate with some beach time?",
        { speaker: 'Sword Beast', line: '...' },
      ],
    },
    completionDialogue: {
      speaker: 'Coconaut',
      lines: [
        "Blech! Better not get too much closer, those are some angry looking Purgatory Parrots.",
      ],
    },
  },

  // ── Stage 3: First battle ──
  {
    id: 'tutorial_first_battle',
    title: 'Help Jolly Rodish',
    description: 'Help Jolly Rodish fend off the Purgatory Parrots.',
    chain: 'tutorial',
    giver: 'Jolly Rodish',
    story: "Jolly Rodish needs help fending off some Purgatory Parrots. Time to fight!",
    triggers: [{ type: 'quest_completed', questId: 'tutorial_walk_with_coconaut' }],
    objective: { type: 'battle_win', count: 1 },
    reward: { pirateId: 'jolly_rodish', xpPerPirate: 50 },
    battleConfig: {
      type: 'weak_tutorial',
      forceBattleButton: true,
      buttonLabel: 'Tutorial Battle!',
    },
    activationDialogue: {
      speaker: 'Jolly Rodish',
      label: "Approach the angry flock",
      lines: [
        "Hey, hey! Beastie Boy and the Cococats!",
        { speaker: 'Coconaut', line: "...is that radish talking to us?" },
        "Mind giving me a hand here? My ship wrecked in the storm and these birds won't leave me alone.",
        { speaker: 'Coconaut', line: "Hmm, should we help him? Sword Beast, if you want to help Jolly Rodish, say nothing and brood angrily." },
        { speaker: 'Sword Beast', line: "..." },
        { speaker: 'Coconaut', line: "Alright, you said it. Let's go help him!" },
      ],
    },
    completionDialogue: {
      speaker: 'Jolly Rodish',
      lines: [
        "Thanks for the help. I got no ship, mind if I tag along with you guys?",
      ],
    },
  },

  // ── Stage 4: Choose your path ──
  {
    id: 'tutorial_quest_choice',
    title: 'Choose Your Path',
    description: 'Where will you sail next?',
    chain: 'tutorial',
    hideFromLog: true,
    triggers: [{ type: 'quest_completed', questId: 'tutorial_first_battle' }],
    objective: { type: 'dialogue' },
    reward: {},
    activationDialogue: {
      label: "What's that on the horizon?",
      lines: [
        { line: "Coconaut spots it first — a small, uncharted island on the horizon. Jungle. No flag. No name on any map." },
        { line: "Then, closer: enemy sails. A ship bearing down fast, cannons primed." },
        { line: "Two paths. Not enough sea between here and there to sail both." },
      ],
    },
    choice: {
      id: 'tutorial_path',
      header: "What's your move?",
      subtitle: "The crew is waiting.",
      options: [
        {
          optionId: 'walk_path',
          label: 'Head for the island',
          description: 'Walk 300 steps to explore the uncharted shore.',
          questId: 'tutorial_quest_walk',
        },
        {
          optionId: 'battle_path',
          label: 'Engage the enemy',
          description: 'Win a battle against the incoming ship.',
          questId: 'tutorial_quest_battle',
        },
      ],
    },
  },

  // ── Stage 4a: Walk path ──
  {
    id: 'tutorial_quest_walk',
    title: 'The Uncharted Island',
    description: 'Walk 300 steps to reach the island.',
    chain: 'tutorial',
    giver: 'Barnacle Bill',
    story: "Something — or someone — is waiting on that uncharted island.",
    triggers: [
      { type: 'quest_completed', questId: 'tutorial_quest_choice' },
      { type: 'choice_made', choiceId: 'tutorial_path', optionId: 'walk_path' },
    ],
    objective: { type: 'walk', steps: 300 },
    reward: { pirateId: 'barnacle_bill', xpPerPirate: 75 },
    completionDialogue: {
      speaker: 'Barnacle Bill',
      lines: [
        "Ye made it all the way here? Not bad for a greenhorn!",
        "I'm Barnacle Bill — best gunner this side of the Atlantic!",
        "My cannon blasts will send any enemy to Davy Jones!",
        "I'm in, Captain!",
        { speaker: 'Old Captain', line: "A full crew! Ye're a real captain now!" },
        { speaker: 'Old Captain', line: "From here on, you'll encounter enemies as you walk." },
        { speaker: 'Old Captain', line: "Keep walkin', keep fightin', and build the greatest crew the seas have ever seen!" },
        { speaker: 'Old Captain', line: "Every day I'll post new orders on the board — daily quests!" },
        { speaker: 'Old Captain', line: "Complete 'em for Monster Bucks. Now get to it!" },
      ],
    },
    setsFlags: ['tutorial_branch_complete'],
  },

  // ── Stage 4b: Battle path ──
  {
    id: 'tutorial_quest_battle',
    title: 'Prove Your Worth',
    description: 'Win a battle against the enemy ship.',
    chain: 'tutorial',
    giver: 'Mystic Morgan',
    story: "Someone aboard that enemy ship is watching how you fight.",
    triggers: [
      { type: 'quest_completed', questId: 'tutorial_quest_choice' },
      { type: 'choice_made', choiceId: 'tutorial_path', optionId: 'battle_path' },
    ],
    objective: { type: 'battle_win', count: 1 },
    reward: { pirateId: 'mystic_morgan', xpPerPirate: 75 },
    battleConfig: {
      type: 'weak_tutorial',
      forceBattleButton: true,
      buttonLabel: 'Battle!',
    },
    completionDialogue: {
      speaker: 'Mystic Morgan',
      lines: [
        "I sensed a powerful captain approaching...",
        "I am Mystic Morgan. My chants can turn the tide of battle.",
        "With my War Cry, your crew will fight with the strength of ten!",
        "Lead the way, Captain!",
        { speaker: 'Old Captain', line: "A full crew! Ye're a real captain now!" },
        { speaker: 'Old Captain', line: "From here on, you'll encounter enemies as you walk." },
        { speaker: 'Old Captain', line: "Keep walkin', keep fightin', and build the greatest crew the seas have ever seen!" },
        { speaker: 'Old Captain', line: "Every day I'll post new orders on the board — daily quests!" },
        { speaker: 'Old Captain', line: "Complete 'em for Monster Bucks. Now get to it!" },
      ],
    },
    setsFlags: ['tutorial_branch_complete'],
  },

  // ── Stage 5: Buy The Bladeheim ──
  {
    id: 'tutorial_end',
    title: 'Buy the Bladeheim!',
    description: "Visit the Harbour Shop and purchase The Bladeheim.",
    chain: 'tutorial',
    giver: 'Sword Beast',
    story: "Toucan Trader found Sword Beast's ship and has it up for sale. Buy it before someone else does!",
    triggers: [
      { type: 'flag_set', flag: 'tutorial_branch_complete' },
    ],
    objective: { type: 'ship_purchased', shipId: 'bladeheim' },
    reward: { xpPerPirate: 100 },
    setsActivationFlags: ['encounters_enabled', 'dailies_unlocked'],
    activationDialogue: {
      lines: [
        { speaker: "Coconaut", line: "What the... Sword Beast, is that your ship?" },
        { speaker: "Sword Beast", line: "...!" },
        { speaker: "Coconaut", line: "Uh-oh, that's his angry glare. We'd better sail around and find enough treasure to buy back The Bladeheim." },
        "Earn money as you walk around. Win battles and complete Daily Quests to earn even more rewards!",
        "Earn enough booty to buy The Bladeheim from the Harbour Shop and continue to explore The Monster Coast!",
      ],
    },
    completionDialogue: {
      speaker: 'Sword Beast',
      lines: [
        "...",
        "..!",
        { speaker: "Coconaut", line: "I think that's a happy grunt. The Bladeheim is yours again, Sword Beast!" },
        { speaker: "Coconaut", line: "Now we've got a real ship under us. The Monster Coast awaits!" },
      ],
    },
  },
];
