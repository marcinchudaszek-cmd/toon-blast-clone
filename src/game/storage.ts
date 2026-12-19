import type { EventState } from './events';
import { Lives, MAX_LIVES } from './lives';
import type { BoosterType, PowerUpType } from './types';
import type { RewardPack } from './rewards';

const STORAGE_KEY = 'toon-blast-progress';

export interface PlayerStats {
  totalScore: number;        // lifetime score earned across all plays
  totalCellsCleared: number; // total cells removed from boards
  powerUpsActivated: number; // total rocket/bomb/disco activations
  combosTriggered: number;   // total power-up "mega combo" triggers
  cratesDestroyed: number;
  iceBroken: number;
  balloonsPopped: number;
  ducksRescued: number;
  birdsFreed: number;
  bottlesCollected: number;
  conesCollected: number;
  bestCombo: number;         // highest combo streak ever reached
  levelsCompleted: number;   // total level-win events (replays count)
}

export interface DailyRewardState {
  lastClaimedDate: string | null; // "YYYY-MM-DD", local date of last claim
  streak: number;                 // consecutive days claimed (resets on a missed day)
}

export interface GameProgress {
  unlockedLevel: number;
  bestScores: Record<number, number>;
  levelStars: Record<number, number>; // level -> best stars (1–3)
  boosters: Record<BoosterType, number>;
  stats: PlayerStats;
  achievements: string[]; // unlocked achievement ids
  dailyReward: DailyRewardState;
  tutorialSeen: boolean; // first-run coach marks have been shown
  startBoosters: Record<PowerUpType, number>; // pre-level power-ups
  coins: number;
  lives: Lives;
  cards: string[];        // album cards owned
  setsClaimed: string[];  // album sets already paid out
  winStreak: number;   // levels won in a row (gift power-ups on the next level)
  starChest: number;   // stars collected towards the next star chest
  chestsOpened: number;
  townStars: number;   // stars to spend on the town
  townBuilt: string[]; // town items already built
  weeklyEvent?: EventState;
}

const DEFAULT_STATS: PlayerStats = {
  totalScore: 0,
  totalCellsCleared: 0,
  powerUpsActivated: 0,
  combosTriggered: 0,
  cratesDestroyed: 0,
  iceBroken: 0,
  balloonsPopped: 0,
  ducksRescued: 0,
  birdsFreed: 0,
  bottlesCollected: 0,
  conesCollected: 0,
  bestCombo: 0,
  levelsCompleted: 0,
};

const DEFAULT_DAILY_REWARD: DailyRewardState = {
  lastClaimedDate: null,
  streak: 0,
};

const DEFAULT: GameProgress = {
  unlockedLevel: 1,
  bestScores: {},
  levelStars: {},
  boosters: { hammer: 3, glove: 3, anvil: 3, dice: 3 },
  stats: { ...DEFAULT_STATS },
  achievements: [],
  dailyReward: { ...DEFAULT_DAILY_REWARD },
  tutorialSeen: false,
  startBoosters: { rocket: 2, bomb: 2, disco: 1 },
  coins: 200,
  lives: { count: MAX_LIVES, since: 0 },
  cards: [],
  setsClaimed: [],
  winStreak: 0,
  starChest: 0,
  chestsOpened: 0,
  townStars: 0,
  townBuilt: [],
};

const num = (v: unknown, fallback: number): number => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);
const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);

