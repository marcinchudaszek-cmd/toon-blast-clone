import { Cell, CellColor, CellType, Objectives, ObjectiveKind, Shot } from './types';

const COLORS: CellColor[] = ['red', 'blue', 'green', 'yellow', 'purple', 'orange'];

let idCounter = 0;
const genId = () => `cell-${++idCounter}-${Math.random().toString(36).slice(2, 6)}`;

export function createCell(row: number, col: number, color?: CellColor): Cell {
  return {
    id: genId(),
    color: color ?? COLORS[Math.floor(Math.random() * COLORS.length)],
    type: 'normal',
    row,
    col,
  };
}

export function createCrate(row: number, col: number): Cell {
  return {
    id: genId(),
    color: null,
    type: 'crate',
    row,
    col,
    hp: 2,
  };
}

export function createIceCell(row: number, col: number): Cell {
  return {
    id: genId(),
    color: COLORS[Math.floor(Math.random() * COLORS.length)],
    type: 'ice',
    row,
    col,
    hp: 1,
  };
}

/**
 * Stone block. Unlike a crate (chips away when you clear next to it) or ice
 * (thaws from a neighbouring blast), a stone ignores adjacency entirely — the
 * only thing that removes it is a power-up blast landing on the stone itself.
 * It has no color, so it never counts toward a level goal; it is pure blocker,
 * and the reason to build rockets and bombs instead of grinding small matches.
 */
export function createStone(row: number, col: number): Cell {
  return {
    id: genId(),
    color: null,
    type: 'stone',
    row,
    col,
  };
}

/** Balloon: colorless, falls with the board, pops when anything next to it (or on it) is cleared. */
export function createBalloon(row: number, col: number): Cell {
  return { id: genId(), color: null, type: 'balloon', row, col };
}

/** Firework: colorless, falls with the board; a blast next to it (or on it) launches its missiles. */
export function createFirework(row: number, col: number): Cell {
  return { id: genId(), color: null, type: 'firework', row, col };
}

/**
 * Duck: colorless and indestructible — blasts pass it by. It falls as the board
 * clears beneath it and is rescued when it reaches the bottom row.
 */
export function createDuck(row: number, col: number): Cell {
  return { id: genId(), color: null, type: 'duck', row, col };
}

export function createBoard(
  rows: number, cols: number, crateCount = 0, iceCount = 0, stoneCount = 0, balloonCount = 0, duckCount = 0, fireworkCount = 0,
): Cell[][] {
  const board = Array.from({ length: rows }, (_, r) =>
    Array.from({ length: cols }, (_, c) => createCell(r, c))
  );

  if (crateCount > 0) {
    // Place crates in random positions in the bottom two-thirds of the board
    const candidates: [number, number][] = [];
    for (let r = Math.floor(rows / 3); r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        candidates.push([r, c]);
      }
    }
    // Fisher-Yates shuffle then take first crateCount
    for (let i = candidates.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
    }
    candidates.slice(0, crateCount).forEach(([r, c]) => {
      board[r][c] = createCrate(r, c);
    });
  }

  if (iceCount > 0) {
    // Place ice in random normal cells in the upper two-thirds of the board
    const iceCandidates: [number, number][] = [];
    for (let r = 0; r < Math.ceil(rows * 2 / 3); r++) {
      for (let c = 0; c < cols; c++) {
        if (board[r][c].type === 'normal') iceCandidates.push([r, c]);
      }
    }
    for (let i = iceCandidates.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [iceCandidates[i], iceCandidates[j]] = [iceCandidates[j], iceCandidates[i]];
    }
    iceCandidates.slice(0, iceCount).forEach(([r, c]) => {
      board[r][c] = createIceCell(r, c);
    });
  }

  if (stoneCount > 0) {
    // Stones sit in the middle band: high enough to break up the board, low
    // enough that they cannot wall off the top where new cells drop in.
    const stoneCandidates: [number, number][] = [];
    for (let r = Math.floor(rows / 4); r < rows - 1; r++) {
      for (let c = 0; c < cols; c++) {
        if (board[r][c].type === 'normal') stoneCandidates.push([r, c]);
      }
    }
    for (let i = stoneCandidates.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [stoneCandidates[i], stoneCandidates[j]] = [stoneCandidates[j], stoneCandidates[i]];
    }
    stoneCandidates.slice(0, stoneCount).forEach(([r, c]) => {
      board[r][c] = createStone(r, c);
    });
  }

  if (balloonCount > 0) {
    // Balloons float in the middle band, among plain cells
    const cand: [number, number][] = [];
    for (let r = Math.floor(rows / 4); r < rows - 1; r++)
      for (let c = 0; c < cols; c++)
        if (board[r][c].type === 'normal') cand.push([r, c]);
    for (let i = cand.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [cand[i], cand[j]] = [cand[j], cand[i]];
    }
    cand.slice(0, balloonCount).forEach(([r, c]) => { board[r][c] = createBalloon(r, c); });
  }

  if (duckCount > 0) {
    // Ducks start a third of the way down, each in its own column (from the very
    // top the trip to the bottom row took most of the move budget)
    const order = Array.from({ length: cols }, (_, c) => c);
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    const startRow = Math.floor(rows / 3);
    order.slice(0, Math.min(duckCount, cols)).forEach(c => { board[startRow][c] = createDuck(startRow, c); });
  }

  if (fireworkCount > 0) {
    const cand: [number, number][] = [];
    board.forEach((row, r) => row.forEach((cell, c) => { if (cell.type === 'normal') cand.push([r, c]); }));
    for (let i = cand.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [cand[i], cand[j]] = [cand[j], cand[i]];
    }
    cand.slice(0, fireworkCount).forEach(([r, c]) => { board[r][c] = createFirework(r, c); });
  }

  return board;
}

