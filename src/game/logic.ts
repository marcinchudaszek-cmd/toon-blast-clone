import {
  Cell, CellColor, CellType, Fx, ObjectiveKind, Objectives, PowerUpType, RocketDir, Shot, Targets,
} from './types';

export const ALL_COLORS: CellColor[] = ['red', 'blue', 'green', 'yellow', 'purple', 'orange'];

type Pos = [number, number];
const SIDES: Pos[] = [[-1, 0], [1, 0], [0, -1], [0, 1]];

let idCounter = 0;
const genId = () => `c${++idCounter}`;
const pick = <T,>(list: T[]): T => list[Math.floor(Math.random() * list.length)];

// ─── Cells ──────────────────────────────────────────────────────────────────

const plain = (type: CellType, row: number, col: number): Cell => ({ id: genId(), color: null, type, row, col });

export const createCell = (row: number, col: number, palette: CellColor[] = ALL_COLORS): Cell =>
  ({ ...plain('normal', row, col), color: pick(palette) });
export const createHole = (row: number, col: number): Cell => plain('hole', row, col);
/** Crate: two hits. */
export const createCrate = (row: number, col: number): Cell => ({ ...plain('crate', row, col), hp: 2 });
/** Block frozen in ice: a match next to it thaws it, a power-up shatters it. */
export const createIceCell = (row: number, col: number, palette: CellColor[] = ALL_COLORS): Cell =>
  ({ ...plain('ice', row, col), color: pick(palette) });
/** Stone: ignores matches, only a power-up landing on it breaks it. */
export const createStone = (row: number, col: number): Cell => plain('stone', row, col);
export const createBalloon = (row: number, col: number): Cell => plain('balloon', row, col);
export const createFirework = (row: number, col: number): Cell => plain('firework', row, col);
/** Duck: blasts pass it by; it is rescued at the foot of its column. */
export const createDuck = (row: number, col: number): Cell => plain('duck', row, col);
export const createWire = (row: number, col: number): Cell => plain('wire', row, col);
/** Bird on a wire; with hp 2 the first hit only knocks its cap off. */
export const createBird = (row: number, col: number, hp = 1): Cell => ({ ...plain('bird', row, col), hp });

export const FRIDGE_HP = 3;
/** One quadrant of a 2x2 fixture. */
export function createFixture(row: number, col: number, kind: 'rack' | 'fridge', obj: string, part: number, want: CellColor): Cell {
  return { ...plain(kind, row, col), obj, part, ...(kind === 'rack' ? { want } : { hp: FRIDGE_HP }) };
}

export function createPowerUpCell(row: number, col: number, color: CellColor, type: CellType, dir?: RocketDir): Cell {
  return {
    ...plain(type, row, col), color, new: true,
    ...(type === 'rocket' ? { dir: dir ?? (Math.random() < 0.5 ? 'h' : 'v') } : {}),
  };
}

export const isPowerUp = (t: CellType): t is PowerUpType => t === 'rocket' || t === 'bomb' || t === 'disco';
/** Fixtures hold their place: nothing above them falls through. */
export const isFixed = (t: CellType): boolean => t === 'rack' || t === 'fridge' || t === 'wire' || t === 'bird';

const clone = (board: Cell[][]): Cell[][] => board.map(row => row.map(cell => ({ ...cell })));
const popped = (cell: Cell): Cell => ({ ...cell, type: 'empty', color: null, exploding: true });

// ─── Groups and power-ups ───────────────────────────────────────────────────

/** Connected blocks of one color around (row, col); empty when the cell is not a plain block. */
export function findGroup(board: Cell[][], startRow: number, startCol: number): Pos[] {
  const start = board[startRow]?.[startCol];
  if (!start?.color || start.type !== 'normal') return [];
  const seen = new Set<number>([startRow * 64 + startCol]);
  const group: Pos[] = [[startRow, startCol]];
  for (let i = 0; i < group.length; i++) {
    for (const [dr, dc] of SIDES) {
      const r = group[i][0] + dr, c = group[i][1] + dc;
      const cell = board[r]?.[c];
      if (!cell || cell.color !== start.color || cell.type !== 'normal' || seen.has(r * 64 + c)) continue;
      seen.add(r * 64 + c);
      group.push([r, c]);
    }
  }
  return group;
}

