import React from 'react';
import { Award, Crown, Grid, Home, Star } from 'lucide-react';
import { computeSummaryMetrics } from '../game/storage';
import { SaveData } from '../game/types';
import { MenuBackgroundCanvas } from './MenuBackgroundCanvas';

interface FinalVictoryScreenProps {
  saveData: SaveData;
  onLevelSelect: () => void;
  onMainMenu: () => void;
}

export const FinalVictoryScreen: React.FC<FinalVictoryScreenProps> = ({
  saveData,
  onLevelSelect,
  onMainMenu,
}) => {
  const summary = computeSummaryMetrics(saveData);

  return (
    <div className="relative w-full h-full flex items-center justify-center p-6 overflow-y-auto bg-[#07080D]">
      <MenuBackgroundCanvas />

      <div className="relative z-10 w-full max-w-lg rounded-2xl bg-[#10131D]/95 border border-amber-500/45 p-8 text-center shadow-2xl">
        <div className="mx-auto w-16 h-16 rounded-full bg-amber-500/15 border border-amber-400/50 flex items-center justify-center text-amber-400 shadow-[0_0_32px_rgba(245,158,11,0.3)]">
          <Crown className="w-8 h-8" />
        </div>

        <p className="mt-4 text-xs font-semibold uppercase tracking-[0.28em] text-amber-400">
          Level 100 Complete
        </p>
        <h1 className="mt-2 font-display text-3xl sm:text-4xl font-extrabold tracking-wider text-slate-100">
          YOU ESCAPED THE LABYRINTH
        </h1>
        <p className="mt-3 text-sm text-slate-300 leading-relaxed">
          Against shifting stone monoliths, pitch-black chambers, laser grids, and
          relentless stalkers, you conquered all 100 levels of NO ESCAPE.
        </p>

        <div className="mt-6 grid grid-cols-3 gap-3 rounded-xl bg-[#161A28] border border-slate-800 p-4 font-mono-tabular">
          <div>
            <div className="text-[11px] text-slate-400">Levels</div>
            <div className="mt-0.5 text-lg font-bold text-emerald-400">
              {summary.completedCount}/100
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-400">Total Stars</div>
            <div className="mt-0.5 text-lg font-bold text-amber-400 inline-flex items-center gap-1">
              <Star className="w-4 h-4 fill-amber-400" />
              {summary.totalStars}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-400">Trophies</div>
            <div className="mt-0.5 text-lg font-bold text-sky-400 inline-flex items-center gap-1">
              <Award className="w-4 h-4" />
              {summary.achievementsCount}/12
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-col sm:flex-row gap-3">
          <button
            onClick={onLevelSelect}
            className="flex-1 min-h-[48px] px-5 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <Grid className="w-4 h-4" />
            <span>Replay Levels</span>
          </button>
          <button
            onClick={onMainMenu}
            className="flex-1 min-h-[48px] px-5 py-3 rounded-xl bg-[#1A1F2E] hover:bg-[#232A3E] text-slate-100 font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <Home className="w-4 h-4" />
            <span>Main Menu</span>
          </button>
        </div>
      </div>
    </div>
  );
};