export function loadProgress(): GameProgress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredCloneProgress(DEFAULT);
    const p = JSON.parse(raw);
    return {
      unlockedLevel: typeof p.unlockedLevel === 'number' ? p.unlockedLevel : 1,
      bestScores: typeof p.bestScores === 'object' && p.bestScores ? p.bestScores : {},
      levelStars: typeof p.levelStars === 'object' && p.levelStars ? p.levelStars : {},
      // Until 2.0 there were other boosters: +3 moves became gloves, color bombs became anvils
      boosters: {
        hammer: num(p.boosters?.hammer, DEFAULT.boosters.hammer),
        glove: num(p.boosters?.glove, num(p.boosters?.extraMoves, DEFAULT.boosters.glove)),
        anvil: num(p.boosters?.anvil, num(p.boosters?.colorBomb, DEFAULT.boosters.anvil)),
        dice: num(p.boosters?.dice, DEFAULT.boosters.dice),
      },
      coins: num(p.coins, DEFAULT.coins),
      lives: { count: num(p.lives?.count, MAX_LIVES), since: num(p.lives?.since, 0) },
      cards: strings(p.cards),
      setsClaimed: strings(p.setsClaimed),
      stats: Object.fromEntries((Object.keys(DEFAULT_STATS) as (keyof PlayerStats)[])
        .map(k => [k, num(p.stats?.[k], 0)])) as unknown as PlayerStats,
      achievements: Array.isArray(p.achievements) ? p.achievements.filter((a: unknown) => typeof a === 'string') : [],
      dailyReward: {
        lastClaimedDate: typeof p.dailyReward?.lastClaimedDate === 'string' ? p.dailyReward.lastClaimedDate : null,
        streak: typeof p.dailyReward?.streak === 'number' ? p.dailyReward.streak : 0,
      },
      // Existing players have already learned the game — don't coach them again.
      tutorialSeen: typeof p.tutorialSeen === 'boolean' ? p.tutorialSeen : true,
      startBoosters: {
        rocket: num(p.startBoosters?.rocket, DEFAULT.startBoosters.rocket),
        bomb: num(p.startBoosters?.bomb, DEFAULT.startBoosters.bomb),
        disco: num(p.startBoosters?.disco, DEFAULT.startBoosters.disco),
      },
      winStreak: typeof p.winStreak === 'number' ? p.winStreak : 0,
      starChest: typeof p.starChest === 'number' ? p.starChest : 0,
      chestsOpened: typeof p.chestsOpened === 'number' ? p.chestsOpened : 0,
      // Players from before the town get the stars of the levels they already beat
      townStars: typeof p.townStars === 'number'
        ? p.townStars
        : Object.values((p.levelStars ?? {}) as Record<string, number>).reduce((a, b) => a + (typeof b === 'number' ? b : 0), 0),
      townBuilt: Array.isArray(p.townBuilt) ? p.townBuilt.filter((x: unknown) => typeof x === 'string') : [],
      weeklyEvent: p.weeklyEvent && typeof p.weeklyEvent.week === 'number' ? p.weeklyEvent : undefined,
    };
  } catch {
    return structuredCloneProgress(DEFAULT);
  }
}

export function saveProgress(progress: GameProgress): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // storage unavailable
  }
}

export function clearProgress(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}

function structuredCloneProgress(p: GameProgress): GameProgress {
  return {
    ...p,
    bestScores: { ...p.bestScores },
    levelStars: { ...p.levelStars },
    boosters: { ...p.boosters },
    stats: { ...p.stats },
    achievements: [...p.achievements],
    dailyReward: { ...p.dailyReward },
    startBoosters: { ...p.startBoosters },
    townBuilt: [...p.townBuilt],
    lives: { ...p.lives },
    cards: [...p.cards],
    setsClaimed: [...p.setsClaimed],
  };
}

/** Adds a reward pack to what the player owns. */
export function grant(p: GameProgress, pack: RewardPack): GameProgress {
  const next = { ...p, boosters: { ...p.boosters }, startBoosters: { ...p.startBoosters } };
  Object.entries(pack).forEach(([item, n]) => {
    if (item === 'coins') next.coins += n;
    else if (item in next.boosters) next.boosters[item as BoosterType] += n;
    else next.startBoosters[item as PowerUpType] += n;
  });
  return next;
}

/** Today's local date as "YYYY-MM-DD", used for daily-reward bookkeeping. */
export function todayKey(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** Number of whole days between two "YYYY-MM-DD" date keys (b - a). */
export function daysBetween(a: string, b: string): number {
  const da = new Date(`${a}T00:00:00`);
  const db = new Date(`${b}T00:00:00`);
  return Math.round((db.getTime() - da.getTime()) / 86_400_000);
}
