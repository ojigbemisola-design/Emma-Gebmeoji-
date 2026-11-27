/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { FinalVictoryScreen } from './components/FinalVictoryScreen';
import { GameScreen } from './components/GameScreen';
import { LevelSelectScreen } from './components/LevelSelectScreen';
import {
  AchievementsModal,
  HowToPlayModal,
  SettingsModal,
} from './components/Modals';
import { StartScreen } from './components/StartScreen';
import { soundEngine } from './game/sound';
import {
  createInitialSave,
  loadSaveData,
  persistSaveData,
  recordLevelVictory,
} from './game/storage';
import {
  GameSettings,
  LevelCompletionSummary,
  ModalType,
  SaveData,
  ScreenState,
} from './game/types';

export default function App() {
  const [saveData, setSaveData] = useState<SaveData>(() => loadSaveData());
  const saveDataRef = useRef<SaveData>(saveData);
  saveDataRef.current = saveData;

  const [screen, setScreen] = useState<ScreenState>('MENU');
  const [activeModal, setActiveModal] = useState<ModalType>(null);
  const [currentLevel, setCurrentLevel] = useState<number>(() =>
    loadSaveData().highestUnlockedLevel
  );

  useEffect(() => {
    soundEngine.updateSettings(saveData.settings);
  }, [saveData.settings]);

  const handleStartPlay = useCallback(() => {
    soundEngine.unlock();
    soundEngine.playClick();
    setCurrentLevel(saveDataRef.current.highestUnlockedLevel);
    setScreen('PLAYING');
  }, []);

  const handleSelectLevel = useCallback((lv: number) => {
    soundEngine.unlock();
    soundEngine.playClick();
    setCurrentLevel(lv);
    setScreen('PLAYING');
  }, []);

  const handleLevelComplete = useCallback(
    (stats: {
      levelNumber: number;
      timeSeconds: number;
      stars: number;
      coinsCollected: number;
      totalCoins: number;
      deaths: number;
    }): LevelCompletionSummary => {
      const res = recordLevelVictory(saveDataRef.current, stats);
      saveDataRef.current = res.updatedSave;
      setSaveData(res.updatedSave);
      return {
        ...stats,
        newlyUnlockedAchievements: res.newlyUnlockedAchievements,
        isNewBestTime: res.isNewBestTime,
      };
    },
    []
  );

  const handleNextLevel = useCallback(() => {
    soundEngine.playClick();
    if (currentLevel >= 100) {
      setScreen('FINAL_VICTORY');
    } else {
      setCurrentLevel((lv) => Math.min(100, lv + 1));
    }
  }, [currentLevel]);

  const handleUpdateSettings = useCallback((nextSettings: GameSettings) => {
    soundEngine.unlock();
    setSaveData((prev) => {
      const updated = { ...prev, settings: nextSettings };
      persistSaveData(updated);
      return updated;
    });
  }, []);

  const handleToggleMute = useCallback(() => {
    soundEngine.unlock();
    setSaveData((prev) => {
      const currentlyMuted = !prev.settings.musicEnabled && !prev.settings.sfxEnabled;
      const nextSettings: GameSettings = {
        ...prev.settings,
        musicEnabled: currentlyMuted ? true : false,
        sfxEnabled: currentlyMuted ? true : false,
      };
      const updated = { ...prev, settings: nextSettings };
      persistSaveData(updated);
      return updated;
    });
  }, []);

  const handleResetProgress = useCallback(() => {
    const fresh = createInitialSave();
    persistSaveData(fresh);
    setSaveData(fresh);
    setCurrentLevel(1);
  }, []);

  return (
    <div className="w-full h-full bg-[#07080D] text-[#ECEEF4] overflow-hidden">
      {screen === 'MENU' && (
        <StartScreen
          saveData={saveData}
          onPlay={handleStartPlay}
          onLevelSelect={() => {
            soundEngine.unlock();
            soundEngine.playClick();
            setScreen('LEVEL_SELECT');
          }}
          onHowToPlay={() => {
            soundEngine.unlock();
            soundEngine.playClick();
            setActiveModal('HOW_TO_PLAY');
          }}
          onSettings={() => {
            soundEngine.unlock();
            soundEngine.playClick();
            setActiveModal('SETTINGS');
          }}
          onAchievements={() => {
            soundEngine.unlock();
            soundEngine.playClick();
            setActiveModal('ACHIEVEMENTS');
          }}
        />
      )}

      {screen === 'LEVEL_SELECT' && (
        <LevelSelectScreen
          saveData={saveData}
          onSelectLevel={handleSelectLevel}
          onBack={() => {
            soundEngine.playClick();
            setScreen('MENU');
          }}
        />
      )}

      {screen === 'PLAYING' && (
        <GameScreen
          levelNumber={currentLevel}
          settings={saveData.settings}
          onToggleMute={handleToggleMute}
          onLevelComplete={handleLevelComplete}
          onNextLevel={handleNextLevel}
          onExitToMenu={() => {
            soundEngine.playClick();
            setScreen('MENU');
          }}
          onOpenLevelSelect={() => {
            soundEngine.playClick();
            setScreen('LEVEL_SELECT');
          }}
        />
      )}

      {screen === 'FINAL_VICTORY' && (
        <FinalVictoryScreen
          saveData={saveData}
          onLevelSelect={() => {
            soundEngine.playClick();
            setScreen('LEVEL_SELECT');
          }}
          onMainMenu={() => {
            soundEngine.playClick();
            setScreen('MENU');
          }}
        />
      )}

      {activeModal === 'HOW_TO_PLAY' && (
        <HowToPlayModal onClose={() => setActiveModal(null)} />
      )}
      {activeModal === 'SETTINGS' && (
        <SettingsModal
          settings={saveData.settings}
          onUpdateSettings={handleUpdateSettings}
          onResetProgress={handleResetProgress}
          onClose={() => setActiveModal(null)}
        />
      )}
      {activeModal === 'ACHIEVEMENTS' && (
        <AchievementsModal
          saveData={saveData}
          onClose={() => setActiveModal(null)}
        />
      )}
    </div>
  );
}
