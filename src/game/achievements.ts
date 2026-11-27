import { AchievementDef, SaveData } from './types';

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'first_escape',
    title: 'First Escape',
    description: 'Complete Level 1 and step out of the outer cells.',
    icon: 'door',
  },
  {
    id: 'stage_1_clear',
    title: 'Stone Pathfinder',
    description: 'Complete all 10 levels in Stage 1.',
    icon: 'compass',
  },
  {
    id: 'keymaster',
    title: 'Master of Keys',
    description: 'Conquer Stage 3 (Level 30) and the Iron Vaults.',
    icon: 'key',
  },
  {
    id: 'trap_survivor',
    title: 'Steel Nerves',
    description: 'Survive Stage 5 (Level 50) without losing your nerve.',
    icon: 'shield',
  },
  {
    id: 'torchbearer',
    title: 'Torchbearer',
    description: 'Navigate the Pitch Darkness of Stage 6 (Level 60).',
    icon: 'flame',
  },
  {
    id: 'monster_evader',
    title: 'Outrun the Dark',
    description: 'Escape the Shadow Kennels in Stage 7 (Level 70).',
    icon: 'ghost',
  },
  {
    id: 'clockwork_ace',
    title: 'Clockwork Ace',
    description: 'Beat the Clockwork Sanctum timed trials (Level 80).',
    icon: 'timer',
  },
  {
    id: 'speedrunner',
    title: 'Lightning Escape',
    description: 'Earn 3 stars on at least 15 different levels.',
    icon: 'zap',
  },
  {
    id: 'perfectionist',
    title: 'Flawless Explorer',
    description: 'Collect 100 total stars across all levels.',
    icon: 'star',
  },
  {
    id: 'treasurer',
    title: 'Vault Plunderer',
    description: 'Collect 100 total coins across your escapes.',
    icon: 'coins',
  },
  {
    id: 'untouchable',
    title: 'Untouchable',
    description: 'Complete any level from Stage 5 or higher with zero deaths.',
    icon: 'award',
  },
  {
    id: 'no_escape_conqueror',
    title: 'There Was An Escape',
    description: 'Complete all 100 levels and conquer Level 100: NO ESCAPE.',
    icon: 'crown',
  },
];

export function evaluateAchievements(
  save: SaveData,
  lastRun?: { levelNumber: number; deaths: number }
): AchievementDef[] {
  const already = new Set(save.unlockedAchievements);
  const newlyUnlocked: AchievementDef[] = [];

  const completedCount = (from: number, to: number) => {
    let count = 0;
    for (let i = from; i <= to; i++) {
      if (save.levels[i]?.completed) count++;
    }
    return count;
  };

  let totalStars = 0;
  let threeStarCount = 0;
  for (const key of Object.keys(save.levels)) {
    const st = save.levels[Number(key)];
    if (st?.completed) {
      totalStars += st.stars;
      if (st.stars >= 3) threeStarCount++;
    }
  }

  const checks: Record<string, boolean> = {
    first_escape: Boolean(save.levels[1]?.completed),
    stage_1_clear: completedCount(1, 10) >= 10,
    keymaster: Boolean(save.levels[30]?.completed),
    trap_survivor: Boolean(save.levels[50]?.completed),
    torchbearer: Boolean(save.levels[60]?.completed),
    monster_evader: Boolean(save.levels[70]?.completed),
    clockwork_ace: Boolean(save.levels[80]?.completed),
    speedrunner: threeStarCount >= 15,
    perfectionist: totalStars >= 100,
    treasurer: save.totalCoinsEver >= 100,
    untouchable: Boolean(lastRun && lastRun.levelNumber >= 41 && lastRun.deaths === 0),
    no_escape_conqueror: Boolean(save.levels[100]?.completed),
  };

  for (const def of ACHIEVEMENTS) {
    if (!already.has(def.id) && checks[def.id]) {
      save.unlockedAchievements.push(def.id);
      newlyUnlocked.push(def);
    }
  }

  return newlyUnlocked;
}
