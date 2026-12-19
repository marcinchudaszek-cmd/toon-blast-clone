/** Rule checks for power-ups and obstacles, run on hand-drawn boards.  npm test */
import assert from 'node:assert/strict';
import {
  applyGravity, calculateStars, createBird, createCrate, createDuck, createFirework, createFixture, createHole, createPowerUpCell,
  createWire, findGroup, firePowerUp, getPowerUpForGroup, hasValidMoves, resolveBlast, shuffleBoard, boosterPositions,
} from '../src/game/logic';
import { countObjectives, createBoard } from '../src/game/layout';
import { LEVELS } from '../src/game/levels';
import type { Cell, CellColor, CellType } from '../src/game/types';

const COLORS: Record<string, CellColor> = { r: 'red', b: 'blue', g: 'green', y: 'yellow' };
const TYPES: Record<string, CellType> = { '.': 'normal', B: 'bomb', D: 'disco' };
/** "b." plain blue, "rH"/"rV" red rocket across/down, "bB" bomb, "bD" disco, "##" stone, "@@" cut out */
const draw = (rows: string[]): Cell[][] => rows.map((line, row) => line.split(' ').map((t, col): Cell => {
  if (t === '@@') return createHole(row, col);
  if (t === '##') return { id: `${row}-${col}`, color: null, type: 'stone', row, col };
  if (t[1] === 'H' || t[1] === 'V') return createPowerUpCell(row, col, COLORS[t[0]], 'rocket', t[1] === 'H' ? 'h' : 'v');
  return { id: `${row}-${col}`, color: COLORS[t[0]], type: TYPES[t[1]], row, col };
}));
const NONE = { targets: {}, objectives: {} };
const has = (p: [number, number][], r: number, c: number) => p.some(([a, b]) => a === r && b === c);
const match = (b: Cell[][], r: number, c: number, goals = NONE) =>
  resolveBlast(b, findGroup(b, r, c), goals, { matched: b[r][c].color!, tick: true });
const test = (name: string, fn: () => void) => { fn(); console.log('  ok  ' + name); };

