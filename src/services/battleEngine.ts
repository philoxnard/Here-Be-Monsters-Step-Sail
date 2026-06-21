import { AbilityEffect, Pirate, StatKey } from '../types/pirate';
import { BattleState, BattleShip, BattleShipStats, BattleRewards, ActiveStatBuff } from '../types/battle';
import { ShipDef } from '../types/ship';
import { Rigging } from '../types/ship';
import { aggregateCrewStats } from './crew';

const METER_FULL = 100;
const TICK_BASE = 1.5; // base meter gain per tick, scaled by speed (ticks at 16ms)

// Fire Cannons base power and stats
const FIRE_CANNONS_BASE_POWER = 50;
const FIRE_CANNONS_OFFENSIVE_STAT: StatKey = 'SEA';
const FIRE_CANNONS_DEFENSIVE_STAT: StatKey = 'SEA';

// --- Rigging advantage triangle: SWA > LOR > TCH > SWA ---

const RIGGING_ADVANTAGE: Record<string, string> = {
  SWA: 'LOR', // SWA beats LOR
  LOR: 'TCH', // LOR beats TCH
  TCH: 'SWA', // TCH beats SWA
};

function getSTAB(offensiveStat: StatKey, shipRigging: Rigging): number {
  if (shipRigging === 'standard') return 1.0;
  return offensiveStat === shipRigging ? 1.5 : 1.0;
}

function getRiggingAdvantage(offensiveStat: StatKey, defenderRigging: Rigging): number {
  if (defenderRigging === 'standard') return 1.0;
  // Only SWA, TCH, LOR participate in the triangle
  if (!(offensiveStat in RIGGING_ADVANTAGE)) return 1.0;
  if (RIGGING_ADVANTAGE[offensiveStat] === defenderRigging) return 1.5; // advantage
  // Check if defender's rigging beats this stat
  if (RIGGING_ADVANTAGE[defenderRigging] === offensiveStat) return 0.75; // disadvantage
  return 1.0;
}

function getStatTotal(stats: BattleShipStats, stat: StatKey): number {
  switch (stat) {
    case 'SWA': return stats.totalSWA;
    case 'TCH': return stats.totalTCH;
    case 'LOR': return stats.totalLOR;
    case 'SEA': return stats.totalSEA;
    case 'FRD': return stats.totalFRD;
  }
}

/** Write a new aggregate stat value onto a BattleShipStats (returns new object). */
function setAggStat(stats: BattleShipStats, stat: StatKey, value: number): BattleShipStats {
  switch (stat) {
    case 'SWA': return { ...stats, totalSWA: value };
    case 'TCH': return { ...stats, totalTCH: value };
    case 'LOR': return { ...stats, totalLOR: value };
    case 'SEA': return { ...stats, totalSEA: value };
    case 'FRD': return { ...stats, totalFRD: value };
  }
}

/**
 * Recompute one aggregate stat on the ship by summing it from each crew pirate.
 * Call this after a per-pirate stat buff is applied or expires.
 */
function recomputeAggregateStat(ship: BattleShip, stat: StatKey): BattleShip {
  const total = ship.crew.reduce((sum, bp) => sum + bp.pirate.stats[stat], 0);
  return { ...ship, stats: setAggStat(ship.stats, stat, total) };
}

/**
 * Tick down all active buffs on the attacker after their turn, expiring any that
 * reach zero and restoring the stat they modified.
 * Also handles the legacy attackBuff / attackBuffTurns and ability cooldowns.
 */
function tickAttackerBuffs(attacker: BattleShip): BattleShip {
  // Tick cooldowns
  const tickedCrew = attacker.crew.map((bp) => {
    const newCooldowns: Record<string, number> = {};
    for (const [id, cd] of Object.entries(bp.cooldowns)) {
      if (cd > 0) newCooldowns[id] = cd - 1;
    }
    return { ...bp, cooldowns: newCooldowns };
  });
  let result = { ...attacker, crew: tickedCrew };

  // Tick global attack buff
  if (result.attackBuffTurns > 0) {
    const remaining = result.attackBuffTurns - 1;
    result = {
      ...result,
      attackBuffTurns: remaining,
      attackBuff: remaining === 0 ? 1.0 : result.attackBuff,
    };
  }

  // Tick per-stat buffs — expire and restore originals
  const stillActive: ActiveStatBuff[] = [];
  for (const buff of result.activeStatBuffs) {
    const newTurns = buff.turnsRemaining - 1;
    if (newTurns <= 0) {
      // Restore
      if (buff.scope === 'ship') {
        result = { ...result, stats: setAggStat(result.stats, buff.stat, buff.originalValue) };
      } else if (buff.scope === 'pirate' && buff.pirateId) {
        const id = buff.pirateId;
        const newCrew = result.crew.map((bp) =>
          bp.pirate.id === id
            ? { ...bp, pirate: { ...bp.pirate, stats: { ...bp.pirate.stats, [buff.stat]: buff.originalValue } } }
            : bp
        );
        result = { ...result, crew: newCrew };
        result = recomputeAggregateStat(result, buff.stat);
      }
    } else {
      stillActive.push({ ...buff, turnsRemaining: newTurns });
    }
  }
  result = { ...result, activeStatBuffs: stillActive };

  return result;
}

