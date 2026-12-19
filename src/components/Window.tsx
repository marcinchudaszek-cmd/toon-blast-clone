import React from 'react';
import { Item, ITEM_INFO, RewardPack } from '../game/rewards';
import { ItemIcon } from './icons/UiIcons';

/** The one window every dialog uses: blue board, gold rim, title on a ribbon. */
export const Window: React.FC<React.PropsWithChildren<{
  title: string; onClose?: () => void; tone?: 'hard' | 'superhard'; full?: boolean;
}>> = ({ title, onClose, tone, full, children }) => (
  <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 px-3 safe-window" onClick={onClose}>
    <div
      role="dialog" aria-modal="true" aria-label={title}
      className={`panel ${tone ? `panel-${tone}` : ''} relative w-full max-w-sm flex flex-col animate-pop-in ${full ? 'h-[86dvh]' : ''}`}
      style={{ maxHeight: '90dvh' }}
      onClick={e => e.stopPropagation()}
    >
      <h2 className="toon-text text-center text-[26px] leading-tight pt-3 pb-2 px-12">{title}</h2>
      {onClose && (
        <button onClick={onClose} aria-label="Zamknij" className="btn btn-red !absolute -top-3 -right-2 w-11 h-11 !rounded-full text-xl leading-none z-10">✕</button>
      )}
      <div className="flex-1 min-h-0 overflow-y-auto px-4 pb-5 flex flex-col">{children}</div>
    </div>
  </div>
);

export const Button: React.FC<React.PropsWithChildren<{
  onClick: () => void; color?: 'green' | 'blue' | 'red' | 'gold'; disabled?: boolean; className?: string; label?: string;
}>> = ({ onClick, color = 'green', disabled, className = '', label, children }) => (
  <button onClick={onClick} disabled={disabled} aria-label={label} className={`btn btn-${color} ${className}`}>{children}</button>
);

/** What a reward pack holds, as icons with amounts. */
export const PackRow: React.FC<{ pack: RewardPack; size?: number }> = ({ pack, size = 40 }) => (
  <div className="flex flex-wrap justify-center gap-x-3 gap-y-1">
    {(Object.entries(pack) as [Item, number][]).map(([item, n]) => (
      <div key={item} className="flex flex-col items-center" title={ITEM_INFO[item].label}>
        <ItemIcon item={item} size={size} />
        <span className="toon-text text-base leading-tight">{item === 'coins' ? n : `×${n}`}</span>
      </div>
    ))}
  </div>
);

/** "You got this" window, shown after any chest, set or event. */
export const RewardWindow: React.FC<{ title: string; text: string; pack: RewardPack; onClose: () => void }> = ({ title, text, pack, onClose }) => (
  <Window title={title}>
    <p className="text-center text-white/90 text-sm mb-3">{text}</p>
    <div className="field p-4 mb-5"><PackRow pack={pack} size={48} /></div>
    <Button onClick={onClose} className="py-3 text-xl"><span className="toon-text">Super!</span></Button>
  </Window>
);

export const ProgressBar: React.FC<{ value: number; goal: number; height?: number; label?: boolean }> = ({ value, goal, height = 18, label = true }) => (
  <div className="bar relative" style={{ height }}>
    <i style={{ width: `${Math.min(100, (value / goal) * 100)}%` }} />
    {label && <span className="absolute inset-0 flex items-center justify-center text-white text-xs font-bold" style={{ textShadow: '0 1px 2px #000' }}>{Math.min(value, goal)}/{goal}</span>}
  </div>
);
