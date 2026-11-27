import React from 'react';
import { Award, BookOpen, Grid, Play, Settings, Star } from 'lucide-react';
import { computeSummaryMetrics } from '../game/storage';
import { SaveData } from '../game/types';
import { MenuBackgroundCanvas } from './MenuBackgroundCanvas';

interface StartScreenProps {
  saveData: SaveData;
  onPlay: () => void;
  onLevelSelect: () => void;
  onHowToPlay: () => void;
  onSettings: () => void;
  onAchievements: () => void;
}

export const StartScreen: React.FC<StartScreenProps> = ({
  saveData,
  onPlay,
  onLevelSelect,
  onHowToPlay,
  onSettings,
  onAchievements,
}) => {
  const summary = computeSummaryMetrics(saveData);
  const nextLevel = saveData.highestUnlockedLevel;

  return (
    <div className="relative w-full h-full flex flex-col items-center justify-center px-6 py-8 overflow-y-auto bg-[#07080D]">
      <MenuBackgroundCanvas />

      <div className="relative z-10 w-full max-w-lg flex flex-col items-center text-center">
        {/* Progress summary line (clean unboxed metadata) */}
        <div className="flex items-center gap-3 text-xs sm:text-sm text-slate-400 font-mono-tabular mb-4">
          <span>{summary.completedCount}/100 Escaped</span>
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1 text-amber-400">
            <Star className="w-3.5 h-3.5 fill-amber-400" />
            {summary.totalStars}/{summary.maxStars}
          </span>
          <span aria-hidden="true">·</span>
          <span>{summary.achievementsCount}/12 Trophies</span>
        </div>

        {/* Main Title */}
        <h1
          className="font-display text-5xl sm:text-7xl font-extrabold tracking-[0.14em] text-[#F5F7FA] drop-shadow-[0_6px_24px_rgba(245,158,11,0.22)] select-none"
          style={{ textWrap: 'balance' }}
        >
          NO ESCAPE
        </h1>

        {/* Required Subtitle */}
        <p className="mt-3 text-sm sm:text-base font-semibold tracking-[0.28em] text-amber-400/95 uppercase">
          100 LEVELS. ONE WAY OUT.
        </p>

        <p className="mt-4 max-w-md text-sm text-slate-400 leading-relaxed">
          Every chamber is shrouded in darkness. Track down all three keys to unseal
          the exit, lure horrors with decoys, and fight back with your blade, crossbow,
          and torch flare.
        </p>

        {/* Primary & Secondary Menu Actions */}
        <div className="mt-8 w-full max-w-xs flex flex-col gap-3">
          <button
            onClick={onPlay}
            className="w-full min-h-[52px] px-6 py-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-[0.98] text-slate-950 font-bold text-base tracking-wide flex items-center justify-center gap-2.5 shadow-[0_8px_28px_rgba(245,158,11,0.3)] transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
          >
            <Play className="w-5 h-5 fill-slate-950" />
            <span className="whitespace-nowrap">
              {nextLevel > 1 ? `PLAY · LEVEL ${nextLevel}` : 'PLAY'}
            </span>
          </button>

          <button
            onClick={onLevelSelect}
            className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#12151F]/90 hover:bg-[#191E2C] border border-slate-700/70 hover:border-amber-500/50 text-slate-100 font-semibold text-sm tracking-wide flex items-center justify-center gap-2.5 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
          >
            <Grid className="w-4 h-4 text-amber-400" />
            <span className="whitespace-nowrap">LEVEL SELECT</span>
          </button>

          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={onHowToPlay}
              className="min-h-[46px] px-4 py-2.5 rounded-xl bg-[#10131C]/90 hover:bg-[#181C29] border border-slate-800 hover:border-slate-600 text-slate-200 font-medium text-sm flex items-center justify-center gap-2 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
            >
              <BookOpen className="w-4 h-4 text-sky-400 shrink-0" />
              <span className="whitespace-nowrap">HOW TO PLAY</span>
            </button>

            <button
              onClick={onSettings}
              className="min-h-[46px] px-4 py-2.5 rounded-xl bg-[#10131C]/90 hover:bg-[#181C29] border border-slate-800 hover:border-slate-600 text-slate-200 font-medium text-sm flex items-center justify-center gap-2 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
            >
              <Settings className="w-4 h-4 text-slate-400 shrink-0" />
              <span className="whitespace-nowrap">SETTINGS</span>
            </button>
          </div>

          <button
            onClick={onAchievements}
            className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-transparent hover:bg-[#12151F]/70 border border-slate-800/80 hover:border-amber-500/40 text-slate-300 font-medium text-sm flex items-center justify-center gap-2 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
          >
            <Award className="w-4 h-4 text-amber-400 shrink-0" />
            <span className="whitespace-nowrap">ACHIEVEMENTS</span>
          </button>
        </div>
      </div>
    </div>
  );
};
