import React, { useState } from 'react';
import {
  Award,
  Coins,
  Compass,
  Crown,
  DoorOpen,
  Flame,
  Ghost,
  KeyRound,
  Lock,
  Shield,
  Sparkles,
  Star,
  Timer,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import { ACHIEVEMENTS } from '../game/achievements';
import { GameSettings, SaveData } from '../game/types';

interface HowToPlayModalProps {
  onClose: () => void;
}

export const HowToPlayModal: React.FC<HowToPlayModalProps> = ({ onClose }) => {
  const items = [
    {
      title: 'Darkness Everywhere & Flashlight',
      desc: 'Every level is shrouded in darkness. Move with WASD, Arrow Keys, or the touch D-pad to sweep your flashlight beam ahead, and press T anytime to toggle your torchlight.',
    },
    {
      title: 'Find All 3 Keys to Escape',
      desc: 'Each level hides three keys—Gold, Crimson, and Cyan. You must collect all 3 keys to unseal the exit door and advance to the next level. Keys also unlock matching colored doors.',
    },
    {
      title: 'Weapons & Decoys',
      desc: 'Press 1 or Q to drop a Decoy that lures nearby monsters away. Press 2 or E for Torch Flare to light the dark and stun/burn monsters. Press Space or 3 for Shadow Blade melee, and F or 4 to fire your Silver Crossbow down dark corridors.',
    },
    {
      title: 'Checkpoints, Coins & Secrets',
      desc: 'Activate cyan checkpoint rings to save your respawn point, collect golden coins, and watch for faintly shimmering cracked walls or portal runes that reveal hidden shortcuts.',
    },
    {
      title: 'Traps, Gates & Pressure Plates',
      desc: 'Step onto glowing pressure plates to open iron gates and disarm laser grids. Time your steps past rising spikes, crumbling flagstones, and sliding stone monoliths.',
    },
    {
      title: 'Scary Monsters in the Dark',
      desc: 'Stalkers, Wraiths, and armored Wardens hunt in the dark—watch for their glowing red eyes and use your weapons, decoys, and maze loops to survive.',
    },
  ];

  return (
    <div className="fixed inset-0 z-50 bg-[#06070B]/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-xl max-h-[88vh] flex flex-col rounded-2xl bg-[#10131C] border border-slate-700/80 shadow-2xl overflow-hidden">
        <div className="shrink-0 px-6 py-4 border-b border-slate-800 flex items-center justify-between">
          <h2 className="font-display text-xl font-bold tracking-wider text-slate-100">
            HOW TO PLAY
          </h2>
          <button
            onClick={onClose}
            aria-label="Close How to Play"
            className="w-9 h-9 rounded-lg bg-[#181D2B] hover:bg-[#232A3E] border border-slate-700/70 flex items-center justify-center text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          {items.map((item, idx) => (
            <div
              key={item.title}
              className="pb-4 border-b border-slate-800/70 last:border-b-0 last:pb-0"
            >
              <h3 className="text-sm font-bold text-amber-400">
                0{idx + 1}. {item.title}
              </h3>
              <p className="mt-1 text-sm text-slate-300 leading-relaxed">
                {item.desc}
              </p>
            </div>
          ))}
        </div>

        <div className="shrink-0 px-6 py-4 border-t border-slate-800 bg-[#0D1018] flex justify-end">
          <button
            onClick={onClose}
            className="px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm cursor-pointer"
          >
            Got It
          </button>
        </div>
      </div>
    </div>
  );
};

