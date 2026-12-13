/** Rule checks for power-ups, run on hand-drawn boards.  npm test */
import assert from 'node:assert/strict';
import { firePowerUp, resolveBlast, findGroup, applyColorBomb } from '../src/game/logic';
import type { Cell, CellColor, CellType } from '../src/game/types';

const COLORS: Record<string, CellColor> = { r: 'red', b: 'blue', g: 'green', y: 'yellow' };
const TYPES: Record<string, CellType> = { '.': 'normal', R: 'rocket', B: 'bomb', D: 'disco' };
/** "b." = plain blue, "rR" = red rocket, "bD" = blue disco, "##" = stone */
const draw = (rows: string[]): Cell[][] => rows.map((line, row) => line.split(' ').map((t, col) => t === '##'
  ? { id: `${row}-${col}`, color: null, type: 'stone', row, col }
  : { id: `${row}-${col}`, color: COLORS[t[0]], type: TYPES[t[1]], row, col }));
const has = (p: [number, number][], r: number, c: number) => p.some(([a, b]) => a === r && b === c);
const test = (name: string, fn: () => void) => { fn(); console.log('  ok  ' + name); };

test('disco clears its own color, not the most common one', () => {
  const b = draw(['bD r. r.', 'r. b. r.', 'r. r. b.']);
  const { positions } = firePowerUp(b, 0, 0);
  assert.equal(positions.length, 3);
  assert.ok(has(positions, 0, 0) && has(positions, 1, 1) && has(positions, 2, 2));
});
test('disco falls back to the most common color when its own is gone', () => {
  const { positions } = firePowerUp(draw(['bD r. r.', 'r. y. r.']), 0, 0);
  assert.equal(positions.length, 5);
});
test('a power-up caught in a blast goes off too', () => {
  const b = draw(['rR b. b. b. bR', 'y. g. y. g. y.', 'g. y. g. y. g.']);
  const f = firePowerUp(b, 0, 0);
  assert.ok(has(f.positions, 2, 4), 'second rocket clears its column');
  assert.equal(f.activated, 2);
  assert.equal(f.combo, false);
});
test('chains through several power-ups and terminates', () => {
  const b = draw(['rR b. bR', 'y. g. y.', 'gR y. gR']);
  const f = firePowerUp(b, 0, 0);
  assert.equal(f.activated, 4);
  assert.equal(f.positions.length, new Set(f.positions.map(String)).size, 'no duplicates');
});
test('combo picks the strongest neighbour', () => {
  const b = draw(['y. rR y. y.', 'bD bD y. g.', 'y. g. y. g.']);
  // (1,1) touches a rocket above and a disco to the left: disco + disco clears all
  assert.equal(firePowerUp(b, 1, 1).positions.length, 12);
});
test('disco + rocket fires on the ball\'s color', () => {
  const b = draw(['bD rR r. r. r.', 'r. r. r. r. r.', 'r. r. r. r. r.', 'r. r. r. b. r.']);
  const { positions } = firePowerUp(b, 0, 0);
  assert.ok(has(positions, 3, 0) && has(positions, 1, 3));
  assert.ok(!has(positions, 1, 1));
});
test('power-up appears on the tapped cell and falls', () => {
  const b = draw(['r. y.', 'b. g.', 'b. y.', 'b. g.', 'b. y.']);
  const { final } = resolveBlast(b, findGroup(b, 1, 0), { row: 1, col: 0, color: 'blue', type: 'rocket' });
  assert.equal(final[4][0].type, 'rocket');
  assert.equal(final[3][0].color, 'red');
  assert.equal(final.flat().filter(c => c.type === 'rocket').length, 1);
});
test('color bomb booster still takes the most common color', () => {
  assert.equal(applyColorBomb(draw(['bD r. r.', 'b. r. y.'])).length, 3);
});
console.log('✓ rules');