function calculateDamage(
  attacker: BattleShipStats,
  defender: BattleShipStats,
  basePower: number,
  offensiveStat: StatKey,
  defensiveStat: StatKey,
  attackBuff: number,
  damageMultiplier = 1.0,
): { damage: number; stab: boolean; riggingAdv: number } {
  const atkStat = getStatTotal(attacker, offensiveStat) * attackBuff;
  const defStat = Math.max(1, getStatTotal(defender, defensiveStat));
  const level = Math.max(1, attacker.shipLevel);

  const stab = getSTAB(offensiveStat, attacker.rigging);
  const riggingAdv = getRiggingAdvantage(offensiveStat, defender.rigging);
  const random = 0.85 + Math.random() * 0.30; // 0.85 - 1.15

  const rawDamage = (((2 * level / 5 + 2) * basePower * atkStat / defStat) / 50 + 2) * stab * riggingAdv * random;
  const damage = Math.max(1, Math.ceil(rawDamage * damageMultiplier));

  return { damage, stab: stab > 1, riggingAdv };
}

interface EffectResult {
  attacker: BattleShip;
  defender: BattleShip;
  message: string;
  damageDealt: number;
}

function applyEffect(
  effect: AbilityEffect,
  attacker: BattleShip,
  defender: BattleShip,
  pirateName: string,
  pirateId: string,
  abilityName: string,
  offensiveStat: StatKey,
  defensiveStat: StatKey,
  damageMultiplier = 1.0,
): EffectResult {
  switch (effect.type) {
    case 'damage': {
      const { damage, stab, riggingAdv } = calculateDamage(
        attacker.stats, defender.stats,
        effect.power, offensiveStat, defensiveStat,
        attacker.attackBuff,
        damageMultiplier,
      );
      let msg = `${pirateName} uses ${abilityName} for ${damage} damage!`;
      if (stab) msg += ' (STAB!)';
      if (riggingAdv > 1) msg += ' Super effective!';
      else if (riggingAdv < 1) msg += ' Not very effective...';
      return {
        attacker,
        defender: {
          ...defender,
          currentHp: Math.max(0, defender.currentHp - damage),
        },
        message: msg,
        damageDealt: damage,
      };
    }
    case 'heal': {
      const { damage: healAmount } = calculateDamage(
        attacker.stats, attacker.stats,
        effect.power, offensiveStat, defensiveStat,
        1.0, // no attack buff for heals
      );
      return {
        attacker: {
          ...attacker,
          currentHp: Math.min(attacker.stats.maxHp, attacker.currentHp + healAmount),
        },
        defender,
        message: `${pirateName} uses ${abilityName}, healing ${healAmount} HP!`,
        damageDealt: 0,
      };
    }
    case 'buff': {
      const buffAmount = 1 + effect.amount / 100;
      return {
        attacker: {
          ...attacker,
          attackBuff: buffAmount,
          attackBuffTurns: effect.turns,
        },
        defender,
        message: `${pirateName} uses ${abilityName}, boosting attack by ${effect.amount}%!`,
        damageDealt: 0,
      };
    }
    case 'debuff': {
      const debuffAmount = 1 - effect.amount / 200;
      return {
        attacker,
        defender: {
          ...defender,
          attackBuff: debuffAmount,
          attackBuffTurns: effect.turns,
        },
        message: `${pirateName} uses ${abilityName}, weakening the enemy!`,
        damageDealt: 0,
      };
    }

    case 'stat_buff': {
      const { target, stat, amount, turns } = effect;

      if (target === 'ship') {
        // Buff the ship's entire aggregate stat
        const originalValue = getStatTotal(attacker.stats, stat);
        const newValue = Math.round(originalValue * (1 + amount / 100));
        const buff: ActiveStatBuff = { stat, scope: 'ship', originalValue, turnsRemaining: turns };
        return {
          attacker: {
            ...attacker,
            stats: setAggStat(attacker.stats, stat, newValue),
            activeStatBuffs: [...attacker.activeStatBuffs, buff],
          },
          defender,
          message: `${pirateName} uses ${abilityName}, boosting the ship's ${stat} by ${amount}%!`,
          damageDealt: 0,
        };
      }

      // target === 'self': buff only the pirate who used the ability
      const bp = attacker.crew.find((c) => c.pirate.id === pirateId);
      if (!bp) return { attacker, defender, message: '', damageDealt: 0 };

      const originalValue = bp.pirate.stats[stat];
      const newValue = Math.round(originalValue * (1 + amount / 100));
      const buff: ActiveStatBuff = { stat, scope: 'pirate', pirateId, originalValue, turnsRemaining: turns };
      const newCrew = attacker.crew.map((c) =>
        c.pirate.id === pirateId
          ? { ...c, pirate: { ...c.pirate, stats: { ...c.pirate.stats, [stat]: newValue } } }
          : c
      );
      let newAttacker = { ...attacker, crew: newCrew, activeStatBuffs: [...attacker.activeStatBuffs, buff] };
      newAttacker = recomputeAggregateStat(newAttacker, stat);
      return {
        attacker: newAttacker,
        defender,
        message: `${pirateName} uses ${abilityName}, boosting their own ${stat} by ${amount}%!`,
        damageDealt: 0,
      };
    }

    case 'stat_debuff': {
      // target === 'enemy_ship': debuff the enemy's aggregate stat
      const { stat, amount, turns } = effect;
      const originalValue = getStatTotal(defender.stats, stat);
      const newValue = Math.max(1, Math.round(originalValue * (1 - amount / 100)));
      const buff: ActiveStatBuff = { stat, scope: 'ship', originalValue, turnsRemaining: turns };
      return {
        attacker,
        defender: {
          ...defender,
          stats: setAggStat(defender.stats, stat, newValue),
          activeStatBuffs: [...defender.activeStatBuffs, buff],
        },
        message: `${pirateName} uses ${abilityName}, reducing the enemy's ${stat} by ${amount}%!`,
        damageDealt: 0,
      };
    }

    case 'meter_gain': {
      return {
        attacker: {
          ...attacker,
          turnMeter: Math.min(METER_FULL, attacker.turnMeter + effect.amount),
        },
        defender,
        message: `${pirateName} uses ${abilityName}, gaining ${effect.amount} ATB!`,
        damageDealt: 0,
      };
    }
  }
}

