import React from 'react';
import { CellColor, ObjectiveKind } from '../../game/types';
import { CrateIcon } from './CrateIcon';
import { StoneIcon } from './StoneIcon';

/** Everything that stands on the board besides blocks and power-ups. Flat fills and one dark outline, no shared ids. */

interface Props { size: number; className?: string }

const Svg: React.FC<React.PropsWithChildren<Props & { box?: string }>> = ({ size, className, box = '0 0 64 64', children }) => (
  <svg width={size} height={size} viewBox={box} className={className} aria-hidden="true">{children}</svg>
);

export const COLOR_HEX: Record<CellColor, { light: string; base: string; dark: string; edge: string }> = {
  red: { light: '#ff8a80', base: '#f0443e', dark: '#c4201f', edge: '#8f1014' },
  blue: { light: '#7cc9ff', base: '#2b8df0', dark: '#1765c4', edge: '#0d4390' },
  green: { light: '#a5ec6f', base: '#4fbf2f', dark: '#2f931b', edge: '#1c650f' },
  yellow: { light: '#fff08a', base: '#ffc91f', dark: '#e39a05', edge: '#a56602' },
  purple: { light: '#dba3ff', base: '#a44df0', dark: '#7a2bc6', edge: '#531490' },
  orange: { light: '#ffc27a', base: '#ff8a1f', dark: '#dd6206', edge: '#963d02' },
};

/** Emblem stamped on each block color, so colors can be told apart by shape as well. */
const EMBLEMS: Record<CellColor, React.ReactNode> = {
  // heart, paw, clover, sun, gem, bone
  red: <path d="M32 50C14 38 12 27 17 21c5-5 12-3 15 4 3-7 10-9 15-4 5 6 3 17-15 29z" />,
  blue: (
    <>
      <path d="M32 33c8 0 14 7 13 13-1 5-7 4-13 4s-12 1-13-4c-1-6 5-13 13-13z" />
      <ellipse cx="17" cy="30" rx="4.5" ry="6" /><ellipse cx="27" cy="20" rx="4.8" ry="6.5" />
      <ellipse cx="38" cy="20" rx="4.8" ry="6.5" /><ellipse cx="48" cy="30" rx="4.5" ry="6" />
    </>
  ),
  green: (
    <>
      <circle cx="32" cy="21" r="8.5" /><circle cx="22" cy="34" r="8.5" /><circle cx="42" cy="34" r="8.5" />
      <path d="M29 30h6l2 21H27z" />
    </>
  ),
  yellow: (
    <>
      <circle cx="32" cy="32" r="10" />
      {[0, 45, 90, 135, 180, 225, 270, 315].map(a => <rect key={a} x="29" y="12" width="6" height="8" rx="3" transform={`rotate(${a} 32 32)`} />)}
    </>
  ),
  purple: <path d="M21 16h22l9 12-20 23L12 28z" />,
  orange: <path d="M19 24a6.500 6.500 0 1 1 7 4.500h12a6.500 6.500 0 1 1 7-4.500 6.500 6.500 0 0 1 0 16 6.500 6.500 0 1 1-7-4.500H26a6.500 6.500 0 1 1-7 4.500 6.500 6.500 0 0 1 0-16z" />,
};

export const Emblem: React.FC<Props & { color: CellColor }> = ({ color, ...p }) => <Svg {...p}><g fill="currentColor">{EMBLEMS[color]}</g></Svg>;

/** A block drawn small, for goals and lists. */
export const BlockIcon: React.FC<Props & { color: CellColor }> = ({ color, ...p }) => {
  const c = COLOR_HEX[color];
  return (
    <Svg {...p}>
      <rect x="4" y="5" width="56" height="56" rx="12" fill={c.edge} />
      <rect x="4" y="3" width="56" height="53" rx="12" fill={c.base} />
      <rect x="9" y="7" width="46" height="14" rx="7" fill={c.light} opacity="0.75" />
      <g fill={c.dark} transform="translate(0 -1)">{EMBLEMS[color]}</g>
    </Svg>
  );
};

const INK = '#2b2140';

export const BirdIcon: React.FC<Props & { cap?: boolean }> = ({ cap, ...p }) => (
  <Svg {...p}>
    <g stroke={INK} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round">
      <path d="M25 54v7M36 54v7" stroke="#e07a10" strokeWidth="3.500" />
      <path d="M9 38 3 31l4 14z" fill="#e0457b" />
      <path d="M8 36C8 21 18 13 31 13s23 9 23 23-9 21-23 21S8 51 8 36z" fill="#ff6f9f" />
      <path d="M20 44c0-8 6-12 13-12s14 4 14 12-6 12-14 12-13-4-13-12z" fill="#ffe3ec" stroke="none" />
      <path d="M12 36c8-3 14 1 14 8-7 5-14 1-14-8z" fill="#d93a73" />
      <path d="M50 29l11 4-11 6z" fill="#ffb020" />
      <circle cx="32" cy="27" r="6.500" fill="#fff" /><circle cx="45" cy="27" r="6" fill="#fff" />
    </g>
    <circle cx="34" cy="28" r="3" fill={INK} /><circle cx="46" cy="28" r="3" fill={INK} />
    {cap
      ? (
        <g stroke={INK} strokeWidth="2.5" strokeLinejoin="round">
          <path d="M13 21C14 8 24 3 33 3s18 5 19 17z" fill="#37c2a1" />
          <path d="M10 22c14-5 34-5 49 0-2 4-5 4-8 3-11-3-23-3-33 0-4 1-7 1-8-3z" fill="#1d9478" />
          <circle cx="33" cy="4" r="3" fill="#ffe066" />
        </g>
      )
      : <path d="M30 13c-4-5-2-9 1-10 0 3 2 4 4 3 0 3-1 6-3 7z" fill="#e0457b" stroke={INK} strokeWidth="2" strokeLinejoin="round" />}
  </Svg>
);

