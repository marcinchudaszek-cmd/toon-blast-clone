import { DailyRewardState, daysBetween, todayKey } from './storage';
import type { RewardPack } from './rewards';

export interface DailyRewardOffer {
  streak: number; // the streak this claim would represent (1-based)
  pack: RewardPack;
}

const CYCLE_LENGTH = 7;

// Escalating 7-day reward cycle that loops, capped by a jackpot on day 7 —
// gives players a reason to open the game daily without being mandatory.
export const REWARD_SCHEDULE: RewardPack[] = [
  { coins: 30, hammer: 1 },
  { coins: 40, dice: 1 },
  { coins: 50, glove: 1 },
  { coins: 60, anvil: 1 },
  { coins: 70, rocket: 1, bomb: 1 },
  { coins: 80, hammer: 1, dice: 1 },
  { coins: 200, hammer: 1, glove: 1, anvil: 1, disco: 1 }, // day-7 jackpot
];

/** True when the player hasn't claimed their reward yet today. */
export function isClaimAvailable(state: DailyRewardState): boolean {
  if (!state.lastClaimedDate) return true;
  return state.lastClaimedDate !== todayKey();
}

/** Computes what the player would receive if they claimed right now (without mutating anything). */
export function getDailyOffer(state: DailyRewardState): DailyRewardOffer {
  let nextStreak = 1;
  if (state.lastClaimedDate) {
    const gap = daysBetween(state.lastClaimedDate, todayKey());
    // Claimed yesterday -> streak continues; any bigger gap -> streak resets to day 1
    nextStreak = gap === 1 ? state.streak + 1 : 1;
  }
  return { streak: nextStreak, pack: REWARD_SCHEDULE[(nextStreak - 1) % CYCLE_LENGTH] };
}