export function createBattleState(
  playerCrew: Pirate[],
  playerShipDef: ShipDef,
  enemyCrew: Pirate[],
  enemyShipDef: ShipDef,
  isTutorial = false,
): BattleState {
  return {
    playerShip: createShip(playerCrew, playerShipDef),
    enemyShip: createShip(enemyCrew, enemyShipDef),
    phase: 'filling',
    log: ['Battle begins!'],
    lastDamageDealt: 0,
    enemyAIStrategy: enemyShipDef.aiStrategy ?? 'standard',
    isTutorial,
  };
}

function createShip(crew: Pirate[], shipDef: ShipDef): BattleShip {
  const stats = aggregateCrewStats(shipDef, crew);
  return {
    stats,
    currentHp: stats.maxHp,
    turnMeter: 0,
    crew: crew.map((pirate) => ({
      pirate: { ...pirate, stats: { ...pirate.stats } },
      cooldowns: {},
    })),
    attackBuff: 1.0,
    attackBuffTurns: 0,
    activeStatBuffs: [],
  };
}

export function tickTurnMeters(state: BattleState): BattleState {
  if (state.phase !== 'filling') return state;

  const ps = Math.max(1, state.playerShip.stats.speed);
  const es = Math.max(1, state.enemyShip.stats.speed);
  const total = ps + es;
  const playerGain = TICK_BASE * (ps / total);
  const enemyGain = TICK_BASE * (es / total);

  const newPlayerMeter = Math.min(
    state.playerShip.turnMeter + playerGain,
    METER_FULL
  );
  const newEnemyMeter = Math.min(
    state.enemyShip.turnMeter + enemyGain,
    METER_FULL
  );

  let phase: BattleState['phase'] = state.phase;

  if (newPlayerMeter >= METER_FULL && newEnemyMeter >= METER_FULL) {
    phase =
      state.playerShip.stats.speed >= state.enemyShip.stats.speed
        ? 'player_turn'
        : 'enemy_turn';
  } else if (newPlayerMeter >= METER_FULL) {
    phase = 'player_turn';
  } else if (newEnemyMeter >= METER_FULL) {
    phase = 'enemy_turn';
  }

  return {
    ...state,
    playerShip: { ...state.playerShip, turnMeter: newPlayerMeter },
    enemyShip: { ...state.enemyShip, turnMeter: newEnemyMeter },
    phase,
  };
}

