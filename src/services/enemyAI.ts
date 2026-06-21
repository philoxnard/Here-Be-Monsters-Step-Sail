/**
 * Enemy AI strategy registry.
 *
 * Each strategy is a pure function (BattleState) => BattleState.
 * Add new strategies here and reference them by key in ShipDef.aiStrategy.
 *
 * Naming convention:
 *   Built-in generics: 'standard', 'random', 'aggressive'
 *   Boss-specific:     'boss_<name>'  e.g. 'boss_kraken'
 */

import { BattleState, BattleShip, BattlePirate } from '../types/battle';
import { executeAbility, executeBasicAttack } from './battleEngine';

export type AIStrategy = (state: BattleState) => BattleState;

// ── Shared helpers ────────────────────────────────────────────────────────────

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

/** Crew members whose ability is off cooldown. */
function getAvailable(ship: BattleShip): BattlePirate[] {
  return ship.crew.filter((bp) => (bp.cooldowns[bp.pirate.ability.id] ?? 0) === 0);
}

/** Filter crew by whether any effect matches the given type. */
function withEffect(crew: BattlePirate[], type: string): BattlePirate[] {
  return crew.filter((bp) => bp.pirate.ability.effects.some((e) => e.type === type));
}

/** Sum of damage power values on an ability. */
function damagePower(bp: BattlePirate): number {
  return bp.pirate.ability.effects
    .filter((e): e is { type: 'damage'; power: number } => e.type === 'damage')
    .reduce((sum, e) => sum + e.power, 0);
}

/** Crew member with the single highest combined damage power. */
function highestDamagePower(crew: BattlePirate[]): BattlePirate | undefined {
  const damagers = withEffect(crew, 'damage');
  if (damagers.length === 0) return undefined;
  return damagers.reduce((best, bp) => (damagePower(bp) > damagePower(best) ? bp : best));
}

function use(state: BattleState, bp: BattlePirate): BattleState {
  return executeAbility(state, bp.pirate.ability.id, false);
}

// ── Built-in strategies ───────────────────────────────────────────────────────

/**
 * Standard: heal when critically low HP, otherwise pick randomly among
 * available damage moves. Falls back to any available move, then basic attack.
 */
function standardAI(state: BattleState): BattleState {
  const ship = state.enemyShip;
  const available = getAvailable(ship);
  if (available.length === 0) return executeBasicAttack(state, false);

  const lowHp = ship.currentHp < ship.stats.maxHp * 0.3;
  if (lowHp) {
    const healers = withEffect(available, 'heal');
    if (healers.length > 0) return use(state, pickRandom(healers));
  }

  const damagers = withEffect(available, 'damage');
  return use(state, damagers.length > 0 ? pickRandom(damagers) : pickRandom(available));
}

/**
 * Random: pick any available ability at random.
 * Good for chaotic or unpredictable enemies — no strategy at all.
 */
function randomAI(state: BattleState): BattleState {
  const available = getAvailable(state.enemyShip);
  if (available.length === 0) return executeBasicAttack(state, false);
  return use(state, pickRandom(available));
}

/**
 * Aggressive: always fire the highest-power damage move available.
 * Never heals. No randomness. Relentless.
 */
function aggressiveAI(state: BattleState): BattleState {
  const available = getAvailable(state.enemyShip);
  if (available.length === 0) return executeBasicAttack(state, false);

  const best = highestDamagePower(available);
  return use(state, best ?? available[0]);
}

/**
 * Defensive: prioritises healing and buffs whenever available;
 * only attacks when no support moves are ready.
 */
function defensiveAI(state: BattleState): BattleState {
  const ship = state.enemyShip;
  const available = getAvailable(ship);
  if (available.length === 0) return executeBasicAttack(state, false);

  const healers = withEffect(available, 'heal');
  if (healers.length > 0) return use(state, pickRandom(healers));

  const buffers = withEffect(available, 'buff');
  if (buffers.length > 0) return use(state, pickRandom(buffers));

  const damagers = withEffect(available, 'damage');
  return use(state, damagers.length > 0 ? pickRandom(damagers) : pickRandom(available));
}

// ── Registry ─────────────────────────────────────────────────────────────────

export const AI_STRATEGIES: Record<string, AIStrategy> = {
  standard:   standardAI,
  random:     randomAI,
  aggressive: aggressiveAI,
  defensive:  defensiveAI,
};

/**
 * Execute the enemy's turn using the strategy stored in state.enemyAIStrategy.
 * Unknown strategy IDs fall back to 'standard'.
 */
export function executeEnemyTurn(state: BattleState): BattleState {
  const strategy = AI_STRATEGIES[state.enemyAIStrategy] ?? standardAI;
  return strategy(state);
}

/**
 * Register a new strategy at runtime (e.g. a boss-specific function defined
 * alongside the boss's ship/crew data).
 *
 * Usage:
 *   import { registerAIStrategy } from '../services/enemyAI';
 *   registerAIStrategy('boss_kraken', krakenAI);
 */
export function registerAIStrategy(id: string, strategy: AIStrategy): void {
  AI_STRATEGIES[id] = strategy;
}