// BFS flood fill to find connected cells of same color
export function findGroup(board: Cell[][], startRow: number, startCol: number): [number, number][] {
  const cell = board[startRow][startCol];
  if (!cell || !cell.color || cell.type !== 'normal') return [];

  const color = cell.color;
  const rows = board.length;
  const cols = board[0].length;
  const visited = new Set<string>();
  const group: [number, number][] = [];
  const queue: [number, number][] = [[startRow, startCol]];

  while (queue.length > 0) {
    const [r, c] = queue.shift()!;
    const key = `${r},${c}`;
    if (visited.has(key)) continue;
    visited.add(key);

    const curr = board[r]?.[c];
    if (!curr || curr.color !== color || curr.type !== 'normal') continue;

    group.push([r, c]);

    for (const [dr, dc] of [[-1,0],[1,0],[0,-1],[0,1]]) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) {
        queue.push([nr, nc]);
      }
    }
  }

  return group;
}

// Determine what power-up to create based on group size
export function getPowerUpForGroup(size: number): CellType {
  if (size >= 7) return 'disco';
  if (size >= 5) return 'bomb';
  if (size >= 4) return 'rocket';
  return 'normal';
}

// Apply gravity - cells fall down to fill empty spots
export function applyGravity(board: Cell[][]): Cell[][] {
  const rows = board.length;
  const cols = board[0].length;
  const newBoard = board.map(row => [...row]);

  for (let c = 0; c < cols; c++) {
    // Collect non-empty cells in column (bottom to top)
    const stack: Cell[] = [];
    for (let r = rows - 1; r >= 0; r--) {
      const cell = newBoard[r][c];
      if (cell.type !== 'empty' && !(cell.type === 'crate' && (cell.hp ?? 0) <= 0)) {
        stack.push({ ...cell });
      }
    }

    // Fill from bottom, tracking how far each cell fell
    for (let r = rows - 1; r >= 0; r--) {
      if (stack.length > 0) {
        const cell = stack.shift()!;
        const fallDist = r - cell.row;
        newBoard[r][c] = {
          ...cell,
          row: r,
          col: c,
          fallDistance: fallDist > 0 ? fallDist : undefined,
        };
      } else {
        // New cell dropping in from above the board
        newBoard[r][c] = { ...createCell(r, c), new: true, fallDistance: r + 1 };
      }
    }
  }

  return newBoard;
}

// Get all cells in a row
export function getRow(board: Cell[][], row: number): [number, number][] {
  return board[row].map((_, c) => [row, c] as [number, number]);
}