export function executeAbility(
  state: BattleState,
  abilityId: string,
  isPlayer: boolean
): BattleState {
  const attacker = isPlayer ? state.playerShip : state.enemyShip;
  const defender = isPlayer ? state.enemyShip : state.playerShip;

  const battlePirate = attacker.crew.find(
    (bp) => bp.pirate.ability.id === abilityId
  );
  if (!battlePirate) return state;

  const ability = battlePirate.pirate.ability;

  // Check cooldown
  if ((battlePirate.cooldowns[abilityId] ?? 0) > 0) return state;

  const log = [...state.log];
  let newAttacker = { ...attacker };
  let newDefender = { ...defender };
  let maxDamage = 0;

  // Pre-calculate any meter gain so we can apply it after the turn meter resets to 0
  const meterGain = ability.effects.reduce(
    (sum, e) => (e.type === 'meter_gain' ? sum + e.amount : sum), 0
  );

  const damageMultiplier = (!isPlayer && state.isTutorial) ? 0.5 : 1.0;

  // Apply each effect in sequence
  for (const effect of ability.effects) {
    const result = applyEffect(
      effect, newAttacker, newDefender,
      battlePirate.pirate.name, battlePirate.pirate.id, ability.name,
      ability.offensiveStat, ability.defensiveStat,
      damageMultiplier,
    );
    newAttacker = result.attacker;
    newDefender = result.defender;
    log.push(result.message);
    if (isPlayer && result.damageDealt > maxDamage) maxDamage = result.damageDealt;
  }

  // Check atb_on_single_effect passive: gain ATB when ability has exactly 1 effect
  let extraAtb = 0;
  const atbPassive = attacker.stats.passives?.find((p) => p.type === 'atb_on_single_effect');
  if (atbPassive && atbPassive.type === 'atb_on_single_effect' && ability.effects.length === 1) {
    extraAtb = atbPassive.amount;
    log.push(`${attacker.stats.name}'s passive triggers! +${extraAtb} ATB!`);
  }

  // Set cooldown, reset turn meter to 0, then apply any meter gain on top of the fresh 0
  const newCrew = newAttacker.crew.map((bp) =>
    bp.pirate.ability.id === abilityId
      ? { ...bp, cooldowns: { ...bp.cooldowns, [abilityId]: ability.cooldown } }
      : bp
  );
  newAttacker = { ...newAttacker, crew: newCrew, turnMeter: Math.min(METER_FULL, meterGain + extraAtb) };
  newAttacker = tickAttackerBuffs(newAttacker);

  // Determine next phase
  let phase: BattleState['phase'] = state.phase;
  if (newDefender.currentHp <= 0) {
    phase = isPlayer ? 'victory' : 'defeat';
    log.push(`${newDefender.stats.name} has been sunk!`);
    log.push(isPlayer ? 'Victory! The seas are yours.' : 'Defeat. Your crew abandons ship.');
  } else {
    phase = 'filling';
  }

  return {
    playerShip: isPlayer ? newAttacker : newDefender,
    enemyShip: isPlayer ? newDefender : newAttacker,
    phase,
    log,
    lastDamageDealt: isPlayer ? maxDamage : state.lastDamageDealt,
    enemyAIStrategy: state.enemyAIStrategy,
    isTutorial: state.isTutorial,
  };
}