/** Group sizes that earn a rocket, a bomb and a disco ball. */
export const POWER_UP_SIZES = { rocket: 5, bomb: 7, disco: 9 };

export function getPowerUpForGroup(size: number): CellType {
  if (size >= POWER_UP_SIZES.disco) return 'disco';
  if (size >= POWER_UP_SIZES.bomb) return 'bomb';
  if (size >= POWER_UP_SIZES.rocket) return 'rocket';
  return 'normal';
}

/**
 * Lets every column settle. Blocks fall past cut-out cells, stop on fixtures,
 * and new ones come in from the top only, so what is under a fixture runs dry
 * until the fixture is gone.
 */
export function applyGravity(board: Cell[][], palette: CellColor[] = ALL_COLORS): Cell[][] {
  const out = board.map(row => [...row]);
  for (let c = 0; c < board[0].length; c++) {
    let slots: number[] = [];
    const settle = (open: boolean) => {
      const stack = slots.map(r => board[r][c]).filter(cell => cell.type !== 'empty');
      const missing = slots.length - stack.length;
      slots.forEach((r, i) => {
        if (i < stack.length) {
          const fall = r - stack[i].row;
          out[r][c] = { ...stack[i], row: r, col: c, fallDistance: fall > 0 ? fall : undefined };
        } else if (open) {
          out[r][c] = { ...createCell(r, c, palette), new: true, fallDistance: missing };
        } else {
          out[r][c] = plain('empty', r, c);
        }
      });
      slots = [];
    };
    for (let r = board.length - 1; r >= 0; r--) {
      const { type } = board[r][c];
      if (type === 'hole') continue;
      // Blocks drop past a wire, behind the birds; fridges and racks hold up what is above
      if (type === 'wire' || type === 'bird') {
        out[r][c] = { ...board[r][c], exploding: false, fallDistance: undefined, slid: false };
      } else if (isFixed(type)) {
        settle(false);
        out[r][c] = { ...board[r][c], exploding: false, fallDistance: undefined, slid: false };
      } else slots.push(r);
    }
    settle(true);
  }
  return out;
}

const inPlay = (board: Cell[][], r: number, c: number): boolean => !!board[r]?.[c] && board[r][c].type !== 'hole';

export function getRow(board: Cell[][], row: number): Pos[] {
  return (board[row] ?? []).map((_, c) => [row, c] as Pos).filter(([r, c]) => inPlay(board, r, c));
}

export function getCol(board: Cell[][], col: number): Pos[] {
  return board.map((_, r) => [r, col] as Pos).filter(([r, c]) => inPlay(board, r, c));
}

export function getArea(board: Cell[][], row: number, col: number, radius = 1): Pos[] {
  const out: Pos[] = [];
  for (let r = row - radius; r <= row + radius; r++)
    for (let c = col - radius; c <= col + radius; c++)
      if (inPlay(board, r, c)) out.push([r, c]);
  return out;
}

