import type { BoosterType, PowerUpType } from './types';

/** Pre-level boosters: power-ups placed on the board before the first move. */
export type StartBooster = PowerUpType;
export const START_BOOSTERS: StartBooster[] = ['rocket', 'bomb', 'disco'];
export const BOOSTERS: BoosterType[] = ['hammer', 'glove', 'anvil', 'dice'];

/** Everything a player can own, win or buy. */
export type Item = BoosterType | StartBooster | 'coins';
export type RewardPack = Partial<Record<Item, number>>;

export const ITEM_INFO: Record<Item, { label: string; hint: string }> = {
  hammer: { label: 'Młotek', hint: 'Stuknij jedno pole, a młotek je rozbije' },
  glove: { label: 'Rękawica', hint: 'Stuknij pole, a rękawica wyczyści cały rząd' },
  anvil: { label: 'Kowadło', hint: 'Stuknij pole, a kowadło wyczyści całą kolumnę' },
  dice: { label: 'Kostka', hint: 'Miesza wszystkie klocki na planszy' },
  rocket: { label: 'Rakieta', hint: 'Zaczynasz poziom z rakietą na planszy' },
  bomb: { label: 'Bomba', hint: 'Zaczynasz poziom z bombą na planszy' },
  disco: { label: 'Kula', hint: 'Zaczynasz poziom z kulą na planszy' },
  coins: { label: 'Monety', hint: 'Za monety kupisz dopalacze i dodatkowe ruchy' },
};

/** Shop prices in coins. Coins only come from playing. */
export const PRICES: { item: Exclude<Item, 'coins'>; amount: number; price: number }[] = [
  { item: 'hammer', amount: 1, price: 60 },
  { item: 'glove', amount: 1, price: 90 },
  { item: 'anvil', amount: 1, price: 90 },
  { item: 'dice', amount: 1, price: 50 },
  { item: 'rocket', amount: 1, price: 40 },
  { item: 'bomb', amount: 1, price: 60 },
  { item: 'disco', amount: 1, price: 100 },
];
export const LIVES_PRICE = 100;

/** Coins for five more moves; every further time in the same attempt costs more. */
export const continuePrice = (used: number): number => 100 + used * 50;

/** Coins for winning a level. */
export function winCoins(stars: number, difficulty?: 'hard' | 'superhard'): number {
  return 10 + stars * 5 + (difficulty === 'superhard' ? 50 : difficulty === 'hard' ? 25 : 0);
}

/**
 * Win streak gift: the more levels won in a row, the more free power-ups the
 * next level starts with. Losing, or leaving a level under way, resets it.
 */
export function streakGift(streak: number): StartBooster[] {
  if (streak >= 3) return ['rocket', 'bomb', 'disco'];
  if (streak === 2) return ['rocket', 'bomb'];
  if (streak === 1) return ['rocket'];
  return [];
}

/** Extra stars for beating a marked level, and on a "very hard" one some boosters as well. */
export function hardBonus(difficulty?: 'hard' | 'superhard'): { stars: number; pack: RewardPack } {
  if (difficulty === 'superhard') return { stars: 4, pack: { hammer: 1, glove: 1, anvil: 1 } };
  if (difficulty === 'hard') return { stars: 2, pack: {} };
  return { stars: 0, pack: {} };
}

/** Every MILESTONE_INTERVAL-th level refills the boosters. */
export const MILESTONE_INTERVAL = 5;
export const MILESTONE_PACK: RewardPack = { hammer: 1, glove: 1, anvil: 1, dice: 1 };

/** Every STAR_CHEST_GOAL stars earned open a star chest. */
export const STAR_CHEST_GOAL = 20;

/** Two packs take turns, every fifth chest is a jackpot. `chestNumber` is 1-based. */
export function chestReward(chestNumber: number): RewardPack {
  if (chestNumber % 5 === 0) return { coins: 200, hammer: 2, glove: 2, anvil: 2, rocket: 2, bomb: 2, disco: 2 };
  if (chestNumber % 2 === 0) return { coins: 60, hammer: 1, glove: 1, bomb: 1, disco: 1 };
  return { coins: 60, hammer: 1, anvil: 1, rocket: 2, bomb: 1 };
}
