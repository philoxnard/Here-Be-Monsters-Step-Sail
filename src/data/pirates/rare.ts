import { Pirate } from '../../types/pirate';

export const RARE_PIRATES: Pirate[] = [
  {
    id: 'sword_beast',
    name: 'Sword Beast',
    rarity: 'rare',
    stats: { SWA: 70, SEA: 35, FRD: 25, TCH: 20, LOR: 30 },
    statGrowth: { SWA: 6, SEA: 2, FRD: 2, TCH: 1, LOR: 2 },
    ability: {
      id: 'slash',
      name: 'Muramonsta',
      effects: [{ type: 'damage', power: 90 }],
      offensiveStat: 'SWA',
      defensiveStat: 'SWA',
      cooldown: 2,
      description: 'Sword Beast shows why people call him the best sword on The Monster Coast by delivering a devastating slash with his sword, Muramonsta.',
    },
    level: 1,
    xp: 0,
    growthRate: 'medium_slow',
    portrait: require('../../../assets/character_art/sword_beast_standard.jpeg'),
  },
];
