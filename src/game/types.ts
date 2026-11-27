export type ScreenState =
  | 'MENU'
  | 'LEVEL_SELECT'
  | 'PLAYING'
  | 'FINAL_VICTORY';

export type ModalType =
  | null
  | 'HOW_TO_PLAY'
  | 'SETTINGS'
  | 'ACHIEVEMENTS';

export type PlayOverlayState =
  | 'NONE'
  | 'PAUSED'
  | 'LEVEL_COMPLETE'
  | 'GAME_OVER';

export type TileType =
  | 0 // FLOOR
  | 1 // WALL
  | 2 // SECRET_PASSAGE (walkable cracked illusion wall)
  | 3 // CRUMBLE_FLOOR (falls after stepped on, reforms after cooldown)
  | 4; // PIT (temporary collapsed floor, handled dynamically too)

export type KeyColor = 'gold' | 'crimson' | 'cyan';

export interface Vec2 {
  x: number;
  y: number;
}

export interface KeyEntity {
  id: string;
  x: number; // grid col
  y: number; // grid row
  color: KeyColor;
  collected: boolean;
}

export interface DoorEntity {
  id: string;
  x: number;
  y: number;
  color: KeyColor;
  unlocked: boolean;
}

export interface CoinEntity {
  id: string;
  x: number;
  y: number;
  collected: boolean;
}

export interface CheckpointEntity {
  id: string;
  x: number;
  y: number;
  activated: boolean;
}

export interface SecretTunnelEntity {
  id: string;
  a: Vec2;
  b: Vec2;
  hue: string;
}

export interface SpikeTrapEntity {
  id: string;
  x: number;
  y: number;
  period: number; // seconds full cycle
  activeDuration: number; // seconds extended
  phaseOffset: number; // seconds
}

export interface PressurePlateEntity {
  id: string;
  x: number;
  y: number;
  activated: boolean;
  targetIds: string[]; // IDs of gates or lasers controlled
}

export interface GateEntity {
  id: string;
  x: number;
  y: number;
  open: boolean;
  plateId: string;
}

export interface LaserEntity {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  period: number; // 0 = always on unless disabled by plate
  activeDuration: number;
  phaseOffset: number;
  disabledByPlateId?: string;
  disabled: boolean;
}

export interface MovingObstacleEntity {
  id: string;
  ax: number;
  ay: number;
  bx: number;
  by: number;
  speed: number; // tiles per second
  phaseOffset: number;
  x: number; // current world tile coord
  y: number;
}

export interface TorchlightEntity {
  id: string;
  x: number;
  y: number;
  radius: number;
}

export type SkillId = 'decoy' | 'flare' | 'blade' | 'bolt';

export interface SkillCooldownState {
  decoy: number;
  decoyMax: number;
  flare: number;
  flareMax: number;
  blade: number;
  bladeMax: number;
  bolt: number;
  boltMax: number;
}

export interface MonsterEntity {
  id: string;
  startX: number;
  startY: number;
  x: number; // continuous tile coords
  y: number;
  patrolPoints: Vec2[];
  patrolIndex: number;
  baseSpeed: number;
  chaseSpeed: number;
  aggroRadius: number;
  chasing: boolean;
  dirX: number;
  dirY: number;
  variant: 'stalker' | 'wraith' | 'warden';
  hp: number;
  maxHp: number;
  stunTimer: number;
  dead: boolean;
}

export interface CrumbleState {
  key: string; // `${x},${y}`
  x: number;
  y: number;
  state: 'solid' | 'shaking' | 'fallen';
  timer: number;
}

export interface LevelData {
  levelNumber: number;
  stageId: number;
  title: string;
  width: number;
  height: number;
  grid: TileType[][];
  start: Vec2;
  exit: Vec2;
  keys: KeyEntity[];
  doors: DoorEntity[];
  coins: CoinEntity[];
  checkpoints: CheckpointEntity[];
  tunnels: SecretTunnelEntity[];
  spikes: SpikeTrapEntity[];
  plates: PressurePlateEntity[];
  gates: GateEntity[];
  lasers: LaserEntity[];
  movingObstacles: MovingObstacleEntity[];
  monsters: MonsterEntity[];
  torchlights: TorchlightEntity[];
  timeLimitSeconds: number | null;
  darknessRadius: number | null; // in tiles, null = lit
  parTimes: [number, number]; // [3-star seconds, 2-star seconds]
  mechanicsTags: string[];
}

export interface StageInfo {
  id: number;
  name: string;
  subtitle: string;
  description: string;
  levelRange: [number, number];
  accentColor: string;
  wallHighlight: string;
  floorTint: string;
}

export interface LevelSaveStats {
  completed: boolean;
  stars: number; // 0..3
  bestTimeSeconds: number | null;
  bestCoins: number;
  totalCoins: number;
}

export interface GameSettings {
  musicEnabled: boolean;
  sfxEnabled: boolean;
  musicVolume: number; // 0..1
  sfxVolume: number; // 0..1
  touchControlsMode: 'auto' | 'always' | 'off';
  reducedShake: boolean;
}

export interface SaveData {
  highestUnlockedLevel: number;
  levels: Record<number, LevelSaveStats>;
  unlockedAchievements: string[];
  totalDeaths: number;
  totalCoinsEver: number;
  settings: GameSettings;
}

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  icon: string;
}

export interface LevelCompletionSummary {
  levelNumber: number;
  timeSeconds: number;
  stars: number;
  coinsCollected: number;
  totalCoins: number;
  deaths: number;
  newlyUnlockedAchievements: AchievementDef[];
  isNewBestTime: boolean;
}
