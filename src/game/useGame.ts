import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { BoosterType, Cell, CellColor, CellType, Fx, GameState, PendingState, StatsDelta } from './types';
import {
  applyColors, applyObjectives, boosterPositions, calculateStars, chainBlasts, createPowerUpCell, findGroup,
  FINALE_POINTS_PER_MOVE, firePowerUp, getPowerUpForGroup, goalsMet, hasValidMoves, isPowerUp, moveScore, obstaclePoints,
  placeStartPowerUps, resolveBlast, shuffleBoard, BlastGoals, BlastOptions,
} from './logic';
import { createBoard } from './layout';
import { LEVELS } from './levels';
import { GameProgress, clearProgress, grant, loadProgress, saveProgress, todayKey } from './storage';
import {
  playPop, playNope, playLand, playPowerUpCreated, playPowerUpActivate, playPowerUpCombo, playCombo,
  playFirework, playHammer, playBonus, playObstacles, playWin, playLose,
} from './sound';
import { hapticBlast, hapticCombo, hapticLose, hapticPowerUp, hapticWin } from './haptics';
import { ACHIEVEMENTS, AchievementDef, findNewlyUnlocked } from './achievements';
import { getDailyOffer, isClaimAvailable } from './dailyReward';
import {
  StartBooster, START_BOOSTERS, streakGift, STAR_CHEST_GOAL, chestReward, hardBonus, winCoins, continuePrice,
  MILESTONE_INTERVAL, MILESTONE_PACK, PRICES, LIVES_PRICE, RewardPack,
} from './rewards';
import { ALL_TOWN_ITEMS, TOWN, isAreaDone, areaReward } from './town';
import { EventKind, currentEventState, eventForWeek, EVENT_REWARD, EVENT_TOWN_STARS } from './events';
import { livesNow, loseLife, MAX_LIVES } from './lives';
import { CardDraw, CARD_SETS, drawCard, isSetDone, REPEAT_COINS, SET_REWARD } from './cards';

/** Adds to this week's event if it tracks `kind`. */
function bumpEvent(p: GameProgress, kind: EventKind, amount: number): GameProgress {
  if (amount <= 0) return p;
  const ev = currentEventState(p.weeklyEvent);
  if (eventForWeek(ev.week).kind !== kind) return p.weeklyEvent === ev ? p : { ...p, weeklyEvent: ev };
  return { ...p, weeklyEvent: { ...ev, progress: ev.progress + amount } };
}

type Action =
  | { type: 'TAP_CELL'; row: number; col: number }
  | { type: 'APPLY_GRAVITY' }
  | { type: 'GOTO_LEVEL'; level: number }
  | { type: 'GOTO_MENU' }
  | { type: 'ACTIVATE_BOOSTER'; booster: BoosterType }
  | { type: 'CANCEL_BOOSTER' }
  | { type: 'SECOND_CHANCE' }
  | { type: 'BEGIN_LEVEL'; powerUps: CellType[] }
  | { type: 'FINALE_STEP' };

const configOf = (state: GameState) => LEVELS[Math.min(state.level, LEVELS.length) - 1];

function initLevel(level: number): GameState {
  const config = LEVELS[Math.max(0, Math.min(level, LEVELS.length) - 1)];
  let board = createBoard(config);
  if (!hasValidMoves(board)) board = shuffleBoard(board, config.colors);
  return {
    board,
    score: 0,
    moves: config.moves,
    level: config.level,
    targets: { ...config.targets },
    objectives: { ...(config.goals ?? {}) },
    gameStatus: 'playing',
    combo: 0,
    animating: false,
    pending: null,
    shots: [],
    fx: [],
    activeBooster: null,
    statsDelta: null,
    shuffleSeq: 0,
    continuesUsed: 0,
    preLevel: true,
    finaleArmed: false,
  };
}

/** How long a firework missile flies before its target goes. */
export const SHOT_FLIGHT_MS = 460;
/** How long a power-up's beam or blast is on screen. */
export const FX_MS = 380;