// Get all cells in a column
export function getCol(board: Cell[][], col: number): [number, number][] {
  return board.map((_, r) => [r, col] as [number, number]);
}

// Get cells in 3x3 area around a point
export function getArea(board: Cell[][], row: number, col: number, radius = 1): [number, number][] {
  const result: [number, number][] = [];
  const rows = board.length;
  const cols = board[0].length;
  for (let r = row - radius; r <= row + radius; r++) {
    for (let c = col - radius; c <= col + radius; c++) {
      if (r >= 0 && r < rows && c >= 0 && c < cols) {
        result.push([r, c]);
      }
    }
  }
  return result;
}

// Get all cells of a specific color
export function getCellsByColor(board: Cell[][], color: CellColor): [number, number][] {
  const result: [number, number][] = [];
  board.forEach((row, r) => {
    row.forEach((cell, c) => {
      if (cell.color === color) result.push([r, c]);
    });
  });
  return result;
}

// Apply rocket power-up effect
export function applyRocket(board: Cell[][], row: number, col: number): [number, number][] {
  const rowCells = getRow(board, row);
  const colCells = getCol(board, col);
  return [...rowCells, ...colCells];
}

// Apply bomb power-up effect
export function applyBomb(board: Cell[][], row: number, col: number): [number, number][] {
  return getArea(board, row, col, 2);
}

function uniquePositions(positions: [number, number][]): [number, number][] {
  const seen = new Set<string>();
  const result: [number, number][] = [];
  for (const [r, c] of positions) {
    const key = `${r},${c}`;
    if (!seen.has(key)) {
      seen.add(key);
      result.push([r, c]);
    }
  }
  return result;
}

// Combine two adjacent power-ups into one giant "mega" effect — the classic
// blast-game payoff for setting up two specials next to each other.
//   rocket + rocket -> clears both rows AND both columns (huge cross)
//   rocket + bomb   -> "laser net": 3 rows + 3 columns wiped around both cells
//   bomb + bomb     -> double-radius explosion spanning both centers
//   disco + rocket  -> every cell of the ball's color becomes a rocket and fires
//   disco + bomb    -> every cell of the ball's color becomes a bomb and detonates
//   disco + disco   -> clears the entire board
export function applyCombo(
  board: Cell[][],
  r1: number, c1: number, type1: CellType,
  r2: number, c2: number, type2: CellType
): [number, number][] {
  const base: [number, number][] = [[r1, c1], [r2, c2]];
  const posOf = (t: CellType): [number, number] => (type1 === t ? [r1, c1] : [r2, c2]);

  if (type1 === 'disco' && type2 === 'disco') {
    const all: [number, number][] = [];
    board.forEach((row, r) => row.forEach((_, c) => all.push([r, c])));
    return all;
  }

  if (type1 === 'disco' || type2 === 'disco') {
    const otherType = type1 === 'disco' ? type2 : type1;
    const [dr, dc] = posOf('disco');
    const targets = discoTargets(board, board[dr][dc].color);
    const positions: [number, number][] = [...base, ...targets];
    targets.forEach(([r, c]) => {
      if (otherType === 'rocket') positions.push(...getRow(board, r), ...getCol(board, c));
      else positions.push(...getArea(board, r, c, 2));
    });
    return uniquePositions(positions);
  }

  if (type1 === 'rocket' && type2 === 'rocket') {
    return uniquePositions([
      ...base,
      ...getRow(board, r1), ...getRow(board, r2),
      ...getCol(board, c1), ...getCol(board, c2),
    ]);
  }

  if ((type1 === 'rocket' && type2 === 'bomb') || (type1 === 'bomb' && type2 === 'rocket')) {
    const [rr, rc] = posOf('rocket');
    const [br, bc] = posOf('bomb');
    void rc;
    const rows = [rr - 1, rr, rr + 1].filter(r => r >= 0 && r < board.length);
    const cols = [bc - 1, bc, bc + 1].filter(c => c >= 0 && c < board[0].length);
    const positions: [number, number][] = [...base];
    rows.forEach(r => positions.push(...getRow(board, r)));
    cols.forEach(c => positions.push(...getCol(board, c)));
    positions.push(...getArea(board, br, bc, 1));
    return uniquePositions(positions);
  }

  // bomb + bomb
  return uniquePositions([
    ...base,
    ...getArea(board, r1, c1, 3),
    ...getArea(board, r2, c2, 3),
  ]);
}

