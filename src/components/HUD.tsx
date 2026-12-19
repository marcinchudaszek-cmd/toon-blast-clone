import React from 'react';
import { BoosterType, CellColor, ObjectiveKind, Objectives, Targets } from '../game/types';
import { BOOSTERS, ITEM_INFO } from '../game/rewards';
import { BlockIcon, ObjectiveIcon, OBJECTIVE_LABEL } from './icons/ThingIcons';
import { Beagle, GearIcon, ItemIcon, StarIcon } from './icons/UiIcons';

/** Goals with what is left of each; a tick once done. */
export const GoalList: React.FC<{ targets: Targets; objectives: Objectives; size?: number; onField?: boolean }> = ({ targets, objectives, size = 34, onField }) => {
  const goals = [
    ...(Object.entries(targets) as [CellColor, number][]).map(([k, n]) => ({ k, n, title: 'klocki', icon: <BlockIcon color={k} size={size} /> })),
    ...(Object.entries(objectives) as [ObjectiveKind, number][]).map(([k, n]) => ({ k, n, title: OBJECTIVE_LABEL[k], icon: <ObjectiveIcon kind={k} size={size} /> })),
  ];
  return (
    <div className="flex items-center justify-center gap-3">
      {goals.map(g => (
        <div key={g.k} className="flex flex-col items-center" title={g.title} aria-label={`${g.title}: ${g.n}`}>
          {g.icon}
          <span className={`font-bold leading-none mt-0.5 text-lg ${g.n <= 0 ? 'text-green-600' : onField ? 'text-[#5a3a1c]' : 'text-white'}`}>
            {g.n <= 0 ? '✓' : g.n}
          </span>
        </div>
      ))}
    </div>
  );
};

/** Score bar with the three star marks. */
const StarBar: React.FC<{ score: number; stars: readonly number[] }> = ({ score, stars }) => {
  const top = stars[2] * 1.06;
  return (
    <div className="relative mx-1 mt-2" style={{ height: 24 }} aria-label={`Wynik ${score}`}>
      <div className="bar absolute inset-x-0 top-[5px]" style={{ height: 15, boxShadow: '0 0 0 2px #ffcf6b, inset 0 2px 3px rgba(0,0,0,0.5)' }}>
        <i style={{ width: `${Math.min(100, (score / top) * 100)}%` }} />
      </div>
      {stars.map(s => (
        <div key={s} className={`absolute top-0 -translate-x-1/2 ${score >= s ? 'animate-bump' : ''}`} style={{ left: `${(s / top) * 100}%` }}>
          <StarIcon size={25} on={score >= s} />
        </div>
      ))}
    </div>
  );
};

export const HUD: React.FC<{
  level: number; score: number; moves: number; targets: Targets; objectives: Objectives; stars: readonly number[]; difficulty?: 'hard' | 'superhard';
}> = ({ level, score, moves, targets, objectives, stars, difficulty }) => (
  <div className="w-full max-w-md relative z-10">
    <div className="flex items-stretch gap-1.5">
      <div className="relative shrink-0 self-center">
        <div className="rounded-full overflow-hidden flex items-end justify-center" style={{ width: 74, height: 74, background: 'radial-gradient(circle at 50% 30%, #bdf1ff, #3aa0e8)', border: '4px solid #ffcf6b', boxShadow: '0 0 0 2px #15306e, 0 4px 0 2px #15306e' }}>
          <Beagle size={64} mood={moves <= 3 ? 'sad' : 'happy'} />
        </div>
        <span className="panel !rounded-full !border-2 absolute -bottom-2 left-1/2 -translate-x-1/2 px-2 text-white text-xs font-bold whitespace-nowrap">Poz. {level}</span>
      </div>
      <div className={`panel ${difficulty ? `panel-${difficulty}` : ''} flex-1 px-2 pb-1.5 flex flex-col`}>
        <span className="toon-text text-center text-sm leading-tight" style={{ '--outline': '3px' } as React.CSSProperties}>
          {difficulty === 'superhard' ? 'Cel · bardzo trudny' : difficulty === 'hard' ? 'Cel · trudny' : 'Cel'}
        </span>
        <div className="field flex-1 flex items-center justify-center py-1"><GoalList targets={targets} objectives={objectives} size={32} onField /></div>
      </div>
      <div className="panel w-[74px] px-1.5 pb-1.5 flex flex-col">
        <span className="toon-text text-center text-sm leading-tight" style={{ '--outline': '3px' } as React.CSSProperties}>Ruchy</span>
        <div className="field flex-1 flex items-center justify-center">
          <span key={moves} className={`text-[32px] leading-none font-bold animate-bump ${moves <= 5 ? 'text-red-600' : ''}`}>{moves}</span>
        </div>
      </div>
    </div>
    <StarBar score={score} stars={stars} />
  </div>
);

/** Bottom bar: settings and the four in-level boosters. */
export const BoosterBar: React.FC<{
  owned: Record<BoosterType, number>; active: BoosterType | null; enabled: boolean;
  onPick: (b: BoosterType) => void; onSettings: () => void;
}> = ({ owned, active, enabled, onPick, onSettings }) => (
  <div className="w-full max-w-md relative z-10 flex items-center justify-between gap-1.5">
    <button onClick={onSettings} aria-label="Pauza i ustawienia" className="btn btn-blue w-12 h-12 !rounded-full flex items-center justify-center"><GearIcon size={28} /></button>
    {BOOSTERS.map(b => {
      const empty = owned[b] <= 0;
      return (
        <button
          key={b} onClick={() => onPick(b)} disabled={!enabled || empty} aria-pressed={active === b}
          aria-label={`${ITEM_INFO[b].label}, masz ${owned[b]}`}
          className={`panel relative flex items-center justify-center w-[62px] h-[60px] transition-transform ${active === b ? 'scale-110 animate-aim' : ''} ${empty ? 'opacity-50' : ''}`}
        >
          <ItemIcon item={b} size={44} />
          <span className="absolute -bottom-2 -right-1 min-w-6 h-6 px-1 rounded-full bg-[#45ad22] border-2 border-white text-white text-sm font-bold flex items-center justify-center">{owned[b]}</span>
        </button>
      );
    })}
  </div>
);
