export type CellColor = 'red' | 'blue' | 'green' | 'yellow' | 'purple' | 'orange';

export type PowerUpType = 'rocket' | 'bomb' | 'disco';

export type CellType = 'normal' | 'rocket' | 'bomb' | 'disco' | 'empty' | 'crate' | 'ice' | 'stone' | 'balloon' | 'duck' | 'firework';

/** Obstacle goals a level can ask for, next to the color goals. */
export type ObjectiveKind = 'crate' | 'ice' | 'balloon' | 'duck';
export type Objectives = Partial<Record<ObjectiveKind, number>>;

export type BoosterType = 'hammer' | 'extraMoves' | 'colorBomb';

export interface Cell {
  id: string;
  color: CellColor | null;
  type: CellType;
  row: number;
  col: number;
  fallDistance?: number;
  new?: boolean;
  exploding?: boolean;
  hp?: number; // for crates: hits remaining (2 = intact, 1 = cracked)
}

export interface LevelConfig {
  level: number;
  rows: number;
  cols: number;
  moves: number;
  targets: Partial<Record<CellColor, number>>;
  name: string;
  crates?: number; // how many crates to place randomly
  iceCells?: number; // how many ice-frozen cells to place randomly
  stones?: number; // how many stone blocks to place randomly (power-ups only)
  balloons?: number; // pop when something next to them is cleared
  fireworks?: number; // go off next to a blast and shoot at the goals; topped up to this count
  ducks?: number; // fall with the board; rescued on reaching the bottom row
  goals?: Objectives; // obstacle goals (all must reach 0 to win)
  difficulty?: 'hard' | 'superhard';
}

// Lightweight, fire-once-per-action bookkeeping event consumed by useGame to
// accumulate lifetime player stats (used for achievements). `seq` lets the
// effect distinguish a genuinely new event from a re-render with the same data.
export interface StatsDelta {
  seq: number;
  cellsCleared: number;
  powerUpsActivated: number;
  combosTriggered: number;
  cratesDestroyed: number;
  iceBroken: number;
  balloonsPopped: number;
  ducksRescued: number;
  comboReached: number;
  scoreGained: number;
}

/** A firework missile in flight, in board coordinates. */
export interface Shot { from: [number, number]; to: [number, number] }

export interface PendingState {
  board: Cell[][];
  score: number;
  moves: number;
  targets: Partial<Record<CellColor, number>>;
  objectives: Objectives; // remaining obstacle goals
  // 'finale': level already won, leftover moves are being fired as rockets
  gameStatus: 'playing' | 'finale' | 'won' | 'lost' | 'idle';
  combo: number;
}

export interface GameState {
  board: Cell[][];
  score: number;
  moves: number;
  level: number;
  targets: Partial<Record<CellColor, number>>;
  objectives: Objectives; // remaining obstacle goals
  // 'finale': level already won, leftover moves are being fired as rockets
  gameStatus: 'playing' | 'finale' | 'won' | 'lost' | 'idle';
  combo: number;
  animating: boolean;
  pending: PendingState | null;
  shots: Shot[]; // firework missiles of the move being animated
  activeBooster: BoosterType | null; // booster waiting for cell tap (hammer)
  statsDelta: StatsDelta | null; // most recent stats event for the lifetime-stats accumulator
  shuffleSeq: number; // bumped whenever a dead board is reshuffled, so the UI can announce it
  continuesUsed: number; // "+5 moves" second chances spent on the current attempt
  preLevel: boolean; // board dealt, pre-level booster screen still open
  winMoves: number | null; // moves left at the moment of winning (stars), before the finale spends them
}