export function executeBasicAttack(
  state: BattleState,
  isPlayer: boolean
): BattleState {
  const attacker = isPlayer ? state.playerShip : state.enemyShip;
  const defender = isPlayer ? state.enemyShip : state.playerShip;

  const log = [...state.log];

  const damageMultiplier = (!isPlayer && state.isTutorial) ? 0.5 : 1.0;
  const { damage, stab, riggingAdv } = calculateDamage(
    attacker.stats, defender.stats,
    attacker.stats.cannonPower,
    FIRE_CANNONS_OFFENSIVE_STAT, FIRE_CANNONS_DEFENSIVE_STAT,
    attacker.attackBuff,
    damageMultiplier,
  );

  let newDefender = {
    ...defender,
    currentHp: Math.max(0, defender.currentHp - damage),
  };
  let newAttacker = { ...attacker, turnMeter: 0 };

  let msg = `Ship cannons fire a broadside volley for ${damage} damage!`;
  if (stab) msg += ' (STAB!)';
  if (riggingAdv > 1) msg += ' Super effective!';
  else if (riggingAdv < 1) msg += ' Not very effective...';
  log.push(msg);

  // cannon_debuff_stat passive: reduce enemy stat on cannon fire
  const debuffPassive = attacker.stats.passives?.find((p) => p.type === 'cannon_debuff_stat');
  if (debuffPassive && debuffPassive.type === 'cannon_debuff_stat') {
    const originalValue = getStatTotal(newDefender.stats, debuffPassive.stat);
    const newValue = Math.max(1, Math.round(originalValue * (1 - debuffPassive.amount / 100)));
    const buff: ActiveStatBuff = {
      stat: debuffPassive.stat,
      scope: 'ship',
      originalValue,
      turnsRemaining: debuffPassive.turns,
    };
    newDefender = {
      ...newDefender,
      stats: setAggStat(newDefender.stats, debuffPassive.stat, newValue),
      activeStatBuffs: [...newDefender.activeStatBuffs, buff],
    };
    log.push(`${attacker.stats.name}'s cannon barrage reduced enemy ${debuffPassive.stat} by ${debuffPassive.amount}%!`);
  }

  // cannon_reduce_random_cd passive: reduce one random cooldown by 1
  const cdPassive = attacker.stats.passives?.find((p) => p.type === 'cannon_reduce_random_cd');
  if (cdPassive && cdPassive.type === 'cannon_reduce_random_cd') {
    const onCooldown = newAttacker.crew.filter((bp) =>
      Object.values(bp.cooldowns).some((cd) => cd > 0)
    );
    if (onCooldown.length > 0) {
      const target = onCooldown[Math.floor(Math.random() * onCooldown.length)];
      const cooldownEntry = Object.entries(target.cooldowns).find(([, cd]) => cd > 0);
      if (cooldownEntry) {
        const [abilityId, cd] = cooldownEntry;
        newAttacker = {
          ...newAttacker,
          crew: newAttacker.crew.map((bp) =>
            bp.pirate.id === target.pirate.id
              ? { ...bp, cooldowns: { ...bp.cooldowns, [abilityId]: Math.max(0, cd - cdPassive.amount) } }
              : bp
          ),
        };
        log.push(`${attacker.stats.name}'s rigging reduces ${target.pirate.name}'s cooldown by ${cdPassive.amount}!`);
      }
    }
  }

  newAttacker = tickAttackerBuffs(newAttacker);

  let phase: BattleState['phase'] = 'filling';
  if (newDefender.currentHp <= 0) {
    phase = isPlayer ? 'victory' : 'defeat';
    log.push(`${newDefender.stats.name} has been sunk!`);
    log.push(isPlayer ? 'Victory! The seas are yours.' : 'Defeat. Your crew abandons ship.');
  }

  return {
    playerShip: isPlayer ? newAttacker : newDefender,
    enemyShip: isPlayer ? newDefender : newAttacker,
    phase,
    log,
    lastDamageDealt: isPlayer ? damage : state.lastDamageDealt,
    enemyAIStrategy: state.enemyAIStrategy,
    isTutorial: state.isTutorial,
  };
}


/**
 * Calculate battle rewards.
 * @param enemyLevel - average crew level of the enemy (use Math.round(shipLevel / crewSize)).
 *                     Defaults to 5 when not available (auto-resolve, quick battle).
 *
 * XP formula mirrors Pokémon: floor(64 * enemyLevel / 7).
 *   Win base yield: 64   →  enemy lv 5 ≈ 45 xp,  lv 10 ≈ 91 xp,  lv 15 ≈ 137 xp
 *   Loss: no rewards.
 */
export function calculateRewards(victory: boolean, enemyLevel = 5): BattleRewards {
  if (!victory) {
    return { monsterBucks: 0, xpPerPirate: 0, victory: false };
  }
  const level = Math.max(1, enemyLevel);
  const xpPerPirate = Math.max(1, Math.floor(64 * level / 7));
  const mbBase = Math.floor(30 * level / 7);           // ~4 at lv1, ~130 at lv30, ~430 at lv100
  const mbVariance = Math.max(10, Math.floor(mbBase * 0.4));
  const monsterBucks = mbBase + Math.floor(Math.random() * (mbVariance + 1));
  return {
    monsterBucks,
    xpPerPirate,
    victory: true,
  };
}
