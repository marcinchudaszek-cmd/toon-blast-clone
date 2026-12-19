import React, { useState } from 'react';
import { LevelConfig, Objectives, Targets } from '../game/types';
import { ITEM_INFO, MILESTONE_PACK, START_BOOSTERS, StartBooster, streakGift } from '../game/rewards';
import { WinSummary } from '../game/useGame';
import { WeeklyEventDef, EventState } from '../game/events';
import { Button, PackRow, ProgressBar, Window } from './Window';
import { GoalList } from './HUD';
import { Beagle, CoinIcon, HeartIcon, ItemIcon, StarIcon } from './icons/UiIcons';

/** Three win-streak steps; each one adds a free power-up to the next start. */
export const StreakRow: React.FC<{ streak: number }> = ({ streak }) => {
  const steps = streakGift(3);
  return (
    <div className="field px-3 py-2">
      <p className="text-center font-bold text-sm mb-1">Seria zwycięstw {Math.min(streak, 3)}/3</p>
      <div className="flex items-center justify-between px-2">
        {steps.map((b, i) => (
          <React.Fragment key={b}>
            {i > 0 && <div className={`flex-1 h-2 rounded ${streak > i ? 'bg-[#45ad22]' : 'bg-[#d9bf95]'}`} />}
            <div className={`rounded-full p-1.5 border-[3px] ${streak > i ? 'border-[#45ad22] bg-[#dff7c8]' : 'border-[#d9bf95] bg-[#f5e3c0] grayscale opacity-70'}`}><ItemIcon item={b} size={30} /></div>
          </React.Fragment>
        ))}
      </div>
      <p className="text-center text-xs mt-1">{streak > 0 ? 'Te power-upy dostajesz na start za darmo' : 'Wygraj, a następny poziom zaczniesz z darmową rakietą'}</p>
    </div>
  );
};

/** Power-ups to take into the level. */
const StartPicker: React.FC<{ owned: Record<StartBooster, number>; picked: StartBooster[]; onToggle: (b: StartBooster) => void }> = ({ owned, picked, onToggle }) => (
  <>
    <p className="text-center text-white font-bold text-sm mt-3 mb-2">Wybierz dopalacze</p>
    <div className="flex justify-center gap-3 mb-5">
      {START_BOOSTERS.map(b => {
        const on = picked.includes(b);
        return (
          <button
            key={b} onClick={() => onToggle(b)} disabled={owned[b] <= 0} aria-pressed={on} aria-label={`${ITEM_INFO[b].label}, masz ${owned[b]}`}
            className={`relative field w-[76px] h-[76px] flex items-center justify-center border-4 ${on ? 'border-[#45ad22] bg-[#dff7c8]' : 'border-[#e0c08c]'} ${owned[b] <= 0 ? 'grayscale opacity-60' : ''}`}
          >
            <ItemIcon item={b} size={50} />
            <span className={`absolute -bottom-2 -right-2 min-w-7 h-7 px-1 rounded-full border-2 border-white text-white font-bold flex items-center justify-center ${on ? 'bg-[#45ad22]' : 'bg-[#2b83e0]'}`}>{on ? '✓' : owned[b]}</span>
          </button>
        );
      })}
    </div>
  </>
);

const DIFFICULTY = { hard: 'Trudny poziom', superhard: 'Bardzo trudny poziom' };

export const StartWindow: React.FC<{
  config: LevelConfig; streak: number; owned: Record<StartBooster, number>; onStart: (picked: StartBooster[]) => void; onClose: () => void;
}> = ({ config, streak, owned, onStart, onClose }) => {
  const [picked, setPicked] = useState<StartBooster[]>([]);
  return (
    <Window title={`Poziom ${config.level}`} tone={config.difficulty} onClose={onClose}>
      <p className="text-center text-white/90 font-semibold -mt-1 mb-2">
        {config.name}{config.difficulty && <span className="block text-yellow-200 text-sm">{DIFFICULTY[config.difficulty]}: większa nagroda</span>}
      </p>
      <div className="field px-3 py-2 mb-2"><GoalList targets={config.targets} objectives={config.goals ?? {}} size={44} onField /></div>
      <StreakRow streak={streak} />
      <StartPicker owned={owned} picked={picked} onToggle={b => setPicked(p => (p.includes(b) ? p.filter(x => x !== b) : [...p, b]))} />
      <Button onClick={() => onStart(picked)} className="py-3 text-3xl btn-call"><span className="toon-text">Graj</span></Button>
    </Window>
  );
};

