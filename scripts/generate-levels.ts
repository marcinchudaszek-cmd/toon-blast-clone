/**
 * Regenerates src/game/levels.ts with a difficulty curve that is *measured*
 * rather than guessed.
 *
 * Every level gets a layout (board shape, block colors, obstacles, goals) from
 * the plan below. The bot then plays it to the end many times with no move
 * limit, and the move budget is set at the quantile of "moves needed" that gives
 * the win rate wanted at that point of the campaign. Star scores come from the
 * same runs.
 *
 *   npm run levels:generate                    all levels
 *   npm run levels:generate -- --only=1,40     probe a few, write nothing
 */
import { writeFileSync } from 'fs';
import { resolve } from 'path';
import { playLevel, setSeed, winRate } from './sim/engine';
import { ALL_COLORS } from '../src/game/logic';
import { countObjectives, createBoard } from '../src/game/layout';
import { LEVELS as EXISTING } from '../src/game/levels';
import type { CellColor, LevelConfig, ObjectiveKind, ShapeName, Targets } from '../src/game/types';

const TOTAL = 240;
const TRIALS = 120;
const VERIFY_TRIALS = 120;
/** Where budgets should land; a level outside is laid out again, lighter or fuller. */
const MIN_MOVES = 14;
const MAX_MOVES = 32;
/** Longest attempt the bot is allowed while measuring. */
const ENDLESS = 70;

const isBoss = (lvl: number) => lvl % 25 === 0 || lvl === TOTAL;
const isBreather = (lvl: number) => !isBoss(lvl) && lvl % 10 === 0;
const isHard = (lvl: number) => lvl > 10 && !isBoss(lvl) && !isBreather(lvl) && lvl % 8 === 5;

/** The board opens up in stages. */
function boardSize(lvl: number): { rows: number; cols: number } {
  if (lvl <= 8) return { rows: 8, cols: 7 };
  if (lvl <= 25) return { rows: 9, cols: 8 };
  if (lvl <= 60) return { rows: 9, cols: 9 };
  return lvl % 2 ? { rows: 10, cols: 9 } : { rows: 11, cols: 9 };
}

const SHAPES: ShapeName[] = ['full', 'hill', 'window', 'corners', 'full', 'eyes', 'valley', 'tower', 'hourglass'];
const shapeFor = (lvl: number): ShapeName => (lvl < 5 ? 'full' : SHAPES[lvl % SHAPES.length]);

/** Three colors make an explosive level, four is the norm, five is a slog (and starves levels that need power-ups). */
function colorsFor(lvl: number, themes: Theme[]): CellColor[] {
  const slog = lvl > 30 && lvl % 4 === 3 && !themes.some(x => x === 'stone' || x === 'duck' || x === 'bird');
  const count = isBreather(lvl) || isBoss(lvl) ? 3 : slog ? 5 : 4;
  // 5 is coprime with 6, so consecutive levels start from different colors
  return Array.from({ length: count }, (_, i) => ALL_COLORS[(lvl * 5 + i) % ALL_COLORS.length]);
}

type Theme = 'color' | 'crate' | 'balloon' | 'ice' | 'duck' | 'bottle' | 'cone' | 'stone' | 'bird';
/** The level each mechanic first appears on; it is then featured for three levels running. */
const UNLOCK: [Theme, number][] = [
  ['color', 1], ['crate', 4], ['balloon', 7], ['ice', 11], ['duck', 15], ['bottle', 20], ['cone', 27], ['stone', 35], ['bird', 42],
];
/** Fixtures block falling ducks, and wires need the floor free below them. */
const CLASH: Partial<Record<Theme, Theme[]>> = { duck: ['bottle', 'cone', 'bird'], bird: ['duck', 'bottle', 'cone'], bottle: ['duck', 'bird'], cone: ['duck', 'bird'] };

function themesFor(lvl: number): Theme[] {
  const open = UNLOCK.filter(([, from]) => lvl >= from).map(([t]) => t);
  const fresh = UNLOCK.find(([, from]) => lvl >= from && lvl < from + 3)?.[0];
  const wanted = lvl < 8 ? 1 : isHard(lvl) || isBoss(lvl) ? 3 : 2;
  const out: Theme[] = [fresh ?? open[(lvl * 4) % open.length]];
  for (let i = 0; out.length < wanted && i < open.length * 2; i++) {
    const t = open[(lvl * 7 + i * 2 + Math.floor(lvl / open.length)) % open.length];
    if (!out.includes(t) && !out.some(x => CLASH[x]?.includes(t))) out.push(t);
  }
  return out;
}

