/**
 * Headless play engine used by the level-balancing scripts.
 *
 * It drives the *real* rules from src/game/logic.ts, so difficulty is measured
 * against the shipping game rather than an approximation of it.
 *
 * The bot is greedy: it looks at every group and every power-up on the board and
 * takes the move that advances the goals most. It uses no boosters, so a player
 * with boosters should comfortably beat the numbers it reports.
 */
import {
  applyColors, applyObjectives, findGroup, findStrikes, firePowerUp, FIREWORK_SHOTS, getPowerUpForGroup,
  goalsMet, hasValidMoves, isPowerUp, moveScore, obstaclePoints, powerUpCluster, resolveBlast, shuffleBoard,
} from '../../src/game/logic';
import { createBoard } from '../../src/game/layout';
import type { Cell, CellColor, LevelConfig, Objectives, PowerUpType, Targets } from '../../src/game/types';

/** Swap in a deterministic RNG so every balance run is reproducible. */
export function setSeed(seed: number): void {
  let s = seed >>> 0;
  Math.random = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Pos = [number, number];
interface Candidate {
  positions: Pos[];
  how: 'match' | PowerUpType | 'combo';
  matched?: CellColor;
}

/** What a power-up earned by a match is worth to the bot, in goal items. */
const SPAWN_VALUE = { normal: 0, rocket: 1.6, bomb: 2.6, disco: 4 } as Record<string, number>;

/** Rates a candidate move by the goal items it clears. */
function moveValue(board: Cell[][], ducks: Pos[], near: Set<number>, m: Candidate, targets: Targets, o: Objectives): number {
  // The small random part keeps the bot from circling round a goal it cannot reach yet
  let value = m.positions.length * 0.05 + Math.random() * 0.2;
  const gained: Targets = {};
  const under = new Set<number>();
  for (const [r, c] of m.positions) {
    if (near.has(r * 64 + c)) value += 0.2;
    const { color } = board[r][c];
    if (color && (targets[color] ?? 0) > (gained[color] ?? 0)) { gained[color] = (gained[color] ?? 0) + 1; value += 1; }
    if ((o.duck ?? 0) > 0) for (const [dr, dc] of ducks) if (dc === c && r > dr) under.add(r * 64 + c);
  }
  value += under.size * 1.8;
  for (const s of findStrikes(board, m.positions, m.matched ?? null)) {
    if (s.kind === 'firework') { value += FIREWORK_SHOTS * 1.2; continue; }
    const wanted = (o[s.kind === 'fridge' ? 'cone' : s.kind] ?? 0) > 0;
    const weight = { crate: 1.6, ice: 1.4, balloon: 1.6, duck: 0, stone: 2.2, bottle: 2.2, cone: 1.8, bird: 1.8, fridge: 3 }[s.kind];
    value += wanted ? weight : 0.2;
  }
  if (m.how === 'match') value += SPAWN_VALUE[getPowerUpForGroup(m.positions.length)];
  // Spending a power-up has a cost: hold on to it until it does more than a match would
  else value -= m.how === 'combo' ? 1.5 : 0.8;
  return value;
}

function candidates(board: Cell[][]): Candidate[] {
  const out: Candidate[] = [];
  const seen = new Set<number>();
  board.forEach((row, r) => row.forEach((cell, c) => {
    if (seen.has(r * 64 + c)) return;
    if (isPowerUp(cell.type)) {
      powerUpCluster(board, r, c).forEach(([pr, pc]) => {
        // Within a cluster the tapped cell only moves the center of the blast
        if (pr === r && pc === c) return;
        seen.add(pr * 64 + pc);
      });
      const fired = firePowerUp(board, r, c);
      out.push({ positions: fired.positions, how: fired.combo ? 'combo' : cell.type });
      return;
    }
    const group = findGroup(board, r, c);
    group.forEach(([gr, gc]) => seen.add(gr * 64 + gc));
    if (group.length >= 2) out.push({ positions: group, how: 'match', matched: cell.color! });
  }));
  return out;
}

export interface PlayResult {
  won: boolean;
  movesUsed: number;
  score: number;
  /** How often the board had to be reshuffled for lack of a move. */
  shuffles: number;
}

/** Plays one full attempt at a level and reports what the bot achieved. */
export function playLevel(config: LevelConfig, maxMoves = config.moves): PlayResult {
  let board = createBoard(config);
  let objectives: Objectives = { ...(config.goals ?? {}) };
  let targets: Targets = { ...config.targets };
  let score = 0;
  let shuffles = 0;
  let movesUsed = 0;

  while (movesUsed < maxMoves && !goalsMet(targets, objectives)) {
    if (!hasValidMoves(board)) { board = shuffleBoard(board, config.colors); shuffles++; }
    const ducks: Pos[] = [];
    board.forEach((row, r) => row.forEach((cell, c) => { if (cell.type === 'duck') ducks.push([r, c]); }));

    // Blocks within two cells of something still wanted: clearing them stirs the right spot
    const near = new Set<number>();
    board.forEach((row, r) => row.forEach((cell, c) => {
      const goal = cell.type === 'fridge' ? 'cone' : cell.type === 'rack' ? 'bottle' : cell.type;
      if (!((objectives as Record<string, number>)[goal] > 0) || cell.type === 'duck') return;
      for (let dr = -1; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) near.add((r + dr) * 64 + c + dc);
    }));

    let best: Candidate | null = null;
    let bestValue = -Infinity;
    for (const m of candidates(board)) {
      const value = moveValue(board, ducks, near, m, targets, objectives);
      if (value > bestValue) { best = m; bestValue = value; }
    }
    if (!best) break;

    const type = best.how === 'match' ? getPowerUpForGroup(best.positions.length) : 'normal';
    const [row, col] = best.positions[0];
    const blast = resolveBlast(board, best.positions, { targets, objectives, fireworks: config.fireworks, palette: config.colors }, {
      matched: best.matched,
      tick: true,
      spawn: type !== 'normal' ? { row, col, color: best.matched!, type } : undefined,
    });
    board = blast.final;
    objectives = applyObjectives(objectives, blast.hits);
    targets = applyColors(targets, blast.removed);
    score += moveScore(best.positions.length, best.how) + obstaclePoints(blast.hits, blast.shots.length);
    movesUsed++;
  }
  return { won: goalsMet(targets, objectives), movesUsed, score, shuffles };
}

/** Runs a level `trials` times: the share of wins, and reshuffles per attempt. */
export function winRate(config: LevelConfig, trials: number): { rate: number; shuffles: number } {
  let wins = 0;
  let shuffles = 0;
  for (let i = 0; i < trials; i++) {
    const r = playLevel(config);
    if (r.won) wins++;
    shuffles += r.shuffles;
  }
  return { rate: wins / trials, shuffles: shuffles / trials };
}
