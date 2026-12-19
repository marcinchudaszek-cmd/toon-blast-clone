import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { SECOND_CHANCE_MOVES, useGame } from './game/useGame';
import { useBackButton } from './game/useBackButton';
import { useSettings } from './game/useSettings';
import { findGroup, findHintGroup } from './game/logic';
import { LEVELS } from './game/levels';
import { livesNow } from './game/lives';
import { ITEM_INFO } from './game/rewards';
import { playClick } from './game/sound';
import { Cell } from './game/types';
import { GameBoard } from './components/GameBoard';
import { BoosterBar, HUD } from './components/HUD';
import { HomeScreen } from './components/HomeScreen';
import { LoseWindow, QuitWindow, StartWindow, WinWindow } from './components/LevelWindows';
import { Scene } from './components/Scene';
import { SettingsPanel } from './components/SettingsPanel';
import { Tutorial, TutorialStep } from './components/Tutorial';
import { Confetti } from './components/Confetti';
import { ScorePopup } from './components/ScorePopup';
import { ItemIcon } from './components/icons/UiIcons';

interface Spotlight { top: number; left: number; width: number; height: number }

const HINT_DELAY_MS = 5000;

const TUTORIAL: (TutorialStep & { point?: boolean })[] = [
  { title: 'Cześć, jestem Benek!', body: 'Zbierz to, co widać w ramce „Cel” u góry, zanim skończą Ci się ruchy.' },
  { title: 'Stuknij grupę klocków', body: 'Dwa lub więcej stykających się klocków tego samego koloru znika po stuknięciu. Spróbuj tutaj!', point: true },
  { title: 'Buduj power-upy', body: 'Grupa 5 klocków daje rakietę, 7 bombę, a 9 kulę. Symbol na klockach pokazuje, co powstanie. Dwa power-upy obok siebie wybuchają razem, dużo mocniej.' },
  { title: 'Dopalacze na dole', body: 'Młotek, rękawica, kowadło i kostka nie zużywają ruchu. Zostaw je na trudne chwile.' },
];

/** A cell that really starts a match, for the tutorial to point at. */
function firstMatchableCell(board: Cell[][]): string | null {
  for (let r = 0; r < board.length; r++)
    for (let c = 0; c < board[r].length; c++) if (findGroup(board, r, c).length >= 2) return `${r},${c}`;
  return null;
}

/** A value that turns true for `ms` after every change of `trigger` (except 0). */
function useFlash(trigger: number, ms: number): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (!trigger) return;
    setOn(true);
    const t = setTimeout(() => setOn(false), ms);
    return () => clearTimeout(t);
  }, [trigger, ms]);
  return on;
}

const Banner: React.FC<React.PropsWithChildren> = ({ children }) => (
  <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 z-30 flex justify-center pointer-events-none">
    <div className="panel px-6 py-2 animate-pop-in toon-text text-2xl text-center">{children}</div>
  </div>
);

