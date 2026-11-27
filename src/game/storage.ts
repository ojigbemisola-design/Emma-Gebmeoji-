import { evaluateAchievements } from './achievements';
import { AchievementDef, GameSettings, SaveData } from './types';

const STORAGE_KEY = 'no_escape_save_v1';

export const DEFAULT_SETTINGS: GameSettings = {
  musicEnabled: true,
  sfxEnabled: true,
  musicVolume: 0.45,
  sfxVolume: 0.7,
  touchControlsMode: 'auto',
  reducedShake: false,
};

export function createInitialSave(): SaveData {
  return {
    highestUnlockedLevel: 1,
    levels: {},
    unlockedAchievements: [],
    totalDeaths: 0,
    totalCoinsEver: 0,
    settings: { ...DEFAULT_SETTINGS },
  };
}

export function loadSaveData(): SaveData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialSave();
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    return {
      highestUnlockedLevel: Math.max(1, Math.min(100, parsed.highestUnlockedLevel || 1)),
      levels: parsed.levels || {},
      unlockedAchievements: Array.isArray(parsed.unlockedAchievements) ? parsed.unlockedAchievements : [],
      totalDeaths: parsed.totalDeaths || 0,
      totalCoinsEver: parsed.totalCoinsEver || 0,
      settings: {
        ...DEFAULT_SETTINGS,
        ...(parsed.settings || {}),
      },
    };
  } catch {
    return createInitialSave();
  }
}

export function persistSaveData(data: SaveData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function recordLevelVictory(
  current: SaveData,
  params: {
    levelNumber: number;
    timeSeconds: number;
    stars: number;
    coinsCollected: number;
    totalCoins: number;
    deaths: number;
  }
): {
  updatedSave: SaveData;
  newlyUnlockedAchievements: AchievementDef[];
  isNewBestTime: boolean;
} {
  const updated: SaveData = {
    ...current,
    levels: { ...current.levels },
    unlockedAchievements: [...current.unlockedAchievements],
    totalCoinsEver: current.totalCoinsEver + params.coinsCollected,
  };

  const prev = updated.levels[params.levelNumber];
  const isNewBestTime =
    !prev?.bestTimeSeconds || params.timeSeconds < prev.bestTimeSeconds;

  updated.levels[params.levelNumber] = {
    completed: true,
    stars: Math.max(prev?.stars || 0, params.stars),
    bestTimeSeconds: isNewBestTime ? params.timeSeconds : prev!.bestTimeSeconds,
    bestCoins: Math.max(prev?.bestCoins || 0, params.coinsCollected),
    totalCoins: params.totalCoins,
  };

  if (params.levelNumber < 100 && updated.highestUnlockedLevel <= params.levelNumber) {
    updated.highestUnlockedLevel = params.levelNumber + 1;
  }

  const newlyUnlockedAchievements = evaluateAchievements(updated, {
    levelNumber: params.levelNumber,
    deaths: params.deaths,
  });

  persistSaveData(updated);

  return {
    updatedSave: updated,
    newlyUnlockedAchievements,
    isNewBestTime,
  };
}

export function computeSummaryMetrics(save: SaveData) {
  let completedCount = 0;
  let totalStars = 0;
  for (let i = 1; i <= 100; i++) {
    const st = save.levels[i];
    if (st?.completed) {
      completedCount++;
      totalStars += st.stars;
    }
  }
  return {
    completedCount,
    totalStars,
    maxStars: 300,
    achievementsCount: save.unlockedAchievements.length,
  };
}