/** Leftover moves shown as rockets on the board; the rest only pay points. */
const FINALE_MAX_ROCKETS = 14;

/** Moves bought with "play on". */
export const SECOND_CHANCE_MOVES = 5;

let statsSeq = 0;

const settledCopy = (board: Cell[][]): Cell[][] => board.map(row => row.map(cell =>
  ({ ...cell, exploding: false, new: false, slid: false, fallDistance: undefined })));

/** Can this booster do anything on the tapped cell? */
export function boosterWorksOn(booster: BoosterType, cell: Cell | undefined): boolean {
  if (!cell || cell.type === 'hole') return false;
  return booster !== 'hammer' || !['empty', 'duck', 'wire'].includes(cell.type);
}

/** Resolves a set of cleared cells into the animating state with the settled board pending. */
function startMove(state: GameState, board: Cell[][], positions: [number, number][], opts: BlastOptions, move: {
  points: number; combo: number; fx: Fx[]; powerUps: number; combos: number; cost: number;
}): GameState {
  const config = configOf(state);
  const goals: BlastGoals = { targets: state.targets, objectives: state.objectives, fireworks: config.fireworks, palette: config.colors };
  const blast = resolveBlast(board, positions, goals, opts);
  const gain = move.points + obstaclePoints(blast.hits, blast.shots.length);
  const targets = applyColors(state.targets, blast.removed);
  const objectives = applyObjectives(state.objectives, blast.hits);
  const moves = state.moves - move.cost;
  const won = goalsMet(targets, objectives);
  const pending: PendingState = {
    board: blast.final, score: state.score + gain, moves, targets, objectives,
    gameStatus: won ? (moves > 0 ? 'finale' : 'won') : moves <= 0 ? 'lost' : 'playing',
    combo: move.combo,
  };
  const statsDelta: StatsDelta = {
    seq: ++statsSeq,
    cellsCleared: positions.length + blast.shots.length,
    powerUpsActivated: move.powerUps,
    combosTriggered: move.combos,
    cratesDestroyed: blast.hits.crate,
    iceBroken: blast.hits.ice,
    balloonsPopped: blast.hits.balloon,
    ducksRescued: blast.hits.duck,
    birdsFreed: blast.hits.bird,
    bottlesCollected: blast.hits.bottle,
    conesCollected: blast.hits.cone,
    comboReached: move.combo,
    scoreGained: gain,
  };
  return { ...state, board: blast.exploding, shots: blast.shots, fx: move.fx, animating: true, pending, activeBooster: null, statsDelta };
}