export const BottleIcon: React.FC<Props & { color?: CellColor }> = ({ color, ...p }) => {
  const c = color ? COLOR_HEX[color] : { light: '#d5f4ff', base: '#6ed1f2', dark: '#2fa3cc', edge: '#1b6f90' };
  return (
    <Svg {...p}>
      <g stroke={c.edge} strokeWidth="2.5" strokeLinejoin="round">
        <rect x="25" y="3" width="14" height="8" rx="2.500" fill="#f5f0e0" />
        <path d="M26 11h12v9c0 5 10 7 10 17v18c0 4-3 6-6 6H22c-3 0-6-2-6-6V37c0-10 10-12 10-17z" fill={c.base} />
      </g>
      <path d="M16 38h32v12H16z" fill="#fffaf0" stroke={c.edge} strokeWidth="2" />
      <circle cx="32" cy="44" r="4.500" fill={c.dark} />
      <path d="M22 30c1-4 5-5 6-9" stroke="#fff" strokeWidth="3.500" strokeLinecap="round" fill="none" opacity="0.8" />
    </Svg>
  );
};

export const ConeIcon: React.FC<Props> = p => (
  <Svg {...p}>
    <g stroke={INK} strokeWidth="2.5" strokeLinejoin="round">
      <path d="M18 32h28L32 62z" fill="#e9a04b" />
      <path d="m24 33 14 14M40 33 26 47M32 33l9 9M32 33l-9 9" stroke="#b36a1c" strokeWidth="2" />
      <path d="M13 32c-3-6 1-11 5-12 0-9 7-16 14-16s14 7 14 16c4 1 8 6 5 12-3 4-8 3-10 1-3 4-6 4-9 1-3 3-6 3-9-1-2 2-7 3-10-1z" fill="#ff9ec4" />
      <circle cx="33" cy="5" r="4.500" fill="#e8323c" />
    </g>
    <path d="M22 18c1-4 4-7 7-8" stroke="#fff" strokeWidth="3.500" strokeLinecap="round" fill="none" opacity="0.85" />
    <g strokeWidth="2.600" strokeLinecap="round"><path d="m36 16 3 2" stroke="#3aa8f0" /><path d="m28 24 3-1" stroke="#ffe066" /><path d="m41 24 1 3" stroke="#6bd04a" /></g>
  </Svg>
);

export const DuckIcon: React.FC<Props> = p => (
  <Svg {...p}>
    <g stroke="#7a4a00" strokeWidth="2.500" strokeLinejoin="round">
      <path d="M6 37c5 3 9 2 13-1 3-2 5-5 4-9a14 14 0 1 1 25 3c8 4 12 11 9 18-3 8-12 11-24 11S8 56 5 47c-1-4 0-8 1-10z" fill="#ffd633" />
      <path d="M48 22c6-2 11 0 13 3-3 5-9 6-14 4z" fill="#ff8a1f" />
      <path d="M20 43c6-5 16-5 22 1-5 8-18 9-22-1z" fill="#f2b100" />
    </g>
    <circle cx="40" cy="18" r="3.500" fill={INK} /><circle cx="41.200" cy="16.800" r="1.200" fill="#fff" />
    <ellipse cx="31" cy="12" rx="5" ry="3" fill="#fff" opacity="0.6" transform="rotate(-30 31 12)" />
  </Svg>
);

export const BalloonIcon: React.FC<Props> = p => (
  <Svg {...p}>
    <path d="M32 47c-4 6 4 8 0 16" stroke="#7b5a86" strokeWidth="2.500" fill="none" strokeLinecap="round" />
    <g stroke="#8c1247" strokeWidth="2.500" strokeLinejoin="round">
      <path d="M32 46c-12-5-19-14-19-25C13 10 21 2 32 2s19 8 19 19c0 11-7 20-19 25z" fill="#f5398a" />
      <path d="m27 50 5-5 5 5z" fill="#c81e68" />
    </g>
    <ellipse cx="24" cy="15" rx="5" ry="8" fill="#fff" opacity="0.65" transform="rotate(25 24 15)" />
  </Svg>
);

