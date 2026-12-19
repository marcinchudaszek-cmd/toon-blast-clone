/**
 * Card album: every win brings a card, hard levels two. Nine cards make a set
 * and pay out a pack; repeats turn into coins.
 */
import type { RewardPack } from './rewards';

export interface CardSet { id: string; name: string; icon: string; cards: [string, string][] }

const set = (id: string, icon: string, name: string, cards: string): CardSet =>
  ({ id, icon, name, cards: cards.split(', ').map(c => [c.split(' ')[0], c.split(' ').slice(1).join(' ')] as [string, string]) });

export const CARD_SETS: CardSet[] = [
  set('podworko', '🏡', 'Podwórko', '🦴 Kość, 🥎 Piłka, 🪵 Patyk, 🐕 Beagle, 🥣 Miska, 🧦 Skarpeta, 🐿️ Wiewiórka, 🌳 Drzewo, 🏠 Buda'),
  set('piekarnia', '🥐', 'Piekarnia', '🥐 Rogalik, 🍩 Pączek, 🥨 Precel, 🧁 Babeczka, 🍪 Ciastko, 🥖 Bagietka, 🎂 Tort, 🥧 Szarlotka, 👩‍🍳 Piekarka'),
  set('laka', '🌼', 'Łąka', '🐞 Biedronka, 🐝 Pszczoła, 🦋 Motyl, 🌼 Stokrotka, 🐌 Ślimak, 🍄 Grzyb, 🦔 Jeż, 🌈 Tęcza, 🍓 Poziomka'),
  set('morze', '⚓', 'Morze', '🐚 Muszla, 🦀 Krab, 🐙 Ośmiornica, 🐬 Delfin, ⚓ Kotwica, 🐢 Żółw, 🏝️ Wyspa, 🧭 Kompas, 🐳 Wieloryb'),
  set('muzyka', '🎸', 'Kapela', '🎸 Gitara, 🥁 Bęben, 🎺 Trąbka, 🎻 Skrzypce, 🎹 Klawisze, 🎤 Mikrofon, 🪗 Akordeon, 🎧 Słuchawki, 🎷 Saksofon'),
  set('zima', '❄️', 'Zima', '⛄ Bałwan, 🛷 Sanki, 🧣 Szalik, ⛸️ Łyżwy, 🐧 Pingwin, ❄️ Płatek, 🎿 Narty, ☕ Kakao, 🦌 Renifer'),
  set('kosmos', '🚀', 'Kosmos', '🚀 Rakieta, 🪐 Saturn, 🌙 Księżyc, 👽 Kosmita, 🛰️ Satelita, ☄️ Kometa, 🔭 Teleskop, 🌍 Ziemia, 👩‍🚀 Astronautka'),
  set('zamek', '🏰', 'Zamek', '🏰 Zamek, 👑 Korona, 🛡️ Tarcza, 🐉 Smok, 🗝️ Klucz, 🏹 Łuk, 🦄 Jednorożec, 📜 Zwój, 🧙 Czarodziej'),
];

export const SET_REWARD: RewardPack = { coins: 150, hammer: 1, glove: 1, anvil: 1, rocket: 1, bomb: 1, disco: 1 };
export const REPEAT_COINS = 10;
export const TOTAL_CARDS = CARD_SETS.length * 9;
export const cardId = (setId: string, i: number): string => `${setId}-${i}`;

export interface CardDraw { id: string; icon: string; name: string; isNew: boolean }

/** Draws one card. New cards are favoured, so the last ones do not take forever. */
export function drawCard(owned: string[]): CardDraw {
  const all = CARD_SETS.flatMap(s => s.cards.map(([icon, name], i) => ({ id: cardId(s.id, i), icon, name })));
  const fresh = all.filter(c => !owned.includes(c.id));
  const pool = fresh.length && Math.random() < 0.7 ? fresh : all;
  const card = pool[Math.floor(Math.random() * pool.length)];
  return { ...card, isNew: !owned.includes(card.id) };
}

export const isSetDone = (s: CardSet, owned: string[]): boolean => s.cards.every((_, i) => owned.includes(cardId(s.id, i)));