/** Lays the level out; `scale` makes it lighter or fuller. */
function layout(lvl: number, name: string, scale: number): LevelConfig {
  const { rows, cols } = boardSize(lvl);
  const themes = themesFor(lvl);
  const t = lvl / TOTAL;
  const colors = colorsFor(lvl, themes);
  const n = (from: number, to: number) => Math.max(1, Math.round((from + (to - from) * t) * scale));
  const even = (x: number) => Math.max(2, Math.round(x / 2) * 2);
  const has = (x: Theme) => themes.includes(x);
  /** Obstacles that are not a goal still turn up now and then, thinly. */
  const extra = (unlock: number, every: number) => lvl > unlock + 5 && lvl % every === 1;

  const cfg: LevelConfig = {
    level: lvl, rows, cols, moves: ENDLESS, name, colors, targets: {}, stars: [0, 0, 0], shape: shapeFor(lvl),
    crates: has('crate') ? even(n(6, 20)) : extra(4, 5) ? 4 : 0,
    balloons: has('balloon') ? even(n(8, 18)) : extra(7, 6) ? 4 : 0,
    iceCells: has('ice') ? even(n(8, 22)) : extra(11, 7) ? 4 : 0,
    stones: has('stone') ? even(n(4, 10)) : extra(35, 8) ? 2 : 0,
    ducks: has('duck') ? Math.min(6, n(2, 5)) : 0,
    racks: has('bottle') ? Math.min(has('cone') ? (scale > 1.2 ? 3 : 2) : 4, n(2, 4)) : 0,
    fridges: has('cone') ? Math.min(has('bottle') ? (scale > 1.2 ? 3 : 2) : 4, n(1, 4)) : 0,
    wires: has('bird') ? [rows - 1, rows - 3, rows - 2, rows - 4].slice(0, Math.min(4, n(1, 3))).sort((a, b) => a - b) : [],
    fireworks: lvl >= 9 && (lvl % 3 === 0 || isBoss(lvl)) ? 2 + Math.floor(lvl / 90) : 0,
  };
  if (cfg.ducks && ['corners', 'hourglass'].includes(cfg.shape!)) cfg.shape = 'hill';
  if (has('color')) {
    const wanted = colors.slice(0, themes.length > 1 ? 1 + (lvl % 2) : lvl < 3 ? 1 : 2);
    wanted.forEach(c => { cfg.targets[c] = Math.round(n(16, 40) * (4 / colors.length) * (wanted.length > 1 ? 0.8 : 1)); });
  }
  // Goals ask for every obstacle of their kind actually dealt
  const dealt = countObjectives(createBoard(cfg));
  cfg.goals = {};
  (['duck', 'bird', 'cone', 'bottle', 'ice', 'balloon', 'crate', 'stone'] as ObjectiveKind[]).forEach(k => {
    if (has(k) && dealt[k] > 0) cfg.goals![k] = dealt[k];
  });
  if (isBoss(lvl)) cfg.difficulty = 'superhard';
  else if (isHard(lvl)) cfg.difficulty = 'hard';
  return cfg;
}

/** The win rate we want the bot to hit, with a boss/breather rhythm. */
function desiredWinRate(lvl: number): number {
  let p = 0.96 - 0.42 * Math.pow((lvl - 1) / (TOTAL - 1), 0.85);
  if (isBoss(lvl)) p -= 0.12;
  else if (isHard(lvl)) p -= 0.1;
  else if (isBreather(lvl)) p += 0.08;
  return Math.min(lvl > 20 ? 0.94 : 0.97, Math.max(0.38, p));
}

const quantile = (sorted: number[], q: number) => sorted[Math.min(sorted.length - 1, Math.max(0, Math.ceil(q * sorted.length) - 1))];

