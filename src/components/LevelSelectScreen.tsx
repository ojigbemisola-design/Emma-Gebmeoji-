import React, { useState } from 'react';
import { ArrowLeft, CheckCircle2, Lock, Star } from 'lucide-react';
import { getLevelTitle, STAGES } from '../game/stages';
import { computeSummaryMetrics } from '../game/storage';
import { SaveData } from '../game/types';

interface LevelSelectScreenProps {
  saveData: SaveData;
  onSelectLevel: (levelNumber: number) => void;
  onBack: () => void;
}

export const LevelSelectScreen: React.FC<LevelSelectScreenProps> = ({
  saveData,
  onSelectLevel,
  onBack,
}) => {
  const initialStage = Math.min(
    10,
    Math.max(1, Math.ceil(saveData.highestUnlockedLevel / 10))
  );
  const [selectedStageId, setSelectedStageId] = useState<number>(initialStage);
  const activeStage = STAGES.find((s) => s.id === selectedStageId) || STAGES[0];
  const summary = computeSummaryMetrics(saveData);

  const [startLv, endLv] = activeStage.levelRange;
  const levels = Array.from({ length: endLv - startLv + 1 }, (_, i) => startLv + i);

  return (
    <div className="w-full h-full flex flex-col bg-[#090A0F] overflow-hidden">
      {/* Header */}
      <header className="shrink-0 border-b border-slate-800/80 bg-[#0C0E16] px-4 sm:px-6 py-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={onBack}
            className="w-10 h-10 rounded-xl bg-[#141824] hover:bg-[#1E2436] border border-slate-700/70 flex items-center justify-center text-slate-300 hover:text-white transition-colors cursor-pointer shrink-0"
            aria-label="Back to Menu"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <h1 className="font-display text-xl sm:text-2xl font-bold tracking-wider text-slate-100 truncate">
              SELECT LEVEL
            </h1>
            <p className="text-xs text-slate-400 font-mono-tabular">
              {summary.completedCount}/100 Completed · {summary.totalStars}/{summary.maxStars} Stars
            </p>
          </div>
        </div>
      </header>

      {/* Stage Selector Tabs */}
      <div className="shrink-0 border-b border-slate-800/70 bg-[#0B0D14] px-4 sm:px-6 py-3 overflow-x-auto">
        <div className="flex items-center gap-2 min-w-max">
          {STAGES.map((st) => {
            const isSelected = st.id === selectedStageId;
            const stageCleared = Array.from({ length: 10 }, (_, idx) => st.levelRange[0] + idx)
              .filter((lv) => saveData.levels[lv]?.completed).length;

            return (
              <button
                key={st.id}
                onClick={() => setSelectedStageId(st.id)}
                className={`px-3.5 py-2 rounded-xl text-left border transition-all cursor-pointer shrink-0 ${
                  isSelected
                    ? 'bg-[#171C2B] border-amber-500/60 text-slate-100 shadow-sm'
                    : 'bg-[#10131C] border-slate-800/80 text-slate-400 hover:text-slate-200 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs font-bold whitespace-nowrap">
                    Stage {st.id}
                  </span>
                  <span className="text-[11px] font-mono-tabular text-slate-400">
                    {stageCleared}/10
                  </span>
                </div>
                <div className="text-[11px] text-slate-500 whitespace-nowrap mt-0.5">
                  Lv {st.levelRange[0]}–{st.levelRange[1]}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Stage Banner & 10 Level Cards */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-6">
        <div className="max-w-5xl mx-auto">
          <div className="mb-6 pb-4 border-b border-slate-800/70">
            <div className="text-xs font-semibold uppercase tracking-widest" style={{ color: activeStage.accentColor }}>
              {activeStage.subtitle}
            </div>
            <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-slate-100">
              {activeStage.name}
            </h2>
            <p className="mt-1.5 text-sm text-slate-400 max-w-2xl">
              {activeStage.description}
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3 sm:gap-4">
            {levels.map((lv) => {
              const unlocked = lv <= saveData.highestUnlockedLevel;
              const stats = saveData.levels[lv];
              const stars = stats?.stars || 0;
              const completed = Boolean(stats?.completed);

              return (
                <button
                  key={lv}
                  disabled={!unlocked}
                  onClick={() => unlocked && onSelectLevel(lv)}
                  className={`group relative rounded-xl p-4 text-left border transition-all flex flex-col justify-between min-h-[132px] ${
                    unlocked
                      ? 'bg-[#11141F] hover:bg-[#171C2B] border-slate-800 hover:border-amber-500/60 cursor-pointer active:scale-[0.98]'
                      : 'bg-[#0C0E15] border-slate-900 opacity-55 cursor-not-allowed'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-mono-tabular text-xl font-bold text-slate-100">
                      {String(lv).padStart(2, '0')}
                    </span>
                    {!unlocked ? (
                      <Lock className="w-4 h-4 text-slate-600 shrink-0" />
                    ) : completed ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    ) : (
                      <span className="text-[11px] font-semibold text-amber-400">Next</span>
                    )}
                  </div>

                  <div className="my-2 text-xs font-medium text-slate-300 line-clamp-2">
                    {getLevelTitle(lv)}
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-800/80">
                    <div className="flex items-center gap-0.5">
                      {[1, 2, 3].map((s) => (
                        <Star
                          key={s}
                          className={`w-3.5 h-3.5 ${
                            s <= stars
                              ? 'text-amber-400 fill-amber-400'
                              : 'text-slate-700'
                          }`}
                        />
                      ))}
                    </div>
                    {stats?.bestTimeSeconds !== null && stats?.bestTimeSeconds !== undefined && (
                      <span className="font-mono-tabular text-[11px] text-slate-400">
                        {stats.bestTimeSeconds.toFixed(1)}s
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
