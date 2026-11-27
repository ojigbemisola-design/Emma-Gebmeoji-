import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Award,
  Clock,
  Coins,
  Crosshair,
  Flame,
  Flashlight,
  Ghost,
  Home,
  KeyRound,
  Pause,
  Play,
  RotateCcw,
  Skull,
  Star,
  Sword,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { generateLevel } from '../game/levelGenerator';
import { getStageForLevel } from '../game/stages';
import { soundEngine } from '../game/sound';
import {
  GameSettings,
  KeyColor,
  LevelCompletionSummary,
  PlayOverlayState,
  Vec2,
} from '../game/types';
import { CanvasSkillAction, GameCanvas, HudSnapshot } from './GameCanvas';
import { TouchControls } from './TouchControls';

interface GameScreenProps {
  levelNumber: number;
  settings: GameSettings;
  onToggleMute: () => void;
  onLevelComplete: (summary: {
    levelNumber: number;
    timeSeconds: number;
    stars: number;
    coinsCollected: number;
    totalCoins: number;
    deaths: number;
  }) => LevelCompletionSummary;
  onNextLevel: () => void;
  onExitToMenu: () => void;
  onOpenLevelSelect: () => void;
}

function formatTime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

const KEY_BADGE_COLORS: Record<KeyColor, string> = {
  gold: 'text-amber-400',
  crimson: 'text-rose-400',
  cyan: 'text-cyan-400',
};

const ALL_KEY_ORDER: KeyColor[] = ['gold', 'crimson', 'cyan'];

