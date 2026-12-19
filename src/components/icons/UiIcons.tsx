import React from 'react';
import { Item } from '../../game/rewards';
import { BombIcon, DiscoIcon, RocketIcon } from './PowerUpIcons';

interface Props { size: number; className?: string }

const Svg: React.FC<React.PropsWithChildren<Props>> = ({ size, className, children }) => (
  <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden="true">{children}</svg>
);
const INK = '#2b2140';
const line = { stroke: INK, strokeWidth: 2.5, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };

/** Benek the beagle, the face of the game. */
export const Beagle: React.FC<Props & { mood?: 'happy' | 'sad' }> = ({ mood = 'happy', ...p }) => (
  <Svg {...p}>
    <g {...line}>
      <path d="M18 44h28l4 20H14z" fill="#e33b3b" />
      <path d="M21 50h22" stroke="#ffd633" strokeWidth="4" />
      <path d="M32 6c14 0 20 9 20 22 0 14-8 22-20 22S12 42 12 28C12 15 18 6 32 6z" fill="#c9803c" />
      <path d="M32 6c5 0 6 6 6 13s6 9 8 15c1 10-6 16-14 16s-15-6-14-16c2-6 8-8 8-15S27 6 32 6z" fill="#fff6e8" />
      <path d="M15 13C5 14 1 26 3 38c1 6 7 7 10 2 3-6 2-16 5-23z" fill="#7a4420" />
      <path d="M49 13c10 1 14 13 12 25-1 6-7 7-10 2-3-6-2-16-5-23z" fill="#7a4420" />
      <ellipse cx="32" cy="32" rx="6" ry="4.500" fill={INK} />
    </g>
    <ellipse cx="22.500" cy="24" rx="4" ry="5" fill="#fff" /><ellipse cx="41.500" cy="24" rx="4" ry="5" fill="#fff" />
    <circle cx="23.500" cy="25" r="2.700" fill={INK} /><circle cx="40.500" cy="25" r="2.700" fill={INK} />
    <circle cx="24.500" cy="24" r="1" fill="#fff" /><circle cx="41.500" cy="24" r="1" fill="#fff" />
    <ellipse cx="30" cy="30.500" rx="2" ry="1.200" fill="#fff" opacity="0.7" />
    {mood === 'happy' ? (
      <g {...line}><path d="M24 39c3 4 13 4 16 0-1 8-15 8-16 0z" fill="#8f1f2c" /><path d="M29 42h6v5a3 3 0 0 1-6 0z" fill="#ff7d92" strokeWidth="1.800" /></g>
    ) : (
      <g {...line} fill="none"><path d="M25 44c3-4 11-4 14 0" /><path d="m17 17 8 2M47 17l-8 2" /><path d="M20 31c-3 4-2 7 0 7s3-3 0-7z" fill="#6fc9ff" strokeWidth="1.500" /></g>
    )}
  </Svg>
);

export const CoinIcon: React.FC<Props> = p => (
  <Svg {...p}>
    <circle cx="32" cy="34" r="27" fill="#b36b00" /><circle cx="32" cy="31" r="27" fill="#ffc91f" stroke="#a56602" strokeWidth="2.500" />
    <circle cx="32" cy="31" r="19" fill="#ffdd5c" stroke="#e39a05" strokeWidth="3" />
    <g fill="#c07a05"><ellipse cx="32" cy="36" rx="8" ry="6.500" /><circle cx="22" cy="28" r="3.300" /><circle cx="28.500" cy="22.500" r="3.500" /><circle cx="36" cy="22.500" r="3.500" /><circle cx="42" cy="28" r="3.300" /></g>
  </Svg>
);

export const HeartIcon: React.FC<Props & { broken?: boolean }> = ({ broken, ...p }) => (
  <Svg {...p}>
    <path d="M32 59C8 43 3 29 8 18 13 7 27 6 32 17 37 6 51 7 56 18c5 11 0 25-24 41z" fill="#f0353f" stroke="#8f1014" strokeWidth="3" strokeLinejoin="round" />
    <ellipse cx="19" cy="20" rx="6" ry="4" fill="#fff" opacity="0.6" transform="rotate(-35 19 20)" />
    {broken && <path d="m34 14-7 11 10 7-8 10 4 15" stroke="#4d060b" strokeWidth="4" fill="none" strokeLinejoin="round" strokeLinecap="round" />}
  </Svg>
);

