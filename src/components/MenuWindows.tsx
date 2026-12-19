import React, { useState } from 'react';
import { Game } from '../game/useGame';
import { ITEM_INFO, LIVES_PRICE, PRICES, RewardPack } from '../game/rewards';
import { CARD_SETS, cardId, isSetDone, SET_REWARD, TOTAL_CARDS } from '../game/cards';
import { REWARD_SCHEDULE } from '../game/dailyReward';
import { daysLeft, EVENT_REWARD, EVENT_TOWN_STARS } from '../game/events';
import { areaReward, currentArea, isAreaDone, TOWN } from '../game/town';
import { livesNow, MAX_LIVES } from '../game/lives';
import { Button, PackRow, ProgressBar, RewardWindow, Window } from './Window';
import { CoinIcon, HeartIcon, ItemIcon, StarIcon } from './icons/UiIcons';

type P = { game: Game; onClose: () => void };
type Reward = { title: string; text: string; pack: RewardPack } | null;

export const clock = (ms: number): string => {
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

const Coins: React.FC<{ n: number }> = ({ n }) => (
  <div className="flex items-center justify-center gap-1.5 mb-3"><CoinIcon size={30} /><span className="toon-text text-2xl">{n}</span></div>
);

export const ShopWindow: React.FC<P> = ({ game, onClose }) => (
  <Window title="Sklep" onClose={onClose}>
    <Coins n={game.progress.coins} />
    <div className="space-y-2">
      {PRICES.map(({ item, price }) => (
        <div key={item} className="field flex items-center gap-3 px-3 py-2">
          <ItemIcon item={item} size={42} />
          <div className="flex-1 min-w-0">
            <p className="font-bold leading-tight">{ITEM_INFO[item].label} <span className="text-xs font-semibold opacity-70">masz {item in game.progress.boosters ? game.progress.boosters[item as 'hammer'] : game.progress.startBoosters[item as 'rocket']}</span></p>
            <p className="text-xs leading-tight opacity-80">{ITEM_INFO[item].hint}</p>
          </div>
          <Button onClick={() => game.buyItem(item)} disabled={game.progress.coins < price} label={`Kup: ${ITEM_INFO[item].label} za ${price} monet`} className="px-3 py-1.5 flex items-center gap-1 text-lg">{price}<CoinIcon size={20} /></Button>
        </div>
      ))}
    </div>
    <p className="text-center text-white/85 text-xs mt-3">Monety zdobywasz tylko grą: za wygrane poziomy, skrzynie, karty i codzienną nagrodę. Prawdziwych pieniędzy tu nie wydasz.</p>
  </Window>
);

export const LivesWindow: React.FC<P & { now: number }> = ({ game, onClose, now }) => {
  const { count, nextIn } = livesNow(game.progress.lives, now);
  return (
    <Window title="Serca" onClose={onClose}>
      <div className="flex justify-center gap-1 mb-2">{Array.from({ length: MAX_LIVES }, (_, i) => <HeartIcon key={i} size={46} className={i < count ? '' : 'grayscale opacity-40'} />)}</div>
      <p className="text-center text-white font-semibold mb-4">{count >= MAX_LIVES ? 'Masz komplet serc.' : <>Następne serce za <b>{clock(nextIn)}</b></>}</p>
      {count < MAX_LIVES && (
        <Button onClick={() => { game.buyLives(); onClose(); }} disabled={game.progress.coins < LIVES_PRICE} className="py-3 text-xl flex items-center justify-center gap-2">
          <span className="toon-text">Uzupełnij</span><CoinIcon size={28} /><span className="toon-text">{LIVES_PRICE}</span>
        </Button>
      )}
      <p className="text-center text-white/80 text-sm mt-3">Masz {game.progress.coins} monet</p>
    </Window>
  );
};

export const AlbumWindow: React.FC<P> = ({ game, onClose }) => {
  const { cards, setsClaimed } = game.progress;
  const [open, setOpen] = useState<string | null>(null);
  const [reward, setReward] = useState<Reward>(null);
  const set = CARD_SETS.find(s => s.id === open);
  if (reward) return <RewardWindow {...reward} onClose={() => setReward(null)} />;
  if (set) {
    const done = isSetDone(set, cards);
    return (
      <Window title={set.name} onClose={() => setOpen(null)}>
        <div className="grid grid-cols-3 gap-2 mb-4">
          {set.cards.map(([icon, name], i) => {
            const have = cards.includes(cardId(set.id, i));
            return (
              <div key={name} className={`flex flex-col items-center justify-center rounded-xl border-4 h-[92px] ${have ? 'bg-white border-[#ffcf6b]' : 'bg-[#244c9c] border-[#4a78cf]'}`}>
                <span className={`text-4xl leading-tight ${have ? '' : 'brightness-0 opacity-30'}`}>{icon}</span>
                <span className={`text-xs font-bold ${have ? 'text-[#5a3a1c]' : 'text-white/60'}`}>{have ? name : '?'}</span>
              </div>
            );
          })}
        </div>
        <div className="field p-3 mb-3"><p className="text-center text-sm font-bold mb-1">Nagroda za zestaw</p><PackRow pack={SET_REWARD} size={30} /></div>
        {setsClaimed.includes(set.id)
          ? <p className="text-center text-white font-bold">✓ Nagroda odebrana</p>
          : <Button disabled={!done} className="py-3 text-xl" onClick={() => { const pack = game.claimCardSet(set.id); if (pack) setReward({ title: 'Zestaw zebrany!', text: `Masz wszystkie karty z zestawu „${set.name}”.`, pack }); }}>
            <span className="toon-text">{done ? 'Odbierz nagrodę' : 'Zbieraj karty'}</span>
          </Button>}
      </Window>
    );
  }
  return (
    <Window title="Album kart" onClose={onClose}>
      <p className="text-center text-white/90 text-sm mb-2">Każdy wygrany poziom daje kartę, trudny dwie.</p>
      <ProgressBar value={cards.length} goal={TOTAL_CARDS} />
      <div className="grid grid-cols-2 gap-2.5 mt-3">
        {CARD_SETS.map(s => {
          const n = s.cards.filter((_, i) => cards.includes(cardId(s.id, i))).length;
          const ready = n === 9 && !setsClaimed.includes(s.id);
          return (
            <button key={s.id} onClick={() => setOpen(s.id)} className={`field p-2 flex flex-col items-center border-4 ${ready ? 'border-[#45ad22] animate-glow' : 'border-[#e0c08c]'}`}>
              <span className="text-4xl leading-tight">{s.icon}</span><span className="font-bold text-sm">{s.name}</span>
              <div className="w-full mt-1"><ProgressBar value={n} goal={9} height={14} /></div>
            </button>
          );
        })}
      </div>
    </Window>
  );
};

export const TownWindow: React.FC<P> = ({ game, onClose }) => {
  const { townStars, townBuilt } = game.progress;
  const [reward, setReward] = useState<Reward>(null);
  const area = currentArea(townBuilt);
  if (reward) return <RewardWindow {...reward} onClose={() => setReward(null)} />;
  return (
    <Window title="Miasteczko" onClose={onClose}>
      <div className="flex items-center justify-center gap-1.5 mb-3"><StarIcon size={30} /><span className="toon-text text-2xl">{townStars}</span></div>
      {area ? (
        <div className="field p-3 mb-3">
          <p className="font-bold text-center mb-2">{area.icon} {area.name}</p>
          <div className="space-y-2">
            {area.items.map(it => {
              const built = townBuilt.includes(it.id);
              return (
                <div key={it.id} className="flex items-center gap-3 bg-white/70 rounded-xl px-3 py-1.5">
                  <span className={`text-3xl ${built ? '' : 'grayscale opacity-60'}`}>{it.icon}</span><span className="flex-1 font-bold">{it.name}</span>
                  {built ? <span className="text-green-700 font-bold">✓</span> : (
                    <Button disabled={townStars < it.cost} label={`Zbuduj: ${it.name} za ${it.cost} gwiazdek`} className="px-3 py-1 flex items-center gap-1 text-lg"
                      onClick={() => { const pack = game.buildTownItem(it.id); if (pack) setReward({ title: 'Dzielnica gotowa!', text: area.name, pack }); }}>{it.cost}<StarIcon size={18} /></Button>
                  )}
                </div>
              );
            })}
          </div>
          <p className="text-center text-sm font-bold mt-3 mb-1">Nagroda za całą dzielnicę</p><PackRow pack={areaReward(TOWN.indexOf(area))} size={28} />
        </div>
      ) : <p className="text-white text-center font-bold py-4">Całe miasteczko zbudowane!</p>}
      <div className="space-y-1.5">
        {TOWN.filter(a => a !== area).map(a => {
          const done = isAreaDone(a, townBuilt);
          return <div key={a.id} className={`rounded-xl bg-black/20 px-3 py-1.5 flex items-center gap-2 text-white ${done ? '' : 'opacity-60'}`}><span className="text-xl">{a.icon}</span><span className="flex-1 text-sm font-semibold">{a.name}</span><span>{done ? a.items.map(i => i.icon).join('') : '🔒'}</span></div>;
        })}
      </div>
    </Window>
  );
};

export const CupsWindow: React.FC<P> = ({ game, onClose }) => {
  const { stats, achievements: owned, levelStars, bestScores } = game.progress;
  const n = (x: number) => x.toLocaleString('pl-PL');
  const rows: [string, string | number][] = [
    ['Wygrane poziomy', n(stats.levelsCompleted)], ['Gwiazdki', `${Object.values(levelStars).reduce((a, b) => a + b, 0)} / ${game.totalLevels * 3}`],
    ['Najlepszy wynik w poziomie', n(Math.max(0, ...Object.values(bestScores)))], ['Odpalone power-upy', n(stats.powerUpsActivated)],
    ['Wielkie połączenia', n(stats.combosTriggered)], ['Uratowane kaczki', n(stats.ducksRescued)], ['Wypuszczone ptaszki', n(stats.birdsFreed)],
    ['Zebrane lody i butelki', n(stats.conesCollected + stats.bottlesCollected)],
  ];
  return (
    <Window title="Puchary" onClose={onClose}>
      <div className="field p-3 mb-3">
        <p className="font-bold text-center mb-1">Twoje rekordy</p>
        {rows.map(([k, v]) => <div key={k} className="flex justify-between text-sm py-0.5 border-b border-[#e0c08c] last:border-0"><span>{k}</span><b>{v}</b></div>)}
      </div>
      <p className="text-white font-bold text-center mb-2">Osiągnięcia {owned.length}/{game.achievements.length}</p>
      <div className="space-y-1.5">
        {game.achievements.map(a => {
          const done = owned.includes(a.id);
          return (
            <div key={a.id} className={`field flex items-center gap-3 px-3 py-2 ${done ? '' : 'opacity-60'}`}>
              <span className={`text-3xl ${done ? '' : 'grayscale'}`}>{a.emoji}</span>
              <div className="flex-1"><p className="font-bold text-sm leading-tight">{a.title}</p><p className="text-xs leading-tight">{a.description}</p></div>
              {done && <span className="text-green-700 font-bold text-lg">✓</span>}
            </div>
          );
        })}
      </div>
    </Window>
  );
};

export const DailyWindow: React.FC<P> = ({ game, onClose }) => {
  const day = (game.canClaimDaily ? game.dailyOffer.streak : game.progress.dailyReward.streak) || 1;
  const today = (day - 1) % 7;
  return (
    <Window title="Codzienna nagroda" onClose={onClose}>
      <div className="grid grid-cols-4 gap-1.5 mb-4">
        {REWARD_SCHEDULE.map((pack, i) => {
          const taken = i < today || (i === today && !game.canClaimDaily);
          return (
            <div key={i} className={`field p-1 flex flex-col items-center justify-center min-h-[84px] border-4 ${i === today ? 'border-[#45ad22]' : 'border-[#e0c08c]'} ${taken ? 'opacity-50' : ''} ${i === 6 ? 'col-span-2' : ''}`}>
              <span className="text-[11px] font-bold">Dzień {i + 1}{taken ? ' ✓' : ''}</span><PackRow pack={pack} size={22} />
            </div>
          );
        })}
      </div>
      <Button onClick={() => { if (game.canClaimDaily) game.claimDailyReward(); onClose(); }} className="py-3 text-xl"><span className="toon-text">{game.canClaimDaily ? 'Odbierz' : 'Wróć jutro'}</span></Button>
    </Window>
  );
};

export const EventWindow: React.FC<P> = ({ game, onClose }) => {
  const { weeklyEvent: e, weeklyEventDef: def } = game;
  const left = daysLeft();
  const done = e.progress >= def.goal;
  return (
    <Window title={def.title} onClose={onClose}>
      <div className="text-center text-6xl mb-1">{def.icon}</div>
      <p className="text-center text-white font-semibold mb-3">{def.description}<span className="block text-sm text-white/80">{left === 1 ? 'Ostatni dzień' : `Jeszcze ${left} dni`}</span></p>
      <ProgressBar value={e.progress} goal={def.goal} height={24} />
      <div className="field p-3 my-4"><PackRow pack={EVENT_REWARD} size={32} /><p className="text-center text-sm font-bold mt-1">i {EVENT_TOWN_STARS} gwiazdek do miasteczka</p></div>
      <Button disabled={!done || e.claimed} onClick={() => { game.claimWeeklyEvent(); onClose(); }} className="py-3 text-xl"><span className="toon-text">{e.claimed ? 'Odebrane' : done ? 'Odbierz' : 'Graj i zbieraj'}</span></Button>
    </Window>
  );
};