function uniquePositions(positions: Pos[]): Pos[] {
  const seen = new Set<number>();
  return positions.filter(([r, c]) => {
    const key = r * 64 + c;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

const BOMB_RADIUS = 2;

/** Clears the rocket's own line. */
export function applyRocket(board: Cell[][], row: number, col: number, dir: RocketDir = board[row][col].dir ?? 'h'): Pos[] {
  return dir === 'h' ? getRow(board, row) : getCol(board, col);
}

function mostCommonColor(board: Cell[][]): CellColor | undefined {
  const count: Record<string, number> = {};
  board.forEach(row => row.forEach(cell => {
    if (cell.color && cell.type === 'normal') count[cell.color] = (count[cell.color] || 0) + 1;
  }));
  return Object.entries(count).sort((a, b) => b[1] - a[1])[0]?.[0] as CellColor | undefined;
}

/**
 * Blocks a disco ball of `color` goes after: plain and frozen ones. A ball whose
 * color has left the board falls back to the most common color.
 */
function discoTargets(board: Cell[][], color: CellColor | null): Pos[] {
  const wanted = (want: CellColor) => {
    const out: Pos[] = [];
    board.forEach((row, r) => row.forEach((cell, c) => {
      if (cell.color === want && (cell.type === 'normal' || cell.type === 'ice')) out.push([r, c]);
    }));
    return out;
  };
  const own = color ? wanted(color) : [];
  if (own.length) return own;
  const common = mostCommonColor(board);
  return common ? wanted(common) : [];
}

interface Blast { positions: Pos[]; fx: Fx[] }

function singleBlast(board: Cell[][], row: number, col: number): Blast {
  const cell = board[row][col];
  if (cell.type === 'rocket') {
    const dir = cell.dir ?? 'h';
    return { positions: applyRocket(board, row, col, dir), fx: [{ kind: dir, row, col }] };
  }
  if (cell.type === 'bomb') {
    return { positions: getArea(board, row, col, BOMB_RADIUS), fx: [{ kind: 'boom', row, col, size: BOMB_RADIUS * 2 + 1 }] };
  }
  return { positions: [[row, col], ...discoTargets(board, cell.color)], fx: [{ kind: 'disco', row, col }] };
}

/**
 * Two kinds of power-up touching, set off together at the tapped cell:
 *   rocket + rocket  a cross
 *   rocket + bomb    three rows and three columns
 *   bomb + bomb      a 7x7 blast
 *   disco + rocket   every block of the ball's color becomes a rocket and flies
 *   disco + bomb     every block of the ball's color blows up its surroundings
 *   disco + disco    the whole board
 */
function comboBlast(board: Cell[][], row: number, col: number, a: PowerUpType, b: PowerUpType, ball: CellColor | null): Blast {
  const kinds = [a, b];
  if (a === 'disco' && b === 'disco') {
    return { positions: board.flatMap((_, r) => getRow(board, r)), fx: [{ kind: 'boom', row, col, size: 15 }, { kind: 'disco', row, col }] };
  }
  if (kinds.includes('disco')) {
    const out: Blast = { positions: [], fx: [{ kind: 'disco', row, col }] };
    discoTargets(board, ball).forEach(([r, c]) => {
      out.positions.push([r, c]);
      if (kinds.includes('rocket')) {
        const dir: RocketDir = Math.random() < 0.5 ? 'h' : 'v';
        out.positions.push(...applyRocket(board, r, c, dir));
        out.fx.push({ kind: dir, row: r, col: c });
      } else {
        out.positions.push(...getArea(board, r, c, 1));
        out.fx.push({ kind: 'boom', row: r, col: c, size: 3 });
      }
    });
    return out;
  }
  if (a === 'bomb' && b === 'bomb') return { positions: getArea(board, row, col, 3), fx: [{ kind: 'boom', row, col, size: 7 }] };
  const reach = kinds.includes('bomb') ? [-1, 0, 1] : [0];
  return {
    positions: reach.flatMap(d => [...getRow(board, row + d), ...getCol(board, col + d)]),
    fx: reach.flatMap((d): Fx[] => [{ kind: 'h', row: row + d, col }, { kind: 'v', row, col: col + d }]),
  };
}

/**
 * Chain reaction: power-ups caught in a blast go off too, and can set off more.
 * `origins` are the ones already fired, whose effect is in `positions`.
 */
export function chainBlasts(board: Cell[][], positions: Pos[], origins: Pos[]): { positions: Pos[]; triggered: number; fx: Fx[] } {
  const key = ([r, c]: Pos) => r * 64 + c;
  const fired = new Set(origins.map(key));
  const out = uniquePositions(positions);
  const seen = new Set(out.map(key));
  const fx: Fx[] = [];
  let triggered = 0;
  // `out` grows while we walk it, which is what carries the chain on
  for (let i = 0; i < out.length; i++) {
    const [r, c] = out[i];
    if (!isPowerUp(board[r][c].type) || fired.has(key(out[i]))) continue;
    fired.add(key(out[i]));
    triggered++;
    const blast = singleBlast(board, r, c);
    fx.push(...blast.fx);
    for (const p of blast.positions) if (!seen.has(key(p))) { seen.add(key(p)); out.push(p); }
  }
  return { positions: out, triggered, fx };
}

/** All power-ups touching the one at (row, col), itself included. */
export function powerUpCluster(board: Cell[][], row: number, col: number): Pos[] {
  if (!isPowerUp(board[row][col].type)) return [];
  const out: Pos[] = [[row, col]];
  const seen = new Set([row * 64 + col]);
  for (let i = 0; i < out.length; i++) {
    for (const [dr, dc] of SIDES) {
      const r = out[i][0] + dr, c = out[i][1] + dc;
      if (!board[r]?.[c] || !isPowerUp(board[r][c].type) || seen.has(r * 64 + c)) continue;
      seen.add(r * 64 + c);
      out.push([r, c]);
    }
  }
  return out;
}

/**
 * Everything that happens when the player taps the power-up at (row, col).
 * Touching power-ups are all spent at once; the two strongest decide the effect.
 */
export function firePowerUp(board: Cell[][], row: number, col: number): {
  positions: Pos[]; combo: boolean; activated: number; fx: Fx[];
} {
  const cluster = powerUpCluster(board, row, col);
  const rank: PowerUpType[] = ['disco', 'bomb', 'rocket'];
  const types = cluster.map(([r, c]) => board[r][c].type as PowerUpType).sort((a, b) => rank.indexOf(a) - rank.indexOf(b));
  const combo = cluster.length > 1;
  let base: Blast;
  if (combo) {
    // The tapped cell comes first in the cluster, so a tapped ball keeps its own color
    const ball = cluster.find(([r, c]) => board[r][c].type === 'disco');
    base = comboBlast(board, row, col, types[0], types[1], ball ? board[ball[0]][ball[1]].color : null);
  } else {
    base = singleBlast(board, row, col);
  }
  const chain = chainBlasts(board, [...cluster, ...base.positions], cluster);
  return { positions: chain.positions, combo, activated: cluster.length + chain.triggered, fx: [...base.fx, ...chain.fx] };
}

/** Cells a one-tap booster covers. */
export function boosterPositions(board: Cell[][], booster: 'hammer' | 'glove' | 'anvil', row: number, col: number): Pos[] {
  return booster === 'glove' ? getRow(board, row) : booster === 'anvil' ? getCol(board, col) : [[row, col]];
}

// ─── Obstacles ──────────────────────────────────────────────────────────────

/** Obstacles finished by a move, counted the way goals count them. */
export type BlastHits = Record<ObjectiveKind, number>;
export const noHits = (): BlastHits => ({ crate: 0, ice: 0, balloon: 0, duck: 0, stone: 0, bottle: 0, cone: 0, bird: 0 });

/** One obstacle hit by a move. `done`: it counts towards a goal; otherwise it only lost some strength. */
export interface Strike { r: number; c: number; kind: ObjectiveKind | 'fridge' | 'firework'; done: boolean; direct: boolean }

/** The four cells of the 2x2 fixture that (r, c) belongs to. */
function fixtureCells(board: Cell[][], r: number, c: number): Pos[] {
  const part = board[r][c].part ?? 0;
  const top = r - (part >> 1), left = c - (part & 1);
  return [[top, left], [top, left + 1], [top + 1, left], [top + 1, left + 1]];
}

/**
 * Which obstacles a move hits, without touching the board (the bot asks this for
 * every candidate move). Power-ups hit what they fly over; a match hits what it
 * touches, and `matched` is its color, which bottles care about.
 */
export function findStrikes(board: Cell[][], positions: Pos[], matched: CellColor | null): Strike[] {
  const out: Strike[] = [];
  const seen = new Set<number>();
  const fixtures = new Set<string>();
  const add = (r: number, c: number, kind: Strike['kind'], done: boolean, direct: boolean) => {
    if (seen.has(r * 64 + c)) return;
    seen.add(r * 64 + c);
    out.push({ r, c, kind, done, direct });
  };
  const hit = (r: number, c: number, direct: boolean) => {
    const cell = board[r]?.[c];
    if (!cell) return;
    switch (cell.type) {
      case 'crate': case 'bird': add(r, c, cell.type, (cell.hp ?? 1) <= 1, direct); break;
      case 'ice': case 'balloon': case 'cone': add(r, c, cell.type, true, direct); break;
      case 'firework': add(r, c, 'firework', false, direct); break;
      case 'stone': if (direct) add(r, c, 'stone', true, true); break;
      case 'fridge':
        if (fixtures.has(cell.obj!)) break;
        fixtures.add(cell.obj!);
        add(r, c, 'fridge', (cell.hp ?? 1) <= 1, direct);
        break;
      case 'rack':
        if (direct) { if (cell.want) add(r, c, 'bottle', true, true); break; }
        fixtureCells(board, r, c).forEach(([fr, fc]) => {
          if (board[fr][fc].want === matched) add(fr, fc, 'bottle', true, false);
        });
        break;
    }
  };
  positions.forEach(([r, c]) => hit(r, c, true));
  if (matched) positions.forEach(([r, c]) => SIDES.forEach(([dr, dc]) => hit(r + dr, c + dc, false)));
  return out;
}

/** Carries the strikes out on `board` (mutating it) and counts what was finished. */
function applyStrikes(board: Cell[][], strikes: Strike[], hits: BlastHits): void {
  for (const { r, c, kind, done, direct } of strikes) {
    const cell = board[r][c];
    if (kind === 'fridge') {
      fixtureCells(board, r, c).forEach(([fr, fc]) => {
        const part = board[fr][fc];
        board[fr][fc] = done
          ? { ...plain('cone', fr, fc), new: true }
          : { ...part, hp: (part.hp ?? 1) - 1 };
      });
      continue;
    }
    if (done) hits[kind as ObjectiveKind]++;
    if (kind === 'bottle') {
      board[r][c] = { ...cell, want: undefined };
      const all = fixtureCells(board, r, c);
      if (all.every(([fr, fc]) => !board[fr][fc].want)) all.forEach(([fr, fc]) => { board[fr][fc] = popped(board[fr][fc]); });
    } else if (kind === 'ice' && !direct) {
      board[r][c] = { ...cell, type: 'normal' };
    } else if (kind === 'bird' && done) {
      board[r][c] = { ...plain('wire', r, c), exploding: true };
    } else if (done || kind === 'firework') {
      board[r][c] = popped(cell);
    } else {
      board[r][c] = { ...cell, hp: (cell.hp ?? 1) - 1 };
    }
  }
  dropEmptyWires(board);
}

/** Unbroken stretches of wire in each row. */
function wireRuns(board: Cell[][]): Pos[][] {
  const runs: Pos[][] = [];
  board.forEach((row, r) => {
    let run: Pos[] = [];
    row.forEach((cell, c) => {
      if (cell.type === 'wire' || cell.type === 'bird') run.push([r, c]);
      else if (run.length) { runs.push(run); run = []; }
    });
    if (run.length) runs.push(run);
  });
  return runs;
}

function dropEmptyWires(board: Cell[][]): void {
  wireRuns(board).forEach(run => {
    if (run.some(([r, c]) => board[r][c].type === 'bird')) return;
    run.forEach(([r, c]) => { board[r][c] = popped(board[r][c]); });
  });
}

/** Every bird rides one cell to the right, the last one comes back round. */
function advanceWires(board: Cell[][]): void {
  wireRuns(board).forEach(run => {
    const riders = run.map(([r, c]) => board[r][c]);
    run.forEach(([r, c], i) => {
      const rider = riders[(i + riders.length - 1) % riders.length];
      board[r][c] = { ...rider, row: r, col: c, exploding: false, slid: i > 0 && rider.type === 'bird' };
    });
  });
}

/** Counts cleared blocks by color. */
export function countByColor(board: Cell[][], positions: Pos[]): Targets {
  const counts: Targets = {};
  positions.forEach(([r, c]) => {
    const cell = board[r]?.[c];
    if (cell?.color && cell.type !== 'empty') counts[cell.color] = (counts[cell.color] ?? 0) + 1;
  });
  return counts;
}

export function hasValidMoves(board: Cell[][]): boolean {
  return board.some((row, r) => row.some((cell, c) => {
    if (isPowerUp(cell.type)) return true;
    if (cell.type !== 'normal') return false;
    const right = row[c + 1], below = board[r + 1]?.[c];
    return (right?.type === 'normal' && right.color === cell.color) || (below?.type === 'normal' && below.color === cell.color);
  }));
}

/**
 * Redeals the colors of the loose blocks until there is a move again. Obstacles
 * and power-ups stay exactly where they were.
 */
export function shuffleBoard(board: Cell[][], palette: CellColor[] = ALL_COLORS): Cell[][] {
  const pool: CellColor[] = [];
  board.forEach(row => row.forEach(cell => { if (cell.type === 'normal' && cell.color) pool.push(cell.color); }));
  if (!pool.length) return board;
  const deal = (next: () => CellColor) => board.map(row => row.map(cell => cell.type === 'normal'
    ? { ...cell, color: next(), new: true, exploding: false, fallDistance: undefined }
    : { ...cell, exploding: false, fallDistance: undefined }));

  for (let attempt = 0; attempt < 30; attempt++) {
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    let k = 0;
    const next = deal(() => pool[k++]);
    if (hasValidMoves(next)) return next;
  }
  // Too few loose blocks to ever pair up: deal one color rather than leave a dead board
  const color = pick(palette);
  return deal(() => color);
}

// ─── Ducks ──────────────────────────────────────────────────────────────────

/** Ducks are rescued in the last DUCK_WATER_ROWS cells of their column. */
export const DUCK_WATER_ROWS = 2;

/** First row of the water in every column (board.length when there is none). */
export function waterLine(board: Cell[][]): number[] {
  return board[0].map((_, c) => {
    const rows = getCol(board, c).map(([r]) => r);
    return rows[rows.length - DUCK_WATER_ROWS] ?? board.length;
  });
}

/** Rescues ducks that reached the water, lets the board settle and repeats. */
function collectDucks(board: Cell[][], palette: CellColor[]): { board: Cell[][]; collected: number } {
  const water = waterLine(board);
  let b = board;
  let collected = 0;
  for (;;) {
    let found = 0;
    const next = b.map((row, r) => row.map((cell, c) => {
      if (cell.type !== 'duck' || r < water[c]) return cell;
      found++;
      return plain('empty', r, c);
    }));
    if (!found) return { board: b, collected };
    collected += found;
    b = applyGravity(next, palette);
  }
}

// ─── Fireworks ──────────────────────────────────────────────────────────────

/** What fireworks aim at, how many the level keeps in play, and its block colors. */
export interface BlastGoals { targets: Targets; objectives: Objectives; fireworks?: number; palette?: CellColor[] }

/** Missiles each firework launches. */
export const FIREWORK_SHOTS = 3;
/** Chance that a block dropping in is a firework, while the level is short of them. */
const FIREWORK_REFILL = 0.12;

const GOAL_OF: Partial<Record<CellType, ObjectiveKind>> = {
  crate: 'crate', ice: 'ice', balloon: 'balloon', stone: 'stone', cone: 'cone', fridge: 'cone', rack: 'bottle', bird: 'bird',
};

/**
 * Picks a target for every missile, most useful first: obstacles the level still
 * asks for, blocks holding a duck up, blocks of the goal color furthest behind,
 * then other obstacles. `need` is what is left once the blast itself has counted.
 */
function aimFireworks(board: Cell[][], lit: Pos[], need: BlastGoals): Shot[] {
  const pool: Pos[] = [];
  board.forEach((row, r) => row.forEach((cell, c) => {
    if (cell.type === 'normal' || (GOAL_OF[cell.type] && (cell.type !== 'rack' || cell.want))) pool.push([r, c]);
  }));
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const targets = { ...need.targets };
  const objectives = { ...need.objectives };
  const duckAbove = (r: number, c: number) => board.slice(0, r).some(row => row[c].type === 'duck');

  const shots: Shot[] = [];
  for (const from of lit) {
    for (let n = 0; n < FIREWORK_SHOTS && pool.length; n++) {
      let best = 0;
      let bestValue = -1;
      pool.forEach(([r, c], i) => {
        const cell = board[r][c];
        const goal = GOAL_OF[cell.type];
        const value =
          goal && (objectives[goal] ?? 0) > 0 ? 1e9
          : (objectives.duck ?? 0) > 0 && duckAbove(r, c) ? 1e8
          : cell.color && (targets[cell.color] ?? 0) > 0 ? 1000 + targets[cell.color]!
          : goal ? 1 : 0;
        if (value > bestValue) { best = i; bestValue = value; }
      });
      const [to] = pool.splice(best, 1);
      const cell = board[to[0]][to[1]];
      const goal = GOAL_OF[cell.type];
      if (goal && objectives[goal] && cell.type !== 'fridge') objectives[goal]!--;
      if (cell.color && targets[cell.color]) targets[cell.color]!--;
      shots.push({ from, to });
    }
  }
  return shots;
}

// ─── A whole move ───────────────────────────────────────────────────────────

export interface BlastOptions {
  /** Color of the match; leave out for power-ups and boosters, which only hit what they cover. */
  matched?: CellColor;
  /** Power-up earned by the match: it takes the tapped cell's place and falls with the board. */
  spawn?: { row: number; col: number; color: CellColor; type: CellType };
  /** A real move moves the birds along; boosters do not. */
  tick?: boolean;
}

/**
 * One move's worth of board resolution, shared by the game and the balancing
 * bot. `exploding` is the board to animate (missile targets still standing),
 * `final` the settled one; `removed` counts every color cleared.
 */
export function resolveBlast(clean: Cell[][], positions: Pos[], goals: BlastGoals, opts: BlastOptions = {}): {
  exploding: Cell[][]; final: Cell[][]; hits: BlastHits; removed: Targets; shots: Shot[];
} {
  const palette = goals.palette ?? ALL_COLORS;
  const hits = noHits();
  let b = clone(clean);
  const strikes = findStrikes(clean, positions, opts.matched ?? null);
  const removed = countByColor(clean, positions);
  positions.forEach(([r, c]) => {
    const { type } = b[r][c];
    if (type === 'normal' || isPowerUp(type)) b[r][c] = { ...b[r][c], type: 'empty', exploding: true };
  });
  applyStrikes(b, strikes, hits);
  if (opts.spawn) {
    const s = opts.spawn;
    b[s.row][s.col] = createPowerUpCell(s.row, s.col, s.color, s.type);
  }
  const exploding = b;

  let shots: Shot[] = [];
  const lit = strikes.filter(s => s.kind === 'firework').map(s => [s.r, s.c] as Pos);
  if (lit.length) {
    shots = aimFireworks(b, lit, {
      targets: applyColors(goals.targets, removed), objectives: applyObjectives(goals.objectives, hits),
    });
    b = clone(b);
    for (const { to } of shots) {
      const cell = b[to[0]][to[1]];
      if (cell.color) removed[cell.color] = (removed[cell.color] ?? 0) + 1;
      if (cell.type === 'normal') b[to[0]][to[1]] = popped(cell);
      else applyStrikes(b, findStrikes(b, [to], null), hits);
    }
  }

  const settled = collectDucks(applyGravity(b, palette), palette);
  hits.duck = settled.collected;
  const final = settled.board;
  if (opts.tick) advanceWires(final);
  let missing = (goals.fireworks ?? 0) - final.reduce((n, row) => n + row.filter(c => c.type === 'firework').length, 0);
  if (missing > 0) {
    final.forEach((row, r) => row.forEach((cell, c) => {
      if (missing <= 0 || !cell.new || cell.type !== 'normal' || Math.random() >= FIREWORK_REFILL) return;
      final[r][c] = { ...createFirework(r, c), new: true, fallDistance: cell.fallDistance };
      missing--;
    }));
  }
  return { exploding, final, hits, removed, shots };
}

/** Counts this move's hits off the remaining obstacle goals. */
export function applyObjectives(objectives: Objectives, hits: BlastHits): Objectives {
  const out: Objectives = { ...objectives };
  (Object.keys(out) as ObjectiveKind[]).forEach(k => { out[k] = Math.max(0, (out[k] ?? 0) - hits[k]); });
  return out;
}

/** Subtracts a move's cleared blocks from the color goals. */
export function applyColors(targets: Targets, removed: Targets): Targets {
  const out: Targets = { ...targets };
  (Object.keys(out) as CellColor[]).forEach(k => { out[k] = Math.max(0, (out[k] ?? 0) - (removed[k] ?? 0)); });
  return out;
}

export function goalsMet(targets: Targets, objectives: Objectives): boolean {
  return [...Object.values(targets), ...Object.values(objectives)].every(v => (v ?? 0) <= 0);
}

// ─── Score ──────────────────────────────────────────────────────────────────

/** Points for the cells a move clears, before obstacles. */
export function moveScore(cells: number, how: 'match' | PowerUpType | 'combo'): number {
  return how === 'match' ? cells * (cells >= POWER_UP_SIZES.rocket ? 40 : 20)
    : cells * { rocket: 50, bomb: 60, disco: 80, combo: 120 }[how];
}

export function obstaclePoints(h: BlastHits, shots = 0): number {
  return h.crate * 100 + h.ice * 50 + h.balloon * 60 + h.duck * 250 + h.stone * 120 + h.bottle * 80 + h.cone * 80 + h.bird * 80 + shots * 40;
}

/** Points for a leftover move, on top of what its rocket clears. */
export const FINALE_POINTS_PER_MOVE = 100;

/** A win is always worth one star; the others come from the score. */
export function calculateStars(score: number, thresholds: readonly number[]): number {
  return Math.max(1, thresholds.filter(t => score >= t).length);
}

// ─── Hint, start power-ups ──────────────────────────────────────────────────

/** What to suggest after the player has been idle: the largest group, or a power-up when there is none. */
export function findHintGroup(board: Cell[][]): Pos[] {
  const seen = new Set<string>();
  let best: Pos[] = [];
  let powerUp: Pos[] = [];
  board.forEach((row, r) => row.forEach((cell, c) => {
    if (isPowerUp(cell.type)) powerUp = [[r, c]];
    if (seen.has(`${r},${c}`)) return;
    const group = findGroup(board, r, c);
    group.forEach(p => seen.add(`${p[0]},${p[1]}`));
    if (group.length >= 2 && group.length > best.length) best = group;
  }));
  return best.length ? best : powerUp;
}

/** Turns random plain blocks, preferably in the lower half, into the given power-ups. */
export function placeStartPowerUps(board: Cell[][], types: CellType[]): Cell[][] {
  const out = clone(board);
  const cells: Pos[] = [];
  out.forEach((row, r) => row.forEach((cell, c) => { if (cell.type === 'normal') cells.push([r, c]); }));
  const lower = cells.filter(([r]) => r >= out.length / 2);
  const pool = lower.length >= types.length * 3 ? lower : cells;
  for (const type of types) {
    if (!pool.length) break;
    const [[r, c]] = pool.splice(Math.floor(Math.random() * pool.length), 1);
    out[r][c] = createPowerUpCell(r, c, out[r][c].color as CellColor, type);
  }
  return out;
}