export const StarIcon: React.FC<Props & { on?: boolean }> = ({ on = true, ...p }) => (
  <Svg {...p}>
    <path d="m32 4 8.500 18 19.500 2.500-14.300 13.600L49.500 58 32 48.300 14.500 58l3.800-19.900L4 24.500 23.500 22z"
      fill={on ? '#ffcf24' : '#33517f'} stroke={on ? '#a56602' : '#1c3257'} strokeWidth="3" strokeLinejoin="round" />
    {on && <path d="m32 11 5.500 13-9 1z" fill="#fff6bf" />}
  </Svg>
);

export const GearIcon: React.FC<Props> = p => (
  <Svg {...p}>
    <g fill="currentColor">
      {[0, 45, 90, 135, 180, 225, 270, 315].map(a => <rect key={a} x="26" y="5" width="12" height="14" rx="3" transform={`rotate(${a} 32 32)`} />)}
      <path fillRule="evenodd" d="M32 13a19 19 0 1 1 0 38 19 19 0 0 1 0-38zm0 11a8 8 0 1 0 0 16 8 8 0 0 0 0-16z" />
    </g>
  </Svg>
);

export const HammerIcon: React.FC<Props> = p => (
  <Svg {...p}>
    <g {...line} transform="rotate(38 32 32)">
      <rect x="28" y="24" width="9" height="38" rx="4" fill="#d48a3d" />
      <path d="M11 7h34c5 0 9 4 9 9s-4 9-9 9H11z" fill="#8fa3b8" /><rect x="8" y="5" width="11" height="22" rx="3" fill="#c5d3e0" />
      <path d="M24 12h20" stroke="#e8f0f7" strokeWidth="3" />
    </g>
  </Svg>
);

export const GloveIcon: React.FC<Props> = p => (
  <Svg {...p}>
    <g {...line}>
      <path d="M3 24h11M1 33h11M3 42h11" stroke="#7cc9ff" strokeWidth="4" />
      <path d="M17 21h10v25H17z" fill="#fff6e8" />
      <path d="M27 18c4-7 14-9 23-6 10 3 13 12 12 21-1 12-9 18-19 18-9 0-13-2-16-5z" fill="#f0443e" />
      <path d="M33 20c2 8 10 9 18 6" fill="none" /><path d="M36 16c4-2 8-2 12-1" stroke="#ff9d95" strokeWidth="3.500" fill="none" />
    </g>
  </Svg>
);

export const AnvilIcon: React.FC<Props> = p => (
  <Svg {...p}>
    <g {...line}>
      <path d="M22 1v9M32 0v11M42 1v9" stroke="#7cc9ff" strokeWidth="4" />
      <path d="M4 18h50c4 0 7 3 7 6-6 1-11 4-14 9-3 4-2 8 2 11v4H18v-4c4-3 5-8 1-11C13 29 6 28 4 18z" fill="#5b6b86" />
      <path d="M11 48h42v12H11z" fill="#43506a" /><path d="M12 23h34" stroke="#a9b9d1" strokeWidth="3.500" />
    </g>
  </Svg>
);

export const DiceIcon: React.FC<Props> = p => (
  <Svg {...p}>
    <g {...line}>
      <path d="m32 4 26 13v30L32 61 6 47V17z" fill="#8b4df0" /><path d="m32 4 26 13-26 14L6 17z" fill="#c9a3ff" /><path d="M32 31v30l26-14V17z" fill="#6a2fd0" />
    </g>
    <g fill="#fff"><ellipse cx="32" cy="17.500" rx="5" ry="3" /><ellipse cx="14" cy="28" rx="2.600" ry="4" /><ellipse cx="24" cy="48" rx="2.600" ry="4" /><ellipse cx="19" cy="38" rx="2.600" ry="4" /><ellipse cx="40" cy="47" rx="2.600" ry="4" /><ellipse cx="51" cy="29" rx="2.600" ry="4" /></g>
  </Svg>
);

const ITEMS: Record<Item, React.FC<Props>> = {
  hammer: HammerIcon, glove: GloveIcon, anvil: AnvilIcon, dice: DiceIcon, rocket: RocketIcon, bomb: BombIcon, disco: DiscoIcon, coins: CoinIcon,
};
export const ItemIcon: React.FC<Props & { item: Item }> = ({ item, ...p }) => React.createElement(ITEMS[item], p);

// ── Tabs and menu ──

