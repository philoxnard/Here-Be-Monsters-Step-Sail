import { Pirate, StatKey } from './pirate';
import { Rigging, ShipPassive } from './ship';

export interface BattleShipStats {
  name: string;        // display name from ShipDef
  maxHp: number;       // baseHealth + healthGrowth * shipLevel
  shipLevel: number;   // sum of crew levels
  speed: number;       // ship SPD * cumulative crew SEA (ATB rate)
  baseSpeed: number;   // raw speed from ShipDef (for display)
  cannonPower: number; // base power for Fire Cannons
  rigging: Rigging;
  totalSWA: number;
  totalTCH: number;
  totalLOR: number;
  totalSEA: number;
  totalFRD: number;
  portrait?: number;   // require() asset id
  passives?: ShipPassive[];
}

export interface BattlePirate {
  pirate: Pirate;
  cooldowns: Record<string, number>; // ability id → remaining cooldown turns
}

/**
 * Tracks an in-battle stat buff or debuff so it can be expired cleanly.
 *
 * scope='ship'   — the buff is on the ship's aggregate stat (e.g. totalSWA).
 * scope='pirate' — the buff is on one pirate's individual stat; pirateId identifies them.
 *                  The aggregate is recomputed from crew when this expires.
 */
export interface ActiveStatBuff {
  stat: StatKey;
  scope: 'ship' | 'pirate';
  pirateId?: string;      // only set when scope === 'pirate'
  originalValue: number;  // value before buff, restored on expiry
  turnsRemaining: number;
}

export interface BattleShip {
  stats: BattleShipStats;
  currentHp: number;
  turnMeter: number; // 0-100
  crew: BattlePirate[];
  attackBuff: number;        // global damage multiplier (existing buff/debuff effect)
  attackBuffTurns: number;
  activeStatBuffs: ActiveStatBuff[]; // per-stat buffs with expiry tracking
}

export type BattlePhase =
  | 'filling'
  | 'player_turn'
  | 'enemy_turn'
  | 'victory'
  | 'defeat';

export interface BattleState {
  playerShip: BattleShip;
  enemyShip: BattleShip;
  phase: BattlePhase;
  log: string[];
  lastDamageDealt: number;
  enemyAIStrategy: string; // key into AI_STRATEGIES registry
  isTutorial: boolean;
}

export interface BattleRewards {
  monsterBucks: number;
  xpPerPirate: number;
  victory: boolean;
}
