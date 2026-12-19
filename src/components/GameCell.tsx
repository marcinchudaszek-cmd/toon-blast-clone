import React from 'react';
import { Cell, CellColor, CellType } from '../game/types';
import { POWERUP_ICONS } from './icons/PowerUpIcons';
import { CrateIcon } from './icons/CrateIcon';
import { StoneIcon } from './icons/StoneIcon';
import { FireworkIcon } from './icons/FireworkIcon';
import {
  BalloonIcon, BirdIcon, COLOR_HEX, ConeIcon, DuckIcon, Emblem, FridgeIcon, IceIcon, RackIcon,
} from './icons/ThingIcons';

interface GameCellProps {
  cell: Cell;
  size: number;
  /** Distance between neighbouring cells, gap included. */
  step: number;
  /** Power-up this block's group would create when tapped. */
  makes?: CellType;
  /** Power-up touching another one: tapping sets them off together. */
  paired?: boolean;
  /** Racks only: the bottles of the whole 2x2 crate. */
  bottles?: (CellColor | undefined)[];
}

const Block: React.FC<{ color: CellColor; size: number; makes?: CellType }> = ({ color, size, makes }) => {
  const c = COLOR_HEX[color];
  const Makes = makes ? POWERUP_ICONS[makes] : null;
  return (
    <div
      className="relative w-full h-full flex items-center justify-center overflow-hidden"
      style={{
        borderRadius: size * 0.22,
        background: `linear-gradient(180deg, ${c.light} 0%, ${c.base} 32%, ${c.base} 68%, ${c.dark} 100%)`,
        boxShadow: `inset 0 -${Math.max(2, size * 0.09)}px 0 ${c.dark}, inset 0 0 0 1px ${c.edge}`,
        color: c.dark,
      }}
    >
      <div className="absolute rounded-full" style={{ top: size * 0.07, left: size * 0.13, right: size * 0.13, height: size * 0.13, background: 'rgba(255,255,255,0.5)' }} />
      {Makes
        ? <div className="animate-makes" style={{ filter: 'grayscale(1) brightness(1.75)', opacity: 0.92 }}><Makes size={size * 0.66} /></div>
        : <Emblem color={color} size={size * 0.72} className="relative" />}
    </div>
  );
};

export const GameCell: React.FC<GameCellProps> = React.memo(({ cell, size, step, makes, paired, bottles }) => {
  const { type } = cell;

  if (cell.exploding && type === 'empty') {
    const c = cell.color ? COLOR_HEX[cell.color] : { light: '#fff', base: '#ffe3a3' };
    return <div className="animate-explode w-full h-full" style={{ borderRadius: size * 0.22, background: `radial-gradient(circle, #fff 10%, ${c.light} 40%, ${c.base})` }} />;
  }

  let art: React.ReactNode = null;
  let motion = '';
  switch (type) {
    case 'normal': art = <Block color={cell.color!} size={size} makes={makes} />; break;
    case 'ice': art = <><Block color={cell.color!} size={size} /><IceIcon size={size} className="absolute inset-0" /></>; break;
    case 'rocket': case 'bomb': case 'disco': {
      const Art = POWERUP_ICONS[type];
      art = (
        <div className="relative flex items-center justify-center w-full h-full">
          <div className={`absolute inset-0 rounded-full ${paired ? 'animate-paired' : 'bg-white/20'}`} />
          <div className={type === 'disco' ? 'animate-rock' : ''} style={cell.dir === 'h' ? { transform: 'rotate(90deg)' } : undefined}>
            <Art size={size * 1.02} tint={cell.color ?? undefined} />
          </div>
        </div>
      );
      break;
    }
    case 'crate': art = <CrateIcon size={size} cracked={(cell.hp ?? 2) <= 1} />; break;
    case 'stone': art = <StoneIcon size={size} />; break;
    case 'balloon': art = <BalloonIcon size={size} className="animate-rock" />; break;
    case 'firework': art = <FireworkIcon size={size * 0.96} />; break;
    case 'duck': art = <DuckIcon size={size} className="animate-bob" />; break;
    case 'cone': art = <ConeIcon size={size * 0.96} />; break;
    case 'wire': case 'bird':
      art = (
        <>
          <div className="absolute" style={{ left: -2, right: -2, bottom: size * 0.04, height: size * 0.11, borderRadius: 3, background: 'linear-gradient(#ffe066,#e39a05)', boxShadow: '0 2px 0 #7a4a00' }} />
          {type === 'bird' && <BirdIcon size={size * 0.96} cap={(cell.hp ?? 1) > 1} className="relative" />}
          {cell.exploding && <div className="absolute inset-0 rounded-full bg-white animate-explode" />}
        </>
      );
      break;
    // A 2x2 fixture is drawn once, by its top-left quadrant
    case 'fridge': case 'rack':
      if (cell.part === 0) {
        const big = size + step;
        art = (
          <div key={type === 'fridge' ? cell.hp : bottles?.join()} className="absolute top-0 left-0 animate-bump" style={{ width: big, height: big }}>
            {type === 'fridge' ? <FridgeIcon size={big} hp={cell.hp ?? 1} /> : <RackIcon size={big} bottles={bottles ?? []} />}
          </div>
        );
      }
      break;
  }

  const fall = (cell.fallDistance ?? 0) * step;
  if (fall > 0) motion = 'animate-cell-fall';
  else if (cell.slid) motion = 'animate-slide';
  else if (cell.new) motion = 'animate-bounce-in';

  return (
    <div
      className={`relative w-full h-full flex items-center justify-center ${motion}`}
      style={{
        '--fall-dist': `${fall}px`, '--step': `${step}px`,
        ...(fall > 0 ? { animationDuration: `${Math.min(480, 190 + (cell.fallDistance ?? 0) * 45)}ms` } : {}),
      } as React.CSSProperties}
    >
      {art}
    </div>
  );
});
