import React, { useEffect, useState } from 'react';
import { Game } from '../game/useGame';
import { LEVELS } from '../game/levels';
import { RewardPack, STAR_CHEST_GOAL } from '../game/rewards';
import { CARD_SETS, isSetDone } from '../game/cards';
import { daysLeft } from '../game/events';
import { ALL_TOWN_ITEMS, currentArea } from '../game/town';
import { livesNow, MAX_LIVES } from '../game/lives';
import { LevelMap } from './LevelMap';
import { Scene } from './Scene';
import { Button, ProgressBar, RewardWindow, Window } from './Window';
import { AlbumWindow, clock, CupsWindow, DailyWindow, EventWindow, LivesWindow, ShopWindow, TownWindow } from './MenuWindows';
import { Beagle, CardsIcon, ChestIcon, CoinIcon, CupIcon, GearIcon, GiftIcon, HeartIcon, HomeIcon, MapIcon, ShopIcon, TownIcon } from './icons/UiIcons';

type Panel = 'shop' | 'album' | 'town' | 'cups' | 'daily' | 'event' | 'lives' | 'map' | null;

/** Round badge at the side of the home screen: icon, caption, red dot when something waits. */
const SideBadge: React.FC<React.PropsWithChildren<{ label: string; alert?: boolean; onClick: () => void; name: string }>> = ({ label, alert, onClick, name, children }) => (
  <button onClick={onClick} aria-label={name} className="relative flex flex-col items-center">
    <span className="w-[62px] h-[62px] rounded-full flex items-center justify-center" style={{ background: 'radial-gradient(circle at 50% 30%, #6cc4ff, #2a56b5)', border: '4px solid #ffcf6b', boxShadow: '0 0 0 2px #15306e, 0 4px 0 2px #15306e' }}>{children}</span>
    <span className="panel !rounded-full !border-2 -mt-2.5 px-2 text-white text-xs font-bold whitespace-nowrap">{label}</span>
    {alert && <span className="absolute top-0 right-0 w-5 h-5 rounded-full bg-red-500 border-2 border-white text-white text-xs font-bold leading-none flex items-center justify-center">!</span>}
  </button>
);