export default function App() {
  const game = useGame();
  const { state, progress } = game;
  const [showSettings, setShowSettings] = useState(false);
  const [quitting, setQuitting] = useState(false);
  const [noLives, setNoLives] = useState(false);
  const [settings, updateSettings] = useSettings();

  const isIdle = state.gameStatus === 'idle';
  const config = LEVELS[Math.min(state.level, LEVELS.length) - 1];
  const won = state.gameStatus === 'won';
  const showShuffle = useFlash(state.shuffleSeq, 1600);

  const lastScore = useRef(0);
  const scoreGain = state.score - lastScore.current;
  useEffect(() => { lastScore.current = state.score; }, [state.score]);

  // One click sound for every interface button; the board has its own effects
  useEffect(() => {
    const onClick = (e: MouseEvent) => { if ((e.target as Element | null)?.closest?.('button')) playClick(); };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, []);

  const { achievementToast, dismissAchievementToast } = game;
  useEffect(() => {
    if (!achievementToast) return;
    const t = setTimeout(dismissAchievementToast, 3500);
    return () => clearTimeout(t);
  }, [achievementToast, dismissAchievementToast]);

  const play = (open: () => boolean) => { if (!open()) setNoLives(true); };
  const quit = () => { setQuitting(false); setShowSettings(false); game.gotoMenu(); };
  /** Leaves the level, asking first when it would cost a life. */
  const leave = () => { if (state.gameStatus === 'playing' && game.wouldLose) { setShowSettings(false); setQuitting(true); } else quit(); };
  // Android's Back button does the same; true keeps the player in the level
  useBackButton(!isIdle, () => {
    if (state.gameStatus === 'finale') return true;
    if (state.gameStatus === 'playing' && game.wouldLose) { setQuitting(q => !q); return true; }
    quit();
    return false;
  });

  // ── First-run tutorial ──
  const tutorialActive = !progress.tutorialSeen && state.level === 1 && state.gameStatus === 'playing' && !state.preLevel;
  const [tutorialStep, setTutorialStep] = useState(0);
  const [spotlight, setSpotlight] = useState<Spotlight | null>(null);
  // Picked once per level: re-picking on every board change would make it jump around
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const pointAt = useMemo(() => (tutorialActive ? firstMatchableCell(state.board) : null), [tutorialActive]);
  useLayoutEffect(() => {
    const el = tutorialActive && TUTORIAL[tutorialStep]?.point && pointAt ? document.querySelector(`[data-cell="${pointAt}"]`) : null;
    if (!el) { setSpotlight(null); return; }
    const { top, left, width, height } = el.getBoundingClientRect();
    setSpotlight({ top, left, width, height });
  }, [tutorialActive, tutorialStep, pointAt]);
  // Making the suggested move moves the tutorial on by itself
  useEffect(() => {
    if (tutorialActive && state.statsDelta) setTutorialStep(s => (TUTORIAL[s]?.point ? s + 1 : s));
  }, [state.statsDelta, tutorialActive]);
  const finishTutorial = () => { setTutorialStep(0); game.markTutorialSeen(); };

  // ── Idle hint ──
  const [hintCells, setHintCells] = useState<Set<string>>();
  const hintAllowed = state.gameStatus === 'playing' && !state.animating && !state.preLevel && !state.activeBooster && !tutorialActive;
  useEffect(() => {
    setHintCells(undefined);
    if (!hintAllowed) return;
    const t = setTimeout(() => {
      const group = findHintGroup(state.board);
      if (group.length) setHintCells(new Set(group.map(([r, c]) => `${r},${c}`)));
    }, HINT_DELAY_MS);
    return () => clearTimeout(t);
  }, [state.board, hintAllowed]);

  const noLivesSeen = useCallback(() => setNoLives(false), []);
  const toast = achievementToast && (
    <button onClick={dismissAchievementToast} className="panel !fixed left-1/2 -translate-x-1/2 z-[60] w-[92%] max-w-sm flex items-center gap-3 px-4 py-2 text-left animate-pop-in" style={{ top: 'calc(10px + var(--sa-top))' }}>
      <span className="text-3xl">{achievementToast.emoji}</span>
      <span className="min-w-0"><span className="block text-yellow-200 text-xs font-bold">Nowe osiągnięcie</span><span className="block text-white font-bold leading-tight">{achievementToast.title}</span></span>
    </button>
  );
  const settingsPanel = showSettings && (
    <SettingsPanel
      settings={settings} onChange={updateSettings} onClose={() => setShowSettings(false)}
      onQuit={isIdle ? undefined : leave} onReset={isIdle ? game.resetProgress : undefined}
    />
  );

  if (isIdle) {
    return (
      <>
        <HomeScreen game={game} noLives={noLives} onNoLivesSeen={noLivesSeen} onPlay={lvl => play(() => game.gotoLevel(lvl))} onSettings={() => setShowSettings(true)} />
        {toast}{settingsPanel}
      </>
    );
  }

  const aiming = state.activeBooster;
  return (
    <div className="h-dvh relative overflow-hidden flex flex-col items-center safe-game">
      <Scene quiet />
      {won && <Confetti />}
      <ScorePopup trigger={state.score} lastGain={scoreGain} />

      <HUD level={state.level} score={state.score} moves={state.moves} targets={state.targets} objectives={state.objectives} stars={config.stars} difficulty={config.difficulty} />

      <div className="flex-1 min-h-0 flex items-center justify-center relative z-10">
        <div className="relative">
          <GameBoard board={state.board} onCellClick={game.tapCell} hintCells={hintCells} shots={state.shots} fx={state.fx} aiming={aiming} />
          {showShuffle && <Banner>Brak ruchów, mieszam!</Banner>}
          {state.gameStatus === 'finale' && !state.finaleArmed && <Banner>Cel zdobyty!</Banner>}
          {state.combo >= 3 && !state.animating && state.gameStatus === 'playing' && <div key={state.combo} className="absolute inset-x-0 -top-4 z-30 text-center pointer-events-none animate-float-up toon-text text-3xl">Seria ×{state.combo}</div>}
        </div>
      </div>

      {aiming ? (
        <div className="panel relative z-10 w-full max-w-md h-[64px] flex items-center gap-3 px-3">
          <ItemIcon item={aiming} size={44} />
          <span className="flex-1 text-white font-semibold text-sm leading-tight">{ITEM_INFO[aiming].hint}</span>
          <button onClick={game.cancelBooster} className="btn btn-red px-4 py-2">Anuluj</button>
        </div>
      ) : (
        <BoosterBar owned={progress.boosters} active={null} enabled={state.gameStatus === 'playing' && !state.preLevel} onPick={game.useBooster} onSettings={() => setShowSettings(true)} />
      )}

      {state.preLevel && state.gameStatus === 'playing' && (
        <StartWindow key={state.level} config={config} streak={progress.winStreak} owned={progress.startBoosters} onStart={game.beginLevel} onClose={quit} />
      )}
      {won && game.winSummary && (
        <WinWindow
          level={state.level} score={state.score} last={state.level >= game.totalLevels} summary={game.winSummary} event={game.weeklyEvent} eventDef={game.weeklyEventDef}
          onNext={() => play(game.nextLevel)} onMenu={quit} onReplay={() => play(game.restartLevel)}
        />
      )}
      {state.gameStatus === 'lost' && (
        <LoseWindow
          config={config} targets={state.targets} objectives={state.objectives} coins={progress.coins} price={game.secondChancePrice} extraMoves={SECOND_CHANCE_MOVES}
          canBuy={game.canUseSecondChance} streak={progress.winStreak} lives={livesNow(progress.lives).count}
          onBuy={game.useSecondChance} onRetry={() => play(game.restartLevel)} onMenu={quit}
        />
      )}
      {quitting && state.gameStatus === 'playing' && <QuitWindow streak={progress.winStreak} onStay={() => setQuitting(false)} onQuit={quit} />}
      {toast}{settingsPanel}

      {tutorialActive && tutorialStep < TUTORIAL.length && (
        <Tutorial
          step={TUTORIAL[tutorialStep]} index={tutorialStep} total={TUTORIAL.length} spotlight={spotlight}
          onNext={() => (tutorialStep === TUTORIAL.length - 1 ? finishTutorial() : setTutorialStep(s => s + 1))} onSkip={finishTutorial}
        />
      )}
    </div>
  );
}