function buildLevel(lvl: number, name: string): { config: LevelConfig; rate: number; shuffles: number } {
  const want = desiredWinRate(lvl);
  let scale = 1;
  let cfg = layout(lvl, name, scale);
  for (let attempt = 0; ; attempt++) {
    setSeed(1000 + lvl * 31 + attempt);
    const runs = Array.from({ length: TRIALS }, () => playLevel(cfg, ENDLESS));
    const used = runs.map(r => (r.won ? r.movesUsed : ENDLESS)).sort((a, b) => a - b);
    const moves = quantile(used, want);
    if (attempt < 8 && moves > MAX_MOVES && scale > 0.55) { scale *= Math.max(0.6, MAX_MOVES / moves * 0.97); cfg = layout(lvl, name, scale); continue; }
    if (attempt < 8 && moves < MIN_MOVES && scale < 2.2) { scale *= 1.25; cfg = layout(lvl, name, scale); continue; }
    cfg.moves = Math.min(40, Math.max(11, moves));
    // Leftover moves are cashed in as rockets: about nine blocks each plus the bonus
    const totals = runs.filter(r => r.won && r.movesUsed <= cfg.moves)
      .map(r => r.score + (cfg.moves - r.movesUsed) * 190).sort((a, b) => a - b);
    const round = (x: number) => Math.round(x / 100) * 100;
    cfg.stars = [round(quantile(totals, 0.5) * 0.35), round(quantile(totals, 0.3)), round(quantile(totals, 0.7))];
    break;
  }
  setSeed(9000 + lvl * 17);
  const { rate, shuffles } = winRate(cfg, VERIFY_TRIALS);
  return { config: cfg, rate, shuffles };
}

function serialize(levels: LevelConfig[]): string {
  const list = (o: Targets | NonNullable<LevelConfig['goals']>) => `{ ${Object.entries(o).map(([k, v]) => `${k}: ${v}`).join(', ')} }`;
  const body = levels.map(l => {
    const line = [
      `level: ${l.level}, name: '${l.name.replace(/'/g, "\\'")}', rows: ${l.rows}, cols: ${l.cols}, moves: ${l.moves}`,
      `shape: '${l.shape}', colors: [${l.colors.map(c => `'${c}'`).join(', ')}], stars: [${l.stars.join(', ')}]`,
      `targets: ${Object.keys(l.targets).length ? list(l.targets) : '{}'}${l.goals && Object.keys(l.goals).length ? `, goals: ${list(l.goals)}` : ''}`,
    ];
    const extras = (['crates', 'iceCells', 'stones', 'balloons', 'ducks', 'racks', 'fridges', 'fireworks'] as const)
      .filter(k => l[k]).map(k => `${k}: ${l[k]}`);
    if (l.wires?.length) extras.push(`wires: [${l.wires.join(', ')}]`);
    if (l.difficulty) extras.push(`difficulty: '${l.difficulty}'`);
    if (extras.length) line.push(extras.join(', '));
    return `  {\n${line.map(x => `    ${x},`).join('\n')}\n  },`;
  }).join('\n');

  return `import { LevelConfig } from './types';

// GENERATED FILE — do not hand-edit.
// Layouts come from scripts/generate-levels.ts; move budgets and star scores are
// measured by the bot in scripts/sim/engine.ts.
//
//   npm run levels:generate   regenerate this file
//   npm run levels:validate   check the committed curve still holds
export const LEVELS: LevelConfig[] = [
${body}
];
`;
}

function main() {
  const onlyArg = process.argv.find(a => a.startsWith('--only='));
  const only = onlyArg ? onlyArg.slice(7).split(',').map(Number) : null;
  const queue = only ?? Array.from({ length: TOTAL }, (_, i) => i + 1);
  const levels: LevelConfig[] = [];
  const started = Date.now();
  let off = 0;

  for (const lvl of queue) {
    const { config, rate, shuffles } = buildLevel(lvl, EXISTING[lvl - 1]?.name ?? `Poziom ${lvl}`);
    levels.push(config);
    const want = desiredWinRate(lvl);
    if (Math.abs(rate - want) > 0.2) off++;
    if (only || lvl % 10 === 0 || Math.abs(rate - want) > 0.2) {
      console.log([
        String(lvl).padStart(3), `${(want * 100).toFixed(0)}%→${(rate * 100).toFixed(0)}%`.padStart(9), `${config.moves} ruchów`.padStart(9),
        `${config.rows}x${config.cols} ${config.shape}`.padEnd(14), `${config.colors.length} kol.`, `tasowań ${shuffles.toFixed(1)}`,
        JSON.stringify({ ...config.targets, ...config.goals }), config.stars.join('/'),
      ].join(' | '));
    }
  }
  console.log(`\n${levels.length} poziomów w ${((Date.now() - started) / 1000).toFixed(0)} s, ponad 20 pp od celu: ${off}`);
  if (only) return;
  // Resolved against the project root: the script runs from a bundle in a temp dir
  writeFileSync(resolve(process.cwd(), 'src/game/levels.ts'), serialize(levels), 'utf8');
}

main();