export const HomeScreen: React.FC<{ game: Game; noLives: boolean; onPlay: (level: number) => void; onNoLivesSeen: () => void; onSettings: () => void }> = ({ game, noLives, onPlay, onNoLivesSeen, onSettings }) => {
  const { progress } = game;
  const [panel, setPanel] = useState<Panel>(null);
  const [chest, setChest] = useState<RewardPack | null>(null);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => { if (noLives) { setPanel('lives'); onNoLivesSeen(); } }, [noLives, onNoLivesSeen]);

  const level = Math.min(progress.unlockedLevel, game.totalLevels);
  const { difficulty } = LEVELS[level - 1];
  const lives = livesNow(progress.lives, now);
  const chestReady = progress.starChest >= STAR_CHEST_GOAL;
  const setReady = CARD_SETS.some(s => isSetDone(s, progress.cards) && !progress.setsClaimed.includes(s.id));
  const canBuild = !!currentArea(progress.townBuilt)?.items.some(it => !progress.townBuilt.includes(it.id) && progress.townStars >= it.cost);
  const eventReady = !game.weeklyEvent.claimed && game.weeklyEvent.progress >= game.weeklyEventDef.goal;
  const close = () => setPanel(null);

  const tabs: { id: Panel; label: string; icon: React.ReactNode; alert?: boolean }[] = [
    { id: 'shop', label: 'Sklep', icon: <ShopIcon size={36} /> },
    { id: 'album', label: 'Album', icon: <CardsIcon size={36} />, alert: setReady },
    { id: null, label: 'Dom', icon: <HomeIcon size={44} /> },
    { id: 'town', label: 'Miasto', icon: <TownIcon size={36} />, alert: canBuild },
    { id: 'cups', label: 'Puchary', icon: <CupIcon size={36} /> },
  ];

  return (
    <div className="h-dvh relative overflow-hidden flex flex-col" style={{ paddingTop: 'calc(10px + var(--sa-top))' }}>
      <Scene built={ALL_TOWN_ITEMS.filter(it => progress.townBuilt.includes(it.id)).map(it => it.icon)} />

      {/* Top bar: player, lives, coins, settings */}
      <div className="relative z-10 w-full max-w-md mx-auto px-2.5">
        <div className="panel flex items-center gap-2 pl-[76px] pr-2 py-1.5 h-[58px]">
          <div className="absolute left-1.5 -top-1 rounded-full overflow-hidden flex items-end justify-center" style={{ width: 74, height: 74, background: 'radial-gradient(circle at 50% 30%, #bdf1ff, #3aa0e8)', border: '4px solid #ffcf6b', boxShadow: '0 0 0 2px #15306e, 0 4px 0 2px #15306e' }}><Beagle size={64} /></div>
          <button onClick={() => setPanel('lives')} aria-label={`Serca: ${lives.count}`} className="relative flex-1 flex items-center">
            <span className="absolute left-0 flex items-center justify-center"><HeartIcon size={40} /><b className="absolute text-white text-lg" style={{ textShadow: '0 1px 2px #600' }}>{lives.count}</b></span>
            <span className="field flex-1 ml-5 pl-6 pr-1 py-1 text-center font-bold text-sm">{lives.count >= MAX_LIVES ? 'pełne' : clock(lives.nextIn)}</span>
          </button>
          <button onClick={() => setPanel('shop')} aria-label={`Monety: ${progress.coins}`} className="relative flex-1 flex items-center">
            <CoinIcon size={38} className="absolute left-0" />
            <span className="field flex-1 ml-5 pl-6 pr-1 py-1 text-center font-bold text-sm">{progress.coins}</span>
          </button>
          <button onClick={onSettings} aria-label="Ustawienia" className="btn btn-blue w-10 h-10 !rounded-full flex items-center justify-center"><GearIcon size={24} /></button>
        </div>
        {/* This week's event */}
        <button onClick={() => setPanel('event')} aria-label={`Wydarzenie: ${game.weeklyEventDef.title}`} className="panel w-[calc(100%-8px)] mx-1 mt-4 px-2 py-1 flex items-center gap-2">
          <span className="text-2xl leading-none">{game.weeklyEventDef.icon}</span>
          <div className="flex-1"><ProgressBar value={game.weeklyEvent.progress} goal={game.weeklyEventDef.goal} height={20} /></div>
          <span className="text-white text-xs font-bold">{game.weeklyEvent.claimed ? '✓' : eventReady ? 'odbierz!' : `${daysLeft(now)} dni`}</span><GiftIcon size={30} className={eventReady ? 'animate-rock' : ''} />
        </button>
      </div>

      {/* Side badges around the scene */}
      <div className="relative z-10 flex-1 w-full max-w-md mx-auto flex justify-between px-3 pt-4">
        <div className="flex flex-col gap-4">
          <SideBadge name="Codzienna nagroda" label={game.canClaimDaily ? 'odbierz' : 'jutro'} alert={game.canClaimDaily} onClick={() => setPanel('daily')}><GiftIcon size={40} /></SideBadge>
          <SideBadge name="Mapa poziomów" label="mapa" onClick={() => setPanel('map')}><MapIcon size={40} /></SideBadge>
        </div>
        <div className="flex flex-col gap-4">
          <SideBadge name="Skrzynia gwiazdek" label={`${Math.min(progress.starChest, STAR_CHEST_GOAL)}/${STAR_CHEST_GOAL}`} alert={chestReady} onClick={() => { const r = game.openStarChest(); if (r) setChest(r); }}><ChestIcon size={42} className={chestReady ? 'animate-rock' : ''} /></SideBadge>
          {progress.winStreak > 0 && <div className="flex flex-col items-center" title="Seria zwycięstw"><span className="text-4xl leading-none">🔥</span><span className="panel !rounded-full !border-2 px-2 text-white text-xs font-bold">seria {progress.winStreak}</span></div>}
        </div>
      </div>

      <div className="relative z-10 flex flex-col items-center pb-5">
        <h1 className="toon-text text-5xl mb-4" style={{ '--outline': '7px' } as React.CSSProperties}>Toon<span style={{ color: '#ffd633' }}>Blast</span></h1>
        <Button onClick={() => onPlay(level)} color={difficulty === 'superhard' ? 'red' : 'green'} className="btn-call px-12 py-4 text-4xl !rounded-[26px]">
          <span className="toon-text" style={{ '--outline': '6px' } as React.CSSProperties}>Poziom {level}</span>
          {difficulty && <span className="block text-sm leading-none mt-1">{difficulty === 'hard' ? 'trudny' : 'bardzo trudny'}</span>}
        </Button>
      </div>

      {/* Tabs */}
      <nav className="relative z-10 flex items-end justify-center border-t-4 border-[#ffcf6b]" style={{ background: 'linear-gradient(180deg,#2f63c4,#1d418f)', paddingBottom: 'var(--sa-bottom)' }}>
        {tabs.map(t => (
          <button
            key={t.label} onClick={() => setPanel(t.id)} aria-label={t.label}
            className={`relative flex-1 max-w-[92px] flex flex-col items-center justify-end pb-1.5 ${t.id === null ? 'h-[76px] -mt-3 rounded-t-2xl bg-[#4d8ff0] border-x-2 border-t-4 border-[#ffcf6b]' : 'h-[66px] border-x border-[#15306e]'}`}
          >
            {t.icon}<span className="text-white text-xs font-bold">{t.label}</span>
            {t.alert && <span className="absolute top-1 right-3 w-5 h-5 rounded-full bg-red-500 border-2 border-white text-white text-xs font-bold leading-none flex items-center justify-center">!</span>}
          </button>
        ))}
      </nav>

      {panel === 'shop' && <ShopWindow game={game} onClose={close} />}
      {panel === 'album' && <AlbumWindow game={game} onClose={close} />}
      {panel === 'town' && <TownWindow game={game} onClose={close} />}
      {panel === 'cups' && <CupsWindow game={game} onClose={close} />}
      {panel === 'daily' && <DailyWindow game={game} onClose={close} />}
      {panel === 'event' && <EventWindow game={game} onClose={close} />}
      {panel === 'lives' && <LivesWindow game={game} now={now} onClose={close} />}
      {panel === 'map' && (
        <Window title="Mapa poziomów" onClose={close} full>
          <LevelMap totalLevels={game.totalLevels} unlockedLevel={progress.unlockedLevel} levelStars={progress.levelStars} bestScores={progress.bestScores} onSelect={lvl => { close(); onPlay(lvl); }} />
        </Window>
      )}
      {chest && <RewardWindow title="Skrzynia gwiazdek" text={`Za ${STAR_CHEST_GOAL} zdobytych gwiazdek`} pack={chest} onClose={() => setChest(null)} />}
    </div>
  );
};