export const ShopIcon: React.FC<Props> = p => (
  <Svg {...p}><g {...line}>
    <path d="M10 28h44v30H10z" fill="#ffe9c9" /><rect x="34" y="36" width="13" height="22" fill="#b9722c" /><rect x="16" y="36" width="13" height="11" fill="#7cc9ff" />
    <path d="M9 8h46l6 18c0 5-9 7-11 1-2 6-10 6-12 0-2 6-10 6-12 0-2 6-10 6-12 0-2 6-11 4-11-1z" fill="#f0443e" />
    <path d="m20 9-6 17M32 9v17M44 9l6 17" stroke="#fff" strokeWidth="4" />
  </g></Svg>
);
export const CardsIcon: React.FC<Props> = p => (
  <Svg {...p}><g {...line}>
    <rect x="12" y="10" width="30" height="42" rx="5" fill="#7cc9ff" transform="rotate(-12 27 31)" /><rect x="24" y="12" width="31" height="44" rx="5" fill="#fff6e8" transform="rotate(8 39 34)" />
    <path d="m40 22 3.500 7.500 8 1-6 5.500 1.600 8-7-4-7.300 4 1.700-8-6-5.500 8-1z" fill="#ffcf24" strokeWidth="2" />
  </g></Svg>
);
export const HomeIcon: React.FC<Props> = p => (
  <Svg {...p}><g {...line}>
    <path d="M12 30h40v28H12z" fill="#fff6e8" /><path d="M4 32 32 6l28 26-6 4-22-20-22 20z" fill="#f0443e" /><path d="M25 58V45a7 7 0 0 1 14 0v13z" fill="#7a4420" />
  </g></Svg>
);
export const TownIcon: React.FC<Props> = p => (
  <Svg {...p}><g {...line}>
    <rect x="5" y="28" width="20" height="30" fill="#ffb84d" /><rect x="39" y="24" width="20" height="34" fill="#7cc9ff" /><rect x="20" y="10" width="24" height="48" fill="#ff8fb0" />
    <path d="M28 20h8M28 30h8M28 40h8" stroke="#fff" strokeWidth="5" /><path d="M11 38h7M11 47h7M48 34h6M48 44h6" stroke="#fff" strokeWidth="4" />
  </g></Svg>
);
export const CupIcon: React.FC<Props> = p => (
  <Svg {...p}><g {...line}>
    <path d="M16 12H5c0 14 5 21 14 21M48 12h11c0 14-5 21-14 21" fill="none" stroke="#a56602" strokeWidth="6" /><path d="M16 12H5c0 14 5 21 14 21M48 12h11c0 14-5 21-14 21" fill="none" stroke="#ffc91f" strokeWidth="3" />
    <path d="M14 6h36c1 21-5 34-18 34S13 27 14 6z" fill="#ffc91f" /><path d="M28 39h8v10h-8z" fill="#e39a05" /><path d="M18 49h28v10H18z" fill="#f0443e" />
    <path d="M21 12c0 9 2 14 5 18" stroke="#fff6bf" strokeWidth="4" fill="none" />
  </g></Svg>
);
export const GiftIcon: React.FC<Props> = p => (
  <Svg {...p}><g {...line}>
    <path d="M9 30h46v29H9z" fill="#f0443e" /><path d="M5 19h54v12H5z" fill="#ff6b63" /><path d="M27 19h10v40H27z" fill="#ffcf24" />
    <path d="M32 18C20 18 14 13 17 7c4-6 13-1 15 11 2-12 11-17 15-11 3 6-3 11-15 11z" fill="#ffcf24" />
  </g></Svg>
);
export const ChestIcon: React.FC<Props> = p => (
  <Svg {...p}><g {...line}>
    <path d="M6 30h52v28H6z" fill="#b9722c" /><path d="M6 30c0-14 6-21 16-21h20c10 0 16 7 16 21z" fill="#d48a3d" /><path d="M6 29h52v7H6z" fill="#ffcf24" />
    <path d="M14 11v47M50 11v47" stroke="#ffcf24" strokeWidth="5" /><rect x="25" y="25" width="14" height="17" rx="3" fill="#ffe680" /><path d="M32 31v5" strokeWidth="3.500" />
  </g></Svg>
);
export const MapIcon: React.FC<Props> = p => (
  <Svg {...p}><g {...line}>
    <path d="m5 14 18-7 18 7 18-7v43l-18 7-18-7-18 7z" fill="#a5ec6f" /><path d="M23 7v43M41 14v43" /><path d="M11 42c8-12 14 4 22-8 6-8 10-4 16-12" fill="none" stroke="#e07a10" strokeWidth="4" strokeDasharray="5 6" />
    <path d="M50 12c5 0 7 4 7 7 0 5-7 11-7 11s-7-6-7-11c0-3 2-7 7-7z" fill="#f0443e" />
  </g></Svg>
);
