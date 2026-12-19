# Beagle Blast

Kolorowa gra logiczna typu *blast* (klikasz grupy stykających się klocków w tym
samym kolorze) na 240 poziomów. React + TypeScript + Vite + Tailwind, pakowana
na Androida przez Capacitor. Grafika, postacie (beagle Benek) i dźwięki są
własne; układ i tempo wzorowane na klasycznych grach tego typu.

## Rozgrywka

- Stuknij grupę 2+ klocków tego samego koloru, żeby je zbić; każdy kolor ma
  własny symbol (serce, łapka, koniczyna, słońce, klejnot, kość)
- 5 klocków → 🚀 rakieta (pozioma albo pionowa) · 7 → 💣 bomba · 9+ → 🪩 kula
  w kolorze grupy; symbol na klockach pokazuje, co powstanie
- Stykające się power-upy wybuchają razem (mega combo); wybuch odpala kolejne
- Cele to głównie przeszkody: skrzynie, lód, balony, kaczki (spływają do wody),
  skrzynki z butelkami w kolorach, lodówki z lodami (2×2), kamienie
  i ptaszki na drutach (przesuwają się o pole co ruch, klocki spadają za nimi)
- Petardy same lecą w cele poziomu
- Po zdobyciu celu niewykorzystane ruchy zamieniają się w rakiety
- Dopalacze w poziomie (nie zużywają ruchu): młotek, rękawica (rząd),
  kowadło (kolumna), kostka (mieszanie); na start: rakieta, bomba, kula
- Seria zwycięstw daje darmowe power-upy na start kolejnego poziomu
- 5 serc (jedno odnawia się co 20 minut), monety zdobywane tylko grą,
  +5 ruchów za monety po przegranej
- Ekran główny: sklep za monety z gry, album 72 kart w 8 zestawach,
  miasteczko budowane za gwiazdki, puchary i rekordy, codzienna nagroda,
  tygodniowe wydarzenie, skrzynia gwiazdek
- Brak zakupów za prawdziwe pieniądze i brak reklam

## Uruchomienie

```bash
npm install
npm run dev
```

Serwer respektuje zmienną `PORT`, więc bez problemu współistnieje z innymi
projektami na Vite:

```bash
PORT=5199 npm run dev
```

## Balans poziomów jest mierzony, nie zgadywany

Krzywa trudności nie jest wpisana ręcznie. `scripts/sim/engine.ts` to bezgłowy
silnik, który gra **prawdziwą logiką** z `src/game/logic.ts` (ta sama plansza,
te same power-upy, grawitacja, przeszkody). Generator dobiera cele każdego
poziomu tak, żeby zmierzony win-rate bota trafiał w zaplanowaną krzywą — od ~95%
na starcie do ~40% w finale, z rytmem: co 10. poziom oddech, co 25. boss.

```bash
npm test                                # testy zasad power-upów
npm run levels:generate                 # przelicza cały src/game/levels.ts
npm run levels:generate -- --only=42    # podgląd pojedynczego poziomu
npm run levels:generate -- --only=42 --write   # naprawa jednego poziomu
npm run levels:validate                 # sprawdza zatwierdzoną krzywą
npm run levels:validate -- --thorough   # więcej prób, mniej szumu
```

Walidator kończy się błędem, gdy którykolwiek poziom jest niemożliwy do
przejścia, zbyt trywialny, zbyt często kończy się planszą bez ruchów albo gdy
krzywa się odwróci. Warto go uruchomić przed wydaniem — dokładnie ten problem
kiedyś tu był: poziomy wymagały zebrania 414 klocków w 6 ruchów na planszy o 120
polach, czyli ~100 poziomów było nieprzechodnych.

`src/game/levels.ts` jest **generowany** — nie edytuj go ręcznie.

## Build na Androida

```bash
npm run build:android
cd android && ./gradlew assembleDebug     # lub assembleRelease
```

### Podpisywanie

Dane klucza czytane są z `android/keystore.properties`, który **nie jest w
repozytorium**. Skopiuj `android/keystore.properties.example`, wpisz swoje
wartości i wskaż własny keystore:

```properties
storeFile=release.keystore
storePassword=...
keyAlias=...
keyPassword=...
```

Bez tego pliku build release przechodzi, ale APK jest **niepodpisany** (gradle
wypisze ostrzeżenie) — repo pozostaje budowalne dla każdego, kto je sklonuje,
a klucz nigdy nie opuszcza maszyny.

## Struktura

```
src/game/       logika gry, stan (useReducer), zapis, osiągnięcia, ustawienia
src/components/ interfejs i autorskie ikony SVG
scripts/        symulator, generator i walidator poziomów
android/        projekt Capacitora
```

## Licencje

Font Fredoka na licencji SIL Open Font License 1.1 — szczegóły i atrybucja w
[`src/assets/fonts/README.md`](src/assets/fonts/README.md).
