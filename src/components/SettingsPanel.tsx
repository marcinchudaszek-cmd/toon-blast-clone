import React, { useState } from 'react';
import { GameSettings } from '../game/settings';
import { Button, Window } from './Window';

/** Rounded switch that reads as on/off at a glance, without any text label. */
const Toggle: React.FC<{ on: boolean; onChange: () => void; label: string }> = ({ on, onChange, label }) => (
  <button
    role="switch"
    aria-checked={on}
    aria-label={label}
    onClick={onChange}
    className={`relative w-14 h-8 rounded-full transition-colors border-b-2 ${
      on ? 'bg-emerald-400 border-emerald-700' : 'bg-white/20 border-white/20'
    }`}
  >
    <span
      className={`absolute top-1 w-6 h-6 rounded-full bg-white shadow-md transition-all ${
        on ? 'left-7' : 'left-1'
      }`}
    />
  </button>
);

const SpeakerIcon: React.FC<{ muted: boolean }> = ({ muted }) => (
  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M4 9v6h4l5 4V5L8 9H4z" fill="#fff" stroke="#fff" strokeWidth="1.5" strokeLinejoin="round" />
    {muted ? (
      <path d="M16 9l5 6M21 9l-5 6" stroke="#fca5a5" strokeWidth="2" strokeLinecap="round" />
    ) : (
      <>
        <path d="M16.5 8.5a5 5 0 010 7" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
        <path d="M19 6a8.5 8.5 0 010 12" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity="0.7" />
      </>
    )}
  </svg>
);

const VibrateIcon: React.FC<{ off: boolean }> = ({ off }) => (
  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <rect x="8" y="3" width="8" height="18" rx="2" stroke="#fff" strokeWidth="2" />
    {off ? (
      <path d="M4 4l16 16" stroke="#fca5a5" strokeWidth="2" strokeLinecap="round" />
    ) : (
      <g stroke="#fff" strokeWidth="2" strokeLinecap="round">
        <path d="M4 9v6M20 9v6" />
        <path d="M1.5 11v2M22.5 11v2" opacity="0.6" />
      </g>
    )}
  </svg>
);

interface SettingsPanelProps {
  settings: GameSettings;
  onChange: (patch: Partial<GameSettings>) => void;
  onClose: () => void;
  /** In a level: leave it. */
  onQuit?: () => void;
  /** In the menu: wipe all progress (asked twice). */
  onReset?: () => void;
}

export const SettingsPanel: React.FC<SettingsPanelProps> = ({ settings, onChange, onClose, onQuit, onReset }) => {
  const [sure, setSure] = useState(false);
  const row = 'flex items-center justify-between bg-black/20 rounded-2xl px-4 py-3 mb-3';
  return (
    <Window title={onQuit ? 'Pauza' : 'Ustawienia'} onClose={onClose}>
      <div className={row}>
        <div className="flex items-center gap-3"><SpeakerIcon muted={!settings.sound} /><span className="text-white font-bold">Dźwięk</span></div>
        <Toggle on={settings.sound} label="Dźwięk" onChange={() => onChange({ sound: !settings.sound })} />
      </div>
      <div className={row}>
        <div className="flex items-center gap-3"><VibrateIcon off={!settings.vibration} /><span className="text-white font-bold">Wibracje</span></div>
        <Toggle on={settings.vibration} label="Wibracje" onChange={() => onChange({ vibration: !settings.vibration })} />
      </div>
      {onQuit && (
        <>
          <Button onClick={onClose} className="py-3 text-xl mt-1"><span className="toon-text">Gram dalej</span></Button>
          <Button color="red" onClick={onQuit} className="py-2 mt-3">Wyjdź z poziomu</Button>
        </>
      )}
      {onReset && (sure ? (
        <div className="field p-3 text-center">
          <p className="font-bold text-sm mb-3">Usunąć wszystkie poziomy, gwiazdki, monety i karty? Tego nie da się cofnąć.</p>
          <div className="flex gap-3">
            <Button onClick={() => setSure(false)} className="flex-1 py-2">Nie</Button>
            <Button color="red" onClick={() => { onReset(); onClose(); }} className="flex-1 py-2">Tak, usuń</Button>
          </div>
        </div>
      ) : <button onClick={() => setSure(true)} className="text-white/75 text-sm underline py-2">Zacznij grę od nowa</button>)}
    </Window>
  );
};