function gameReducer(state: GameState, action: Action): GameState {
  switch (action.type) {
    case 'GOTO_LEVEL':
      return initLevel(action.level);

    case 'GOTO_MENU':
      return { ...state, gameStatus: 'idle', animating: false, pending: null, shots: [], fx: [], activeBooster: null };

    case 'APPLY_GRAVITY': {
      if (!state.pending) return { ...state, animating: false };
      const settled: GameState = { ...state, ...state.pending, animating: false, pending: null, shots: [], fx: [] };
      // Redeal a dead board instead of making the player burn moves on nothing
      if (settled.gameStatus === 'playing' && !hasValidMoves(settled.board)) {
        return { ...settled, board: shuffleBoard(settled.board, configOf(state).colors), shuffleSeq: settled.shuffleSeq + 1 };
      }
      return settled;
    }

    case 'SECOND_CHANCE': {
      if (state.gameStatus !== 'lost') return state;
      const board = hasValidMoves(state.board) ? state.board : shuffleBoard(state.board, configOf(state).colors);
      return { ...state, board, gameStatus: 'playing', moves: SECOND_CHANCE_MOVES, continuesUsed: state.continuesUsed + 1 };
    }

    case 'ACTIVATE_BOOSTER': {
      if (state.gameStatus !== 'playing' || state.animating || state.preLevel) return state;
      if (action.booster === 'dice') {
        playBonus();
        return { ...state, board: shuffleBoard(settledCopy(state.board), configOf(state).colors), activeBooster: null };
      }
      return { ...state, activeBooster: action.booster };
    }

    case 'CANCEL_BOOSTER':
      return { ...state, activeBooster: null };

    case 'TAP_CELL': {
      if (state.gameStatus !== 'playing' || state.animating || state.preLevel) return state;
      const { row, col } = action;
      const cell = state.board[row]?.[col];
      if (!cell) return state;

      const booster = state.activeBooster;
      if (booster && booster !== 'dice') {
        if (!boosterWorksOn(booster, cell)) return { ...state, activeBooster: null };
        const board = settledCopy(state.board);
        playHammer();
        const hit = chainBlasts(board, boosterPositions(board, booster, row, col), []);
        const line: Fx[] = booster === 'glove' ? [{ kind: 'h', row, col: 0 }] : booster === 'anvil' ? [{ kind: 'v', row: 0, col }] : [{ kind: 'boom', row, col, size: 1.6 }];
        return startMove(state, board, hit.positions, {}, {
          points: hit.positions.length * 20, combo: 0, fx: [...line, ...hit.fx], powerUps: hit.triggered, combos: 0, cost: 0,
        });
      }

      if (isPowerUp(cell.type)) {
        const board = settledCopy(state.board);
        const fired = firePowerUp(board, row, col);
        if (fired.combo) { playPowerUpCombo(); hapticCombo(); }
        else { playPowerUpActivate(cell.type); hapticPowerUp(); }
        return startMove(state, board, fired.positions, { tick: true }, {
          points: moveScore(fired.positions.length, fired.combo ? 'combo' : cell.type),
          combo: state.combo + (fired.combo ? 2 : 1),
          fx: fired.fx, powerUps: fired.activated, combos: fired.combo ? 1 : 0, cost: 1,
        });
      }

      if (cell.type !== 'normal') return state;
      const board = settledCopy(state.board);
      const group = findGroup(board, row, col);
      if (group.length < 2) { playNope(); return state; }
      const earned = getPowerUpForGroup(group.length);
      const color = cell.color as CellColor;
      playPop(group.length);
      if (isPowerUp(earned)) { playPowerUpCreated(earned); hapticPowerUp(); } else hapticBlast(group.length);
      return startMove(state, board, group, {
        matched: color, tick: true, spawn: earned !== 'normal' ? { row, col, color, type: earned } : undefined,
      }, { points: moveScore(group.length, 'match'), combo: 0, fx: [], powerUps: 0, combos: 0, cost: 1 });
    }

    case 'BEGIN_LEVEL': {
      if (!state.preLevel) return state;
      const board = action.powerUps.length ? placeStartPowerUps(state.board, action.powerUps) : state.board;
      return { ...state, board, preLevel: false };
    }

    // The leftover moves first turn blocks into rockets, then everything on the board goes off at once
    case 'FINALE_STEP': {
      if (state.gameStatus !== 'finale' || state.animating) return state;
      const board = settledCopy(state.board);
      if (!state.finaleArmed) {
        const free: [number, number][] = [];
        board.forEach((row, r) => row.forEach((cell, c) => { if (cell.type === 'normal') free.push([r, c]); }));
        for (let n = Math.min(state.moves, FINALE_MAX_ROCKETS); n > 0 && free.length; n--) {
          const [[r, c]] = free.splice(Math.floor(Math.random() * free.length), 1);
          board[r][c] = createPowerUpCell(r, c, board[r][c].color as CellColor, 'rocket');
        }
        playPowerUpCreated('rocket');
        return { ...state, board, finaleArmed: true };
      }
      const lit: [number, number][] = [];
      board.forEach((row, r) => row.forEach((cell, c) => { if (isPowerUp(cell.type)) lit.push([r, c]); }));
      const { positions, fx } = chainBlasts(board, lit, []);
      const blast = resolveBlast(board, positions, { targets: {}, objectives: {}, palette: configOf(state).colors });
      playPowerUpCombo();
      hapticCombo();
      return {
        ...state, board: blast.exploding, shots: blast.shots, fx, animating: true,
        pending: {
          board: blast.final, moves: 0, targets: state.targets, objectives: state.objectives, gameStatus: 'won', combo: 0,
          score: state.score + state.moves * FINALE_POINTS_PER_MOVE + positions.length * 10 + obstaclePoints(blast.hits, blast.shots.length),
        },
      };
    }

    default:
      return state;
  }
}