/** The most common color among plain cells, or undefined on a board without any. */
function mostCommonColor(board: Cell[][]): CellColor | undefined {
  const colorCount: Record<string, number> = {};
  board.forEach(row => row.forEach(cell => {
    if (cell.color && cell.type === 'normal') colorCount[cell.color] = (colorCount[cell.color] || 0) + 1;
  }));
  return Object.entries(colorCount).sort((a, b) => b[1] - a[1])[0]?.[0] as CellColor | undefined;
}

/**
 * Blocks a disco ball of `color` goes after: plain and frozen ones only, so it
 * never spends other power-ups. A ball whose color has left the board falls back
 * to the most common color rather than fizzling.
 */
function discoTargets(board: Cell[][], color: CellColor | null): [number, number][] {
  const pick = (wanted: CellColor) =>
    getCellsByColor(board, wanted).filter(([r, c]) => board[r][c].type === 'normal' || board[r][c].type === 'ice');
  const own = color ? pick(color) : [];
  if (own.length) return own;
  const common = mostCommonColor(board);
  return common ? pick(common) : [];
}

/** Disco ball: clears every block of the ball's own color (and the ball itself). */
export function applyDisco(board: Cell[][], row: number, col: number): [number, number][] {
  return [[row, col], ...discoTargets(board, board[row][col].color)];
}

/** Color-bomb booster: clears the most common color on the board. */
export function applyColorBomb(board: Cell[][]): [number, number][] {
  return discoTargets(board, null);
}

export const isPowerUp = (t: CellType): t is 'rocket' | 'bomb' | 'disco' =>
  t === 'rocket' || t === 'bomb' || t === 'disco';

/**
 * Chain reaction: power-ups caught in a blast go off too, and can set off more.
 * `origins` are the ones already fired by the player, whose effect is in `positions`.
 */
export function chainBlasts(
  board: Cell[][], positions: [number, number][], origins: [number, number][],
): { positions: [number, number][]; triggered: number } {
  const fired = new Set(origins.map(([r, c]) => `${r},${c}`));
  const out = uniquePositions(positions);
  const seen = new Set(out.map(([r, c]) => `${r},${c}`));
  let triggered = 0;
  // `out` grows while we walk it, which is what carries the chain on
  for (let i = 0; i < out.length; i++) {
    const [r, c] = out[i];
    const type = board[r][c].type;
    if (!isPowerUp(type) || fired.has(`${r},${c}`)) continue;
    fired.add(`${r},${c}`);
    triggered++;
    const blast = type === 'rocket' ? applyRocket(board, r, c) : type === 'bomb' ? applyBomb(board, r, c) : applyDisco(board, r, c);
    for (const [br, bc] of blast) {
      const key = `${br},${bc}`;
      if (!seen.has(key)) { seen.add(key); out.push([br, bc]); }
    }
  }
  return { positions: out, triggered };
}

/** Everything that happens when the player taps the power-up at (row, col). */
export function firePowerUp(board: Cell[][], row: number, col: number): {
  positions: [number, number][]; combo: boolean; activated: number;
} {
  const type = board[row][col].type;
  // Several neighbours: pair up with the strongest, not whichever comes first
  const strength: Partial<Record<CellType, number>> = { rocket: 1, bomb: 2, disco: 3 };
  let partner: [number, number] | null = null;
  for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
    const n = board[row + dr]?.[col + dc];
    if (!n || !isPowerUp(n.type)) continue;
    if (!partner || strength[n.type]! > strength[board[partner[0]][partner[1]].type]!) partner = [row + dr, col + dc];
  }
  const base = partner
    ? applyCombo(board, row, col, type, partner[0], partner[1], board[partner[0]][partner[1]].type)
    : type === 'rocket' ? applyRocket(board, row, col)
    : type === 'bomb' ? applyBomb(board, row, col)
    : applyDisco(board, row, col);
  const chain = chainBlasts(board, base, partner ? [[row, col], partner] : [[row, col]]);
  return { positions: chain.positions, combo: !!partner, activated: (partner ? 2 : 1) + chain.triggered };
}