interface SettingsModalProps {
  settings: GameSettings;
  onUpdateSettings: (next: GameSettings) => void;
  onResetProgress: () => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  onUpdateSettings,
  onResetProgress,
  onClose,
}) => {
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <div className="fixed inset-0 z-50 bg-[#06070B]/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md max-h-[88vh] flex flex-col rounded-2xl bg-[#10131C] border border-slate-700/80 shadow-2xl overflow-hidden">
        <div className="shrink-0 px-6 py-4 border-b border-slate-800 flex items-center justify-between">
          <h2 className="font-display text-xl font-bold tracking-wider text-slate-100">
            SETTINGS
          </h2>
          <button
            onClick={onClose}
            aria-label="Close Settings"
            className="w-9 h-9 rounded-lg bg-[#181D2B] hover:bg-[#232A3E] border border-slate-700/70 flex items-center justify-center text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {/* Music Toggle + Volume */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-slate-200">
                Suspense Music
              </span>
              <button
                onClick={() =>
                  onUpdateSettings({ ...settings, musicEnabled: !settings.musicEnabled })
                }
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                  settings.musicEnabled
                    ? 'bg-amber-500 text-slate-950 border-amber-400'
                    : 'bg-[#161B28] text-slate-400 border-slate-700'
                }`}
              >
                {settings.musicEnabled ? 'ON' : 'OFF'}
              </button>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.musicVolume}
              disabled={!settings.musicEnabled}
              onChange={(e) =>
                onUpdateSettings({ ...settings, musicVolume: Number(e.target.value) })
              }
              className="w-full accent-amber-500 cursor-pointer disabled:opacity-40"
              aria-label="Music Volume"
            />
          </div>

          {/* SFX Toggle + Volume */}
          <div className="space-y-2.5 pt-4 border-t border-slate-800/80">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-slate-200">
                Sound Effects
              </span>
              <button
                onClick={() =>
                  onUpdateSettings({ ...settings, sfxEnabled: !settings.sfxEnabled })
                }
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                  settings.sfxEnabled
                    ? 'bg-amber-500 text-slate-950 border-amber-400'
                    : 'bg-[#161B28] text-slate-400 border-slate-700'
                }`}
              >
                {settings.sfxEnabled ? 'ON' : 'OFF'}
              </button>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.sfxVolume}
              disabled={!settings.sfxEnabled}
              onChange={(e) =>
                onUpdateSettings({ ...settings, sfxVolume: Number(e.target.value) })
              }
              className="w-full accent-amber-500 cursor-pointer disabled:opacity-40"
              aria-label="Sound Effects Volume"
            />
          </div>

          {/* Touch Controls Visibility */}
          <div className="pt-4 border-t border-slate-800/80">
            <div className="text-sm font-semibold text-slate-200 mb-2">
              On-Screen Touch D-Pad
            </div>
            <div className="grid grid-cols-3 gap-2">
              {(['auto', 'always', 'off'] as const).map((mode) => (
                <button
                  key={mode}
                  onClick={() =>
                    onUpdateSettings({ ...settings, touchControlsMode: mode })
                  }
                  className={`py-2 px-3 rounded-lg text-xs font-semibold capitalize border transition-colors cursor-pointer ${
                    settings.touchControlsMode === mode
                      ? 'bg-amber-500 text-slate-950 border-amber-400'
                      : 'bg-[#161B28] text-slate-300 border-slate-700 hover:border-slate-500'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>

          {/* Reduced Screen Shake */}
          <div className="pt-4 border-t border-slate-800/80 flex items-center justify-between">
            <div>
              <div className="text-sm font-semibold text-slate-200">
                Reduced Screen Shake
              </div>
              <div className="text-xs text-slate-400">
                Disables camera jolt on trap impacts
              </div>
            </div>
            <button
              onClick={() =>
                onUpdateSettings({ ...settings, reducedShake: !settings.reducedShake })
              }
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                settings.reducedShake
                  ? 'bg-amber-500 text-slate-950 border-amber-400'
                  : 'bg-[#161B28] text-slate-400 border-slate-700'
              }`}
            >
              {settings.reducedShake ? 'ON' : 'OFF'}
            </button>
          </div>

          {/* Reset Save Progress */}
          <div className="pt-4 border-t border-slate-800/80">
            {!confirmReset ? (
              <button
                onClick={() => setConfirmReset(true)}
                className="w-full py-2.5 px-4 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-300 text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                <span>Reset Saved Progress</span>
              </button>
            ) : (
              <div className="rounded-xl bg-rose-500/15 border border-rose-500/40 p-3 space-y-2.5">
                <p className="text-xs text-rose-200 text-center">
                  Reset all 100 levels, stars, and achievements?
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => setConfirmReset(false)}
                    className="py-2 rounded-lg bg-[#1A1F2E] text-slate-200 text-xs font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={() => {
                      onResetProgress();
                      setConfirmReset(false);
                    }}
                    className="py-2 rounded-lg bg-rose-500 hover:bg-rose-400 text-white text-xs font-bold cursor-pointer"
                  >
                    Confirm Reset
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="shrink-0 px-6 py-4 border-t border-slate-800 bg-[#0D1018] flex justify-end">
          <button
            onClick={onClose}
            className="px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};

interface AchievementsModalProps {
  saveData: SaveData;
  onClose: () => void;
}

const ACH_ICONS: Record<string, React.ReactNode> = {
  door: <DoorOpen className="w-5 h-5" />,
  compass: <Compass className="w-5 h-5" />,
  key: <KeyRound className="w-5 h-5" />,
  shield: <Shield className="w-5 h-5" />,
  flame: <Flame className="w-5 h-5" />,
  ghost: <Ghost className="w-5 h-5" />,
  timer: <Timer className="w-5 h-5" />,
  zap: <Zap className="w-5 h-5" />,
  star: <Star className="w-5 h-5" />,
  coins: <Coins className="w-5 h-5" />,
  award: <Award className="w-5 h-5" />,
  crown: <Crown className="w-5 h-5" />,
};

export const AchievementsModal: React.FC<AchievementsModalProps> = ({
  saveData,
  onClose,
}) => {
  const unlockedSet = new Set(saveData.unlockedAchievements);

  return (
    <div className="fixed inset-0 z-50 bg-[#06070B]/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-xl max-h-[88vh] flex flex-col rounded-2xl bg-[#10131C] border border-slate-700/80 shadow-2xl overflow-hidden">
        <div className="shrink-0 px-6 py-4 border-b border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="font-display text-xl font-bold tracking-wider text-slate-100">
              ACHIEVEMENTS
            </h2>
            <p className="text-xs text-slate-400 font-mono-tabular">
              {unlockedSet.size} / {ACHIEVEMENTS.length} Unlocked
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close Achievements"
            className="w-9 h-9 rounded-lg bg-[#181D2B] hover:bg-[#232A3E] border border-slate-700/70 flex items-center justify-center text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
          {ACHIEVEMENTS.map((ach) => {
            const isUnlocked = unlockedSet.has(ach.id);
            return (
              <div
                key={ach.id}
                className={`rounded-xl p-3.5 border flex items-start gap-3 ${
                  isUnlocked
                    ? 'bg-amber-500/10 border-amber-500/40'
                    : 'bg-[#141824] border-slate-800/80 opacity-60'
                }`}
              >
                <div
                  className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
                    isUnlocked
                      ? 'bg-amber-500/20 text-amber-400'
                      : 'bg-[#1B2030] text-slate-500'
                  }`}
                >
                  {isUnlocked ? (
                    ACH_ICONS[ach.icon] || <Sparkles className="w-5 h-5" />
                  ) : (
                    <Lock className="w-4 h-4" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-slate-100 truncate">
                    {ach.title}
                  </div>
                  <div className="mt-0.5 text-xs text-slate-400 leading-snug">
                    {ach.description}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="shrink-0 px-6 py-4 border-t border-slate-800 bg-[#0D1018] flex justify-end">
          <button
            onClick={onClose}
            className="px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
