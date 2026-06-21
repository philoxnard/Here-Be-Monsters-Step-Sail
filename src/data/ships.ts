import { ShipDef } from '../types/ship';

export const STARTER_SLOOP: ShipDef = {
  id: 'starter_sloop',
  name: 'Starter Sloop',
  baseHealth: 20,
  healthGrowth: 2,
  speed: 50,
  cannonPower: 50,
  rigging: 'standard',
  portrait: require('../../assets/character_art/coast_cutter_standard.jpeg'),
};

export const ENEMY_SLOOP: ShipDef = {
  id: 'enemy_sloop',
  name: 'Enemy Sloop',
  baseHealth: 20,
  healthGrowth: 2,
  speed: 50,
  cannonPower: 50,
  rigging: 'standard',
};

export const TUTORIAL_DINGHY: ShipDef = {
  id: 'tutorial_dinghy',
  name: 'Rickety Dinghy',
  baseHealth: 12,
  healthGrowth: 1,
  speed: 35,
  cannonPower: 30,
  rigging: 'standard',
};

export const BLADEHEIM: ShipDef = {
  id: 'bladeheim',
  name: 'The Bladeheim',
  baseHealth: 28,
  healthGrowth: 3,
  speed: 45,
  cannonPower: 65,
  rigging: 'SWA',
  portrait: require('../../assets/character_art/bladeheim_standard.jpeg'),
  passives: [{
    type: 'double_top_stat',
    stat: 'SWA',
    description: 'Doubles the SWA of your highest-SWA crew member.',
  }],
};

export const TREEHOUSE_HULLENTINE: ShipDef = {
  id: 'treehouse_hullentine',
  name: 'Treehouse Hullentine',
  baseHealth: 22,
  healthGrowth: 2,
  speed: 52,
  cannonPower: 55,
  rigging: 'standard',
  passives: [{
    type: 'atb_on_single_effect',
    amount: 20,
    description: 'When a pirate uses an ability with no extra effect, gain 20 ATB.',
  }],
};

export const SKELETAL_SLOOP: ShipDef = {
  id: 'skeletal_sloop',
  name: 'Skeletal Sloop',
  baseHealth: 16,
  healthGrowth: 1,
  speed: 42,
  cannonPower: 45,
  rigging: 'LOR',
  passives: [{
    type: 'double_top_two_stat',
    stat: 'LOR',
    description: 'Doubles the LOR of your two highest-LOR crew members.',
  }],
};

export const CRUSTACEAN_CARRIER: ShipDef = {
  id: 'crustacean_carrier',
  name: 'Crustacean Carrier',
  baseHealth: 30,
  healthGrowth: 4,
  speed: 32,
  cannonPower: 60,
  rigging: 'TCH',
  passives: [{
    type: 'cannon_debuff_stat',
    stat: 'TCH',
    amount: 25,
    turns: 2,
    description: 'Cannon fire reduces enemy TCH by 25% for 2 turns.',
  }],
};

export const NAUTICLAW: ShipDef = {
  id: 'nauticlaw',
  name: 'Nauticlaw',
  baseHealth: 15,
  healthGrowth: 1,
  speed: 68,
  cannonPower: 52,
  rigging: 'SWA',
  passives: [{
    type: 'cannon_reduce_random_cd',
    amount: 1,
    description: 'Firing the cannons reduces one random crew cooldown by 1.',
  }],
};

export const ALL_SHIPS: ShipDef[] = [
  STARTER_SLOOP, ENEMY_SLOOP, TUTORIAL_DINGHY, BLADEHEIM,
  TREEHOUSE_HULLENTINE, SKELETAL_SLOOP, CRUSTACEAN_CARRIER, NAUTICLAW,
];

export const SHIP_DEFS_BY_ID: Record<string, ShipDef> = Object.fromEntries(
  ALL_SHIPS.map((s) => [s.id, s])
);