// Damage crates adjacent to cleared positions; returns updated board + list of destroyed crate positions
export function damageCrates(
  board: Cell[][],
  clearedPositions: [number, number][]
): { board: Cell[][]; destroyed: [number, number][] } {
  const newBoard = board.map(row => row.map(cell => ({ ...cell })));
  const clearedSet = new Set(clearedPositions.map(([r, c]) => `${r},${c}`));
  const destroyed: [number, number][] = [];
  const damaged = new Set<string>();

  for (const [r, c] of clearedPositions) {
    for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      const nr = r + dr;
      const nc = c + dc;
      const key = `${nr},${nc}`;
      if (
        nr < 0 || nr >= board.length || nc < 0 || nc >= board[0].length ||
        clearedSet.has(key) || damaged.has(key)
      ) continue;

      const neighbor = newBoard[nr][nc];
      if (neighbor.type !== 'crate') continue;

      damaged.add(key);
      const newHp = (neighbor.hp ?? 2) - 1;
      if (newHp <= 0) {
        newBoard[nr][nc] = { ...neighbor, type: 'empty', color: null, hp: 0, exploding: true };
        destroyed.push([nr, nc]);
      } else {
        newBoard[nr][nc] = { ...neighbor, hp: newHp };
      }
    }
  }

  return { board: newBoard, destroyed };
}

// Thaw ice cells adjacent to cleared positions; returns updated board + list of broken positions
export function damageIce(
  board: Cell[][],
  clearedPositions: [number, number][]
): { board: Cell[][]; broken: [number, number][] } {
  const newBoard = board.map(row => row.map(cell => ({ ...cell })));
  const clearedSet = new Set(clearedPositions.map(([r, c]) => `${r},${c}`));
  const broken: [number, number][] = [];
  const damaged = new Set<string>();

  for (const [r, c] of clearedPositions) {
    for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      const nr = r + dr;
      const nc = c + dc;
      const key = `${nr},${nc}`;
      if (
        nr < 0 || nr >= board.length || nc < 0 || nc >= board[0].length ||
        clearedSet.has(key) || damaged.has(key)
      ) continue;

      const neighbor = newBoard[nr][nc];
      if (neighbor.type !== 'ice') continue;

      damaged.add(key);
      // Ice has 1 hp — convert to normal cell (same color), ready to be matched
      newBoard[nr][nc] = { ...neighbor, type: 'normal', hp: undefined };
      broken.push([nr, nc]);
    }
  }

  return { board: newBoard, broken };
}

/**
 * Counts stones caught in a blast. Stones are cleared by `removeCells` like any
 * other targeted cell, so this exists purely to score and report them.
 *
 * Note that a disco ball never hits one: it selects cells by color, and stones
 * have none. Rockets, bombs and combos clear by geometry, so those do.
 */
export function countStonesHit(board: Cell[][], positions: [number, number][]): number {
  // Positions can repeat — a rocket returns its row and its column, which share
  // the origin cell — so count distinct coordinates or the score double-dips.
  const seen = new Set<string>();
  let hits = 0;
  for (const [r, c] of positions) {
    const key = `${r},${c}`;
    if (seen.has(key)) continue;
    seen.add(key);
    if (board[r]?.[c]?.type === 'stone') hits++;
  }
  return hits;
}

// Remove cells from board (set to null) and return new board
export function removeCells(board: Cell[][], positions: [number, number][]): Cell[][] {
  const newBoard = board.map(row => row.map(cell => ({ ...cell })));
  const posSet = new Set(positions.map(([r, c]) => `${r},${c}`));
  
  for (let r = 0; r < newBoard.length; r++) {
    for (let c = 0; c < newBoard[r].length; c++) {
      if (posSet.has(`${r},${c}`) && newBoard[r][c].type !== 'duck') {
        newBoard[r][c] = {
          ...newBoard[r][c],
          type: 'empty',
          exploding: true,
        };
      }
    }
  }
  return newBoard;
}