export const IceIcon: React.FC<Props> = p => (
  <Svg {...p}>
    <rect x="4" y="4" width="56" height="56" rx="11" fill="#bdeeff" fillOpacity="0.72" stroke="#5fc4ec" strokeWidth="3" />
    <path d="M10 22 24 8M10 34 36 8" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity="0.85" />
    <path d="m38 56 6-12-7-7 5-9M44 44l13-5" stroke="#4fb4e0" strokeWidth="2.500" fill="none" strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
);

/** 2x2 fridge; `hp` 3 is shut tight, 1 is wide open. */
export const FridgeIcon: React.FC<Props & { hp: number }> = ({ hp, ...p }) => (
  <Svg {...p} box="0 0 128 128">
    <g stroke="#15506b" strokeWidth="4" strokeLinejoin="round">
      <rect x="8" y="5" width="112" height="116" rx="16" fill="#1f88ad" />
      <rect x="17" y="13" width="94" height="99" rx="10" fill={hp <= 1 ? '#e7fbff' : '#8fe3f7'} />
    </g>
    {hp <= 2 && (
      <g transform="translate(64 64)">
        {[[-24, -24], [24, -24], [-24, 24], [24, 24]].map(([x, y]) => (
          <g key={`${x}${y}`} transform={`translate(${x} ${y}) scale(0.62)`}>
            <path d="M-14 0h28L0 30z" fill="#e9a04b" stroke={INK} strokeWidth="3" /><circle cx="0" cy="-10" r="16" fill="#ff9ec4" stroke={INK} strokeWidth="3" />
          </g>
        ))}
      </g>
    )}
    {hp >= 3 && (
      <g stroke="#15506b" strokeWidth="4" strokeLinejoin="round">
        <rect x="17" y="13" width="94" height="40" rx="10" fill="#4cc9ea" />
        <rect x="17" y="53" width="94" height="59" rx="10" fill="#36b4d9" />
        <rect x="92" y="25" width="8" height="18" rx="4" fill="#f4fdff" /><rect x="92" y="62" width="8" height="28" rx="4" fill="#f4fdff" />
        <path d="M27 28c0-5 3-8 8-8h26" stroke="#e7fbff" strokeLinecap="round" fill="none" />
      </g>
    )}
    {hp === 2 && (
      <g stroke="#15506b" strokeWidth="4" strokeLinejoin="round">
        <path d="M17 23c0-6 4-10 10-10h34v99H27c-6 0-10-4-10-10z" fill="#4cc9ea" /><rect x="46" y="50" width="8" height="28" rx="4" fill="#f4fdff" />
      </g>
    )}
    {hp <= 1 && <path d="M22 98c12-10 22 6 34-3s22 8 34 0 14 2 16 6" stroke="#9edff0" strokeWidth="7" fill="none" strokeLinecap="round" />}
  </Svg>
);

/** 2x2 crate of bottles; a missing color is a bottle already taken. */
export const RackIcon: React.FC<Props & { bottles: (CellColor | undefined)[] }> = ({ bottles, ...p }) => (
  <Svg {...p} box="0 0 128 128">
    <g stroke="#5e3208" strokeWidth="4" strokeLinejoin="round">
      <rect x="6" y="8" width="116" height="114" rx="12" fill="#b9722c" />
      <rect x="15" y="16" width="98" height="97" rx="8" fill="#5a3212" />
    </g>
    {bottles.map((color, i) => color && (
      <g key={i} transform={`translate(${i % 2 ? 66 : 14} ${i > 1 ? 63 : 13})`}><BottleIcon size={48} color={color} /></g>
    ))}
    <path d="M64 16v97M15 64h98" stroke="#d99548" strokeWidth="7" />
    <path d="M6 108h116v4c0 6-4 10-10 10H16c-6 0-10-4-10-10z" fill="#d48a3d" stroke="#5e3208" strokeWidth="4" strokeLinejoin="round" />
    <circle cx="16" cy="115" r="3" fill="#5e3208" /><circle cx="112" cy="115" r="3" fill="#5e3208" />
  </Svg>
);

export const ObjectiveIcon: React.FC<Props & { kind: ObjectiveKind }> = ({ kind, size, className }) => {
  switch (kind) {
    case 'crate': return <CrateIcon size={size} cracked={false} className={className} />;
    case 'stone': return <StoneIcon size={size} className={className} />;
    case 'ice': return <IceIcon size={size} className={className} />;
    case 'balloon': return <BalloonIcon size={size} className={className} />;
    case 'duck': return <DuckIcon size={size} className={className} />;
    case 'bottle': return <BottleIcon size={size} className={className} />;
    case 'cone': return <ConeIcon size={size} className={className} />;
    case 'bird': return <BirdIcon size={size} className={className} />;
  }
};

export const OBJECTIVE_LABEL: Record<ObjectiveKind, string> = {
  crate: 'skrzynie', ice: 'lód', balloon: 'balony', duck: 'kaczki', stone: 'kamienie', bottle: 'butelki', cone: 'lody', bird: 'ptaszki',
};
