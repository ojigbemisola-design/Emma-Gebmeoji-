import { getLevelTitle, getStageForLevel } from './stages';
import {
  CheckpointEntity,
  CoinEntity,
  DoorEntity,
  GateEntity,
  KeyColor,
  KeyEntity,
  LaserEntity,
  LevelData,
  MonsterEntity,
  MovingObstacleEntity,
  PressurePlateEntity,
  SecretTunnelEntity,
  SpikeTrapEntity,
  TileType,
  TorchlightEntity,
  Vec2,
} from './types';

class SeededRNG {
  private state: number;

  constructor(seed: number) {
    this.state = seed >>> 0;
  }

  next(): number {
    let t = (this.state += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  int(min: number, max: number): number {
    return Math.floor(this.next() * (max - min + 1)) + min;
  }

  pick<T>(arr: T[]): T {
    return arr[Math.floor(this.next() * arr.length)];
  }

  shuffle<T>(arr: T[]): T[] {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }
}

const DIRS: Vec2[] = [
  { x: 0, y: -1 },
  { x: 1, y: 0 },
  { x: 0, y: 1 },
  { x: -1, y: 0 },
];

function keyOf(x: number, y: number): string {
  return `${x},${y}`;
}

function manhattan(a: Vec2, b: Vec2): number {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

interface StageMechanicsConfig {
  width: number;
  height: number;
  braidRatio: number;
  doorsCount: number;
  gatesCount: number;
  movingCount: number;
  spikesCount: number;
  lasersCount: number;
  crumbleCount: number;
  darknessRadius: number | null;
  monstersCount: number;
  timeLimitSeconds: number | null;
  secretPassagesCount: number;
  tunnelsCount: number;
  checkpointsCount: number;
  coinsCount: number;
}

function getLevelConfig(level: number): StageMechanicsConfig {
  const stage = Math.floor((level - 1) / 10) + 1; // 1..10
  const idx = (level - 1) % 10; // 0..9

  // Ensure odd dimensions for clean maze grid
  const odd = (n: number) => (n % 2 === 0 ? n + 1 : n);

  switch (stage) {
    case 1: {
      // Stage 1: Levels 1-10 Dark Entry Mazes
      const width = odd(11 + Math.floor(idx / 3) * 2); // 11..17
      const height = odd(11 + Math.floor(idx / 4) * 2); // 11..15
      return {
        width: Math.min(17, width),
        height: Math.min(15, height),
        braidRatio: 0.24 + idx * 0.01,
        doorsCount: 0,
        gatesCount: 0,
        movingCount: 0,
        spikesCount: 0,
        lasersCount: 0,
        crumbleCount: 0,
        darknessRadius: 4.5,
        monstersCount: 1 + (idx >= 6 ? 1 : 0),
        timeLimitSeconds: null,
        secretPassagesCount: level >= 4 ? 1 : 0,
        tunnelsCount: level >= 8 ? 1 : 0,
        checkpointsCount: level >= 6 ? 1 : 0,
        coinsCount: 5 + idx,
      };
    }
    case 2: {
      // Stage 2: Levels 11-20 More complicated dark paths
      const width = odd(13 + Math.floor(idx / 2) * 2); // 13..21
      const height = odd(11 + Math.floor(idx / 3) * 2); // 11..17
      return {
        width: Math.min(19, width),
        height: Math.min(15, height),
        braidRatio: 0.24 + idx * 0.012,
        doorsCount: 0,
        gatesCount: 0,
        movingCount: 0,
        spikesCount: 0,
        lasersCount: 0,
        crumbleCount: 0,
        darknessRadius: 4.4,
        monstersCount: 1 + (idx >= 4 ? 1 : 0),
        timeLimitSeconds: null,
        secretPassagesCount: 1 + (idx >= 5 ? 1 : 0),
        tunnelsCount: 1 + (idx >= 7 ? 1 : 0),
        checkpointsCount: 1,
        coinsCount: 8 + Math.floor(idx / 2),
      };
    }
    case 3: {
      // Stage 3: Levels 21-30 Locked doors and keys
      const width = odd(15 + Math.floor(idx / 3) * 2);
      const height = odd(13 + Math.floor(idx / 4) * 2);
      return {
        width: Math.min(19, width),
        height: Math.min(17, height),
        braidRatio: 0.24,
        doorsCount: idx < 3 ? 1 : idx < 7 ? 2 : 3,
        gatesCount: 0,
        movingCount: 0,
        spikesCount: 0,
        lasersCount: 0,
        crumbleCount: 0,
        darknessRadius: 4.3,
        monstersCount: 1 + (idx >= 5 ? 1 : 0),
        timeLimitSeconds: null,
        secretPassagesCount: 1,
        tunnelsCount: idx >= 4 ? 1 : 0,
        checkpointsCount: 1,
        coinsCount: 9 + Math.floor(idx / 2),
      };
    }
    case 4: {
      // Stage 4: Levels 31-40 Moving obstacles
      const width = odd(15 + Math.floor(idx / 3) * 2);
      const height = odd(13 + Math.floor(idx / 4) * 2);
      return {
        width: Math.min(21, width),
        height: Math.min(17, height),
        braidRatio: 0.26,
        doorsCount: idx >= 5 ? 1 : 0,
        gatesCount: 0,
        movingCount: 2 + Math.floor(idx / 2),
        spikesCount: 0,
        lasersCount: 0,
        crumbleCount: 0,
        darknessRadius: 4.2,
        monstersCount: 1 + (idx >= 5 ? 1 : 0),
        timeLimitSeconds: null,
        secretPassagesCount: 1,
        tunnelsCount: idx >= 6 ? 1 : 0,
        checkpointsCount: 1,
        coinsCount: 10,
      };
    }
    case 5: {
      // Stage 5: Levels 41-50 Traps and dangerous floors
      const width = odd(17 + Math.floor(idx / 4) * 2);
      const height = odd(15 + Math.floor(idx / 5) * 2);
      return {
        width: Math.min(21, width),
        height: Math.min(17, height),
        braidRatio: 0.28,
        doorsCount: idx >= 6 ? 1 : 0,
        gatesCount: 0,
        movingCount: idx >= 7 ? 1 : 0,
        spikesCount: 4 + idx,
        lasersCount: 0,
        crumbleCount: 5 + idx,
        darknessRadius: 4.1,
        monstersCount: 1 + Math.floor(idx / 4),
        timeLimitSeconds: null,
        secretPassagesCount: 1,
        tunnelsCount: 1,
        checkpointsCount: 2,
        coinsCount: 10 + Math.floor(idx / 2),
      };
    }
    case 6: {
      // Stage 6: Levels 51-60 Tightening Darkness
      const width = odd(17 + Math.floor(idx / 3) * 2);
      const height = odd(15 + Math.floor(idx / 4) * 2);
      return {
        width: Math.min(23, width),
        height: Math.min(17, height),
        braidRatio: 0.26,
        doorsCount: idx >= 3 ? 1 : 0,
        gatesCount: 0,
        movingCount: idx >= 5 ? 2 : 0,
        spikesCount: 3 + Math.floor(idx / 2),
        lasersCount: 0,
        crumbleCount: idx >= 4 ? 4 : 0,
        darknessRadius: Math.max(3.1, 4.0 - idx * 0.09),
        monstersCount: 1 + Math.floor(idx / 3),
        timeLimitSeconds: null,
        secretPassagesCount: 2,
        tunnelsCount: 1,
        checkpointsCount: 2,
        coinsCount: 11,
      };
    }
    case 7: {
      // Stage 7: Levels 61-70 Enemies and monsters
      const width = odd(17 + Math.floor(idx / 3) * 2);
      const height = odd(15 + Math.floor(idx / 4) * 2);
      return {
        width: Math.min(23, width),
        height: Math.min(19, height),
        braidRatio: 0.34,
        doorsCount: idx >= 4 ? 1 : 0,
        gatesCount: 0,
        movingCount: idx >= 7 ? 1 : 0,
        spikesCount: idx >= 3 ? 3 : 0,
        lasersCount: 0,
        crumbleCount: 0,
        darknessRadius: 3.9,
        monstersCount: 2 + Math.floor(idx / 2),
        timeLimitSeconds: null,
        secretPassagesCount: 2,
        tunnelsCount: 1,
        checkpointsCount: 2,
        coinsCount: 12,
      };
    }
    case 8: {
      // Stage 8: Levels 71-80 Timed challenges and puzzles
      const width = odd(17 + Math.floor(idx / 4) * 2);
      const height = odd(15 + Math.floor(idx / 5) * 2);
      return {
        width: Math.min(21, width),
        height: Math.min(17, height),
        braidRatio: 0.28,
        doorsCount: idx >= 5 ? 1 : 0,
        gatesCount: idx < 5 ? 1 : 2,
        movingCount: idx >= 4 ? 2 : 1,
        spikesCount: 3 + Math.floor(idx / 2),
        lasersCount: 2 + Math.floor(idx / 2),
        crumbleCount: idx >= 6 ? 4 : 0,
        darknessRadius: 4.0,
        monstersCount: 1 + Math.floor(idx / 4),
        timeLimitSeconds: Math.max(46, 78 - idx * 3),
        secretPassagesCount: 1,
        tunnelsCount: 1,
        checkpointsCount: 1,
        coinsCount: 10,
      };
    }
    case 9: {
      // Stage 9: Levels 81-90 Extreme mazes combining all previous mechanics
      const width = odd(21 + Math.floor(idx / 4) * 2);
      const height = odd(17 + Math.floor(idx / 5) * 2);
      return {
        width: Math.min(25, width),
        height: Math.min(19, height),
        braidRatio: 0.34,
        doorsCount: idx < 5 ? 2 : 3,
        gatesCount: 1,
        movingCount: 2 + Math.floor(idx / 3),
        spikesCount: 5 + Math.floor(idx / 2),
        lasersCount: 2 + Math.floor(idx / 3),
        crumbleCount: 6 + Math.floor(idx / 2),
        darknessRadius: 3.8,
        monstersCount: 2 + Math.floor(idx / 3),
        timeLimitSeconds: idx >= 5 ? Math.max(62, 90 - idx * 2) : null,
        secretPassagesCount: 2,
        tunnelsCount: 1,
        checkpointsCount: 2,
        coinsCount: 14,
      };
    }
    default: {
      // Stage 10: Levels 91-100 Nightmare difficulty and final escape
      const isFinal = level === 100;
      const width = isFinal ? 27 : odd(21 + Math.floor(idx / 3) * 2);
      const height = isFinal ? 21 : odd(17 + Math.floor(idx / 4) * 2);
      return {
        width: Math.min(27, width),
        height: Math.min(21, height),
        braidRatio: 0.36,
        doorsCount: isFinal ? 3 : 2 + (idx >= 5 ? 1 : 0),
        gatesCount: isFinal ? 2 : 1 + (idx >= 6 ? 1 : 0),
        movingCount: 3 + Math.floor(idx / 3),
        spikesCount: 6 + Math.floor(idx / 2),
        lasersCount: 3 + Math.floor(idx / 3),
        crumbleCount: 8 + Math.floor(idx / 2),
        darknessRadius: isFinal ? 3.5 : Math.max(3.2, 3.8 - idx * 0.05),
        monstersCount: 3 + Math.floor(idx / 3),
        timeLimitSeconds: isFinal ? 120 : Math.max(70, 98 - idx * 2),
        secretPassagesCount: 2,
        tunnelsCount: 2,
        checkpointsCount: 2,
        coinsCount: isFinal ? 20 : 15,
      };
    }
  }
}

function carveSpanningMaze(width: number, height: number, rng: SeededRNG, startCell: Vec2): TileType[][] {
  const grid: TileType[][] = Array.from({ length: height }, () =>
    Array.from({ length: width }, () => 1 as TileType)
  );

  const stack: Vec2[] = [startCell];
  grid[startCell.y][startCell.x] = 0;

  while (stack.length > 0) {
    const curr = stack[stack.length - 1];
    const neighbors: { nx: number; ny: number; wx: number; wy: number }[] = [];

    for (const d of DIRS) {
      const nx = curr.x + d.x * 2;
      const ny = curr.y + d.y * 2;
      if (nx > 0 && nx < width - 1 && ny > 0 && ny < height - 1 && grid[ny][nx] === 1) {
        neighbors.push({ nx, ny, wx: curr.x + d.x, wy: curr.y + d.y });
      }
    }

    if (neighbors.length === 0) {
      stack.pop();
    } else {
      const chosen = rng.pick(neighbors);
      grid[chosen.wy][chosen.wx] = 0;
      grid[chosen.ny][chosen.nx] = 0;
      stack.push({ x: chosen.nx, y: chosen.ny });
    }
  }

  return grid;
}

function findPath(
  grid: TileType[][],
  start: Vec2,
  goal: Vec2,
  blockedSet?: Set<string>
): Vec2[] | null {
  const height = grid.length;
  const width = grid[0].length;
  const visited = new Set<string>([keyOf(start.x, start.y)]);
  const parent = new Map<string, string>();
  const queue: Vec2[] = [start];

  while (queue.length > 0) {
    const curr = queue.shift()!;
    if (curr.x === goal.x && curr.y === goal.y) {
      const path: Vec2[] = [];
      let trace: string | undefined = keyOf(goal.x, goal.y);
      while (trace) {
        const [tx, ty] = trace.split(',').map(Number);
        path.push({ x: tx, y: ty });
        trace = parent.get(trace);
      }
      return path.reverse();
    }

    for (const d of DIRS) {
      const nx = curr.x + d.x;
      const ny = curr.y + d.y;
      if (nx <= 0 || nx >= width - 1 || ny <= 0 || ny >= height - 1) continue;
      if (grid[ny][nx] === 1) continue;
      const k = keyOf(nx, ny);
      if (visited.has(k) || blockedSet?.has(k)) continue;
      visited.add(k);
      parent.set(k, keyOf(curr.x, curr.y));
      queue.push({ x: nx, y: ny });
    }
  }

  return null;
}

function getReachableCells(
  grid: TileType[][],
  start: Vec2,
  blockedSet?: Set<string>
): Vec2[] {
  const height = grid.length;
  const width = grid[0].length;
  const visited = new Set<string>([keyOf(start.x, start.y)]);
  const queue: Vec2[] = [start];
  const result: Vec2[] = [];

  while (queue.length > 0) {
    const curr = queue.shift()!;
    result.push(curr);

    for (const d of DIRS) {
      const nx = curr.x + d.x;
      const ny = curr.y + d.y;
      if (nx <= 0 || nx >= width - 1 || ny <= 0 || ny >= height - 1) continue;
      if (grid[ny][nx] === 1) continue;
      const k = keyOf(nx, ny);
      if (visited.has(k) || blockedSet?.has(k)) continue;
      visited.add(k);
      queue.push({ x: nx, y: ny });
    }
  }

  return result;
}

function computeZoneMap(
  grid: TileType[][],
  start: Vec2,
  barriers: Vec2[]
): Map<string, number> {
  // Flood-fill zone 0 from start without crossing barriers[0..],
  // then zone 1 from barriers[0] without crossing barriers[1..], etc.
  const zones = new Map<string, number>();
  const blocked = new Set<string>(barriers.map((b) => keyOf(b.x, b.y)));

  const zone0 = getReachableCells(grid, start, blocked);
  for (const c of zone0) zones.set(keyOf(c.x, c.y), 0);

  for (let i = 0; i < barriers.length; i++) {
    const b = barriers[i];
    blocked.delete(keyOf(b.x, b.y));
    const reachable = getReachableCells(grid, start, blocked);
    for (const c of reachable) {
      const k = keyOf(c.x, c.y);
      if (!zones.has(k)) {
        zones.set(k, i + 1);
      }
    }
  }

  return zones;
}

function verifyLevelSolvable(
  grid: TileType[][],
  start: Vec2,
  exit: Vec2,
  keys: KeyEntity[],
  doors: DoorEntity[],
  plates: PressurePlateEntity[],
  gates: GateEntity[],
  lasers: LaserEntity[]
): boolean {
  const height = grid.length;
  const width = grid[0].length;

  const doorAt = new Map<string, number>();
  doors.forEach((d, idx) => doorAt.set(keyOf(d.x, d.y), idx));

  const keyAt = new Map<string, number>();
  keys.forEach((k, idx) => {
    const doorIdx = doors.findIndex((d) => d.color === k.color);
    if (doorIdx >= 0) keyAt.set(keyOf(k.x, k.y), idx);
  });

  const gateAt = new Map<string, number>();
  gates.forEach((g, idx) => gateAt.set(keyOf(g.x, g.y), idx));

  const plateAt = new Map<string, number>();
  plates.forEach((p, idx) => plateAt.set(keyOf(p.x, p.y), idx));

  const staticLaserCells = new Map<string, string>();
  lasers.forEach((l) => {
    if (l.period === 0 && l.disabledByPlateId) {
      const minX = Math.min(l.x1, l.x2);
      const maxX = Math.max(l.x1, l.x2);
      const minY = Math.min(l.y1, l.y2);
      const maxY = Math.max(l.y1, l.y2);
      for (let y = minY; y <= maxY; y++) {
        for (let x = minX; x <= maxX; x++) {
          staticLaserCells.set(keyOf(x, y), l.disabledByPlateId);
        }
      }
    }
  });

  const startState = `${start.x},${start.y}|0|0`;
  const visited = new Set<string>([startState]);
  const queue: { x: number; y: number; kMask: number; pMask: number }[] = [
    { x: start.x, y: start.y, kMask: 0, pMask: 0 },
  ];

  while (queue.length > 0) {
    const curr = queue.shift()!;
    if (curr.x === exit.x && curr.y === exit.y) return true;

    for (const d of DIRS) {
      const nx = curr.x + d.x;
      const ny = curr.y + d.y;
      if (nx <= 0 || nx >= width - 1 || ny <= 0 || ny >= height - 1) continue;
      if (grid[ny][nx] === 1) continue;

      const cellKey = keyOf(nx, ny);

      // Check door
      const dIdx = doorAt.get(cellKey);
      if (dIdx !== undefined) {
        const doorColor = doors[dIdx].color;
        const hasMatchingKey = keys.some(
          (k, ki) => k.color === doorColor && (curr.kMask & (1 << ki)) !== 0
        );
        if (!hasMatchingKey) continue;
      }

      // Check gate
      const gIdx = gateAt.get(cellKey);
      if (gIdx !== undefined) {
        const plateIdx = plates.findIndex((p) => p.id === gates[gIdx].plateId);
        if (plateIdx < 0 || (curr.pMask & (1 << plateIdx)) === 0) continue;
      }

      // Check permanently-on laser
      const laserPlateId = staticLaserCells.get(cellKey);
      if (laserPlateId) {
        const plateIdx = plates.findIndex((p) => p.id === laserPlateId);
        if (plateIdx < 0 || (curr.pMask & (1 << plateIdx)) === 0) continue;
      }

      let nk = curr.kMask;
      const kIdx = keyAt.get(cellKey);
      if (kIdx !== undefined) nk |= 1 << kIdx;

      let np = curr.pMask;
      const pIdx = plateAt.get(cellKey);
      if (pIdx !== undefined) np |= 1 << pIdx;

      const stateStr = `${nx},${ny}|${nk}|${np}`;
      if (!visited.has(stateStr)) {
        visited.add(stateStr);
        queue.push({ x: nx, y: ny, kMask: nk, pMask: np });
      }
    }
  }

  return false;
}

export function generateLevel(levelNumber: number): LevelData {
  const clamped = Math.max(1, Math.min(100, levelNumber));
  const cfg = getLevelConfig(clamped);
  const stage = getStageForLevel(clamped);
  const rng = new SeededRNG(clamped * 2654435761 + 1013904223);

  const width = cfg.width;
  const height = cfg.height;

  // Vary start & exit positions across levels so layouts feel diverse
  const layoutPattern = (clamped + rng.int(0, 3)) % 4;
  let start: Vec2;
  let exitHint: Vec2;

  if (layoutPattern === 0) {
    start = { x: 1, y: 1 };
    exitHint = { x: width - 2, y: height - 2 };
  } else if (layoutPattern === 1) {
    start = { x: 1, y: height - 2 };
    exitHint = { x: width - 2, y: 1 };
  } else if (layoutPattern === 2) {
    start = { x: Math.floor(width / 2) | 1, y: height - 2 };
    exitHint = { x: Math.floor(width / 2) | 1, y: 1 };
  } else {
    start = { x: width - 2, y: Math.floor(height / 2) | 1 };
    exitHint = { x: 1, y: Math.floor(height / 2) | 1 };
  }

  const grid = carveSpanningMaze(width, height, rng, start);

  // Pick actual exit as the farthest reachable cell biased toward exitHint
  const allCells = getReachableCells(grid, start);
  let exit = exitHint;
  let bestScore = -Infinity;
  for (const c of allCells) {
    if (c.x === start.x && c.y === start.y) continue;
    const score = manhattan(c, start) * 1.15 - manhattan(c, exitHint) * 0.4;
    if (score > bestScore) {
      bestScore = score;
      exit = c;
    }
  }

  // Find tree path from start to exit BEFORE braiding
  const mainPath = findPath(grid, start, exit) || [start, exit];

  // Place locked doors & gates along mainPath as true progression chokepoints
  const totalBarriers = cfg.doorsCount + cfg.gatesCount;
  const barrierSlots: { pos: Vec2; type: 'door' | 'gate' }[] = [];

  if (totalBarriers > 0 && mainPath.length > totalBarriers * 5) {
    const usedIndices = new Set<number>();
    for (let b = 0; b < totalBarriers; b++) {
      const targetFrac = (b + 1) / (totalBarriers + 1);
      let idx = Math.floor(mainPath.length * targetFrac);
      // Avoid start, exit, and adjacent barriers
      idx = Math.max(3, Math.min(mainPath.length - 4, idx));
      while (
        usedIndices.has(idx) ||
        usedIndices.has(idx - 1) ||
        usedIndices.has(idx + 1)
      ) {
        idx++;
      }
      if (idx < mainPath.length - 2) {
        usedIndices.add(idx);
        const type: 'door' | 'gate' = b < cfg.doorsCount ? 'door' : 'gate';
        barrierSlots.push({ pos: mainPath[idx], type });
      }
    }
    // Sort in order along mainPath
    barrierSlots.sort((a, b) => {
      const ia = mainPath.findIndex((p) => p.x === a.pos.x && p.y === a.pos.y);
      const ib = mainPath.findIndex((p) => p.x === b.pos.x && p.y === b.pos.y);
      return ia - ib;
    });
  }

  // Compute progression zones before adding braid loops
  const zoneMap = computeZoneMap(
    grid,
    start,
    barrierSlots.map((b) => b.pos)
  );

  // Braid loops ONLY within the same zone so doors/gates remain mandatory!
  const candidateWalls: Vec2[] = [];
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      if (grid[y][x] !== 1) continue;
      // Horizontal connection
      const hOpen = grid[y][x - 1] === 0 && grid[y][x + 1] === 0 && grid[y - 1][x] === 1 && grid[y + 1][x] === 1;
      const vOpen = grid[y - 1][x] === 0 && grid[y + 1][x] === 0 && grid[y][x - 1] === 1 && grid[y][x + 1] === 1;
      if (hOpen) {
        const z1 = zoneMap.get(keyOf(x - 1, y));
        const z2 = zoneMap.get(keyOf(x + 1, y));
        if (z1 !== undefined && z1 === z2) candidateWalls.push({ x, y });
      } else if (vOpen) {
        const z1 = zoneMap.get(keyOf(x, y - 1));
        const z2 = zoneMap.get(keyOf(x, y + 1));
        if (z1 !== undefined && z1 === z2) candidateWalls.push({ x, y });
      }
    }
  }

  const shuffledWalls = rng.shuffle(candidateWalls);
  const braidCount = Math.floor(shuffledWalls.length * cfg.braidRatio);
  for (let i = 0; i < braidCount; i++) {
    const w = shuffledWalls[i];
    grid[w.y][w.x] = 0;
  }

  // Track occupied cells so items/traps don't overlap awkwardly
  const occupied = new Set<string>([
    keyOf(start.x, start.y),
    keyOf(exit.x, exit.y),
  ]);
  for (const b of barrierSlots) {
    occupied.add(keyOf(b.pos.x, b.pos.y));
  }

  // Recompute zones on braided grid (still strictly separated by barriers!)
  const finalZoneMap = computeZoneMap(
    grid,
    start,
    barrierSlots.map((b) => b.pos)
  );

  const cellsByZone = new Map<number, Vec2[]>();
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      if (grid[y][x] !== 0) continue;
      const k = keyOf(x, y);
      if (occupied.has(k)) continue;
      const z = finalZoneMap.get(k);
      if (z !== undefined) {
        if (!cellsByZone.has(z)) cellsByZone.set(z, []);
        cellsByZone.get(z)!.push({ x, y });
      }
    }
  }

  // Place Doors & Keys, Gates & Pressure Plates
  const keyColors: KeyColor[] = ['gold', 'crimson', 'cyan'];
  const keys: KeyEntity[] = [];
  const doors: DoorEntity[] = [];
  const gates: GateEntity[] = [];
  const plates: PressurePlateEntity[] = [];

  let doorColorIdx = 0;
  barrierSlots.forEach((slot, sIdx) => {
    const zoneCells = (cellsByZone.get(sIdx) || []).filter(
      (c) => !occupied.has(keyOf(c.x, c.y)) && manhattan(c, start) >= 2
    );

    if (zoneCells.length === 0) return;

    // Pick a cell in this zone preferably off the direct line / further away for exploration
    const sorted = [...zoneCells].sort((a, b) => {
      const distA = manhattan(a, slot.pos) + rng.next() * 3;
      const distB = manhattan(b, slot.pos) + rng.next() * 3;
      return distB - distA;
    });
    const triggerCell = sorted[0];
    occupied.add(keyOf(triggerCell.x, triggerCell.y));

    if (slot.type === 'door') {
      const color = keyColors[doorColorIdx % keyColors.length];
      doorColorIdx++;
      doors.push({
        id: `door-${sIdx}`,
        x: slot.pos.x,
        y: slot.pos.y,
        color,
        unlocked: false,
      });
      keys.push({
        id: `key-${sIdx}`,
        x: triggerCell.x,
        y: triggerCell.y,
        color,
        collected: false,
      });
    } else {
      const plateId = `plate-${sIdx}`;
      const gateId = `gate-${sIdx}`;
      gates.push({
        id: gateId,
        x: slot.pos.x,
        y: slot.pos.y,
        open: false,
        plateId,
      });
      plates.push({
        id: plateId,
        x: triggerCell.x,
        y: triggerCell.y,
        activated: false,
        targetIds: [gateId],
      });
    }
  });

  // Secret passages (walkable cracked walls connecting same-zone corridors)
  let secretPassagesPlaced = 0;
  for (let i = braidCount; i < shuffledWalls.length && secretPassagesPlaced < cfg.secretPassagesCount; i++) {
    const w = shuffledWalls[i];
    const hOpen = grid[w.y][w.x - 1] === 0 && grid[w.y][w.x + 1] === 0;
    const vOpen = grid[w.y - 1][w.x] === 0 && grid[w.y + 1][w.x] === 0;
    if (hOpen || vOpen) {
      grid[w.y][w.x] = 2; // SECRET_PASSAGE
      occupied.add(keyOf(w.x, w.y));
      secretPassagesPlaced++;
    }
  }

  // Secret tunnel portals (paired teleport runes within same zone)
  const tunnels: SecretTunnelEntity[] = [];
  const tunnelHues = ['#38BDF8', '#A78BFA'];
  for (let t = 0; t < cfg.tunnelsCount; t++) {
    const zCells = rng.shuffle(
      (cellsByZone.get(0) || []).filter(
        (c) => !occupied.has(keyOf(c.x, c.y)) && manhattan(c, start) >= 3
      )
    );
    if (zCells.length >= 2) {
      const a = zCells[0];
      const b = zCells.find((c) => manhattan(a, c) >= 5) || zCells[1];
      if (a && b && (a.x !== b.x || a.y !== b.y)) {
        occupied.add(keyOf(a.x, a.y));
        occupied.add(keyOf(b.x, b.y));
        tunnels.push({
          id: `tunnel-${t}`,
          a,
          b,
          hue: tunnelHues[t % tunnelHues.length],
        });
      }
    }
  }

  // Checkpoints (placed around middle of mainPath)
  const checkpoints: CheckpointEntity[] = [];
  if (cfg.checkpointsCount > 0 && mainPath.length > 8) {
    for (let c = 0; c < cfg.checkpointsCount; c++) {
      const frac = (c + 1) / (cfg.checkpointsCount + 1);
      const targetIdx = Math.floor(mainPath.length * frac);
      for (let offset = 0; offset < 5; offset++) {
        const idx = Math.min(mainPath.length - 2, Math.max(2, targetIdx + offset));
        const cand = mainPath[idx];
        if (!occupied.has(keyOf(cand.x, cand.y)) && grid[cand.y][cand.x] === 0) {
          occupied.add(keyOf(cand.x, cand.y));
          checkpoints.push({
            id: `cp-${c}`,
            x: cand.x,
            y: cand.y,
            activated: false,
          });
          break;
        }
      }
    }
  }

  // Gather safe floor cells (not start, exit, barriers, items, >=2 from start)
  const getFreeFloorCells = (minDistFromStart = 2) => {
    const list: Vec2[] = [];
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        if (grid[y][x] !== 0) continue;
        if (occupied.has(keyOf(x, y))) continue;
        if (manhattan({ x, y }, start) < minDistFromStart) continue;
        list.push({ x, y });
      }
    }
    return rng.shuffle(list);
  };

  // Moving Obstacles (oscillating along clear 3-5 tile corridors)
  const movingObstacles: MovingObstacleEntity[] = [];
  if (cfg.movingCount > 0) {
    const corridors: { ax: number; ay: number; bx: number; by: number }[] = [];
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        if (grid[y][x] !== 0 || occupied.has(keyOf(x, y))) continue;
        // Try horizontal run
        let hx = x;
        while (
          hx + 1 < width - 1 &&
          grid[y][hx + 1] === 0 &&
          !occupied.has(keyOf(hx + 1, y)) &&
          hx - x < 4
        ) {
          hx++;
        }
        if (hx - x >= 2 && manhattan({ x, y }, start) >= 3) {
          corridors.push({ ax: x, ay: y, bx: hx, by: y });
        }
        // Try vertical run
        let vy = y;
        while (
          vy + 1 < height - 1 &&
          grid[vy + 1][x] === 0 &&
          !occupied.has(keyOf(x, vy + 1)) &&
          vy - y < 4
        ) {
          vy++;
        }
        if (vy - y >= 2 && manhattan({ x, y }, start) >= 3) {
          corridors.push({ ax: x, ay: y, bx: x, by: vy });
        }
      }
    }

    const shuffledCorridors = rng.shuffle(corridors);
    for (const cor of shuffledCorridors) {
      if (movingObstacles.length >= cfg.movingCount) break;
      // Ensure no overlap with existing moving obstacles
      const overlaps = movingObstacles.some((m) => {
        const mxMin = Math.min(m.ax, m.bx);
        const mxMax = Math.max(m.ax, m.bx);
        const myMin = Math.min(m.ay, m.by);
        const myMax = Math.max(m.ay, m.by);
        const cxMin = Math.min(cor.ax, cor.bx);
        const cxMax = Math.max(cor.ax, cor.bx);
        const cyMin = Math.min(cor.ay, cor.by);
        const cyMax = Math.max(cor.ay, cor.by);
        return !(cxMax < mxMin || cxMin > mxMax || cyMax < myMin || cyMin > myMax);
      });
      if (overlaps) continue;

      for (let y = Math.min(cor.ay, cor.by); y <= Math.max(cor.ay, cor.by); y++) {
        for (let x = Math.min(cor.ax, cor.bx); x <= Math.max(cor.ax, cor.bx); x++) {
          occupied.add(keyOf(x, y));
        }
      }

      movingObstacles.push({
        id: `mo-${movingObstacles.length}`,
        ax: cor.ax,
        ay: cor.ay,
        bx: cor.bx,
        by: cor.by,
        speed: 1.5 + rng.next() * 1.1 + (clamped > 75 ? 0.5 : 0),
        phaseOffset: rng.next() * Math.PI * 2,
        x: cor.ax,
        y: cor.ay,
      });
    }
  }

  // Periodic Spikes
  const spikes: SpikeTrapEntity[] = [];
  if (cfg.spikesCount > 0) {
    const candidates = getFreeFloorCells(3);
    for (const c of candidates) {
      if (spikes.length >= cfg.spikesCount) break;
      occupied.add(keyOf(c.x, c.y));
      spikes.push({
        id: `spike-${spikes.length}`,
        x: c.x,
        y: c.y,
        period: 2.4 + rng.next() * 0.8,
        activeDuration: 0.9,
        phaseOffset: rng.next() * 2.5,
      });
    }
  }

  // Lasers (periodic corridor beams, or plate-disabled beams)
  const lasers: LaserEntity[] = [];
  if (cfg.lasersCount > 0) {
    const beamCandidates: { x1: number; y1: number; x2: number; y2: number }[] = [];
    for (let y = 2; y < height - 2; y++) {
      for (let x = 2; x < width - 2; x++) {
        if (grid[y][x] !== 0 || occupied.has(keyOf(x, y))) continue;
        if (manhattan({ x, y }, start) < 4) continue;
        // Wall-to-wall 1-tile or 2-tile laser span
        if (grid[y][x - 1] === 1 && grid[y][x + 1] === 1) {
          beamCandidates.push({ x1: x, y1: y, x2: x, y2: y });
        } else if (grid[y - 1][x] === 1 && grid[y + 1][x] === 1) {
          beamCandidates.push({ x1: x, y1: y, x2: x, y2: y });
        }
      }
    }
    const shuffledBeams = rng.shuffle(beamCandidates);
    for (const b of shuffledBeams) {
      if (lasers.length >= cfg.lasersCount) break;
      occupied.add(keyOf(b.x1, b.y1));
      lasers.push({
        id: `laser-${lasers.length}`,
        x1: b.x1,
        y1: b.y1,
        x2: b.x2,
        y2: b.y2,
        period: 2.8 + rng.next() * 0.8,
        activeDuration: 1.25,
        phaseOffset: rng.next() * 2.8,
        disabled: false,
      });
    }
  }

  // Crumbling / Falling Floors (tile type 3)
  if (cfg.crumbleCount > 0) {
    const candidates = getFreeFloorCells(3);
    let placed = 0;
    for (const c of candidates) {
      if (placed >= cfg.crumbleCount) break;
      grid[c.y][c.x] = 3; // CRUMBLE_FLOOR
      occupied.add(keyOf(c.x, c.y));
      placed++;
    }
  }

  // Monsters (patrol + line-of-sight / proximity chase)
  const monsters: MonsterEntity[] = [];
  if (cfg.monstersCount > 0) {
    const candidates = getFreeFloorCells(5);
    const variants: MonsterEntity['variant'][] = ['stalker', 'wraith', 'warden'];
    for (const c of candidates) {
      if (monsters.length >= cfg.monstersCount) break;
      // Ensure monsters aren't clustered right on top of each other
      if (monsters.some((m) => manhattan({ x: m.startX, y: m.startY }, c) < 4)) continue;

      // Pick 2-3 nearby reachable patrol waypoints
      const nearby = getReachableCells(grid, c)
        .filter((p) => manhattan(p, c) >= 2 && manhattan(p, c) <= 6 && manhattan(p, start) >= 4)
        .slice(0, 12);
      const patrolPoints: Vec2[] = [c];
      if (nearby.length > 0) {
        patrolPoints.push(rng.pick(nearby));
      }
      if (nearby.length > 2) {
        patrolPoints.push(rng.pick(nearby));
      }

      const stageDifficulty = Math.max(0, (clamped - 1) / 99); // 0..1 smooth scaling
      const variant =
        clamped < 20
          ? 'stalker'
          : clamped < 50
          ? variants[monsters.length % 2]
          : variants[monsters.length % variants.length];
      const maxHp = variant === 'warden' ? 2 : 1;
      monsters.push({
        id: `monster-${monsters.length}`,
        startX: c.x,
        startY: c.y,
        x: c.x + 0.5,
        y: c.y + 0.5,
        patrolPoints,
        patrolIndex: 0,
        baseSpeed: 1.55 + stageDifficulty * 1.05,
        chaseSpeed: 2.35 + stageDifficulty * 1.45,
        aggroRadius: 4.6 + stageDifficulty * 2.0,
        chasing: false,
        dirX: 1,
        dirY: 0,
        variant,
        hp: maxHp,
        maxHp,
        stunTimer: 0,
        dead: false,
      });
    }
  }

  // Torchlights (placed near start, checkpoints, exit, and key intersections)
  const torchlights: TorchlightEntity[] = [];
  const addTorch = (x: number, y: number, radius: number) => {
    if (torchlights.some((t) => Math.hypot(t.x - x, t.y - y) < 3.2)) return;
    torchlights.push({
      id: `torch-${torchlights.length}`,
      x,
      y,
      radius,
    });
  };
  addTorch(start.x, start.y, 2.5);
  addTorch(exit.x, exit.y, 2.4);
  for (const cp of checkpoints) {
    addTorch(cp.x, cp.y, 2.3);
  }
  const torchCandidates = getFreeFloorCells(3);
  const extraTorches = Math.max(2, Math.floor((width * height) / 75));
  for (const c of torchCandidates) {
    if (torchlights.length >= 2 + checkpoints.length + extraTorches) break;
    addTorch(c.x, c.y, 2.2);
  }

  // Collectible Coins
  const coins: CoinEntity[] = [];
  const coinCandidates = getFreeFloorCells(2);
  for (const c of coinCandidates) {
    if (coins.length >= cfg.coinsCount) break;
    coins.push({
      id: `coin-${coins.length}`,
      x: c.x,
      y: c.y,
      collected: false,
    });
  }

  // Safety verification check (state-space BFS)
  const solvable = verifyLevelSolvable(grid, start, exit, keys, doors, plates, gates, lasers);
  if (!solvable) {
    // Fallback safety: clear barriers if needed, while preserving keys
    doors.length = 0;
    gates.length = 0;
    plates.length = 0;
  }

  // Always guarantee all 3 escape keys (gold, crimson, cyan) exist on every level
  const missingKeyColors = keyColors.filter(
    (col) => !keys.some((k) => k.color === col)
  );
  if (missingKeyColors.length > 0) {
    const keyPool = getFreeFloorCells(2).filter(
      (c) => !coins.some((cn) => cn.x === c.x && cn.y === c.y)
    );
    const fallbackPool = getReachableCells(grid, start).filter(
      (c) =>
        (c.x !== start.x || c.y !== start.y) &&
        (c.x !== exit.x || c.y !== exit.y) &&
        !keys.some((k) => k.x === c.x && k.y === c.y)
    );
    const allKeyCandidates = [...keyPool, ...fallbackPool];

    for (const color of missingKeyColors) {
      // Pick candidate well-spaced from start and existing keys
      let chosen: Vec2 | undefined;
      let bestScore = -Infinity;
      for (const cand of allKeyCandidates) {
        if (keys.some((k) => k.x === cand.x && k.y === cand.y)) continue;
        const distStart = manhattan(cand, start);
        const minOtherKey =
          keys.length > 0
            ? Math.min(...keys.map((k) => manhattan(cand, k)))
            : 6;
        const score = Math.min(distStart, 8) + Math.min(minOtherKey, 8) * 1.4 + rng.next() * 2;
        if (score > bestScore) {
          bestScore = score;
          chosen = cand;
        }
      }
      if (chosen) {
        occupied.add(keyOf(chosen.x, chosen.y));
        keys.push({
          id: `key-escape-${color}`,
          x: chosen.x,
          y: chosen.y,
          color,
          collected: false,
        });
      }
    }
  }

  // Par times based on shortest path + complexity
  const baseSeconds = Math.max(15, Math.round(mainPath.length * 0.78 + doors.length * 8 + gates.length * 6 + monsters.length * 4 + 8));
  const threeStar = baseSeconds;
  const twoStar = Math.round(baseSeconds * 1.65);

  // Mechanics tags for Level Select UI
  const mechanicsTags: string[] = ['3 Keys', 'Darkness'];
  if (doors.length > 0) mechanicsTags.push('Locked Doors');
  if (movingObstacles.length > 0) mechanicsTags.push('Moving Blocks');
  if (spikes.length > 0) mechanicsTags.push('Spikes');
  if (cfg.crumbleCount > 0) mechanicsTags.push('Falling Floors');
  if (monsters.length > 0) mechanicsTags.push('Monsters');
  if (lasers.length > 0 || gates.length > 0) mechanicsTags.push('Lasers & Plates');
  if (cfg.timeLimitSeconds !== null) mechanicsTags.push('Timed');
  if (tunnels.length > 0 || secretPassagesPlaced > 0) mechanicsTags.push('Secrets');

  return {
    levelNumber: clamped,
    stageId: stage.id,
    title: getLevelTitle(clamped),
    width,
    height,
    grid,
    start,
    exit,
    keys,
    doors,
    coins,
    checkpoints,
    tunnels,
    spikes,
    plates,
    gates,
    lasers,
    movingObstacles,
    monsters,
    torchlights,
    timeLimitSeconds: cfg.timeLimitSeconds,
    darknessRadius: cfg.darknessRadius,
    parTimes: [threeStar, twoStar],
    mechanicsTags,
  };
}