// Count removed cells by color
export function countByColor(board: Cell[][], positions: [number, number][]): Partial<Record<CellColor, number>> {
  const counts: Partial<Record<CellColor, number>> = {};
  positions.forEach(([r, c]) => {
    const cell = board[r]?.[c];
    if (cell?.color && cell.type !== 'empty') {
      counts[cell.color] = (counts[cell.color] || 0) + 1;
    }
  });
  return counts;
}

// Check if level targets are met
export function checkWin(targets: Partial<Record<CellColor, number>>): boolean {
  return Object.values(targets).every(v => (v ?? 0) <= 0);
}

// Check if there are any valid moves
export function hasValidMoves(board: Cell[][]): boolean {
  for (let r = 0; r < board.length; r++) {
    for (let c = 0; c < board[r].length; c++) {
      const group = findGroup(board, r, c);
      if (group.length >= 2) return true;
    }
  }
  // A power-up is always playable on its own. Obstacles are NOT: crates, ice and
  // stones cannot be tapped, so counting them here would report a board full of
  // blockers as playable and suppress the reshuffle that rescues it.
  for (let r = 0; r < board.length; r++) {
    for (let c = 0; c < board[r].length; c++) {
      const t = board[r][c].type;
      if (t === 'rocket' || t === 'bomb' || t === 'disco') return true;
    }
  }
  return false;
}

/**
 * Redeals the colors of the loose cells until the board has a legal move again.
 *
 * Crates, ice and power-ups keep their exact positions — only the matchable
 * colors are redistributed — so a reshuffle never quietly rearranges the
 * obstacles the player has been working around.
 */
export function shuffleBoard(board: Cell[][]): Cell[][] {
  const pool: CellColor[] = [];
  board.forEach(row => row.forEach(cell => {
    if (cell.type === 'normal' && cell.color) pool.push(cell.color);
  }));
  if (pool.length === 0) return board;

  for (let attempt = 0; attempt < 30; attempt++) {
    const shuffled = [...pool];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    let k = 0;
    const next = board.map(row => row.map(cell =>
      cell.type === 'normal' && cell.color
        ? { ...cell, color: shuffled[k++], new: true, exploding: false, fallDistance: undefined }
        : { ...cell, exploding: false, fallDistance: undefined }
    ));
    if (hasValidMoves(next)) return next;
  }

  // Pathological board (too few loose cells to ever pair up) — deal fresh
  // colors rather than leaving the player staring at a dead board.
  return board.map(row => row.map(cell =>
    cell.type === 'normal' ? { ...createCell(cell.row, cell.col), new: true } : cell
  ));
}

export function calculateStars(movesRemaining: number, totalMoves: number): number {
  const ratio = movesRemaining / totalMoves;
  if (ratio > 0.5) return 3;
  if (ratio > 0.2) return 2;
  return 1;
}

export function createPowerUpCell(row: number, col: number, color: CellColor, type: CellType): Cell {
  return {
    id: genId(),
    color,
    type,
    row,
    col,
    new: true,
  };
}

// ─── Hint, start power-ups ──────────────────────────────────────────────────

/**
 * What to suggest after the player has been idle: the largest tappable group
 * (it also builds the biggest power-up), or, when no group exists, a power-up
 * cell. Returns the cells to highlight, or an empty list.
 */
export function findHintGroup(board: Cell[][]): [number, number][] {
  const seen = new Set<string>();
  let best: [number, number][] = [];
  for (let r = 0; r < board.length; r++) {
    for (let c = 0; c < board[r].length; c++) {
      if (seen.has(`${r},${c}`)) continue;
      const group = findGroup(board, r, c);
      group.forEach(([gr, gc]) => seen.add(`${gr},${gc}`));
      if (group.length >= 2 && group.length > best.length) best = group;
    }
  }
  if (best.length) return best;
  for (let r = 0; r < board.length; r++)
    for (let c = 0; c < board[r].length; c++)
      if (['rocket', 'bomb', 'disco'].includes(board[r][c].type)) return [[r, c]];
  return [];
}

/**
 * Turns random plain cells into the given power-ups (pre-level boosters and the
 * win-streak gift). Prefers the lower half, where a blast clears the most.
 * Returns a new board; skips power-ups that find no free cell.
 */
