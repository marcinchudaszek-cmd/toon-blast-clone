import React, { useEffect, useMemo, useState } from 'react';
import { BoosterType, Cell, CellType, Fx, Shot } from '../game/types';
import { GameCell } from './GameCell';
import { RocketIcon } from './icons/PowerUpIcons';
import { SHOT_FLIGHT_MS } from '../game/useGame';
import { findGroup, getPowerUpForGroup, isPowerUp, powerUpCluster, waterLine } from '../game/logic';

interface GameBoardProps {
  board: Cell[][];
  onCellClick: (row: number, col: number) => void;
  /** Cells to pulse as a hint after the player has been idle ("r,c" keys). */
  hintCells?: Set<string>;
  /** Firework missiles to fly over the board during this move. */
  shots: Shot[];
  /** Power-up beams and blasts of this move. */
  fx: Fx[];
  /** Booster waiting to be aimed: the cells it can land on light up. */
  aiming: BoosterType | null;
}

const GAP = 2;
const CELL_MAX = 54;
const CELL_MIN = 24;
const FRAME = 7;
/** Height taken by the panels above and the booster bar below. */
const CHROME = 290;

function cellSizeFor(rows: number, cols: number): number {
  const availW = Math.min(window.innerWidth, 480) - 2 * FRAME - 14;
  const availH = window.innerHeight - CHROME;
  return Math.max(CELL_MIN, Math.min(CELL_MAX,
    Math.floor((availW - (cols - 1) * GAP) / cols), Math.floor((availH - (rows - 1) * GAP) / rows)));
}

const Effect: React.FC<{ fx: Fx; size: number; step: number; width: number; height: number }> = ({ fx, size, step, width, height }) => {
  const x = fx.col * step + size / 2;
  const y = fx.row * step + size / 2;
  if (fx.kind === 'h' || fx.kind === 'v') {
    const across = fx.kind === 'h';
    return (
      <>
        <div
          className={across ? 'animate-beam-h' : 'animate-beam-v'}
          style={{
            position: 'absolute', transformOrigin: across ? `${x}px 50%` : `50% ${y}px`,
            ...(across ? { left: 0, width, top: y - size * 0.3, height: size * 0.6 } : { top: 0, height, left: x - size * 0.3, width: size * 0.6 }),
            background: `linear-gradient(${across ? 180 : 90}deg, transparent, #ffd84d 25%, #fff 50%, #ffd84d 75%, transparent)`,
          }}
        />
        {[-1, 1].map(way => (
          <div
            key={way} className="absolute animate-fly"
            style={{
              left: x - size / 2, top: y - size / 2,
              '--dx': across ? `${way * width}px` : '0px', '--dy': across ? '0px' : `${way * height}px`,
              '--rot': `${across ? way * 90 : way < 0 ? 0 : 180}deg`,
            } as React.CSSProperties}
          >
            <RocketIcon size={size} />
          </div>
        ))}
      </>
    );
  }
  const d = fx.kind === 'disco' ? size * 3 : step * (fx.size ?? 3);
  return (
    <div
      className="absolute rounded-full animate-boom"
      style={{
        left: x - d / 2, top: y - d / 2, width: d, height: d,
        background: fx.kind === 'disco'
          ? 'conic-gradient(#ff8a80,#ffc91f,#a5ec6f,#7cc9ff,#dba3ff,#ff8a80)'
          : 'radial-gradient(circle, #fff 15%, #ffe066 38%, #ff8a1f 62%, rgba(240,68,62,0) 72%)',
      }}
    />
  );
};

