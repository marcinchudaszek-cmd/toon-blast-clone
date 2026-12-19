export type CellColor = 'red' | 'blue' | 'green' | 'yellow' | 'purple' | 'orange';

export type PowerUpType = 'rocket' | 'bomb' | 'disco';

export type CellType =
  | 'normal' | PowerUpType | 'empty'
  /** Cut out of the board: nothing is ever here, blocks fall past it. */
  | 'hole'
  | 'crate' | 'ice' | 'stone' | 'balloon' | 'duck' | 'firework'
  /** Ice cream let out by a fridge: one hit collects it. */
  | 'cone'
  /** 2x2 fixtures, stored as four cells sharing `obj` (see Cell.part). */
  | 'fridge' | 'rack'
  /** Wire running across the board; birds ride it one cell per move. */
  | 'wire' | 'bird';

/** Things a level can ask for, next to the color goals. */
export type ObjectiveKind = 'crate' | 'ice' | 'balloon' | 'duck' | 'stone' | 'bottle' | 'cone' | 'bird';
export type Objectives = Partial<Record<ObjectiveKind, number>>;
export type Targets = Partial<Record<CellColor, number>>;

/** In-level boosters; none of them costs a move. */
export type BoosterType = 'hammer' | 'glove' | 'anvil' | 'dice';

export type RocketDir = 'h' | 'v';

export type ShapeName = 'full' | 'hill' | 'corners' | 'window' | 'eyes' | 'valley' | 'hourglass' | 'tower';

export interface Cell {
  id: string;
  color: CellColor | null;
  type: CellType;
  row: number;
  col: number;
  fallDistance?: number;
  new?: boolean;
  exploding?: boolean;
  /** Hits left (crate, bird with a cap, fridge). */
  hp?: number;
  /** Rockets only: the line this one clears. */
  dir?: RocketDir;
  /** 2x2 fixtures: shared id and quadrant (0 1 / 2 3). */
  obj?: string;
  part?: number;
  /** Rack quadrant: color of the bottle standing there, absent once collected. */
  want?: CellColor;
  /** Bird that has just ridden one cell along its wire. */
  slid?: boolean;
}

export interface LevelConfig {
  level: number;
  rows: number;
  cols: number;
  moves: number;
  targets: Targets;
  name: string;
  /** Block colors in play: 3 make huge groups, 5 make them rare. */
  colors: CellColor[];
  /** Scores worth 1, 2 and 3 stars. */
  stars: [number, number, number];
  shape?: ShapeName;
  crates?: number;
  iceCells?: number;
  stones?: number; // power-ups only
  balloons?: number;
  fireworks?: number; // go off next to a match and shoot at the goals; topped up to this count
  ducks?: number; // rescued at the foot of their column
  racks?: number; // 2x2 crates of four colored bottles
  fridges?: number; // 2x2, three hits, four ice creams inside
  wires?: number[]; // rows crossed by a wire full of birds
  goals?: Objectives;
  difficulty?: 'hard' | 'superhard';
}

// Fire-once-per-action bookkeeping event for lifetime stats; `seq` tells a new
// event from a re-render with the same data.
export interface StatsDelta {
  seq: number;
  cellsCleared: number;
  powerUpsActivated: number;
  combosTriggered: number;
  cratesDestroyed: number;
  iceBroken: number;
  balloonsPopped: number;
  ducksRescued: number;
  birdsFreed: number;
  bottlesCollected: number;
  conesCollected: number;
  comboReached: number;
  scoreGained: number;
}

/** A firework missile in flight, in board coordinates. */
export interface Shot { from: [number, number]; to: [number, number] }

/** Something a power-up draws over the board while it goes off. */
export interface Fx { kind: 'h' | 'v' | 'boom' | 'disco'; row: number; col: number; size?: number }

export type GameStatus = 'playing' | 'finale' | 'won' | 'lost' | 'idle';

export interface PendingState {
  board: Cell[][];
  score: number;
  moves: number;
  targets: Targets;
  objectives: Objectives;
  // 'finale': level already won, leftover moves are being fired as rockets
  gameStatus: GameStatus;
  combo: number;
}

export interface GameState extends PendingState {
  level: number;
  animating: boolean;
  pending: PendingState | null;
  shots: Shot[]; // firework missiles of the move being animated
  fx: Fx[]; // power-up beams of the move being animated
  activeBooster: BoosterType | null; // booster waiting for a cell tap
  statsDelta: StatsDelta | null;
  shuffleSeq: number; // bumped whenever a dead board is reshuffled, so the UI can announce it
  continuesUsed: number; // "+5 moves" bought on the current attempt
  preLevel: boolean; // board dealt, start window still open
  finaleArmed: boolean; // leftover moves already stand on the board as rockets
}