export function placeStartPowerUps(board: Cell[][], types: CellType[]): Cell[][] {
  const out = board.map(row => row.map(c => ({ ...c })));
  const half = Math.floor(out.length / 2);
  const cells: [number, number][] = [];
  out.forEach((row, r) => row.forEach((cell, c) => {
    if (cell.type === 'normal' && cell.color) cells.push([r, c]);
  }));
  const lower = cells.filter(([r]) => r >= half);
  const pool = (lower.length >= types.length ? lower : cells).sort(() => Math.random() - 0.5);
  types.forEach((type, i) => {
    const pos = pool[i];
    if (!pos) return;
    const [r, c] = pos;
    out[r][c] = createPowerUpCell(r, c, out[r][c].color as CellColor, type);
  });
  return out;
}

// ─── Balloons, ducks, obstacle goals ────────────────────────────────────────

/** Distinct cells of `type` caught directly in a blast. */
export function countTypeHit(board: Cell[][], positions: [number, number][], type: CellType): number {
  const seen = new Set<string>();
  let hits = 0;
  for (const [r, c] of positions) {
    const key = `${r},${c}`;
    if (seen.has(key)) continue;
    seen.add(key);
    if (board[r]?.[c]?.type === type) hits++;
  }
  return hits;
}

/** Pops balloons next to cleared cells. */
export function damageBalloons(
  board: Cell[][],
  clearedPositions: [number, number][],
): { board: Cell[][]; popped: [number, number][] } {
  const newBoard = board.map(row => row.map(cell => ({ ...cell })));
  const popped: [number, number][] = [];
  for (const [r, c] of clearedPositions) {
    for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      const nr = r + dr, nc = c + dc;
      const n = newBoard[nr]?.[nc];
      if (!n || n.type !== 'balloon') continue;
      newBoard[nr][nc] = { ...n, type: 'empty', color: null, exploding: true };
      popped.push([nr, nc]);
    }
  }
  return { board: newBoard, popped };
}

/** Ducks are rescued once they float into the bottom DUCK_WATER_ROWS rows. */
export const DUCK_WATER_ROWS = 2;

/**
 * Rescues ducks that reached the water, lets the column settle and repeats (a
 * rescued duck can let the next one drop down). Only the very bottom row used to
 * count, and ducks stalled one row short above a lone block nothing could match.
 */
export function collectDucks(board: Cell[][]): { board: Cell[][]; collected: number } {
  let b = board;
  let collected = 0;
  for (let guard = 0; guard < 50; guard++) {
    const water = b.length - DUCK_WATER_ROWS;
    const hit = new Set<string>();
    b.forEach((row, r) => {
      if (r >= water) row.forEach((cell, c) => { if (cell.type === 'duck') hit.add(`${r},${c}`); });
    });
    if (!hit.size) break;
    collected += hit.size;
    b = b.map((row, r) => row.map((cell, c) =>
      hit.has(`${r},${c}`) ? { ...cell, type: 'empty' as CellType, color: null } : cell));
    b = applyGravity(b);
  }
  return { board: b, collected };
}

export interface BlastHits { crate: number; ice: number; balloon: number; duck: number; stone: number }

/** What fireworks aim at, and how many of them the level keeps in play. */
export interface BlastGoals {
  targets: Partial<Record<CellColor, number>>;
  objectives: Objectives;
  fireworks?: number;
}

/** Missiles each firework launches. */
export const FIREWORK_SHOTS = 3;
/** Chance that a block dropping in is a firework, while the level is short of them. */
const FIREWORK_REFILL = 0.12;

/** Fireworks set off by clearing `positions`: the ones hit and the ones next to a cleared cell. */
export function fireworksLit(board: Cell[][], positions: [number, number][]): [number, number][] {
  const around: [number, number][] = positions.flatMap(([r, c]) =>
    [[r, c], [r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]] as [number, number][]);
  return uniquePositions(around).filter(([r, c]) => board[r]?.[c]?.type === 'firework');
}

