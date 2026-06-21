import { Pirate } from './pirate';
import { ShipDef } from './ship';

export interface Encounter {
  id: string;
  type: 'battle';
  enemyCrew: Pirate[];
  enemyShipId: string;
  enemyShipDef?: ShipDef;  // generated ship, overrides ID lookup in BattleScreen
  spawnedAtStep: number;
}
