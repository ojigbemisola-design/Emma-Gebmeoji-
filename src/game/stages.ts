import { StageInfo } from './types';

export const STAGES: StageInfo[] = [
  {
    id: 1,
    name: 'The Outer Cells',
    subtitle: 'Levels 1–10 · Dark Entry Mazes',
    description: 'Pitch-dark stone corridors. Gather all three keys, wield your weapons and decoys, and unlock the exit.',
    levelRange: [1, 10],
    accentColor: '#F59E0B',
    wallHighlight: '#334155',
    floorTint: '#111520',
  },
  {
    id: 2,
    name: 'Winding Catacombs',
    subtitle: 'Levels 11–20 · Complicated Paths',
    description: 'Deepening dark labyrinths with branching false corridors, checkpoints, and secret rune tunnels.',
    levelRange: [11, 20],
    accentColor: '#38BDF8',
    wallHighlight: '#364559',
    floorTint: '#101622',
  },
  {
    id: 3,
    name: 'Iron Vaults',
    subtitle: 'Levels 21–30 · Locked Doors & Keys',
    description: 'Sealed dark chambers guarded by gold, crimson, and cyan locks requiring careful key routing.',
    levelRange: [21, 30],
    accentColor: '#FBBF24',
    wallHighlight: '#47423B',
    floorTint: '#151314',
  },
  {
    id: 4,
    name: 'Crushing Halls',
    subtitle: 'Levels 31–40 · Moving Obstacles',
    description: 'Sliding monolith blocks patrol narrow dark causeways. Time every crossing.',
    levelRange: [31, 40],
    accentColor: '#FB923C',
    wallHighlight: '#4B3E39',
    floorTint: '#161214',
  },
  {
    id: 5,
    name: 'Shattered Crypt',
    subtitle: 'Levels 41–50 · Traps & Dangerous Floors',
    description: 'Rhythmic floor spikes and crumbling flagstones threaten every step in the dark.',
    levelRange: [41, 50],
    accentColor: '#F43F5E',
    wallHighlight: '#4A3640',
    floorTint: '#161017',
  },
  {
    id: 6,
    name: 'Abyss of Fog',
    subtitle: 'Levels 51–60 · Tightening Darkness',
    description: 'The fog closes in—your torchlight cuts an even narrower circle through suffocating darkness.',
    levelRange: [51, 60],
    accentColor: '#A78BFA',
    wallHighlight: '#35344E',
    floorTint: '#0D0E18',
  },
  {
    id: 7,
    name: 'Shadow Kennels',
    subtitle: 'Levels 61–70 · Enemies & Monsters',
    description: 'Restless stalkers patrol the dark and hunt any intruder who enters their sight.',
    levelRange: [61, 70],
    accentColor: '#EF4444',
    wallHighlight: '#492F36',
    floorTint: '#160E12',
  },
  {
    id: 8,
    name: 'Clockwork Sanctum',
    subtitle: 'Levels 71–80 · Timed Challenges & Puzzles',
    description: 'Step on ancient pressure plates to disarm laser grids before the countdown hits zero.',
    levelRange: [71, 80],
    accentColor: '#22D3EE',
    wallHighlight: '#2E4652',
    floorTint: '#0D171E',
  },
  {
    id: 9,
    name: 'Obsidian Gauntlet',
    subtitle: 'Levels 81–90 · Extreme Combined Mazes',
    description: 'Monsters, darkness, locked vaults, lasers, and crumbling floors converge in brutal labyrinths.',
    levelRange: [81, 90],
    accentColor: '#E879F9',
    wallHighlight: '#42304C',
    floorTint: '#130E18',
  },
  {
    id: 10,
    name: 'The Last Descent',
    subtitle: 'Levels 91–100 · Nightmare Escape',
    description: 'The deepest chamber beneath the earth. Survive the final ten trials to claim freedom.',
    levelRange: [91, 100],
    accentColor: '#F97316',
    wallHighlight: '#4D3228',
    floorTint: '#160F0E',
  },
];

export function getStageForLevel(levelNumber: number): StageInfo {
  const stageIdx = Math.min(9, Math.max(0, Math.floor((levelNumber - 1) / 10)));
  return STAGES[stageIdx];
}

const LEVEL_NAMES: string[] = [
  // Stage 1 (1-10)
  'First Footsteps', 'Echoing Stone', 'Split Corridor', 'Hidden Alcove', 'Lantern Glow',
  'Hollow Wall', 'Sunken Turn', 'Quiet Threshold', 'Twin Loops', 'Gate of Stone',
  // Stage 2 (11-20)
  'Crossroads', 'Shattered Compass', 'Winding Vein', 'False Promise', 'Subterranean Arc',
  'Rune Shortcut', 'Crumbling Arch', 'Marrow Way', 'Shadowed Fork', 'Deep Vaults',
  // Stage 3 (21-30)
  'Brass Lock', 'Keeper’s Key', 'Crimson Seal', 'Dual Wards', 'Vault of Echoes',
  'Three Keys', 'Locked Labyrinth', 'Backtrack Trial', 'Sovereign Gate', 'Keymaster’s Maze',
  // Stage 4 (31-40)
  'Rolling Monolith', 'Pendulum Hall', 'Narrow Timing', 'Crusher Alley', 'Twin Sentinels',
  'Stone Stampede', 'Iron Passage', 'Sliding Doom', 'Crossfire Blocks', 'Guardian Causeway',
  // Stage 5 (41-50)
  'Needle Floor', 'Brittle Slate', 'Spike Cadence', 'Hollow Ground', 'Blade Corridor',
  'Collapse Run', 'Crimson Spikes', 'Abyssal Tiles', 'Shattered Span', 'Crypt of Blades',
  // Stage 6 (51-60)
  'Blind Corner', 'Dying Ember', 'Fogbound', 'Lantern’s Edge', 'Midnight Vault',
  'Whispering Dark', 'Blackout Maze', 'Pitch Corridor', 'Umbral Path', 'Heart of Shadow',
  // Stage 7 (61-70)
  'First Stalker', 'Prowling Eyes', 'Hunted Steps', 'Twin Wraiths', 'Crimson Chase',
  'Pack Territory', 'Warden’s Beat', 'Silent Ambush', 'Predator’s Den', 'No Rest',
  // Stage 8 (71-80)
  'Ticking Pulse', 'Laser Lattice', 'Pressure Switch', 'Grid Overload', 'Race the Bell',
  'Circuit Break', 'Sealed Conduit', 'Vault Countdown', 'Beam Labyrinth', 'Zero Hour',
  // Stage 9 (81-90)
  'Dark Stalkers', 'Cursed Mechanism', 'Nightfall Vault', 'Furious Gauntlet', 'Razor Dark',
  'Crumbling Chase', 'Twin Locks of Doom', 'Obsidian Trial', 'Iron Nightmare', 'The Ninth Seal',
  // Stage 10 (91-100)
  'Descent Begins', 'Ashen Labyrinth', 'Blood & Lasers', 'Pitch Stalkers', 'Collapse Protocol',
  'Warden’s Citadel', 'Terminal Darkness', 'Hell’s Keyhole', 'One Breath Left', 'NO ESCAPE',
];

export function getLevelTitle(levelNumber: number): string {
  return LEVEL_NAMES[levelNumber - 1] || `Chamber ${levelNumber}`;
}