export const GameBoard: React.FC<GameBoardProps> = ({ board, onCellClick, hintCells, shots, fx, aiming }) => {
  const rows = board.length;
  const cols = board[0].length;

  const [, redraw] = useState(0);
  useEffect(() => {
    const onResize = () => redraw(n => n + 1);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Which power-up each block's group would make, and which power-ups touch
  const { makes, paired } = useMemo(() => {
    const makes = new Map<string, CellType>();
    const paired = new Set<string>();
    const seen = new Set<string>();
    board.forEach((row, r) => row.forEach((cell, c) => {
      if (isPowerUp(cell.type) && powerUpCluster(board, r, c).length > 1) paired.add(`${r},${c}`);
      if (cell.type !== 'normal' || seen.has(`${r},${c}`)) return;
      const group = findGroup(board, r, c);
      const type = getPowerUpForGroup(group.length);
      group.forEach(([gr, gc]) => {
        seen.add(`${gr},${gc}`);
        if (type !== 'normal') makes.set(`${gr},${gc}`, type);
      });
    }));
    return { makes, paired };
  }, [board]);

  const size = cellSizeFor(rows, cols);
  const step = size + GAP;
  const width = cols * step - GAP;
  const height = rows * step - GAP;
  const water = board.some(row => row.some(c => c.type === 'duck')) ? waterLine(board) : null;

  const tiles = board.flatMap((row, r) => row.flatMap((cell, c) => (cell.type === 'hole' ? [] : [[r, c] as const])));
  /** One layer of squares under the cells; stacked, they outline any board shape. */
  const layer = (grow: number, background: string, shadow?: string) => tiles.map(([r, c]) => (
    <div key={`${r},${c}`} className="absolute" style={{
      left: c * step - grow, top: r * step - grow, width: size + 2 * grow, height: size + 2 * grow,
      borderRadius: grow > GAP ? grow + 3 : 3, background, boxShadow: shadow,
    }} />
  ));

  return (
    <div className="relative" style={{ width, height, margin: FRAME }}>
      <div className="absolute inset-0" style={{ filter: 'drop-shadow(0 6px 5px rgba(0,0,0,0.45))' }}>{layer(FRAME, '#c98a4b')}</div>
      {layer(FRAME - 2, '#ffedc9')}
      {layer(GAP, '#1b2f63')}
      {water && tiles.filter(([r, c]) => r >= water[c]).map(([r, c]) => (
        <div key={`w${r},${c}`} className="absolute" style={{ left: c * step - GAP, top: r * step - GAP, width: step + GAP, height: step + GAP, background: r === water[c] ? 'linear-gradient(#bdf1ff 0 8%, #2ea3e0 9%)' : '#2492d0' }} />
      ))}

      {/* Clipped, so blocks come in from the edge of the board rather than over the panels */}
      <div className="absolute overflow-hidden" style={{ left: -3, right: -3, top: -3, bottom: -3 }}>
        {board.map((row, r) => row.map((cell, c) => {
          if (cell.type === 'hole') return null;
          const key = `${r},${c}`;
          return (
            <div
              key={cell.id}
              data-cell={key}
              className={`absolute cursor-pointer ${hintCells?.has(key) ? 'animate-hint' : ''}`}
              style={{ left: c * step + 3, top: r * step + 3, width: size, height: size, zIndex: cell.type === 'fridge' || cell.type === 'rack' ? 1 : undefined }}
              onClick={() => onCellClick(r, c)}
            >
              <GameCell
                cell={cell} size={size} step={step} makes={makes.get(key)} paired={paired.has(key)}
                bottles={cell.type === 'rack' && cell.part === 0 ? [cell, board[r][c + 1], board[r + 1][c], board[r + 1][c + 1]].map(x => x.want) : undefined}
              />
            </div>
          );
        }))}
      </div>

      {aiming && <div className="absolute pointer-events-none rounded-xl animate-aim" style={{ inset: -FRAME - 3 }} />}

      <div className="absolute inset-0 z-20 pointer-events-none">
        {fx.slice(0, 40).map((f, i) => <Effect key={`${f.kind}${f.row},${f.col},${i}`} fx={f} size={size} step={step} width={width} height={height} />)}
      </div>

      {shots.map(({ from, to }, i) => {
        const dx = (to[1] - from[1]) * step;
        const dy = (to[0] - from[0]) * step;
        return (
          <div
            key={`${from}-${to}`}
            className="absolute z-30 pointer-events-none animate-shot"
            style={{
              left: from[1] * step, top: from[0] * step, width: size, height: size,
              animationDuration: `${SHOT_FLIGHT_MS - (i % 3) * 50}ms`,
              '--dx': `${dx}px`, '--dy': `${dy}px`, '--rot': `${Math.atan2(dy, dx) * 180 / Math.PI + 90}deg`,
            } as React.CSSProperties}
          >
            <RocketIcon size={size * 0.8} />
          </div>
        );
      })}
    </div>
  );
};