export const GameScreen: React.FC<GameScreenProps> = ({
  levelNumber,
  settings,
  onToggleMute,
  onLevelComplete,
  onNextLevel,
  onExitToMenu,
  onOpenLevelSelect,
}) => {
  const level = useMemo(() => generateLevel(levelNumber), [levelNumber]);
  const stage = useMemo(() => getStageForLevel(levelNumber), [levelNumber]);

  const [runId, setRunId] = useState(1);
  const [overlayState, setOverlayState] = useState<PlayOverlayState>('NONE');
  const [completion, setCompletion] = useState<LevelCompletionSummary | null>(null);
  const [defeatReason, setDefeatReason] = useState<string>('You fell inside the dark maze.');
  const [isTouchDevice, setIsTouchDevice] = useState(false);

  const [hud, setHud] = useState<HudSnapshot>({
    elapsedSeconds: 0,
    remainingSeconds: level.timeLimitSeconds,
    heldKeys: [],
    totalKeys: Math.max(1, level.keys.length),
    exitUnlocked: false,
    coinsCollected: 0,
    totalCoins: level.coins.length,
    deaths: 0,
    monstersKilled: 0,
    checkpointActive: false,
    bannerText: null,
    torchOn: true,
    skills: {
      decoy: 0,
      decoyMax: 8,
      flare: 0,
      flareMax: 9,
      blade: 0,
      bladeMax: 2.8,
      bolt: 0,
      boltMax: 3.5,
    },
  });

  const touchDirRef = useRef<Vec2>({ x: 0, y: 0 });
  const skillActionRef = useRef<((action: CanvasSkillAction) => void) | null>(null);

  useEffect(() => {
    const checkTouch = () => {
      const coarse = window.matchMedia('(pointer: coarse)').matches;
      const small = window.innerWidth < 900;
      setIsTouchDevice(coarse || small || 'ontouchstart' in window);
    };
    checkTouch();
    window.addEventListener('resize', checkTouch);
    return () => window.removeEventListener('resize', checkTouch);
  }, []);

  useEffect(() => {
    setOverlayState('NONE');
    setCompletion(null);
    setRunId((r) => r + 1);
  }, [levelNumber]);

  const handleRestart = useCallback(() => {
    soundEngine.playClick();
    setCompletion(null);
    setOverlayState('NONE');
    touchDirRef.current = { x: 0, y: 0 };
    setRunId((r) => r + 1);
  }, []);

  const handlePauseToggle = useCallback(() => {
    soundEngine.playClick();
    setOverlayState((prev) => {
      if (prev === 'NONE') return 'PAUSED';
      if (prev === 'PAUSED') return 'NONE';
      return prev;
    });
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key.toLowerCase() === 'p') {
        if (overlayState === 'NONE' || overlayState === 'PAUSED') {
          e.preventDefault();
          handlePauseToggle();
        }
      } else if (e.key.toLowerCase() === 'r') {
        if (overlayState === 'NONE' || overlayState === 'PAUSED' || overlayState === 'GAME_OVER') {
          e.preventDefault();
          handleRestart();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [overlayState, handlePauseToggle, handleRestart]);

  const handleCanvasVictory = useCallback(
    (stats: {
      timeSeconds: number;
      coinsCollected: number;
      totalCoins: number;
      deaths: number;
    }) => {
      const [threeStarPar, twoStarPar] = level.parTimes;
      let stars = 1;
      if (stats.timeSeconds <= threeStarPar && stats.deaths <= 1) {
        stars = 3;
      } else if (stats.timeSeconds <= twoStarPar) {
        stars = 2;
      }

      const summary = onLevelComplete({
        levelNumber,
        timeSeconds: stats.timeSeconds,
        stars,
        coinsCollected: stats.coinsCollected,
        totalCoins: stats.totalCoins,
        deaths: stats.deaths,
      });
      setCompletion(summary);
      setOverlayState('LEVEL_COMPLETE');
    },
    [level, levelNumber, onLevelComplete]
  );

  const handleCanvasGameOver = useCallback((reason: string) => {
    setDefeatReason(reason);
    setOverlayState('GAME_OVER');
  }, []);

  const triggerSkill = (action: CanvasSkillAction) => {
    skillActionRef.current?.(action);
  };

  const showDpad =
    settings.touchControlsMode === 'always' ||
    (settings.touchControlsMode === 'auto' && isTouchDevice);

  const isMuted = !settings.musicEnabled && !settings.sfxEnabled;
  const isTimedLow = hud.remainingSeconds !== null && hud.remainingSeconds <= 10;

  return (
    <div className="relative w-full h-full flex flex-col bg-[#06070B] select-none overflow-hidden">
      {/* Compact Top HUD Bar */}
      <header className="shrink-0 w-full bg-[#0A0C13]/95 border-b border-slate-800/80 px-3 sm:px-5 py-2.5 flex items-center justify-between gap-2 sm:gap-3 z-20">
        {/* Left: Level & Stage */}
        <div className="flex items-center gap-3 min-w-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <span className="font-semibold" style={{ color: stage.accentColor }}>
                Stage {stage.id}
              </span>
              <span aria-hidden="true">·</span>
              <span className="truncate hidden sm:inline">{stage.name}</span>
            </div>
            <div className="text-sm sm:text-base font-bold text-slate-100 truncate">
              Lv {level.levelNumber}/100 · {level.title}
            </div>
          </div>
        </div>

        {/* Center: 3 Escape Keys, Timer, Coins */}
        <div className="flex items-center gap-2.5 sm:gap-4 font-mono-tabular text-xs sm:text-sm shrink-0">
          {/* 3 Keys Required Progress */}
          <div
            className={`flex items-center gap-1.5 px-2 py-1 rounded-lg border ${
              hud.exitUnlocked
                ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-300'
                : 'bg-[#121622] border-slate-800 text-slate-300'
            }`}
            title="Find all 3 keys (Gold, Crimson, Cyan) to unlock the exit"
          >
            <div className="flex items-center gap-1">
              {ALL_KEY_ORDER.map((kc) => {
                const collected = hud.heldKeys.includes(kc);
                return (
                  <KeyRound
                    key={kc}
                    className={`w-3.5 h-3.5 transition-opacity ${
                      collected ? KEY_BADGE_COLORS[kc] : 'text-slate-600 opacity-50'
                    }`}
                  />
                );
              })}
            </div>
            <span className="font-bold">
              {hud.heldKeys.length}/{hud.totalKeys}
            </span>
          </div>

          <div
            className={`flex items-center gap-1.5 ${
              isTimedLow ? 'text-rose-400 font-bold' : 'text-slate-200'
            }`}
            title={hud.remainingSeconds !== null ? 'Time Remaining' : 'Elapsed Time'}
          >
            <Clock className="w-4 h-4 text-amber-400 shrink-0" />
            <span>
              {hud.remainingSeconds !== null
                ? formatTime(hud.remainingSeconds)
                : formatTime(hud.elapsedSeconds)}
            </span>
          </div>

          <div className="hidden md:flex items-center gap-1.5 text-amber-300">
            <Coins className="w-4 h-4 text-amber-400 shrink-0" />
            <span>
              {hud.coinsCollected}/{hud.totalCoins}
            </span>
          </div>
        </div>

        {/* Right: Audio, Restart, Pause */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={isMuted ? 'Unmute Audio' : 'Mute Audio'}
            className="w-10 h-10 rounded-lg bg-[#141824] hover:bg-[#1E2436] border border-slate-700/70 flex items-center justify-center text-slate-300 hover:text-white transition-colors cursor-pointer"
          >
            {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={handleRestart}
            aria-label="Restart Level"
            title="Restart Level (R)"
            className="w-10 h-10 rounded-lg bg-[#141824] hover:bg-[#1E2436] border border-slate-700/70 flex items-center justify-center text-slate-300 hover:text-amber-300 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={handlePauseToggle}
            aria-label="Pause Game"
            title="Pause (P or Esc)"
            className="w-10 h-10 rounded-lg bg-[#141824] hover:bg-[#1E2436] border border-slate-700/70 flex items-center justify-center text-slate-200 hover:text-white transition-colors cursor-pointer"
          >
            <Pause className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Maze Viewport */}
      <main className="relative flex-1 min-h-0 w-full overflow-hidden">
        <GameCanvas
          level={level}
          runId={runId}
          overlayState={overlayState}
          reducedShake={settings.reducedShake}
          touchDirRef={touchDirRef}
          skillActionRef={skillActionRef}
          onHudUpdate={setHud}
          onLevelComplete={handleCanvasVictory}
          onGameOver={handleCanvasGameOver}
        />

        {/* Subtle Non-Obstructive Event Banner at Top of Viewport */}
        {hud.bannerText && overlayState === 'NONE' && (
          <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 z-10 px-4 py-1.5 rounded-lg bg-[#0B0D14]/90 border border-amber-400/40 text-amber-300 text-xs font-semibold tracking-widest uppercase shadow-lg whitespace-nowrap">
            {hud.bannerText}
          </div>
        )}

        {/* PAUSE OVERLAY */}
        {overlayState === 'PAUSED' && (
          <div className="absolute inset-0 z-30 bg-[#07080D]/80 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="w-full max-w-sm rounded-2xl bg-[#11141E] border border-slate-700/80 p-6 text-center shadow-2xl">
              <h2 className="font-display text-2xl font-bold tracking-wider text-slate-100">
                PAUSED
              </h2>
              <p className="mt-1 text-xs text-slate-400">
                Level {level.levelNumber} · {level.title}
              </p>

              <div className="mt-6 flex flex-col gap-2.5">
                <button
                  onClick={handlePauseToggle}
                  className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-slate-950" />
                  <span>Resume</span>
                </button>
                <button
                  onClick={handleRestart}
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#1A1F2E] hover:bg-[#232A3E] text-slate-200 font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Restart Level</span>
                </button>
                <button
                  onClick={onOpenLevelSelect}
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#141824] hover:bg-[#1C2233] border border-slate-700/70 text-slate-300 font-medium text-sm cursor-pointer"
                >
                  Level Select
                </button>
                <button
                  onClick={onExitToMenu}
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-transparent hover:bg-[#141824] text-slate-400 hover:text-slate-200 font-medium text-sm flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Home className="w-4 h-4" />
                  <span>Main Menu</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* LEVEL COMPLETE OVERLAY */}
        {overlayState === 'LEVEL_COMPLETE' && completion && (
          <div className="absolute inset-0 z-30 bg-[#07080D]/85 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="w-full max-w-md rounded-2xl bg-[#10131D] border border-amber-500/40 p-6 text-center shadow-2xl">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-400">
                Chamber Escaped
              </p>
              <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-slate-100">
                Level {completion.levelNumber} Clear
              </h2>

              <div className="mt-4 flex items-center justify-center gap-3">
                {[1, 2, 3].map((s) => (
                  <Star
                    key={s}
                    className={`w-9 h-9 transition-transform ${
                      s <= completion.stars
                        ? 'text-amber-400 fill-amber-400 drop-shadow-[0_0_12px_rgba(251,191,36,0.5)] scale-105'
                        : 'text-slate-700'
                    }`}
                  />
                ))}
              </div>

              <div className="mt-5 grid grid-cols-3 gap-2 rounded-xl bg-[#161A28] border border-slate-800 p-3 font-mono-tabular">
                <div>
                  <div className="text-[11px] text-slate-400">Time</div>
                  <div className="text-sm font-bold text-slate-100">
                    {completion.timeSeconds.toFixed(1)}s
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-400">Coins</div>
                  <div className="text-sm font-bold text-amber-300">
                    {completion.coinsCollected}/{completion.totalCoins}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-400">Hits</div>
                  <div className="text-sm font-bold text-slate-100">{completion.deaths}</div>
                </div>
              </div>

              {completion.newlyUnlockedAchievements.length > 0 && (
                <div className="mt-4 rounded-xl bg-amber-500/10 border border-amber-500/30 p-3 text-left">
                  <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
                    <Award className="w-4 h-4 shrink-0" />
                    <span>Achievement Unlocked</span>
                  </div>
                  {completion.newlyUnlockedAchievements.map((ach) => (
                    <div key={ach.id} className="mt-1 text-xs text-slate-200">
                      <span className="font-semibold">{ach.title}</span> — {ach.description}
                    </div>
                  ))}
                </div>
              )}

              <div className="mt-6 flex flex-col gap-2.5">
                <button
                  onClick={onNextLevel}
                  className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>
                    {levelNumber === 100 ? 'Claim Final Escape' : `Next · Level ${levelNumber + 1}`}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    onClick={handleRestart}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-[#1A1F2E] hover:bg-[#232A3E] text-slate-200 font-semibold text-sm flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>Replay</span>
                  </button>
                  <button
                    onClick={onExitToMenu}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-[#141824] hover:bg-[#1C2233] border border-slate-700/70 text-slate-300 font-medium text-sm flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Home className="w-4 h-4" />
                    <span>Menu</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* GAME OVER / DEFEAT OVERLAY */}
        {overlayState === 'GAME_OVER' && (
          <div className="absolute inset-0 z-30 bg-[#07080D]/85 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="w-full max-w-sm rounded-2xl bg-[#121018] border border-rose-500/45 p-6 text-center shadow-2xl">
              <div className="mx-auto w-12 h-12 rounded-full bg-rose-500/15 border border-rose-500/40 flex items-center justify-center text-rose-400">
                <Skull className="w-6 h-6" />
              </div>
              <h2 className="mt-3 font-display text-2xl font-bold text-rose-100">
                TRAPPED
              </h2>
              <p className="mt-1.5 text-sm text-slate-300">{defeatReason}</p>

              <div className="mt-6 flex flex-col gap-2.5">
                <button
                  onClick={handleRestart}
                  className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-rose-500 hover:bg-rose-400 text-white font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Try Again</span>
                </button>
                <button
                  onClick={onExitToMenu}
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#181B28] hover:bg-[#212536] border border-slate-700/70 text-slate-300 font-medium text-sm flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Home className="w-4 h-4" />
                  <span>Main Menu</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Weapons, Decoys & Flashlight Action Bar */}
      <div className="shrink-0 w-full bg-[#0A0C13] border-t border-slate-800/80 px-2 sm:px-5 py-2 flex items-center justify-center gap-1.5 sm:gap-2.5 overflow-x-auto z-20">
        <button
          type="button"
          onClick={() => triggerSkill('decoy')}
          disabled={hud.skills.decoy > 0}
          title="Drop Holographic Decoy (Key: 1 or Q) — Lures monsters away in the dark"
          className={`min-h-[44px] px-2.5 sm:px-3.5 rounded-xl border text-xs sm:text-sm font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
            hud.skills.decoy > 0
              ? 'bg-[#11141E] border-slate-800 text-slate-500 cursor-not-allowed'
              : 'bg-[#141824] hover:bg-[#1E2436] border-sky-500/45 text-sky-300'
          }`}
        >
          <Ghost className="w-4 h-4 shrink-0" />
          <span>Decoy</span>
          <span className="font-mono-tabular text-[11px] opacity-80">
            {hud.skills.decoy > 0 ? `${hud.skills.decoy.toFixed(1)}s` : '[1]'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => triggerSkill('flare')}
          disabled={hud.skills.flare > 0}
          title="Torch Flare (Key: 2 or E) — Lights dark room & damages/stuns monsters"
          className={`min-h-[44px] px-2.5 sm:px-3.5 rounded-xl border text-xs sm:text-sm font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
            hud.skills.flare > 0
              ? 'bg-[#11141E] border-slate-800 text-slate-500 cursor-not-allowed'
              : 'bg-[#141824] hover:bg-[#1E2436] border-amber-500/50 text-amber-300'
          }`}
        >
          <Flame className="w-4 h-4 shrink-0" />
          <span>Flare</span>
          <span className="font-mono-tabular text-[11px] opacity-80">
            {hud.skills.flare > 0 ? `${hud.skills.flare.toFixed(1)}s` : '[2]'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => triggerSkill('blade')}
          disabled={hud.skills.blade > 0}
          title="Shadow Blade (Key: Space or 3) — Melee slash that slays monsters in front of you"
          className={`min-h-[44px] px-2.5 sm:px-3.5 rounded-xl border text-xs sm:text-sm font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
            hud.skills.blade > 0
              ? 'bg-[#11141E] border-slate-800 text-slate-500 cursor-not-allowed'
              : 'bg-[#141824] hover:bg-[#1E2436] border-rose-500/50 text-rose-300'
          }`}
        >
          <Sword className="w-4 h-4 shrink-0" />
          <span>Blade</span>
          <span className="font-mono-tabular text-[11px] opacity-80">
            {hud.skills.blade > 0 ? `${hud.skills.blade.toFixed(1)}s` : '[Space]'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => triggerSkill('bolt')}
          disabled={hud.skills.bolt > 0}
          title="Silver Crossbow (Key: F or 4) — Fires a piercing bolt down dark corridors"
          className={`min-h-[44px] px-2.5 sm:px-3.5 rounded-xl border text-xs sm:text-sm font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
            hud.skills.bolt > 0
              ? 'bg-[#11141E] border-slate-800 text-slate-500 cursor-not-allowed'
              : 'bg-[#141824] hover:bg-[#1E2436] border-cyan-500/50 text-cyan-300'
          }`}
        >
          <Crosshair className="w-4 h-4 shrink-0" />
          <span>Crossbow</span>
          <span className="font-mono-tabular text-[11px] opacity-80">
            {hud.skills.bolt > 0 ? `${hud.skills.bolt.toFixed(1)}s` : '[F]'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => triggerSkill('torch')}
          title="Toggle Flashlight / Torch (Key: T)"
          className={`min-h-[44px] px-2.5 sm:px-3.5 rounded-xl border text-xs sm:text-sm font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
            hud.torchOn
              ? 'bg-amber-500/15 hover:bg-amber-500/25 border-amber-400/60 text-amber-300'
              : 'bg-[#141824] hover:bg-[#1E2436] border-slate-700 text-slate-400'
          }`}
        >
          <Flashlight className="w-4 h-4 shrink-0" />
          <span className="hidden sm:inline">Torch</span>
          <span className="font-mono-tabular text-[11px] opacity-80">[T]</span>
        </button>
      </div>

      {/* Non-Obstructing Touch D-Pad Dock */}
      {showDpad && <TouchControls touchDirRef={touchDirRef} />}
    </div>
  );
};