export interface WinSummary { stars: number; coins: number; cards: CardDraw[]; milestone: boolean; bonus: RewardPack }

export function useGame() {
  const [state, dispatch] = useReducer(gameReducer, 1, level => ({ ...initLevel(level), gameStatus: 'idle' as const, preLevel: false }));
  const [progress, setProgress] = useState<GameProgress>(() => loadProgress());
  const [winSummary, setWinSummary] = useState<WinSummary | null>(null);

  /** Changes the progress and stores it. */
  const update = useCallback((change: (p: GameProgress) => GameProgress) => {
    setProgress(prev => {
      const next = change(prev);
      if (next !== prev) saveProgress(next);
      return next;
    });
  }, []);

  useEffect(() => {
    if (!state.animating) return;
    const t = setTimeout(() => dispatch({ type: 'APPLY_GRAVITY' }), state.shots.length ? SHOT_FLIGHT_MS + 60 : state.fx.length ? FX_MS : 230);
    return () => clearTimeout(t);
  }, [state.animating, state.shots, state.fx]);

  useEffect(() => {
    if (state.gameStatus === 'won') { playWin(); hapticWin(); }
    if (state.gameStatus === 'lost') { playLose(); hapticLose(); }
  }, [state.gameStatus]);

  useEffect(() => {
    if (state.combo >= 2) playCombo(state.combo);
  }, [state.combo]);

  useEffect(() => {
    if (state.shots.length) playFirework(state.shots.length, SHOT_FLIGHT_MS);
  }, [state.shots]);

  useEffect(() => {
    const d = state.statsDelta;
    if (d) playObstacles({
      crate: d.cratesDestroyed, ice: d.iceBroken, balloon: d.balloonsPopped, duck: d.ducksRescued,
      bird: d.birdsFreed, glass: d.bottlesCollected + d.conesCollected,
    });
  }, [state.statsDelta]);

  // The board has just been let go: blocks land a moment later
  const wasAnimating = useRef(false);
  useEffect(() => {
    if (wasAnimating.current && !state.animating && state.gameStatus === 'playing') playLand();
    wasAnimating.current = state.animating;
  }, [state.animating, state.gameStatus]);

  // Pay out a win, once per win
  const paidOut = useRef(false);
  useEffect(() => {
    if (state.gameStatus !== 'won') { paidOut.current = false; return; }
    if (paidOut.current) return;
    paidOut.current = true;
    const { level, score } = state;
    const config = configOf(state);
    const stars = calculateStars(score, config.stars);
    const hard = hardBonus(config.difficulty);
    const milestone = level % MILESTONE_INTERVAL === 0;
    const coins = winCoins(stars, config.difficulty);
    const cards: CardDraw[] = [];
    const owned = [...progress.cards];
    for (let i = 0; i < (config.difficulty ? 2 : 1); i++) {
      const card = drawCard(owned);
      cards.push(card);
      if (card.isNew) owned.push(card.id);
    }
    setWinSummary({ stars, coins, cards, milestone, bonus: hard.pack });
    update(prev => {
      let next = grant(grant(prev, hard.pack), { coins: coins + cards.filter(c => !c.isNew).length * REPEAT_COINS });
      if (milestone) next = grant(next, MILESTONE_PACK);
      next = {
        ...next,
        cards: [...new Set([...next.cards, ...cards.map(c => c.id)])],
        unlockedLevel: Math.max(prev.unlockedLevel, Math.min(level + 1, LEVELS.length)),
        bestScores: { ...prev.bestScores, [level]: Math.max(prev.bestScores[level] ?? 0, score) },
        levelStars: { ...prev.levelStars, [level]: Math.max(prev.levelStars[level] ?? 0, stars) },
        stats: { ...prev.stats, levelsCompleted: prev.stats.levelsCompleted + 1 },
        winStreak: prev.winStreak + 1,
        starChest: prev.starChest + stars + hard.stars,
        townStars: prev.townStars + stars + hard.stars,
      };
      return bumpEvent(bumpEvent(next, 'stars', stars + hard.stars), 'levels', 1);
    });
  }, [state, progress.cards, update]);

  // Finale: a beat to see the cleared goals, a beat to see the rockets, then the blast
  useEffect(() => {
    if (state.gameStatus !== 'finale' || state.animating) return;
    const t = setTimeout(() => dispatch({ type: 'FINALE_STEP' }), state.finaleArmed ? 650 : 400);
    return () => clearTimeout(t);
  }, [state.gameStatus, state.animating, state.finaleArmed]);

  // Fold each move's stats event into the lifetime stats, once per `seq`
  const lastStatsSeqRef = useRef(0);
  useEffect(() => {
    const d = state.statsDelta;
    if (!d || d.seq === lastStatsSeqRef.current) return;
    lastStatsSeqRef.current = d.seq;
    update(prev => {
      const s = prev.stats;
      let next: GameProgress = {
        ...prev,
        stats: {
          ...s,
          totalScore: s.totalScore + d.scoreGained,
          totalCellsCleared: s.totalCellsCleared + d.cellsCleared,
          powerUpsActivated: s.powerUpsActivated + d.powerUpsActivated,
          combosTriggered: s.combosTriggered + d.combosTriggered,
          cratesDestroyed: s.cratesDestroyed + d.cratesDestroyed,
          iceBroken: s.iceBroken + d.iceBroken,
          balloonsPopped: s.balloonsPopped + d.balloonsPopped,
          ducksRescued: s.ducksRescued + d.ducksRescued,
          birdsFreed: s.birdsFreed + d.birdsFreed,
          bottlesCollected: s.bottlesCollected + d.bottlesCollected,
          conesCollected: s.conesCollected + d.conesCollected,
          bestCombo: Math.max(s.bestCombo, d.comboReached),
        },
      };
      const tracked: [EventKind, number][] = [
        ['powerUps', d.powerUpsActivated], ['balloons', d.balloonsPopped], ['crates', d.cratesDestroyed], ['ducks', d.ducksRescued],
        ['combos', d.combosTriggered], ['birds', d.birdsFreed], ['bottles', d.bottlesCollected],
      ];
      tracked.forEach(([kind, n]) => { next = bumpEvent(next, kind, n); });
      return next;
    });
  }, [state.statsDelta, update]);

  // Unlock achievements whenever the progress crosses a threshold; toasts are shown one at a time
  const [achievementQueue, setAchievementQueue] = useState<AchievementDef[]>([]);
  useEffect(() => {
    const newIds = findNewlyUnlocked(progress);
    if (newIds.length === 0) return;
    update(prev => {
      const stillNew = newIds.filter(id => !prev.achievements.includes(id));
      return stillNew.length ? { ...prev, achievements: [...prev.achievements, ...stillNew] } : prev;
    });
    setAchievementQueue(q => [...q, ...ACHIEVEMENTS.filter(a => newIds.includes(a.id) && !q.some(x => x.id === a.id))]);
  }, [progress, update]);
  const dismissAchievementToast = useCallback(() => setAchievementQueue(q => q.slice(1)), []);

  // ── Daily login reward ──
  const canClaimDaily = isClaimAvailable(progress.dailyReward);
  const dailyOffer = getDailyOffer(progress.dailyReward);
  const claimDailyReward = () => update(prev => {
    if (!isClaimAvailable(prev.dailyReward)) return prev;
    const offer = getDailyOffer(prev.dailyReward);
    return { ...grant(prev, offer.pack), dailyReward: { lastClaimedDate: todayKey(), streak: offer.streak } };
  });

  const spendBooster = (b: BoosterType) => update(prev =>
    (prev.boosters[b] > 0 ? { ...prev, boosters: { ...prev.boosters, [b]: prev.boosters[b] - 1 } } : prev));

  const tapCell = (row: number, col: number) => {
    // A booster is paid for when it lands, so arming and cancelling one is free
    const b = state.activeBooster;
    if (b && state.gameStatus === 'playing' && !state.animating && boosterWorksOn(b, state.board[row]?.[col])) spendBooster(b);
    dispatch({ type: 'TAP_CELL', row, col });
  };

  const useBooster = (booster: BoosterType) => {
    if (progress.boosters[booster] <= 0 || state.gameStatus !== 'playing' || state.animating || state.preLevel) return;
    if (booster === 'dice') spendBooster(booster);
    dispatch({ type: 'ACTIVATE_BOOSTER', booster });
  };
  const cancelBooster = () => dispatch({ type: 'CANCEL_BOOSTER' });

  // ── Lives ──
  /** Leaving now would count as a loss: the level is lost, or under way. */
  const wouldLose = state.gameStatus === 'lost'
    || (state.gameStatus === 'playing' && !state.preLevel && (state.score > 0 || state.continuesUsed > 0));

  /** Charges a loss if there is one; returns the lives left. */
  const settleAttempt = (): number => {
    const lives = wouldLose ? loseLife(progress.lives) : progress.lives;
    if (wouldLose) update(prev => ({ ...prev, winStreak: 0, lives: loseLife(prev.lives) }));
    return livesNow(lives).count;
  };

  /** Opens a level; without lives goes to the menu instead and returns false. */
  const gotoLevel = (level: number): boolean => {
    const ok = settleAttempt() > 0;
    dispatch(ok ? { type: 'GOTO_LEVEL', level } : { type: 'GOTO_MENU' });
    return ok;
  };
  const nextLevel = () => gotoLevel(state.level + 1);
  const restartLevel = () => gotoLevel(state.level);

  const gotoMenu = () => {
    // Leaving during the finale would lose the win
    if (state.gameStatus === 'finale') return;
    settleAttempt();
    dispatch({ type: 'GOTO_MENU' });
  };

  const buyLives = () => update(prev => (prev.coins >= LIVES_PRICE && livesNow(prev.lives).count < MAX_LIVES
    ? { ...prev, coins: prev.coins - LIVES_PRICE, lives: { count: MAX_LIVES, since: 0 } } : prev));

  const buyItem = (item: StartBooster | BoosterType) => update(prev => {
    const offer = PRICES.find(x => x.item === item);
    if (!offer || prev.coins < offer.price) return prev;
    return grant({ ...prev, coins: prev.coins - offer.price }, { [item]: offer.amount });
  });

  /** Free power-ups the next level starts with, from the current win streak. */
  const streakPowerUps = streakGift(progress.winStreak);

  /** Closes the start window: places the streak gift plus the power-ups the player picked. */
  const beginLevel = (picked: StartBooster[]) => {
    const usable = picked.filter(b => progress.startBoosters[b] > 0);
    if (usable.length) update(prev => {
      const startBoosters = { ...prev.startBoosters };
      usable.forEach(b => { startBoosters[b] = Math.max(0, startBoosters[b] - 1); });
      return { ...prev, startBoosters };
    });
    dispatch({ type: 'BEGIN_LEVEL', powerUps: [...streakPowerUps, ...usable] });
  };

  /** Builds one town item; returns the district reward when it finished a district. */
  const buildTownItem = (id: string): RewardPack | null => {
    const item = ALL_TOWN_ITEMS.find(it => it.id === id);
    if (!item || progress.townBuilt.includes(id) || progress.townStars < item.cost) return null;
    const areaIdx = TOWN.findIndex(a => a.items.some(it => it.id === id));
    const reward = isAreaDone(TOWN[areaIdx], [...progress.townBuilt, id]) ? areaReward(areaIdx) : null;
    update(prev => {
      if (prev.townBuilt.includes(id) || prev.townStars < item.cost) return prev;
      const next: GameProgress = { ...prev, townStars: prev.townStars - item.cost, townBuilt: [...prev.townBuilt, id] };
      return reward ? grant(next, reward) : next;
    });
    return reward;
  };

  const weeklyEvent = currentEventState(progress.weeklyEvent);
  const weeklyEventDef = eventForWeek(weeklyEvent.week);
  const claimWeeklyEvent = (): RewardPack | null => {
    if (weeklyEvent.claimed || weeklyEvent.progress < weeklyEventDef.goal) return null;
    update(prev => {
      const ev = currentEventState(prev.weeklyEvent);
      if (ev.claimed || ev.progress < eventForWeek(ev.week).goal) return prev;
      return { ...grant(prev, EVENT_REWARD), townStars: prev.townStars + EVENT_TOWN_STARS, weeklyEvent: { ...ev, claimed: true } };
    });
    return EVENT_REWARD;
  };

  /** Opens one star chest if enough stars are collected; returns what it gave. */
  const openStarChest = (): RewardPack | null => {
    if (progress.starChest < STAR_CHEST_GOAL) return null;
    const reward = chestReward(progress.chestsOpened + 1);
    update(prev => (prev.starChest < STAR_CHEST_GOAL ? prev
      : { ...grant(prev, reward), starChest: prev.starChest - STAR_CHEST_GOAL, chestsOpened: prev.chestsOpened + 1 }));
    return reward;
  };

  /** Pays out a finished card set. */
  const claimCardSet = (id: string): RewardPack | null => {
    const set = CARD_SETS.find(s => s.id === id);
    if (!set || progress.setsClaimed.includes(id) || !isSetDone(set, progress.cards)) return null;
    update(prev => (prev.setsClaimed.includes(id) ? prev : { ...grant(prev, SET_REWARD), setsClaimed: [...prev.setsClaimed, id] }));
    return SET_REWARD;
  };

  const resetProgress = () => {
    clearProgress();
    setProgress(loadProgress());
  };

  // ── Out of moves: five more for coins ──
  const secondChancePrice = continuePrice(state.continuesUsed);
  const canUseSecondChance = state.gameStatus === 'lost' && progress.coins >= secondChancePrice;
  const useSecondChance = () => {
    if (!canUseSecondChance) return;
    update(prev => ({ ...prev, coins: Math.max(0, prev.coins - secondChancePrice) }));
    dispatch({ type: 'SECOND_CHANCE' });
  };

  const markTutorialSeen = useCallback(() => update(prev => (prev.tutorialSeen ? prev : { ...prev, tutorialSeen: true })), [update]);

  return {
    state, progress, winSummary, totalLevels: LEVELS.length,
    tapCell, nextLevel, restartLevel, gotoMenu, gotoLevel, wouldLose, resetProgress, beginLevel,
    useBooster, cancelBooster, buyItem, buyLives,
    canUseSecondChance, useSecondChance, secondChancePrice, markTutorialSeen,
    achievements: ACHIEVEMENTS, achievementToast: achievementQueue[0] ?? null, dismissAchievementToast,
    canClaimDaily, dailyOffer, claimDailyReward,
    streakPowerUps, startBoosterTypes: START_BOOSTERS,
    openStarChest, buildTownItem, weeklyEvent, weeklyEventDef, claimWeeklyEvent, claimCardSet,
  };
}

export type Game = ReturnType<typeof useGame>;
