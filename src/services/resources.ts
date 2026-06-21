import { PlayerData } from '../types/player';
import { checkLevelUps } from './leveling';

const STEPS_PER_PAYOUT = 100;
const BASE_MONSTER_BUCKS = 100;
const VARIANCE = 15; // reward per 100 steps is 85-115

const STEPS_PER_XP_PAYOUT = 1000;
const XP_PER_PAYOUT = 50;

function rollMonsterBucks(): number {
  return BASE_MONSTER_BUCKS + Math.floor(Math.random() * (VARIANCE * 2 + 1)) - VARIANCE;
}

export function convertStepsToMonsterBucks(player: PlayerData): PlayerData {
  const unconvertedSteps = player.totalSteps - player.stepsConverted;
  const payouts = Math.floor(unconvertedSteps / STEPS_PER_PAYOUT);

  if (payouts <= 0) return player;

  let earned = 0;
  for (let i = 0; i < payouts; i++) {
    earned += rollMonsterBucks();
  }

  return {
    ...player,
    monsterBucks: player.monsterBucks + earned,
    stepsConverted: player.stepsConverted + payouts * STEPS_PER_PAYOUT,
  };
}

export function convertStepsToXp(player: PlayerData): PlayerData {
  const unconvertedSteps = player.totalSteps - player.stepsConvertedXp;
  const payouts = Math.floor(unconvertedSteps / STEPS_PER_XP_PAYOUT);

  if (payouts <= 0) return player;

  const totalXp = payouts * XP_PER_PAYOUT;
  const updatedPirates = player.pirateCollection.map((p) => {
    if (player.activeCrew.includes(p.id)) {
      return { ...p, xp: p.xp + totalXp };
    }
    return p;
  });

  const levelResult = checkLevelUps(updatedPirates, player.activeCrew);

  return {
    ...player,
    pirateCollection: levelResult.pirates,
    stepsConvertedXp: player.stepsConvertedXp + payouts * STEPS_PER_XP_PAYOUT,
  };
}