test('group sizes 5 / 7 / 9 earn rocket, bomb, disco', () => {
  assert.deepEqual([4, 5, 6, 7, 8, 9, 20].map(getPowerUpForGroup), ['normal', 'rocket', 'rocket', 'bomb', 'bomb', 'disco', 'disco']);
});
test('a rocket clears its own line only', () => {
  const b = draw(['y. rH b.', 'g. y. g.', 'b. rV y.']);
  assert.equal(firePowerUp(b, 0, 1).positions.length, 3);
  assert.ok(has(firePowerUp(b, 2, 1).positions, 1, 1) && !has(firePowerUp(b, 2, 1).positions, 2, 0));
});
test('disco clears its own color, or the most common one when that is gone', () => {
  assert.equal(firePowerUp(draw(['bD r. r.', 'r. b. r.', 'r. r. b.']), 0, 0).positions.length, 3);
  assert.equal(firePowerUp(draw(['bD r. r.', 'r. y. r.']), 0, 0).positions.length, 5);
});
test('a power-up caught in a blast goes off too, and chains end', () => {
  const f = firePowerUp(draw(['rH b. b. bV', 'y. g. y. g.', 'gH y. g. y.']), 0, 0);
  assert.ok(has(f.positions, 2, 3));
  assert.equal(f.activated, 2);
  assert.equal(f.combo, false);
  assert.equal(f.positions.length, new Set(f.positions.map(String)).size);
});
test('rocket + rocket is a cross, rocket + bomb three rows and columns', () => {
  const cross = firePowerUp(draw(['y. b. y. b.', 'b. rH rH y.', 'y. b. y. b.', 'b. y. b. y.']), 1, 1);
  assert.equal(cross.positions.length, 7);
  const net = firePowerUp(draw(['y. b. y. b. y.', 'b. y. b. y. b.', 'y. b. rH bB y.', 'b. y. b. y. b.', 'y. b. y. b. y.']), 2, 2);
  assert.equal(net.positions.length, 21);
});
test('touching power-ups all go at once and the two strongest decide', () => {
  const f = firePowerUp(draw(['y. rH y. y.', 'bD bD y. g.', 'y. g. y. g.']), 0, 1);
  assert.equal(f.positions.length, 12);
  assert.equal(f.activated, 3);
});
test('disco + rocket flies from every block of the ball\'s color', () => {
  const { fx } = firePowerUp(draw(['bD rH r. r.', 'r. b. r. b.', 'r. r. b. r.']), 0, 0);
  assert.equal(fx.filter(x => x.kind === 'h' || x.kind === 'v').length, 3);
});
test('the power-up appears on the tapped cell and falls', () => {
  const b = draw(['r. y.', 'b. g.', 'b. y.', 'b. g.', 'b. y.']);
  const { final } = resolveBlast(b, findGroup(b, 1, 0), NONE, { matched: 'blue', spawn: { row: 1, col: 0, color: 'blue', type: 'rocket' } });
  assert.equal(final[4][0].type, 'rocket');
  assert.equal(final[3][0].color, 'red');
});
test('blocks fall past cut-out cells, which stay put', () => {
  const b = draw(['r. y.', '@@ g.', 'b. y.', 'b. g.']);
  const { final } = match(b, 2, 0);
  assert.equal(final[1][0].type, 'hole');
  assert.equal(final[3][0].color, 'red');
  assert.ok(final.every((row, r) => row[0].row === r));
});
test('stones ignore matches and yield to power-ups; crates take two hits', () => {
  const b = draw(['r. r. ##', 'y. rH ##']);
  b[1][0] = createCrate(1, 0);
  const m = match(b, 0, 0);
  assert.equal(m.hits.stone, 0);
  assert.equal(m.hits.crate, 0);
  assert.equal(m.final[1][0].hp, 1);
  const p = resolveBlast(m.final, [[1, 0], [1, 1], [1, 2]], NONE);
  assert.equal(p.hits.stone, 1);
  assert.equal(p.hits.crate, 1);
});
const withFixture = (kind: 'rack' | 'fridge') => {
  const b = draw(['y. g. y. g.', 'r. y. g. y.', 'r. y. g. y.', 'b. y. y. g.']);
  const want: CellColor[] = ['red', 'blue', 'green', 'red'];
  for (let p = 0; p < 4; p++) b[2 + (p >> 1)][1 + (p & 1)] = createFixture(2 + (p >> 1), 1 + (p & 1), kind, 'f', p, want[p]);
  return b;
};
test('a rack gives up bottles of the matched color, any bottle to a power-up', () => {
  const b = withFixture('rack');
  const m = match(b, 1, 0);
  assert.equal(m.hits.bottle, 2);
  assert.deepEqual([m.final[2][1].want, m.final[2][2].want], [undefined, 'blue']);
  const last = resolveBlast(m.final, [[2, 2], [3, 1]], NONE);
  assert.equal(last.hits.bottle, 2);
  assert.ok(!last.final.flat().some(c => c.type === 'rack'));
  assert.ok(last.final.flat().every(c => c.type === 'normal'));
});
test('a fridge opens on the third hit, at most one per move, and leaves four ice creams', () => {
  let b = withFixture('fridge');
  for (let i = 0; i < 2; i++) b = resolveBlast(b, [[2, 1], [2, 2], [3, 1]], NONE).final;
  assert.equal(b[2][1].hp, 1);
  b = resolveBlast(b, [[2, 1]], NONE).final;
  assert.equal(b.flat().filter(c => c.type === 'cone').length, 4);
  assert.equal(resolveBlast(b, [[2, 1], [2, 2]], NONE).hits.cone, 2);
});
test('birds ride one cell a move, caps take a hit, and an empty wire lets the board fall', () => {
  const b = draw(['y. g. y.', 'r. r. g.', 'b. g. b.', 'g. y. g.']);
  b[2] = [createBird(2, 0), createWire(2, 1), createBird(2, 2, 2)];
  const m = match(b, 1, 0);
  assert.equal(m.hits.bird, 1);
  assert.deepEqual(m.final[2].map(c => c.type), ['bird', 'wire', 'wire']);
  assert.equal(m.final[3][0].color, 'green');
  const cap = resolveBlast(m.final, [[2, 0]], NONE);
  assert.equal(cap.hits.bird, 0);
  assert.equal(cap.final[2][0].type, 'bird', 'a booster does not move the birds');
  const gone = resolveBlast(cap.final, [[2, 0]], NONE);
  assert.equal(gone.hits.bird, 1);
  assert.ok(gone.final.flat().every(c => c.type === 'normal'));
});
test('blocks drop past a wire, behind the birds', () => {
  const b = draw(['y. g.', 'r. y.', 'b. b.', 'g. y.']);
  b[1] = [createBird(1, 0), createBird(1, 1)];
  const { final } = resolveBlast(b, [[2, 0], [2, 1]], NONE);
  assert.deepEqual(final[1].map(c => c.type), ['bird', 'bird']);
  assert.deepEqual(final[2].map(c => c.color), ['yellow', 'green']);
  assert.ok(final[0].every(c => c.type === 'normal' && c.new));
});
test('fireworks shoot goals: obstacles first, then the goal color', () => {
  const b = draw(['r. r. y.', 'y. g. ##', 'b. g. y.']);
  b[1][0] = createFirework(1, 0);
  b[2][2] = { ...createCrate(2, 2), hp: 1 };
  const res = resolveBlast(b, findGroup(b, 0, 0), { targets: { green: 9 }, objectives: { crate: 1 } }, { matched: 'red' });
  assert.equal(res.shots.length, 3);
  assert.deepEqual(res.shots[0].to, [2, 2]);
  assert.equal(res.hits.crate, 1);
  assert.equal(res.removed.green, 2);
});
test('ducks survive blasts and are rescued at the foot of their column', () => {
  const b = draw(['r. y.', 'b. g.', 'b. y.', 'g. g.']);
  b[0][0] = createDuck(0, 0);
  assert.equal(resolveBlast(b, [[0, 0]], NONE).final[0][0].type, 'duck');
  assert.equal(match(b, 1, 0).hits.duck, 1);
});
test('boosters cover one cell, a row and a column', () => {
  const b = draw(['r. @@ y.', 'b. g. g.', 'b. y. y.']);
  assert.deepEqual((['hammer', 'glove', 'anvil'] as const).map(k => boosterPositions(b, k, 0, 0).length), [1, 2, 3]);
});
test('a dead board is redealt into a playable one', () => {
  const b = draw(['r. b. r.', 'b. r. b.', 'r. b. r.']);
  assert.equal(hasValidMoves(b), false);
  assert.equal(hasValidMoves(shuffleBoard(b, ['red', 'blue'])), true);
});
test('a win is worth at least one star', () => {
  assert.deepEqual([0, 100, 200, 300].map(s => calculateStars(s, [100, 200, 300])), [1, 1, 2, 3]);
});
test('gravity keeps every cell of a column, fixtures in place', () => {
  const b = withFixture('rack');
  b[1][1] = { ...b[1][1], type: 'empty', color: null };
  const g = applyGravity(b);
  assert.equal(g[2][1].type, 'rack');
  assert.equal(g[1][1].color, 'green');
});
test('every level can be dealt, starts with a move, and its goals match the board', () => {
  for (const l of LEVELS) {
    const b = createBoard(l);
    assert.ok(hasValidMoves(b), `level ${l.level}`);
    const dealt = countObjectives(b);
    for (const [k, n] of Object.entries(l.goals ?? {})) assert.equal(dealt[k as keyof typeof dealt], n, `level ${l.level} ${k}`);
    assert.ok(Object.keys(l.goals ?? {}).length + Object.keys(l.targets).length > 0, `level ${l.level} has goals`);
  }
});
console.log('✓ rules');