/**
 * Picks a distinct target for every missile, most useful first: obstacles the
 * level still asks for, blocks holding a duck up, blocks of the color that is
 * furthest behind, then leftover blockers and finally any block. Power-ups,
 * ducks and other fireworks are never targeted. `need` is what is left to do
 * once the blast itself has been counted.
 */
function aimFireworks(board: Cell[][], lit: [number, number][], need: BlastGoals): Shot[] {
  const pool: [number, number][] = [];
  board.forEach((row, r) => row.forEach((cell, c) => {
    if (['normal', 'crate', 'ice', 'balloon', 'stone'].includes(cell.type)) pool.push([r, c]);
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
        const kind = cell.type as ObjectiveKind;
        const value =
          cell.type !== 'normal' && (objectives[kind] ?? 0) > 0 ? 1e9
          : (objectives.duck ?? 0) > 0 && duckAbove(r, c) ? 1e8
          : cell.color && (targets[cell.color] ?? 0) > 0 ? 1000 + targets[cell.color]!
          : cell.type !== 'normal' ? 1 : 0;
        if (value > bestValue) { best = i; bestValue = value; }
      });
      const [to] = pool.splice(best, 1);
      const hit = board[to[0]][to[1]];
      const kind = hit.type as ObjectiveKind;
      if (objectives[kind]) objectives[kind]!--;
      if (hit.color && targets[hit.color]) targets[hit.color]!--;
      shots.push({ from, to });
    }
  }
  return shots;
}

/**
 * One move's worth of board resolution, shared by the game and the balancing
 * bot: remove the blasted cells, damage crates/ice/balloons around them, fire
 * the fireworks that were set off, let the board fall and rescue ducks.
 * `exploding` is the board to animate (missile targets still standing),
 * `final` the settled one; `removed` counts every color cleared.
 */
export function resolveBlast(
  clean: Cell[][],
  positions: [number, number][],
  goals: BlastGoals,
  /** Power-up earned by the move: it takes the tapped cell's place and falls with the board. */
  spawn?: { row: number; col: number; color: CellColor; type: CellType },
): {
  exploding: Cell[][]; final: Cell[][]; hits: BlastHits;
  removed: Partial<Record<CellColor, number>>; shots: Shot[];
} {
  const lit = fireworksLit(clean, positions);
  let b = removeCells(clean, [...positions, ...lit]);
  const dc = damageCrates(b, positions); b = dc.board;
  const di = damageIce(b, positions); b = di.board;
  const db = damageBalloons(b, positions); b = db.board;
  const hits: BlastHits = {
    crate: countTypeHit(clean, positions, 'crate') + dc.destroyed.length,
    ice: countTypeHit(clean, positions, 'ice') + di.broken.length,
    balloon: countTypeHit(clean, positions, 'balloon') + db.popped.length,
    duck: 0,
    stone: countStonesHit(clean, positions),
  };
  const removed = countByColor(clean, positions);
  if (spawn) b[spawn.row][spawn.col] = createPowerUpCell(spawn.row, spawn.col, spawn.color, spawn.type);
  const exploding = b;

  let shots: Shot[] = [];
  if (lit.length) {
    const left = { ...goals.targets };
    (Object.keys(left) as CellColor[]).forEach(k => { left[k] = Math.max(0, (left[k] ?? 0) - (removed[k] ?? 0)); });
    shots = aimFireworks(b, lit, { targets: left, objectives: applyObjectives(goals.objectives, hits) });
    const landed = shots.map(s => s.to);
    (['crate', 'ice', 'balloon', 'stone'] as const).forEach(k => { hits[k] += countTypeHit(b, landed, k); });
    Object.entries(countByColor(b, landed)).forEach(([color, n]) => {
      removed[color as CellColor] = (removed[color as CellColor] ?? 0) + n;
    });
    b = removeCells(b, landed);
  }

  const settled = collectDucks(applyGravity(b));
  hits.duck = settled.collected;
  const final = settled.board;
  let missing = (goals.fireworks ?? 0) - final.flat().filter(c => c.type === 'firework').length;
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

/** Won when every color goal and every obstacle goal is done. */
export function goalsMet(targets: Partial<Record<CellColor, number>>, objectives: Objectives): boolean {
  return checkWin(targets) && Object.values(objectives).every(v => (v ?? 0) <= 0);
}
