import { Cell, LevelConfig, Objectives, ShapeName } from './types';
import {
  createBalloon, createBird, createCell, createCrate, createDuck, createFirework, createFixture, createHole,
  createIceCell, createStone, createWire, isFixed,
} from './logic';

export type LayoutConfig = Pick<LevelConfig,
  'rows' | 'cols' | 'colors' | 'shape' | 'crates' | 'iceCells' | 'stones' | 'balloons' | 'ducks' | 'fireworks'
  | 'racks' | 'fridges' | 'wires'> & { level?: number };

/** Is (r, c) cut out of the board? Every shape is mirror-symmetric. */
export function isCutOut(shape: ShapeName | undefined, r: number, c: number, rows: number, cols: number): boolean {
  const edge = Math.min(c, cols - 1 - c);          // distance from the nearer side
  const mid = Math.abs(c - (cols - 1) / 2);        // distance from the middle column
  switch (shape) {
    case 'hill': return edge + r < 3;              // stepped top
    case 'corners': return edge < 1 && (r < 2 || r >= rows - 2);
    case 'window': return Math.abs(r - Math.floor(rows / 2) + 1) < 1 && mid <= 1;
    case 'eyes': return r === Math.floor(rows / 3) && edge === 2;
    case 'valley': return mid < 1.5 && r < 2;      // notch in the top edge
    case 'hourglass': return edge < 1 && Math.abs(r - (rows - 1) / 2) < 1.6;
    case 'tower': return edge < 1 && r < Math.floor(rows / 2);
    default: return false;
  }
}

/** Small seeded generator: a level keeps its layout between attempts, only the colors are redealt. */
function seeded(seed: number): () => number {
  let s = (seed * 7919 + 13) >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createBoard(cfg: LayoutConfig): Cell[][] {
  const { rows, cols, colors } = cfg;
  const rand = seeded(cfg.level ?? 1);
  const board = Array.from({ length: rows }, (_, r) => Array.from({ length: cols }, (_, c) =>
    isCutOut(cfg.shape, r, c, rows, cols) ? createHole(r, c) : createCell(r, c, colors)));

  // Wires first: they run the whole width of the board
  (cfg.wires ?? []).forEach((row, i) => {
    for (let c = 0; c < cols; c++) {
      if (board[row][c].type === 'hole') continue;
      // Two birds, one gap; every other bird on later wires wears a cap (two hits)
      board[row][c] = c % 3 === 2 ? createWire(row, c) : createBird(row, c, (cfg.level ?? 0) >= 70 && (c + i) % 3 === 0 ? 2 : 1);
    }
  });

  // 2x2 fixtures stand on the floor, spread evenly, racks and fridges alternating
  const kinds: ('rack' | 'fridge')[] = [];
  for (let i = 0; i < Math.max(cfg.racks ?? 0, cfg.fridges ?? 0); i++) {
    if (i < (cfg.racks ?? 0)) kinds.push('rack');
    if (i < (cfg.fridges ?? 0)) kinds.push('fridge');
  }
  const perRow = Math.floor(cols / 2);
  for (let start = 0, level = 0; start < kinds.length; start += perRow, level++) {
    const line = kinds.slice(start, start + perRow);
    const gap = (cols - line.length * 2) / (line.length + 1);
    line.forEach((kind, i) => {
      const col = Math.round(gap * (i + 1) + i * 2);
      const top = restingRow(board, col);
      if (top < 2) return;
      for (let part = 0; part < 4; part++) {
        const r = top + (part >> 1), c = col + (part & 1);
        board[r][c] = createFixture(r, c, kind, `${kind}-${level}-${i}`, part, colors[(part + i + level) % colors.length]);
      }
    });
  }

  if (cfg.ducks) {
    const order = Array.from({ length: cols }, (_, c) => c).filter(c => board[0][c].type !== 'hole' || board[1][c].type !== 'hole');
    shuffle(order, rand);
    const row = Math.floor(rows / 3);
    order.filter(c => board[row][c].type === 'normal').slice(0, cfg.ducks).forEach(c => { board[row][c] = createDuck(row, c); });
  }

  // Loose obstacles come in mirrored pairs, so the board looks laid out rather than sprinkled
  // (and stay above the wires: what is under a wire runs dry and cannot be matched)
  const ceiling = Math.min(rows, ...(cfg.wires ?? []));
  const scatter = (count: number, from: number, to: number, make: (r: number, c: number) => Cell) => {
    const spots: [number, number][] = [];
    for (let r = Math.min(from, ceiling - 3); r < Math.min(to, ceiling); r++)
      for (let c = 0; c < Math.ceil(cols / 2); c++) spots.push([r, c]);
    shuffle(spots, rand);
    let left = count;
    for (const [r, c] of spots) {
      for (const cc of c === cols - 1 - c ? [c] : [c, cols - 1 - c]) {
        if (left <= 0) return;
        if (board[r][cc].type !== 'normal') continue;
        board[r][cc] = make(r, cc);
        left--;
      }
    }
  };
  scatter(cfg.crates ?? 0, Math.floor(rows / 2), rows, createCrate);
  scatter(cfg.iceCells ?? 0, 1, Math.ceil(rows * 2 / 3), (r, c) => createIceCell(r, c, colors));
  scatter(cfg.stones ?? 0, Math.floor(rows / 3), rows - 1, createStone);
  scatter(cfg.balloons ?? 0, Math.floor(rows / 4), rows - 1, createBalloon);
  scatter(cfg.fireworks ?? 0, 0, rows, createFirework);
  return board;
}

/** Top row for a 2x2 fixture resting on the floor (or on another fixture) in columns col, col + 1; -1 if uneven. */
function restingRow(board: Cell[][], col: number): number {
  const floor = (c: number) => {
    let r = board.length - 1;
    while (r >= 0 && (board[r][c]?.type === 'hole' || isFixed(board[r][c].type))) r--;
    return r;
  };
  const a = floor(col), b = floor(col + 1);
  return a === b ? a - 1 : -1;
}

function shuffle<T>(list: T[], rand: () => number): void {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
}

/** Everything on the board a goal can ask for, counted (goals always cover all of a kind). */
export function countObjectives(board: Cell[][]): Required<Objectives> {
  const n = { crate: 0, ice: 0, balloon: 0, duck: 0, stone: 0, bottle: 0, cone: 0, bird: 0 };
  board.forEach(row => row.forEach(cell => {
    if (cell.type === 'rack') n.bottle++;
    else if (cell.type === 'fridge') n.cone++;
    else if (cell.type in n) n[cell.type as keyof typeof n]++;
  }));
  return n;
}