export const WinWindow: React.FC<{
  level: number; score: number; last: boolean; summary: WinSummary; event: EventState; eventDef: WeeklyEventDef; onNext: () => void; onMenu: () => void; onReplay: () => void;
}> = ({ level, score, last, summary, event, eventDef, onNext, onMenu, onReplay }) => (
  <Window title={`Poziom ${level}`}>
    <div className="flex justify-center items-end gap-1 -mt-1">
      {[0, 1, 2].map(i => (
        <div key={i} className={i < summary.stars ? 'animate-pop-in' : ''} style={{ animationDelay: `${200 + i * 220}ms`, marginBottom: i === 1 ? 10 : 0 }}>
          <StarIcon size={i === 1 ? 88 : 70} on={i < summary.stars} />
        </div>
      ))}
    </div>
    <div className="flex items-center justify-center gap-3 mb-2">
      <Beagle size={64} />
      <div className="text-center"><p className="text-white/80 text-sm">Wynik</p><p className="toon-text text-3xl leading-none">{score.toLocaleString('pl-PL')}</p></div>
      <div className="flex items-center gap-1"><CoinIcon size={34} /><span className="toon-text text-2xl">+{summary.coins}</span></div>
    </div>
    <div className="field p-3 mb-2">
      <p className="text-center font-bold text-sm mb-2">{summary.cards.length > 1 ? 'Nowe karty do albumu' : 'Karta do albumu'}</p>
      <div className="flex justify-center gap-3">
        {summary.cards.map((c, i) => (
          <div key={i} className="animate-pop-in flex flex-col items-center rounded-xl bg-white border-4 border-[#ffcf6b] w-[84px] py-1.5" style={{ animationDelay: `${700 + i * 200}ms` }}>
            <span className="text-4xl leading-tight">{c.icon}</span>
            <span className="text-xs font-bold">{c.name}</span>
            <span className={`text-[11px] font-bold ${c.isNew ? 'text-green-700' : 'text-amber-700'}`}>{c.isNew ? 'nowa!' : 'masz ją: +10 monet'}</span>
          </div>
        ))}
      </div>
    </div>
    {(summary.milestone || Object.keys(summary.bonus).length > 0) && (
      <div className="field p-2 mb-2">
        <p className="text-center font-bold text-sm mb-1">{summary.milestone ? `Paczka za ${level}. poziom` : 'Nagroda za trudny poziom'}</p>
        <PackRow size={32} pack={[summary.milestone ? MILESTONE_PACK : {}, summary.bonus].reduce((a, b) => {
          const out = { ...a };
          (Object.entries(b) as [keyof typeof b, number][]).forEach(([k, n]) => { out[k] = (out[k] ?? 0) + n; });
          return out;
        }, {})} />
      </div>
    )}
    {!event.claimed && (
      <div className="field px-3 py-2 mb-4 flex items-center gap-2">
        <span className="text-2xl">{eventDef.icon}</span>
        <div className="flex-1"><p className="text-xs font-bold mb-0.5">{eventDef.description}</p><ProgressBar value={event.progress} goal={eventDef.goal} height={16} /></div>
      </div>
    )}
    <Button onClick={last ? onMenu : onNext} className="py-3 text-2xl btn-call"><span className="toon-text">{last ? 'Koniec gry!' : 'Dalej'}</span></Button>
    <div className="flex gap-3 mt-3">
      <Button color="blue" onClick={onReplay} className="flex-1 py-2">Jeszcze raz</Button>
      <Button color="blue" onClick={onMenu} className="flex-1 py-2">Menu</Button>
    </div>
  </Window>
);

/** Losing goes in steps: buy moves, see what is at stake, then try again. */
export const LoseWindow: React.FC<{
  config: LevelConfig; targets: Targets; objectives: Objectives; coins: number; price: number; extraMoves: number; canBuy: boolean; streak: number; lives: number;
  onBuy: () => void; onRetry: () => void; onMenu: () => void;
}> = ({ config, targets, objectives, coins, price, extraMoves, canBuy, streak, lives, onBuy, onRetry, onMenu }) => {
  const [step, setStep] = useState<'offer' | 'failed'>('offer');
  if (step === 'offer') {
    return (
      <Window title="Koniec ruchów!" onClose={() => setStep('failed')}>
        <div className="flex items-center justify-center gap-3">
          <Beagle size={96} mood="sad" />
          <div className="field px-4 py-2"><p className="text-center text-sm font-bold mb-1">Zostało</p><GoalList targets={targets} objectives={objectives} onField /></div>
        </div>
        <p className="text-center text-white font-semibold my-3">
          Dodaj {extraMoves} ruchów i graj dalej.
          {streak > 0 && <span className="block text-yellow-200 text-sm">Inaczej przepadnie seria zwycięstw ({streak}) i darmowe power-upy.</span>}
        </p>
        <Button onClick={onBuy} disabled={!canBuy} className="py-3 text-2xl flex items-center justify-center gap-2">
          <span className="toon-text">Graj dalej</span><CoinIcon size={30} /><span className="toon-text">{price}</span>
        </Button>
        <p className="text-center text-white/80 text-sm mt-2">Masz {coins} monet</p>
        <Button color="red" onClick={() => setStep('failed')} className="py-2 mt-3">Poddaję się</Button>
      </Window>
    );
  }
  return (
    <Window title={`Poziom ${config.level}`}>
      <div className="flex flex-col items-center">
        <HeartIcon size={96} broken />
        <p className="toon-text text-2xl mt-1">Nie udało się</p>
        <p className="text-white/90 text-sm mb-4">Tracisz jedno serce. {lives > 1 ? `Zostaje ${lives - 1}.` : 'To było ostatnie.'}</p>
      </div>
      <Button onClick={lives > 1 ? onRetry : onMenu} className="py-3 text-2xl"><span className="toon-text">{lives > 1 ? 'Jeszcze raz' : 'Do menu'}</span></Button>
      {lives > 1 && <Button color="blue" onClick={onMenu} className="py-2 mt-3">Menu</Button>}
    </Window>
  );
};

export const QuitWindow: React.FC<{ streak: number; onStay: () => void; onQuit: () => void }> = ({ streak, onStay, onQuit }) => (
  <Window title="Wyjść z poziomu?" onClose={onStay}>
    <div className="flex items-center justify-center gap-3 my-2"><HeartIcon size={70} broken /><Beagle size={84} mood="sad" /></div>
    <p className="text-center text-white font-semibold mb-4">Stracisz jedno serce{streak > 0 ? ` i serię zwycięstw (${streak})` : ''}.</p>
    <Button onClick={onStay} className="py-3 text-2xl"><span className="toon-text">Gram dalej</span></Button>
    <Button color="red" onClick={onQuit} className="py-2 mt-3">Wychodzę</Button>
  </Window>
);
