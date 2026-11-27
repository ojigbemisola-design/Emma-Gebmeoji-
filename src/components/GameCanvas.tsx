import React, { useEffect, useRef } from 'react';
import { getStageForLevel } from '../game/stages';
import { soundEngine } from '../game/sound';
import {
  CrumbleState,
  KeyColor,
  LevelData,
  MonsterEntity,
  PlayOverlayState,
  SkillCooldownState,
  SkillId,
  Vec2,
} from '../game/types';

export interface HudSnapshot {
  elapsedSeconds: number;
  remainingSeconds: number | null;
  heldKeys: KeyColor[];
  totalKeys: number;
  exitUnlocked: boolean;
  coinsCollected: number;
  totalCoins: number;
  deaths: number;
  monstersKilled: number;
  checkpointActive: boolean;
  bannerText: string | null;
  torchOn: boolean;
  skills: SkillCooldownState;
}

export type CanvasSkillAction = SkillId | 'torch';

interface GameCanvasProps {
  level: LevelData;
  runId: number;
  overlayState: PlayOverlayState;
  reducedShake: boolean;
  touchDirRef: React.MutableRefObject<Vec2>;
  skillActionRef: React.MutableRefObject<((action: CanvasSkillAction) => void) | null>;
  onHudUpdate: (hud: HudSnapshot) => void;
  onLevelComplete: (stats: {
    timeSeconds: number;
    coinsCollected: number;
    totalCoins: number;
    deaths: number;
  }) => void;
  onGameOver: (reason: string) => void;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

interface DecoyEntity {
  x: number;
  y: number;
  life: number;
  maxLife: number;
  angle: number;
}

interface SlashArcEffect {
  x: number;
  y: number;
  angle: number;
  radius: number;
  life: number;
  maxLife: number;
}

interface FlareWaveEffect {
  x: number;
  y: number;
  radius: number;
  life: number;
  maxLife: number;
}

interface BoltProjectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  life: number;
}

const KEY_HEX: Record<KeyColor, string> = {
  gold: '#FBBF24',
  crimson: '#F43F5E',
  cyan: '#22D3EE',
};

const SKILL_COOLDOWNS: Record<SkillId, number> = {
  decoy: 8.0,
  flare: 9.0,
  blade: 2.8,
  bolt: 3.5,
};

function keyOf(x: number, y: number): string {
  return `${x},${y}`;
}

export const GameCanvas: React.FC<GameCanvasProps> = ({
  level,
  runId,
  overlayState,
  reducedShake,
  touchDirRef,
  skillActionRef,
  onHudUpdate,
  onLevelComplete,
  onGameOver,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const lightCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const overlayRef = useRef<PlayOverlayState>(overlayState);
  const reducedShakeRef = useRef<boolean>(reducedShake);

  useEffect(() => {
    overlayRef.current = overlayState;
  }, [overlayState]);

  useEffect(() => {
    reducedShakeRef.current = reducedShake;
  }, [reducedShake]);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (!lightCanvasRef.current) {
      lightCanvasRef.current = document.createElement('canvas');
    }
    const lightCanvas = lightCanvasRef.current;
    const lightCtx = lightCanvas.getContext('2d');

    const grid = level.grid.map((row) => [...row]);
    const keys = level.keys.map((k) => ({ ...k }));
    const doors = level.doors.map((d) => ({ ...d }));
    const coins = level.coins.map((c) => ({ ...c }));
    const checkpoints = level.checkpoints.map((c) => ({ ...c }));
    const tunnels = level.tunnels;
    const spikes = level.spikes;
    const plates = level.plates.map((p) => ({ ...p }));
    const gates = level.gates.map((g) => ({ ...g }));
    const lasers = level.lasers.map((l) => ({ ...l }));
    const movingObstacles = level.movingObstacles.map((m) => ({ ...m }));
    const monsters = level.monsters.map((m) => ({
      ...m,
      patrolPoints: m.patrolPoints.map((p) => ({ ...p })),
    }));
    const torchlights = level.torchlights;

    const crumbles = new Map<string, CrumbleState>();
    for (let y = 0; y < level.height; y++) {
      for (let x = 0; x < level.width; x++) {
        if (grid[y][x] === 3) {
          crumbles.set(keyOf(x, y), {
            key: keyOf(x, y),
            x,
            y,
            state: 'solid',
            timer: 0,
          });
        }
      }
    }

    const stage = getStageForLevel(level.levelNumber);
    const requiredKeyCount = Math.max(1, keys.length);

    // Player & simulation state
    let px = level.start.x + 0.5;
    let py = level.start.y + 0.5;
    let facingAngle = Math.PI / 2;
    let isMoving = false;
    let respawnPos: Vec2 = { x: level.start.x + 0.5, y: level.start.y + 0.5 };
    let checkpointActive = false;
    let invulnTimer = 0;
    let tunnelCooldown = 0;
    let lockedExitNoticeCooldown = 0;
    let stepAnim = 0;

    let torchOn = true;
    let flareLightTimer = 0;
    let decoyCd = 0;
    let flareCd = 0;
    let bladeCd = 0;
    let boltCd = 0;
    let monstersKilled = 0;

    let elapsedSeconds = 0;
    let trapClock = 0;
    let coinsCollected = 0;
    let deaths = 0;
    let bannerText: string | null = null;
    let bannerTimer = 0;
    let shakeTime = 0;
    let shakeIntensity = 0;
    let finishingState:
      | null
      | { type: 'win'; timer: number }
      | { type: 'lose'; timer: number; reason: string } = null;

    const heldKeys: KeyColor[] = [];
    const particles: Particle[] = [];
    const decoys: DecoyEntity[] = [];
    const slashEffects: SlashArcEffect[] = [];
    const flareEffects: FlareWaveEffect[] = [];
    const bolts: BoltProjectile[] = [];
    const pressedKeys = new Set<string>();

    const spawnParticles = (
      x: number,
      y: number,
      color: string,
      count: number,
      speed = 2.4
    ) => {
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const spd = (0.4 + Math.random() * 0.9) * speed;
        particles.push({
          x,
          y,
          vx: Math.cos(angle) * spd,
          vy: Math.sin(angle) * spd,
          life: 0.35 + Math.random() * 0.35,
          maxLife: 0.7,
          size: 2 + Math.random() * 3,
          color,
        });
      }
    };

    const showBanner = (text: string, duration = 2.0) => {
      bannerText = text;
      bannerTimer = duration;
    };

    const damageMonster = (m: MonsterEntity, dmg: number, stunSec: number) => {
      if (m.dead) return;
      m.hp -= dmg;
      if (m.hp <= 0) {
        m.hp = 0;
        m.dead = true;
        m.chasing = false;
        monstersKilled++;
        soundEngine.playMonsterKill();
        spawnParticles(m.x, m.y, '#EF4444', 24, 3.6);
        spawnParticles(m.x, m.y, '#F59E0B', 10, 2.5);
        if (!reducedShakeRef.current) {
          shakeTime = 0.16;
          shakeIntensity = 4.5;
        }
        showBanner('MONSTER SLAIN', 1.4);
      } else {
        m.stunTimer = Math.max(m.stunTimer, stunSec);
        m.chasing = false;
        spawnParticles(m.x, m.y, '#FBBF24', 12, 2.4);
        showBanner('MONSTER STUNNED', 1.1);
      }
    };

    let lastHudSync = 0;
    const pushHud = (force = false) => {
      const now = performance.now();
      if (!force && now - lastHudSync < 80) return;
      lastHudSync = now;
      onHudUpdate({
        elapsedSeconds,
        remainingSeconds:
          level.timeLimitSeconds !== null
            ? Math.max(0, level.timeLimitSeconds - elapsedSeconds)
            : null,
        heldKeys: [...heldKeys],
        totalKeys: requiredKeyCount,
        exitUnlocked: heldKeys.length >= requiredKeyCount,
        coinsCollected,
        totalCoins: coins.length,
        deaths,
        monstersKilled,
        checkpointActive,
        bannerText: bannerTimer > 0 ? bannerText : null,
        torchOn,
        skills: {
          decoy: decoyCd,
          decoyMax: SKILL_COOLDOWNS.decoy,
          flare: flareCd,
          flareMax: SKILL_COOLDOWNS.flare,
          blade: bladeCd,
          bladeMax: SKILL_COOLDOWNS.blade,
          bolt: boltCd,
          boltMax: SKILL_COOLDOWNS.bolt,
        },
      });
    };

    const triggerSkillAction = (action: CanvasSkillAction) => {
      if (overlayRef.current !== 'NONE' || finishingState) return;
      soundEngine.unlock();

      if (action === 'torch') {
        torchOn = !torchOn;
        soundEngine.playTorchToggle();
        showBanner(torchOn ? 'FLASHLIGHT ON' : 'FLASHLIGHT OFF', 1.0);
        pushHud(true);
        return;
      }

      if (action === 'decoy') {
        if (decoyCd > 0) return;
        decoyCd = SKILL_COOLDOWNS.decoy;
        decoys.push({
          x: px,
          y: py,
          life: 6.0,
          maxLife: 6.0,
          angle: facingAngle,
        });
        soundEngine.playDecoy();
        spawnParticles(px, py, '#38BDF8', 16, 2.6);
        showBanner('DECOY DEPLOYED', 1.3);
        pushHud(true);
        return;
      }

      if (action === 'flare') {
        if (flareCd > 0) return;
        flareCd = SKILL_COOLDOWNS.flare;
        flareLightTimer = 3.8;
        const flareRadius = 3.0;
        flareEffects.push({
          x: px,
          y: py,
          radius: flareRadius,
          life: 0.52,
          maxLife: 0.52,
        });
        soundEngine.playFlare();
        spawnParticles(px, py, '#FDE047', 26, 3.8);
        if (!reducedShakeRef.current) {
          shakeTime = 0.14;
          shakeIntensity = 4;
        }
        let hitCount = 0;
        for (const m of monsters) {
          if (m.dead) continue;
          if (Math.hypot(m.x - px, m.y - py) <= flareRadius + 0.35) {
            damageMonster(m, 1, 2.8);
            hitCount++;
          }
        }
        if (hitCount === 0) {
          showBanner('TORCH FLARE', 1.1);
        }
        pushHud(true);
        return;
      }

      if (action === 'blade') {
        if (bladeCd > 0) return;
        bladeCd = SKILL_COOLDOWNS.blade;
        const slashRange = 2.85;
        slashEffects.push({
          x: px,
          y: py,
          angle: facingAngle,
          radius: slashRange,
          life: 0.28,
          maxLife: 0.28,
        });
        soundEngine.playSlash();
        spawnParticles(
          px + Math.cos(facingAngle) * 0.9,
          py + Math.sin(facingAngle) * 0.9,
          '#F59E0B',
          14,
          3.2
        );

        let hitAny = false;
        for (const m of monsters) {
          if (m.dead) continue;
          const dx = m.x - px;
          const dy = m.y - py;
          const dist = Math.hypot(dx, dy);
          if (dist <= slashRange + 0.35) {
            let diff = Math.atan2(dy, dx) - facingAngle;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            if (dist < 0.85 || Math.abs(diff) <= 1.25) {
              damageMonster(m, 2, 1.5);
              hitAny = true;
            }
          }
        }
        if (!hitAny) {
          showBanner('SHADOW BLADE', 0.8);
        }
        pushHud(true);
        return;
      }

      if (action === 'bolt') {
        if (boltCd > 0) return;
        boltCd = SKILL_COOLDOWNS.bolt;
        const boltSpeed = 14.5;
        bolts.push({
          x: px + Math.cos(facingAngle) * 0.32,
          y: py + Math.sin(facingAngle) * 0.32,
          vx: Math.cos(facingAngle) * boltSpeed,
          vy: Math.sin(facingAngle) * boltSpeed,
          angle: facingAngle,
          life: 0.75,
        });
        soundEngine.playBolt();
        spawnParticles(
          px + Math.cos(facingAngle) * 0.35,
          py + Math.sin(facingAngle) * 0.35,
          '#38BDF8',
          8,
          2.0
        );
        pushHud(true);
      }
    };

    skillActionRef.current = triggerSkillAction;

    // Keyboard listeners
    const handleKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (
        ['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)
      ) {
        pressedKeys.add(k);
        soundEngine.unlock();
      } else if (!e.repeat) {
        if (k === 't') {
          triggerSkillAction('torch');
        } else if (k === '1' || k === 'q') {
          triggerSkillAction('decoy');
        } else if (k === '2' || k === 'e') {
          triggerSkillAction('flare');
        } else if (k === '3' || e.code === 'Space') {
          if (e.code === 'Space') e.preventDefault();
          triggerSkillAction('blade');
        } else if (k === '4' || k === 'f') {
          triggerSkillAction('bolt');
        }
      }
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      pressedKeys.delete(e.key.toLowerCase());
    };
    const handleBlur = () => {
      pressedKeys.clear();
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);

    // Canvas resize handling
    let viewW = 800;
    let viewH = 600;
    const updateSize = () => {
      const rect = container.getBoundingClientRect();
      viewW = Math.max(300, Math.floor(rect.width));
      viewH = Math.max(240, Math.floor(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = viewW * dpr;
      canvas.height = viewH * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      lightCanvas.width = viewW;
      lightCanvas.height = viewH;
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(container);

    // Helper: check if tile is solid wall/door/gate for player
    const isCellBlockedForPlayer = (tx: number, ty: number): boolean => {
      if (tx < 0 || ty < 0 || tx >= level.width || ty >= level.height) return true;
      if (grid[ty][tx] === 1) return true;
      const door = doors.find((d) => !d.unlocked && d.x === tx && d.y === ty);
      if (door) {
        if (heldKeys.includes(door.color)) {
          // Keep key in keyring so all 3 keys still count for exit!
          door.unlocked = true;
          soundEngine.playUnlock();
          spawnParticles(tx + 0.5, ty + 0.5, KEY_HEX[door.color], 18, 3.2);
          showBanner(`${door.color.toUpperCase()} DOOR UNLOCKED`, 1.4);
          return false;
        }
        return true;
      }
      const gate = gates.find((g) => !g.open && g.x === tx && g.y === ty);
      if (gate) return true;
      return false;
    };

    const isCellSolidForMonster = (tx: number, ty: number): boolean => {
      if (tx < 0 || ty < 0 || tx >= level.width || ty >= level.height) return true;
      if (grid[ty][tx] === 1 || grid[ty][tx] === 2) return true;
      if (doors.some((d) => !d.unlocked && d.x === tx && d.y === ty)) return true;
      if (gates.some((g) => !g.open && g.x === tx && g.y === ty)) return true;
      return false;
    };

    const hasLineOfSight = (ax: number, ay: number, bx: number, by: number): boolean => {
      const dx = bx - ax;
      const dy = by - ay;
      const dist = Math.hypot(dx, dy);
      const steps = Math.ceil(dist * 4);
      for (let i = 1; i < steps; i++) {
        const t = i / steps;
        const sx = Math.floor(ax + dx * t);
        const sy = Math.floor(ay + dy * t);
        if (isCellSolidForMonster(sx, sy)) return false;
      }
      return true;
    };

    const bfsNextStep = (fromX: number, fromY: number, toX: number, toY: number): Vec2 | null => {
      const sx = Math.floor(fromX);
      const sy = Math.floor(fromY);
      const gx = Math.floor(toX);
      const gy = Math.floor(toY);
      if (sx === gx && sy === gy) return { x: toX, y: toY };

      const visited = new Set<string>([keyOf(sx, sy)]);
      const queue: { x: number; y: number; firstStep: Vec2 | null }[] = [
        { x: sx, y: sy, firstStep: null },
      ];
      let iterations = 0;

      while (queue.length > 0 && iterations < 350) {
        iterations++;
        const curr = queue.shift()!;
        if (curr.x === gx && curr.y === gy) {
          return curr.firstStep
            ? { x: curr.firstStep.x + 0.5, y: curr.firstStep.y + 0.5 }
            : null;
        }
        for (const [dx, dy] of [
          [0, -1],
          [1, 0],
          [0, 1],
          [-1, 0],
        ]) {
          const nx = curr.x + dx;
          const ny = curr.y + dy;
          const k = keyOf(nx, ny);
          if (visited.has(k) || isCellSolidForMonster(nx, ny)) continue;
          visited.add(k);
          queue.push({
            x: nx,
            y: ny,
            firstStep: curr.firstStep || { x: nx, y: ny },
          });
        }
      }
      return null;
    };

    const triggerPlayerHit = (reason: string) => {
      if (finishingState || invulnTimer > 0) return;
      deaths++;
      soundEngine.playDefeat();
      if (!reducedShakeRef.current) {
        shakeTime = 0.35;
        shakeIntensity = 9;
      }
      spawnParticles(px, py, '#EF4444', 24, 3.6);

      if (checkpointActive) {
        px = respawnPos.x;
        py = respawnPos.y;
        invulnTimer = 1.4;
        for (const c of crumbles.values()) {
          if (Math.hypot(c.x + 0.5 - px, c.y + 0.5 - py) <= 2.5) {
            c.state = 'solid';
            c.timer = 0;
          }
        }
        for (const m of monsters) {
          if (!m.dead && Math.hypot(m.x - px, m.y - py) < 3.5) {
            m.x = m.startX + 0.5;
            m.y = m.startY + 0.5;
            m.chasing = false;
          }
        }
        showBanner('RESPAWNED AT CHECKPOINT', 1.8);
      } else {
        finishingState = { type: 'lose', timer: 0.55, reason };
      }
    };

    const playerRadius = 0.27;
    const canOccupy = (nx: number, ny: number): boolean => {
      const corners = [
        [nx - playerRadius, ny - playerRadius],
        [nx + playerRadius, ny - playerRadius],
        [nx - playerRadius, ny + playerRadius],
        [nx + playerRadius, ny + playerRadius],
      ];
      for (const [cx, cy] of corners) {
        if (isCellBlockedForPlayer(Math.floor(cx), Math.floor(cy))) return false;
      }
      return true;
    };

    pushHud(true);

    let lastTime = performance.now();
    let animId = 0;

    const tick = (now: number) => {
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;
      const dt = Math.min(0.05, Math.max(0.001, rawDt));

      const isPlaying = overlayRef.current === 'NONE';

      if (isPlaying) {
        if (shakeTime > 0) shakeTime = Math.max(0, shakeTime - dt);
        if (bannerTimer > 0) bannerTimer = Math.max(0, bannerTimer - dt);
        if (invulnTimer > 0) invulnTimer = Math.max(0, invulnTimer - dt);
        if (tunnelCooldown > 0) tunnelCooldown = Math.max(0, tunnelCooldown - dt);
        if (lockedExitNoticeCooldown > 0) {
          lockedExitNoticeCooldown = Math.max(0, lockedExitNoticeCooldown - dt);
        }
        if (flareLightTimer > 0) flareLightTimer = Math.max(0, flareLightTimer - dt);
        if (decoyCd > 0) decoyCd = Math.max(0, decoyCd - dt);
        if (flareCd > 0) flareCd = Math.max(0, flareCd - dt);
        if (bladeCd > 0) bladeCd = Math.max(0, bladeCd - dt);
        if (boltCd > 0) boltCd = Math.max(0, boltCd - dt);

        // Update particles & skill VFX
        for (let i = particles.length - 1; i >= 0; i--) {
          const p = particles[i];
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.life -= dt;
          if (p.life <= 0) particles.splice(i, 1);
        }
        for (let i = decoys.length - 1; i >= 0; i--) {
          decoys[i].life -= dt;
          if (decoys[i].life <= 0) {
            spawnParticles(decoys[i].x, decoys[i].y, '#38BDF8', 10, 1.8);
            decoys.splice(i, 1);
          }
        }
        for (let i = slashEffects.length - 1; i >= 0; i--) {
          slashEffects[i].life -= dt;
          if (slashEffects[i].life <= 0) slashEffects.splice(i, 1);
        }
        for (let i = flareEffects.length - 1; i >= 0; i--) {
          flareEffects[i].life -= dt;
          if (flareEffects[i].life <= 0) flareEffects.splice(i, 1);
        }

        // Update Crossbow Bolt projectiles
        for (let i = bolts.length - 1; i >= 0; i--) {
          const b = bolts[i];
          const subSteps = 3;
          let removed = false;
          for (let s = 0; s < subSteps; s++) {
            b.x += (b.vx * dt) / subSteps;
            b.y += (b.vy * dt) / subSteps;
            const bx = Math.floor(b.x);
            const by = Math.floor(b.y);
            if (isCellSolidForMonster(bx, by)) {
              spawnParticles(b.x, b.y, '#7DD3FC', 8, 2.2);
              bolts.splice(i, 1);
              removed = true;
              break;
            }
            for (const m of monsters) {
              if (m.dead) continue;
              if (Math.hypot(m.x - b.x, m.y - b.y) <= 0.52) {
                damageMonster(m, 2, 1.8);
                spawnParticles(b.x, b.y, '#38BDF8', 14, 3.0);
                bolts.splice(i, 1);
                removed = true;
                break;
              }
            }
            if (removed) break;
          }
          if (!removed) {
            b.life -= dt;
            if (b.life <= 0) bolts.splice(i, 1);
          }
        }

        if (finishingState) {
          finishingState.timer -= dt;
          if (finishingState.timer <= 0) {
            if (finishingState.type === 'win') {
              onLevelComplete({
                timeSeconds: elapsedSeconds,
                coinsCollected,
                totalCoins: coins.length,
                deaths,
              });
            } else {
              onGameOver(finishingState.reason);
            }
            return;
          }
        } else {
          elapsedSeconds += dt;
          trapClock += dt;

          if (level.timeLimitSeconds !== null && elapsedSeconds >= level.timeLimitSeconds) {
            soundEngine.playDefeat();
            finishingState = {
              type: 'lose',
              timer: 0.4,
              reason: 'The darkness swallowed you as time ran out.',
            };
          }

          let moveX = touchDirRef.current.x;
          let moveY = touchDirRef.current.y;
          if (pressedKeys.has('w') || pressedKeys.has('arrowup')) moveY -= 1;
          if (pressedKeys.has('s') || pressedKeys.has('arrowdown')) moveY += 1;
          if (pressedKeys.has('a') || pressedKeys.has('arrowleft')) moveX -= 1;
          if (pressedKeys.has('d') || pressedKeys.has('arrowright')) moveX += 1;

          const mag = Math.hypot(moveX, moveY);
          isMoving = mag > 0.05;
          if (isMoving) {
            moveX /= mag;
            moveY /= mag;
            const targetAngle = Math.atan2(moveY, moveX);
            let angleDiff = targetAngle - facingAngle;
            while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
            while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
            facingAngle += angleDiff * Math.min(1, dt * 18);

            const speed = 5.35;
            const stepX = moveX * speed * dt;
            const stepY = moveY * speed * dt;

            if (Math.abs(stepX) > 0.0001) {
              if (canOccupy(px + stepX, py)) {
                px += stepX;
              } else {
                const targetY = Math.floor(py) + 0.5;
                const diffY = targetY - py;
                if (Math.abs(diffY) > 0.04 && Math.abs(diffY) < 0.36) {
                  const nudge = Math.sign(diffY) * Math.min(Math.abs(diffY), speed * 0.75 * dt);
                  if (canOccupy(px, py + nudge)) py += nudge;
                }
              }
            }

            if (Math.abs(stepY) > 0.0001) {
              if (canOccupy(px, py + stepY)) {
                py += stepY;
              } else {
                const targetX = Math.floor(px) + 0.5;
                const diffX = targetX - px;
                if (Math.abs(diffX) > 0.04 && Math.abs(diffX) < 0.36) {
                  const nudge = Math.sign(diffX) * Math.min(Math.abs(diffX), speed * 0.75 * dt);
                  if (canOccupy(px + nudge, py)) px += nudge;
                }
              }
            }

            stepAnim += dt * 12;
            soundEngine.playStep();
          }

          const pTileX = Math.floor(px);
          const pTileY = Math.floor(py);

          // Collect Keys (all 3 required before exit opens)
          for (const k of keys) {
            if (!k.collected && Math.hypot(px - (k.x + 0.5), py - (k.y + 0.5)) < 0.52) {
              k.collected = true;
              if (!heldKeys.includes(k.color)) {
                heldKeys.push(k.color);
              }
              soundEngine.playKey();
              spawnParticles(k.x + 0.5, k.y + 0.5, KEY_HEX[k.color], 18, 3.0);
              if (heldKeys.length >= requiredKeyCount) {
                showBanner('ALL 3 KEYS FOUND — EXIT UNLOCKED!', 2.2);
              } else {
                showBanner(
                  `${k.color.toUpperCase()} KEY (${heldKeys.length}/${requiredKeyCount})`,
                  1.5
                );
              }
              pushHud(true);
            }
          }

          // Collect Coins
          for (const c of coins) {
            if (!c.collected && Math.hypot(px - (c.x + 0.5), py - (c.y + 0.5)) < 0.48) {
              c.collected = true;
              coinsCollected++;
              soundEngine.playCoin();
              spawnParticles(c.x + 0.5, c.y + 0.5, '#FBBF24', 10, 2.2);
            }
          }

          // Activate Checkpoints
          for (const cp of checkpoints) {
            if (!cp.activated && Math.hypot(px - (cp.x + 0.5), py - (cp.y + 0.5)) < 0.55) {
              cp.activated = true;
              checkpointActive = true;
              respawnPos = { x: cp.x + 0.5, y: cp.y + 0.5 };
              soundEngine.playCheckpoint();
              spawnParticles(cp.x + 0.5, cp.y + 0.5, '#38BDF8', 18, 2.5);
              showBanner('CHECKPOINT ACTIVATED', 1.6);
            }
          }

          // Activate Pressure Plates
          for (const plate of plates) {
            if (!plate.activated && Math.hypot(px - (plate.x + 0.5), py - (plate.y + 0.5)) < 0.52) {
              plate.activated = true;
              soundEngine.playPlate();
              spawnParticles(plate.x + 0.5, plate.y + 0.5, '#22D3EE', 16, 2.6);
              for (const g of gates) {
                if (g.plateId === plate.id) {
                  g.open = true;
                  spawnParticles(g.x + 0.5, g.y + 0.5, '#22D3EE', 14, 2.2);
                }
              }
              for (const l of lasers) {
                if (l.disabledByPlateId === plate.id) {
                  l.disabled = true;
                }
              }
              showBanner('MECHANISM ACTIVATED', 1.4);
            }
          }

          // Secret Tunnels
          if (tunnelCooldown <= 0) {
            for (const tun of tunnels) {
              if (Math.hypot(px - (tun.a.x + 0.5), py - (tun.a.y + 0.5)) < 0.42) {
                px = tun.b.x + 0.5;
                py = tun.b.y + 0.5;
                tunnelCooldown = 1.15;
                soundEngine.playTunnel();
                spawnParticles(px, py, tun.hue, 18, 2.8);
                showBanner('SECRET TUNNEL', 1.1);
                break;
              } else if (Math.hypot(px - (tun.b.x + 0.5), py - (tun.b.y + 0.5)) < 0.42) {
                px = tun.a.x + 0.5;
                py = tun.a.y + 0.5;
                tunnelCooldown = 1.15;
                soundEngine.playTunnel();
                spawnParticles(px, py, tun.hue, 18, 2.8);
                showBanner('SECRET TUNNEL', 1.1);
                break;
              }
            }
          }

          // Crumbling Floors
          for (const c of crumbles.values()) {
            if (c.state === 'solid') {
              if (pTileX === c.x && pTileY === c.y) {
                c.state = 'shaking';
                c.timer = 0.55;
                soundEngine.playCrumble();
              }
            } else if (c.state === 'shaking') {
              c.timer -= dt;
              if (c.timer <= 0) {
                c.state = 'fallen';
                c.timer = 4.0;
                spawnParticles(c.x + 0.5, c.y + 0.5, '#64748B', 10, 1.8);
              }
            } else if (c.state === 'fallen') {
              c.timer -= dt;
              if (Math.hypot(px - (c.x + 0.5), py - (c.y + 0.5)) < 0.34) {
                triggerPlayerHit('Fell into the dark abyss.');
              }
              if (c.timer <= 0) {
                c.state = 'solid';
                c.timer = 0;
              }
            }
          }

          // Spikes
          for (const sp of spikes) {
            const phase = (trapClock + sp.phaseOffset) % sp.period;
            const active = phase < sp.activeDuration;
            if (active && Math.hypot(px - (sp.x + 0.5), py - (sp.y + 0.5)) < 0.38) {
              soundEngine.playSpike();
              triggerPlayerHit('Struck by hidden floor spikes.');
            }
          }

          // Lasers
          for (const las of lasers) {
            if (las.disabled) continue;
            let active = true;
            if (las.period > 0) {
              const phase = (trapClock + las.phaseOffset) % las.period;
              active = phase < las.activeDuration;
            }
            if (active) {
              const minX = Math.min(las.x1, las.x2);
              const maxX = Math.max(las.x1, las.x2) + 1;
              const minY = Math.min(las.y1, las.y2);
              const maxY = Math.max(las.y1, las.y2) + 1;
              if (
                px >= minX + 0.14 &&
                px <= maxX - 0.14 &&
                py >= minY + 0.14 &&
                py <= maxY - 0.14
              ) {
                soundEngine.playLaserZap();
                triggerPlayerHit('Severed by a security laser.');
              }
            }
          }

          // Moving Obstacles
          for (const mo of movingObstacles) {
            const dist = Math.hypot(mo.bx - mo.ax, mo.by - mo.ay);
            if (dist > 0) {
              const t = (Math.sin(trapClock * (mo.speed / dist) * 2 + mo.phaseOffset) + 1) * 0.5;
              mo.x = mo.ax + (mo.bx - mo.ax) * t + 0.5;
              mo.y = mo.ay + (mo.by - mo.ay) * t + 0.5;
              if (Math.hypot(px - mo.x, py - mo.y) < 0.52) {
                triggerPlayerHit('Crushed by a sliding monolith in the dark.');
              }
            }
          }

          // Monsters AI (with Decoy lure, Stun, Death)
          for (const m of monsters) {
            if (m.dead) continue;
            if (m.stunTimer > 0) {
              m.stunTimer = Math.max(0, m.stunTimer - dt);
              continue;
            }

            let nearestDecoy: DecoyEntity | null = null;
            let nearestDecoyDist = Infinity;
            for (const dec of decoys) {
              const d = Math.hypot(dec.x - m.x, dec.y - m.y);
              if (d <= 9.0 && d < nearestDecoyDist) {
                nearestDecoyDist = d;
                nearestDecoy = dec;
              }
            }

            const distToPlayer = Math.hypot(px - m.x, py - m.y);
            const canSee =
              !nearestDecoy &&
              distToPlayer <= m.aggroRadius &&
              hasLineOfSight(m.x, m.y, px, py);

            if (nearestDecoy) {
              if (!m.chasing) {
                m.chasing = true;
                soundEngine.playMonsterAlert();
              }
            } else if (!m.chasing && (canSee || distToPlayer < 2.8)) {
              m.chasing = true;
              soundEngine.playMonsterAlert();
            } else if (m.chasing && distToPlayer > m.aggroRadius * 1.45 && !canSee) {
              m.chasing = false;
            }

            let target: Vec2 | null = null;
            if (nearestDecoy) {
              if (nearestDecoyDist > 0.38) {
                target =
                  hasLineOfSight(m.x, m.y, nearestDecoy.x, nearestDecoy.y) && nearestDecoyDist < 2.4
                    ? { x: nearestDecoy.x, y: nearestDecoy.y }
                    : bfsNextStep(m.x, m.y, nearestDecoy.x, nearestDecoy.y) || {
                        x: nearestDecoy.x,
                        y: nearestDecoy.y,
                      };
              }
            } else if (m.chasing) {
              if (canSee && distToPlayer < 2.2) {
                target = { x: px, y: py };
              } else {
                target = bfsNextStep(m.x, m.y, px, py) || { x: px, y: py };
              }
            } else if (m.patrolPoints.length > 0) {
              const wp = m.patrolPoints[m.patrolIndex];
              const wpX = wp.x + 0.5;
              const wpY = wp.y + 0.5;
              if (Math.hypot(wpX - m.x, wpY - m.y) < 0.22) {
                m.patrolIndex = (m.patrolIndex + 1) % m.patrolPoints.length;
              }
              const nextWp = m.patrolPoints[m.patrolIndex];
              target =
                bfsNextStep(m.x, m.y, nextWp.x + 0.5, nextWp.y + 0.5) || {
                  x: nextWp.x + 0.5,
                  y: nextWp.y + 0.5,
                };
            }

            if (target) {
              const dx = target.x - m.x;
              const dy = target.y - m.y;
              const d = Math.hypot(dx, dy);
              if (d > 0.01) {
                const spd = m.chasing ? m.chaseSpeed : m.baseSpeed;
                const vx = (dx / d) * spd * dt;
                const vy = (dy / d) * spd * dt;
                m.dirX = dx / d;
                m.dirY = dy / d;
                if (!isCellSolidForMonster(Math.floor(m.x + vx), Math.floor(m.y))) {
                  m.x += vx;
                }
                if (!isCellSolidForMonster(Math.floor(m.x), Math.floor(m.y + vy))) {
                  m.y += vy;
                }
              }
            }

            if (!nearestDecoy && Math.hypot(px - m.x, py - m.y) < 0.46) {
              triggerPlayerHit('Caught in the darkness by a lurking monster.');
            }
          }

          // Check Exit Door (Requires ALL 3 keys!)
          if (Math.hypot(px - (level.exit.x + 0.5), py - (level.exit.y + 0.5)) < 0.52) {
            if (heldKeys.length >= requiredKeyCount) {
              soundEngine.playVictory();
              spawnParticles(level.exit.x + 0.5, level.exit.y + 0.5, '#F59E0B', 32, 4.0);
              spawnParticles(level.exit.x + 0.5, level.exit.y + 0.5, '#34D399', 16, 3.2);
              finishingState = { type: 'win', timer: 0.42 };
            } else if (lockedExitNoticeCooldown <= 0) {
              const remaining = requiredKeyCount - heldKeys.length;
              lockedExitNoticeCooldown = 1.25;
              soundEngine.playLockedExit();
              showBanner(
                `EXIT SEALED — FIND ${remaining} MORE KEY${remaining > 1 ? 'S' : ''}`,
                1.6
              );
            }
          }
        }
      }

      pushHud();

      // ================== RENDER ==================
      ctx.fillStyle = '#040509';
      ctx.fillRect(0, 0, viewW, viewH);

      const padding = 16;
      const fitTile = Math.floor(
        Math.min((viewW - padding * 2) / level.width, (viewH - padding * 2) / level.height)
      );
      const tileSize = Math.max(28, Math.min(48, fitTile));

      const worldW = level.width * tileSize;
      const worldH = level.height * tileSize;

      let camX = (viewW - worldW) / 2;
      let camY = (viewH - worldH) / 2;
      if (worldW > viewW - padding) {
        camX = viewW / 2 - px * tileSize;
        camX = Math.min(padding / 2, Math.max(viewW - worldW - padding / 2, camX));
      }
      if (worldH > viewH - padding) {
        camY = viewH / 2 - py * tileSize;
        camY = Math.min(padding / 2, Math.max(viewH - worldH - padding / 2, camY));
      }

      if (shakeTime > 0 && !reducedShakeRef.current) {
        camX += (Math.random() - 0.5) * shakeIntensity;
        camY += (Math.random() - 0.5) * shakeIntensity;
      }

      const time = now / 1000;
      const exitUnlocked = heldKeys.length >= requiredKeyCount;

      let nearestMonsterDist = Infinity;
      let anyChasing = false;
      for (const m of monsters) {
        if (m.dead) continue;
        const d = Math.hypot(px - m.x, py - m.y);
        if (d < nearestMonsterDist) nearestMonsterDist = d;
        if (m.chasing) anyChasing = true;
      }

      ctx.save();
      ctx.translate(camX, camY);

      // Draw Maze Tiles
      for (let y = 0; y < level.height; y++) {
        for (let x = 0; x < level.width; x++) {
          const tile = grid[y][x];
          const tx = x * tileSize;
          const ty = y * tileSize;

          if (tx + tileSize + camX < 0 || ty + tileSize + camY < 0 || tx + camX > viewW || ty + camY > viewH) {
            continue;
          }

          if (tile === 1 || tile === 2) {
            ctx.fillStyle = '#12151F';
            ctx.fillRect(tx, ty, tileSize, tileSize);

            ctx.fillStyle = stage.wallHighlight;
            ctx.fillRect(tx + 1, ty + 1, tileSize - 2, Math.max(2, tileSize * 0.14));

            ctx.strokeStyle = 'rgba(0, 0, 0, 0.55)';
            ctx.lineWidth = 1;
            ctx.strokeRect(tx + 0.5, ty + 0.5, tileSize - 1, tileSize - 1);

            if (tile === 2) {
              ctx.strokeStyle = `rgba(125, 211, 252, ${0.28 + 0.18 * Math.sin(time * 3 + x + y)})`;
              ctx.lineWidth = 1.5;
              ctx.beginPath();
              ctx.moveTo(tx + tileSize * 0.25, ty + tileSize * 0.2);
              ctx.lineTo(tx + tileSize * 0.52, ty + tileSize * 0.5);
              ctx.lineTo(tx + tileSize * 0.38, ty + tileSize * 0.8);
              ctx.stroke();
            }
          } else {
            ctx.fillStyle = stage.floorTint;
            ctx.fillRect(tx, ty, tileSize, tileSize);
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.025)';
            ctx.lineWidth = 1;
            ctx.strokeRect(tx + 0.5, ty + 0.5, tileSize - 1, tileSize - 1);

            if (tile === 3) {
              const cr = crumbles.get(keyOf(x, y));
              if (cr?.state === 'fallen') {
                ctx.fillStyle = '#020306';
                ctx.fillRect(tx + 2, ty + 2, tileSize - 4, tileSize - 4);
                ctx.strokeStyle = 'rgba(244, 63, 94, 0.35)';
                ctx.strokeRect(tx + 3, ty + 3, tileSize - 6, tileSize - 6);
              } else {
                const jx = cr?.state === 'shaking' ? (Math.random() - 0.5) * 4 : 0;
                const jy = cr?.state === 'shaking' ? (Math.random() - 0.5) * 4 : 0;
                ctx.fillStyle = cr?.state === 'shaking' ? '#7F1D1D' : '#262938';
                ctx.fillRect(tx + 2 + jx, ty + 2 + jy, tileSize - 4, tileSize - 4);
                ctx.strokeStyle = cr?.state === 'shaking' ? '#FB7185' : '#475569';
                ctx.lineWidth = 1.3;
                ctx.beginPath();
                ctx.moveTo(tx + tileSize * 0.2 + jx, ty + tileSize * 0.25 + jy);
                ctx.lineTo(tx + tileSize * 0.55 + jx, ty + tileSize * 0.5 + jy);
                ctx.lineTo(tx + tileSize * 0.8 + jx, ty + tileSize * 0.72 + jy);
                ctx.moveTo(tx + tileSize * 0.55 + jx, ty + tileSize * 0.5 + jy);
                ctx.lineTo(tx + tileSize * 0.25 + jx, ty + tileSize * 0.78 + jy);
                ctx.stroke();
              }
            }
          }
        }
      }

      // Draw Placed Wall Torchlights
      for (const torch of torchlights) {
        const tcx = (torch.x + 0.5) * tileSize;
        const tcy = (torch.y + 0.5) * tileSize;
        const flicker = 1 + Math.sin(time * 9 + torch.x * 3.1 + torch.y * 1.7) * 0.06;
        const poolRad = torch.radius * 0.8 * tileSize * flicker;

        const poolGrad = ctx.createRadialGradient(tcx, tcy, 2, tcx, tcy, poolRad);
        poolGrad.addColorStop(0, 'rgba(251, 191, 36, 0.24)');
        poolGrad.addColorStop(0.5, 'rgba(245, 158, 11, 0.08)');
        poolGrad.addColorStop(1, 'rgba(245, 158, 11, 0)');
        ctx.fillStyle = poolGrad;
        ctx.beginPath();
        ctx.arc(tcx, tcy, poolRad, 0, Math.PI * 2);
        ctx.fill();

        const bx = tcx - tileSize * 0.34;
        const by = tcy - tileSize * 0.34;
        ctx.fillStyle = '#334155';
        ctx.beginPath();
        ctx.arc(bx, by, tileSize * 0.085, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#F59E0B';
        ctx.beginPath();
        ctx.arc(bx, by, tileSize * 0.06 * flicker, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FEF3C7';
        ctx.beginPath();
        ctx.arc(bx, by, tileSize * 0.03, 0, Math.PI * 2);
        ctx.fill();
      }

      // Start Pad Marker
      {
        const sx = (level.start.x + 0.5) * tileSize;
        const sy = (level.start.y + 0.5) * tileSize;
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(sx, sy, tileSize * 0.28, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Draw Secret Tunnels
      for (const tun of tunnels) {
        for (const pt of [tun.a, tun.b]) {
          const cx = (pt.x + 0.5) * tileSize;
          const cy = (pt.y + 0.5) * tileSize;
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(time * 1.4);
          ctx.strokeStyle = tun.hue;
          ctx.lineWidth = 2;
          ctx.setLineDash([4, 3]);
          ctx.beginPath();
          ctx.arc(0, 0, tileSize * 0.3, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
          ctx.beginPath();
          ctx.arc(0, 0, tileSize * 0.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      // Draw Pressure Plates
      for (const plate of plates) {
        const cx = (plate.x + 0.5) * tileSize;
        const cy = (plate.y + 0.5) * tileSize;
        const size = tileSize * 0.6;
        ctx.fillStyle = plate.activated ? 'rgba(34, 211, 238, 0.25)' : 'rgba(245, 158, 11, 0.18)';
        ctx.fillRect(cx - size / 2, cy - size / 2, size, size);
        ctx.strokeStyle = plate.activated ? '#22D3EE' : '#F59E0B';
        ctx.lineWidth = 2;
        ctx.strokeRect(cx - size / 2, cy - size / 2, size, size);
      }

      // Draw Checkpoints
      for (const cp of checkpoints) {
        const cx = (cp.x + 0.5) * tileSize;
        const cy = (cp.y + 0.5) * tileSize;
        const activeColor = cp.activated ? '#38BDF8' : '#64748B';
        if (cp.activated) {
          const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, tileSize * 0.7);
          grad.addColorStop(0, 'rgba(56, 189, 248, 0.35)');
          grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(cx, cy, tileSize * 0.7, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.strokeStyle = activeColor;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, cy, tileSize * 0.25, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = activeColor;
        ctx.beginPath();
        ctx.arc(cx, cy, tileSize * 0.1, 0, Math.PI * 2);
        ctx.fill();
      }

      // Draw Spikes
      for (const sp of spikes) {
        const tx = sp.x * tileSize;
        const ty = sp.y * tileSize;
        const phase = (trapClock + sp.phaseOffset) % sp.period;
        const active = phase < sp.activeDuration;
        const warning = !active && phase > sp.period - 0.45;

        ctx.fillStyle = '#0B0D13';
        ctx.fillRect(tx + 4, ty + 4, tileSize - 8, tileSize - 8);
        ctx.strokeStyle = active ? '#F43F5E' : warning ? '#F59E0B' : '#334155';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(tx + 4, ty + 4, tileSize - 8, tileSize - 8);

        const pts = [
          [0.32, 0.32],
          [0.68, 0.32],
          [0.32, 0.68],
          [0.68, 0.68],
        ];
        for (const [ox, oy] of pts) {
          const sx = tx + tileSize * ox;
          const sy = ty + tileSize * oy;
          if (active) {
            ctx.fillStyle = '#E2E8F0';
            ctx.beginPath();
            ctx.moveTo(sx, sy - tileSize * 0.15);
            ctx.lineTo(sx - tileSize * 0.09, sy + tileSize * 0.1);
            ctx.lineTo(sx + tileSize * 0.09, sy + tileSize * 0.1);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#F43F5E';
            ctx.beginPath();
            ctx.arc(sx, sy - tileSize * 0.1, 2, 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.fillStyle = warning ? '#F59E0B' : '#334155';
            ctx.beginPath();
            ctx.arc(sx, sy, tileSize * 0.06, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      // Draw Lasers
      for (const las of lasers) {
        if (las.disabled) continue;
        let active = true;
        let warning = false;
        if (las.period > 0) {
          const phase = (trapClock + las.phaseOffset) % las.period;
          active = phase < las.activeDuration;
          warning = !active && phase > las.period - 0.4;
        }
        const cx = (las.x1 + 0.5) * tileSize;
        const cy = (las.y1 + 0.5) * tileSize;
        const horiz = grid[las.y1]?.[las.x1 - 1] === 1 && grid[las.y1]?.[las.x1 + 1] === 1;

        ctx.save();
        if (active) {
          ctx.strokeStyle = 'rgba(244, 63, 94, 0.45)';
          ctx.lineWidth = 8;
          ctx.beginPath();
          if (horiz) {
            ctx.moveTo(las.x1 * tileSize, cy);
            ctx.lineTo((las.x2 + 1) * tileSize, cy);
          } else {
            ctx.moveTo(cx, las.y1 * tileSize);
            ctx.lineTo(cx, (las.y2 + 1) * tileSize);
          }
          ctx.stroke();

          ctx.strokeStyle = '#FFE4E6';
          ctx.lineWidth = 2.5;
          ctx.stroke();
        } else if (warning) {
          ctx.strokeStyle = 'rgba(251, 146, 60, 0.7)';
          ctx.setLineDash([4, 4]);
          ctx.lineWidth = 2;
          ctx.beginPath();
          if (horiz) {
            ctx.moveTo(las.x1 * tileSize, cy);
            ctx.lineTo((las.x2 + 1) * tileSize, cy);
          } else {
            ctx.moveTo(cx, las.y1 * tileSize);
            ctx.lineTo(cx, (las.y2 + 1) * tileSize);
          }
          ctx.stroke();
        } else {
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
          ctx.setLineDash([2, 6]);
          ctx.lineWidth = 1;
          ctx.beginPath();
          if (horiz) {
            ctx.moveTo(las.x1 * tileSize, cy);
            ctx.lineTo((las.x2 + 1) * tileSize, cy);
          } else {
            ctx.moveTo(cx, las.y1 * tileSize);
            ctx.lineTo(cx, (las.y2 + 1) * tileSize);
          }
          ctx.stroke();
        }
        ctx.restore();
      }

      // Draw Doors & Plate Gates
      for (const door of doors) {
        if (door.unlocked) continue;
        const tx = door.x * tileSize;
        const ty = door.y * tileSize;
        const col = KEY_HEX[door.color];
        ctx.fillStyle = '#1E1B24';
        ctx.fillRect(tx + 2, ty + 2, tileSize - 4, tileSize - 4);
        ctx.strokeStyle = col;
        ctx.lineWidth = 2.5;
        ctx.strokeRect(tx + 3, ty + 3, tileSize - 6, tileSize - 6);
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(tx + tileSize / 2, ty + tileSize * 0.43, tileSize * 0.11, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(tx + tileSize * 0.45, ty + tileSize * 0.48, tileSize * 0.1, tileSize * 0.22);
      }

      for (const gate of gates) {
        if (gate.open) continue;
        const tx = gate.x * tileSize;
        const ty = gate.y * tileSize;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
        ctx.fillRect(tx + 2, ty + 2, tileSize - 4, tileSize - 4);
        ctx.strokeStyle = '#22D3EE';
        ctx.lineWidth = 2;
        for (let b = 0.25; b <= 0.75; b += 0.25) {
          ctx.beginPath();
          ctx.moveTo(tx + tileSize * b, ty + 3);
          ctx.lineTo(tx + tileSize * b, ty + tileSize - 3);
          ctx.stroke();
        }
      }

      // Draw Exit Door (Sealed until all 3 keys collected, then blazing open!)
      {
        const ex = (level.exit.x + 0.5) * tileSize;
        const ey = (level.exit.y + 0.5) * tileSize;
        const pulse = 1 + Math.sin(time * 4) * 0.12;

        if (exitUnlocked) {
          const grad = ctx.createRadialGradient(ex, ey, 2, ex, ey, tileSize * 1.05 * pulse);
          grad.addColorStop(0, 'rgba(52, 211, 153, 0.8)');
          grad.addColorStop(0.5, 'rgba(245, 158, 11, 0.35)');
          grad.addColorStop(1, 'rgba(245, 158, 11, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(ex, ey, tileSize * 1.05 * pulse, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#F59E0B';
          ctx.fillRect(
            ex - tileSize * 0.25,
            ey - tileSize * 0.33,
            tileSize * 0.5,
            tileSize * 0.66
          );
          ctx.fillStyle = '#ECFDF5';
          ctx.fillRect(
            ex - tileSize * 0.16,
            ey - tileSize * 0.24,
            tileSize * 0.32,
            tileSize * 0.5
          );
        } else {
          // Sealed Exit showing 3 key socket indicators
          const grad = ctx.createRadialGradient(ex, ey, 2, ex, ey, tileSize * 0.85);
          grad.addColorStop(0, 'rgba(244, 63, 94, 0.32)');
          grad.addColorStop(1, 'rgba(244, 63, 94, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(ex, ey, tileSize * 0.85, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#1E293B';
          ctx.fillRect(
            ex - tileSize * 0.25,
            ey - tileSize * 0.33,
            tileSize * 0.5,
            tileSize * 0.66
          );
          ctx.strokeStyle = '#F43F5E';
          ctx.lineWidth = 2;
          ctx.strokeRect(
            ex - tileSize * 0.25,
            ey - tileSize * 0.33,
            tileSize * 0.5,
            tileSize * 0.66
          );

          // 3 key seal pips along exit door
          const order: KeyColor[] = ['gold', 'crimson', 'cyan'];
          order.forEach((kc, idx) => {
            const hasIt = heldKeys.includes(kc);
            const dotX = ex + (idx - 1) * tileSize * 0.13;
            const dotY = ey;
            ctx.fillStyle = hasIt ? KEY_HEX[kc] : '#090A0F';
            ctx.strokeStyle = KEY_HEX[kc];
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.arc(dotX, dotY, tileSize * 0.055, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          });
        }
      }

      // Draw Coins
      for (const c of coins) {
        if (c.collected) continue;
        const cx = (c.x + 0.5) * tileSize;
        const cy = (c.y + 0.5) * tileSize + Math.sin(time * 4 + c.x) * 2;
        const rx = Math.max(2, Math.abs(Math.cos(time * 3.5 + c.y)) * tileSize * 0.18);
        ctx.fillStyle = '#FBBF24';
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, tileSize * 0.19, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FEF08A';
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      // Draw Keys (with subtle aura so they gleam when illuminated)
      for (const k of keys) {
        if (k.collected) continue;
        const kx = (k.x + 0.5) * tileSize;
        const ky = (k.y + 0.5) * tileSize + Math.sin(time * 3.2 + k.x) * 2.5;
        const col = KEY_HEX[k.color];

        const kAura = ctx.createRadialGradient(kx, ky, 2, kx, ky, tileSize * 0.65);
        kAura.addColorStop(0, `${col}55`);
        kAura.addColorStop(1, `${col}00`);
        ctx.fillStyle = kAura;
        ctx.beginPath();
        ctx.arc(kx, ky, tileSize * 0.65, 0, Math.PI * 2);
        ctx.fill();

        ctx.save();
        ctx.translate(kx, ky);
        ctx.strokeStyle = col;
        ctx.fillStyle = col;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(-tileSize * 0.12, 0, tileSize * 0.11, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-tileSize * 0.01, 0);
        ctx.lineTo(tileSize * 0.2, 0);
        ctx.lineTo(tileSize * 0.2, tileSize * 0.09);
        ctx.moveTo(tileSize * 0.11, 0);
        ctx.lineTo(tileSize * 0.11, tileSize * 0.08);
        ctx.stroke();
        ctx.restore();
      }

      // Draw Moving Obstacles
      for (const mo of movingObstacles) {
        const mx = mo.x * tileSize;
        const my = mo.y * tileSize;
        const s = tileSize * 0.68;
        ctx.fillStyle = '#334155';
        ctx.fillRect(mx - s / 2, my - s / 2, s, s);
        ctx.strokeStyle = '#FB923C';
        ctx.lineWidth = 2;
        ctx.strokeRect(mx - s / 2 + 1, my - s / 2 + 1, s - 2, s - 2);
        ctx.strokeStyle = 'rgba(251, 146, 60, 0.55)';
        ctx.beginPath();
        ctx.moveTo(mx - s * 0.25, my - s * 0.25);
        ctx.lineTo(mx + s * 0.25, my + s * 0.25);
        ctx.moveTo(mx + s * 0.25, my - s * 0.25);
        ctx.lineTo(mx - s * 0.25, my + s * 0.25);
        ctx.stroke();
      }

      // Draw Active Decoys
      for (const dec of decoys) {
        const dx = dec.x * tileSize;
        const dy = dec.y * tileSize;
        const pulse = (time * 1.8) % 1;
        const alpha = Math.min(1, dec.life / 0.8);

        ctx.strokeStyle = `rgba(56, 189, 248, ${(1 - pulse) * 0.7 * alpha})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(dx, dy, tileSize * (0.35 + pulse * 1.1), 0, Math.PI * 2);
        ctx.stroke();

        ctx.save();
        ctx.translate(dx, dy);
        ctx.rotate(dec.angle);
        ctx.globalAlpha = (0.65 + 0.2 * Math.sin(time * 16)) * alpha;
        const dr = tileSize * 0.26;
        ctx.fillStyle = '#0EA5E9';
        ctx.beginPath();
        ctx.ellipse(-dr * 0.06, 0, dr * 0.5, dr * 0.78, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#BAE6FD';
        ctx.beginPath();
        ctx.arc(dr * 0.14, 0, dr * 0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        ctx.globalAlpha = 1;
      }

      // Draw Scary Monsters
      for (const m of monsters) {
        if (m.dead) continue;
        const mx = m.x * tileSize;
        const my = m.y * tileSize;
        const r = tileSize * 0.37;
        const mAngle = Math.atan2(m.dirY || 1, m.dirX || 0);
        const stunned = m.stunTimer > 0;
        const jitter = stunned
          ? Math.sin(time * 48) * 2
          : m.chasing
          ? Math.sin(time * 38 + mx) * 1.4
          : Math.sin(time * 6 + my) * 0.5;

        const aura = ctx.createRadialGradient(mx, my, 2, mx, my, r * 2.3);
        aura.addColorStop(
          0,
          stunned
            ? 'rgba(251, 191, 36, 0.4)'
            : m.chasing
            ? 'rgba(185, 28, 28, 0.45)'
            : 'rgba(69, 10, 10, 0.32)'
        );
        aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(mx, my, r * 2.3, 0, Math.PI * 2);
        ctx.fill();

        ctx.save();
        ctx.translate(mx + jitter, my + jitter * 0.5);
        ctx.rotate(mAngle);

        if (m.variant === 'wraith') {
          ctx.fillStyle = 'rgba(9, 7, 14, 0.9)';
          for (let w = -1; w <= 1; w++) {
            const wave = Math.sin(time * 9 + w * 2) * r * 0.22;
            ctx.beginPath();
            ctx.moveTo(-r * 0.2, w * r * 0.32);
            ctx.quadraticCurveTo(-r * 0.85, w * r * 0.4 + wave, -r * 1.15, w * r * 0.18 - wave);
            ctx.quadraticCurveTo(-r * 0.7, w * r * 0.1, -r * 0.1, 0);
            ctx.fill();
          }
          ctx.fillStyle = m.chasing ? '#1F0B14' : '#0E0B14';
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.88, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = stunned ? '#FBBF24' : m.chasing ? '#DC2626' : '#6B21A8';
          ctx.lineWidth = 1.6;
          ctx.stroke();

          ctx.fillStyle = '#D6D3D1';
          ctx.beginPath();
          ctx.ellipse(r * 0.18, 0, r * 0.42, r * 0.48, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#09090B';
          ctx.beginPath();
          ctx.ellipse(r * 0.3, -r * 0.18, r * 0.12, r * 0.1, 0, 0, Math.PI * 2);
          ctx.ellipse(r * 0.3, r * 0.18, r * 0.12, r * 0.1, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = stunned ? '#FDE047' : '#EF4444';
          ctx.beginPath();
          ctx.arc(r * 0.33, -r * 0.18, 1.8, 0, Math.PI * 2);
          ctx.arc(r * 0.33, r * 0.18, 1.8, 0, Math.PI * 2);
          ctx.fill();
        } else if (m.variant === 'warden') {
          const reach = stunned ? 0 : Math.sin(time * 7) * r * 0.12;
          ctx.strokeStyle = '#3F3F46';
          ctx.lineWidth = Math.max(2.5, r * 0.24);
          ctx.beginPath();
          ctx.moveTo(0, -r * 0.78);
          ctx.lineTo(r * 0.95 + reach, -r * 0.55);
          ctx.moveTo(0, r * 0.78);
          ctx.lineTo(r * 0.95 - reach, r * 0.55);
          ctx.stroke();

          ctx.strokeStyle = '#DC2626';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(r * 0.95 + reach, -r * 0.55);
          ctx.lineTo(r * 1.25 + reach, -r * 0.42);
          ctx.moveTo(r * 0.95 - reach, r * 0.55);
          ctx.lineTo(r * 1.25 - reach, r * 0.42);
          ctx.stroke();

          ctx.fillStyle = m.chasing ? '#3B0A0A' : '#181316';
          ctx.beginPath();
          ctx.ellipse(-r * 0.05, 0, r * 0.75, r * 0.95, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = stunned ? '#FBBF24' : '#7F1D1D';
          ctx.lineWidth = 2;
          ctx.stroke();

          ctx.fillStyle = '#27272A';
          ctx.beginPath();
          ctx.arc(r * 0.15, 0, r * 0.46, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#71717A';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(r * 0.05, -r * 0.42);
          ctx.lineTo(-r * 0.2, -r * 0.82);
          ctx.moveTo(r * 0.05, r * 0.42);
          ctx.lineTo(-r * 0.2, r * 0.82);
          ctx.stroke();

          ctx.fillStyle = stunned ? '#FDE047' : '#EF4444';
          ctx.beginPath();
          ctx.arc(r * 0.36, -r * 0.16, 2.5, 0, Math.PI * 2);
          ctx.arc(r * 0.36, r * 0.16, 2.5, 0, Math.PI * 2);
          ctx.fill();
        } else {
          const clawReach = stunned ? 0 : Math.sin(time * 12) * r * 0.16;
          ctx.strokeStyle = m.chasing ? '#991B1B' : '#3F3F46';
          ctx.lineWidth = Math.max(2, r * 0.18);
          ctx.beginPath();
          ctx.moveTo(0, -r * 0.55);
          ctx.lineTo(r * 0.85 + clawReach, -r * 0.44);
          ctx.lineTo(r * 1.18 + clawReach, -r * 0.26);
          ctx.moveTo(0, r * 0.55);
          ctx.lineTo(r * 0.85 - clawReach, r * 0.44);
          ctx.lineTo(r * 1.18 - clawReach, r * 0.26);
          ctx.stroke();

          ctx.fillStyle = m.chasing ? '#2D090D' : '#121017';
          ctx.beginPath();
          ctx.ellipse(-r * 0.08, 0, r * 0.72, r * 0.62, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = stunned ? '#FBBF24' : m.chasing ? '#EF4444' : '#52525B';
          ctx.lineWidth = 1.6;
          ctx.stroke();

          ctx.fillStyle = '#A8A29E';
          ctx.beginPath();
          ctx.ellipse(r * 0.22, 0, r * 0.38, r * 0.34, 0, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#09090B';
          ctx.beginPath();
          ctx.ellipse(r * 0.42, 0, r * 0.1, r * 0.14, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = stunned ? '#FDE047' : m.chasing ? '#FCA5A5' : '#EF4444';
          ctx.beginPath();
          ctx.arc(r * 0.32, -r * 0.14, 2.2, 0, Math.PI * 2);
          ctx.arc(r * 0.32, r * 0.14, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.restore();

        if (m.maxHp > 1) {
          const pipW = 6;
          const gap = 3;
          const totalW = m.maxHp * pipW + (m.maxHp - 1) * gap;
          const startX = mx - totalW / 2;
          const pipY = my - r - 7;
          for (let i = 0; i < m.maxHp; i++) {
            ctx.fillStyle = i < m.hp ? '#EF4444' : '#27272A';
            ctx.fillRect(startX + i * (pipW + gap), pipY, pipW, 3);
          }
        }
      }

      // Draw Detailed Top-Down Human Survivor Character
      {
        const blink = invulnTimer > 0 && Math.floor(invulnTimer * 12) % 2 === 0;
        if (!blink) {
          const plx = px * tileSize;
          const ply = py * tileSize;
          const stride = isMoving ? Math.sin(stepAnim) : 0;
          const bob = isMoving ? Math.abs(Math.sin(stepAnim)) * -1.4 : Math.sin(time * 2.5) * 0.5;
          const fearShiver =
            nearestMonsterDist < 4.0 || anyChasing ? Math.sin(time * 42) * 0.7 : 0;
          const pr = tileSize * 0.32;

          if (torchOn) {
            const glow = ctx.createRadialGradient(plx, ply, 2, plx, ply, tileSize * 1.45);
            glow.addColorStop(0, 'rgba(253, 224, 150, 0.22)');
            glow.addColorStop(1, 'rgba(253, 224, 150, 0)');
            ctx.fillStyle = glow;
            ctx.beginPath();
            ctx.arc(plx, ply, tileSize * 1.45, 0, Math.PI * 2);
            ctx.fill();
          }

          ctx.save();
          ctx.translate(plx + fearShiver, ply + bob);
          ctx.rotate(facingAngle);

          ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
          ctx.beginPath();
          ctx.ellipse(-pr * 0.08, 0, pr * 0.92, pr * 0.82, 0, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#18181B';
          ctx.beginPath();
          ctx.ellipse(stride * pr * 0.42, -pr * 0.34, pr * 0.34, pr * 0.2, 0, 0, Math.PI * 2);
          ctx.ellipse(-stride * pr * 0.42, pr * 0.34, pr * 0.34, pr * 0.2, 0, 0, Math.PI * 2);
          ctx.fill();

          // Left Arm holding silver weapon grip
          ctx.fillStyle = '#334155';
          ctx.beginPath();
          ctx.ellipse(-stride * pr * 0.22, -pr * 0.72, pr * 0.36, pr * 0.2, -0.25, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#DFC3AD';
          ctx.beginPath();
          ctx.arc(pr * 0.1 - stride * pr * 0.22, -pr * 0.72, pr * 0.16, 0, Math.PI * 2);
          ctx.fill();
          // Compact silver blade / weapon tip at left hand
          ctx.fillStyle = '#CBD5E1';
          ctx.fillRect(pr * 0.12 - stride * pr * 0.22, -pr * 0.84, pr * 0.44, pr * 0.09);

          // Right Arm extended holding Flashlight
          ctx.fillStyle = '#334155';
          ctx.beginPath();
          ctx.ellipse(pr * 0.32, pr * 0.68, pr * 0.42, pr * 0.2, 0.18, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#DFC3AD';
          ctx.beginPath();
          ctx.arc(pr * 0.68, pr * 0.6, pr * 0.16, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#52525B';
          ctx.fillRect(pr * 0.62, pr * 0.5, pr * 0.48, pr * 0.2);
          ctx.fillStyle = torchOn ? '#FEF3C7' : '#3F3F46';
          ctx.beginPath();
          ctx.arc(pr * 1.12, pr * 0.6, pr * 0.14, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#292524';
          ctx.beginPath();
          ctx.roundRect(-pr * 0.76, -pr * 0.46, pr * 0.42, pr * 0.92, 3);
          ctx.fill();
          ctx.strokeStyle = '#1C1917';
          ctx.lineWidth = 1.2;
          ctx.stroke();

          ctx.fillStyle = '#3F4A59';
          ctx.beginPath();
          ctx.ellipse(-pr * 0.08, 0, pr * 0.52, pr * 0.78, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#1E293B';
          ctx.lineWidth = 1.6;
          ctx.stroke();

          ctx.fillStyle = '#1E293B';
          ctx.beginPath();
          ctx.moveTo(pr * 0.12, -pr * 0.26);
          ctx.lineTo(pr * 0.34, 0);
          ctx.lineTo(pr * 0.12, pr * 0.26);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = '#DFC3AD';
          ctx.beginPath();
          ctx.arc(pr * 0.1, 0, pr * 0.44, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.arc(pr * 0.52, 0, pr * 0.11, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#1C1917';
          ctx.beginPath();
          ctx.arc(pr * 0.02, 0, pr * 0.45, Math.PI * 0.38, Math.PI * 1.62);
          ctx.quadraticCurveTo(pr * 0.28, -pr * 0.18, pr * 0.16, 0);
          ctx.quadraticCurveTo(
            pr * 0.28,
            pr * 0.18,
            pr * 0.02 + Math.cos(Math.PI * 0.38) * pr * 0.45,
            Math.sin(Math.PI * 0.38) * pr * 0.45
          );
          ctx.fill();

          ctx.restore();
        }
      }

      // Draw Crossbow Bolts
      for (const b of bolts) {
        const bx = b.x * tileSize;
        const by = b.y * tileSize;
        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(b.angle);
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(-tileSize * 0.45, 0);
        ctx.lineTo(tileSize * 0.15, 0);
        ctx.stroke();

        ctx.strokeStyle = '#E0F2FE';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(-tileSize * 0.35, 0);
        ctx.lineTo(tileSize * 0.22, 0);
        ctx.stroke();
        ctx.restore();
      }

      // Draw Skill VFX: Flare Burst Waves
      for (const fl of flareEffects) {
        const prog = 1 - fl.life / fl.maxLife;
        const rad = fl.radius * tileSize * (0.25 + prog * 0.75);
        const alpha = fl.life / fl.maxLife;
        const grad = ctx.createRadialGradient(
          fl.x * tileSize,
          fl.y * tileSize,
          rad * 0.2,
          fl.x * tileSize,
          fl.y * tileSize,
          rad
        );
        grad.addColorStop(0, `rgba(254, 240, 138, ${0.45 * alpha})`);
        grad.addColorStop(0.7, `rgba(245, 158, 11, ${0.35 * alpha})`);
        grad.addColorStop(1, 'rgba(245, 158, 11, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(fl.x * tileSize, fl.y * tileSize, rad, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = `rgba(254, 249, 195, ${0.85 * alpha})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(fl.x * tileSize, fl.y * tileSize, rad, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Draw Skill VFX: Shadow Blade Arcs
      for (const sl of slashEffects) {
        const prog = 1 - sl.life / sl.maxLife;
        const alpha = sl.life / sl.maxLife;
        const sx = sl.x * tileSize;
        const sy = sl.y * tileSize;
        const rad = sl.radius * tileSize * (0.55 + prog * 0.45);
        ctx.save();
        ctx.strokeStyle = `rgba(254, 243, 199, ${0.95 * alpha})`;
        ctx.lineWidth = 6 * alpha + 2;
        ctx.beginPath();
        ctx.arc(sx, sy, rad, sl.angle - 1.05, sl.angle + 1.05);
        ctx.stroke();

        ctx.strokeStyle = `rgba(245, 158, 11, ${0.85 * alpha})`;
        ctx.lineWidth = 10 * alpha + 2;
        ctx.beginPath();
        ctx.arc(sx, sy, rad * 0.86, sl.angle - 0.95, sl.angle + 0.95);
        ctx.stroke();
        ctx.restore();
      }

      // Draw Particles
      for (const p of particles) {
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x * tileSize, p.y * tileSize, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      ctx.restore();

      // Universal Pitch Darkness Mask Across ALL Levels
      if (lightCtx) {
        const darkTiles = level.darknessRadius ?? 4.2;
        lightCtx.globalCompositeOperation = 'source-over';
        lightCtx.fillStyle = 'rgba(3, 4, 8, 0.965)';
        lightCtx.fillRect(0, 0, viewW, viewH);

        lightCtx.globalCompositeOperation = 'destination-out';

        const playerScreenX = camX + px * tileSize;
        const playerScreenY = camY + py * tileSize;
        let flicker = 1 + Math.sin(time * 9.5) * 0.022;
        if (anyChasing || nearestMonsterDist < 4.5) {
          const stutter = Math.sin(time * 31) * Math.cos(time * 19);
          if (stutter > 0.74) flicker *= 0.74;
        }
        const flareBoost = flareLightTimer > 0 ? 1.8 : 1.0;

        const baseRadiusTiles = torchOn ? darkTiles : 1.2;
        const personalRadiusPx = baseRadiusTiles * tileSize * flicker * flareBoost;

        // 1. Personal aura around player
        const pGrad = lightCtx.createRadialGradient(
          playerScreenX,
          playerScreenY,
          personalRadiusPx * 0.16,
          playerScreenX,
          playerScreenY,
          personalRadiusPx
        );
        pGrad.addColorStop(0, 'rgba(0,0,0,1)');
        pGrad.addColorStop(0.62, 'rgba(0,0,0,0.82)');
        pGrad.addColorStop(1, 'rgba(0,0,0,0)');
        lightCtx.fillStyle = pGrad;
        lightCtx.beginPath();
        lightCtx.arc(playerScreenX, playerScreenY, personalRadiusPx, 0, Math.PI * 2);
        lightCtx.fill();

        // 2. Directional Flashlight Cone
        if (torchOn || flareLightTimer > 0) {
          const beamLen = darkTiles * tileSize * 1.55 * flicker * flareBoost;
          const cGrad = lightCtx.createRadialGradient(
            playerScreenX,
            playerScreenY,
            tileSize * 0.2,
            playerScreenX,
            playerScreenY,
            beamLen
          );
          cGrad.addColorStop(0, 'rgba(0,0,0,0.98)');
          cGrad.addColorStop(0.62, 'rgba(0,0,0,0.82)');
          cGrad.addColorStop(1, 'rgba(0,0,0,0)');
          lightCtx.fillStyle = cGrad;
          lightCtx.beginPath();
          lightCtx.moveTo(playerScreenX, playerScreenY);
          lightCtx.arc(
            playerScreenX,
            playerScreenY,
            beamLen,
            facingAngle - 0.54,
            facingAngle + 0.54
          );
          lightCtx.closePath();
          lightCtx.fill();
        }

        // 3. Placed Torchlights cast modest warm circles in the dark
        for (const torch of torchlights) {
          const tx = camX + (torch.x + 0.5) * tileSize;
          const ty = camY + (torch.y + 0.5) * tileSize;
          const tFlicker = 1 + Math.sin(time * 9 + torch.x * 3.1 + torch.y * 1.7) * 0.05;
          const tRad = torch.radius * 0.72 * tileSize * tFlicker;
          const tGrad = lightCtx.createRadialGradient(tx, ty, tRad * 0.12, tx, ty, tRad);
          tGrad.addColorStop(0, 'rgba(0,0,0,0.88)');
          tGrad.addColorStop(0.65, 'rgba(0,0,0,0.52)');
          tGrad.addColorStop(1, 'rgba(0,0,0,0)');
          lightCtx.fillStyle = tGrad;
          lightCtx.beginPath();
          lightCtx.arc(tx, ty, tRad, 0, Math.PI * 2);
          lightCtx.fill();
        }

        // 4. Active Decoys & Fired Bolts illuminate darkness
        for (const dec of decoys) {
          const dx = camX + dec.x * tileSize;
          const dy = camY + dec.y * tileSize;
          const dRad = tileSize * 2.3;
          const dGrad = lightCtx.createRadialGradient(dx, dy, 4, dx, dy, dRad);
          dGrad.addColorStop(0, 'rgba(0,0,0,0.92)');
          dGrad.addColorStop(1, 'rgba(0,0,0,0)');
          lightCtx.fillStyle = dGrad;
          lightCtx.beginPath();
          lightCtx.arc(dx, dy, dRad, 0, Math.PI * 2);
          lightCtx.fill();
        }
        for (const b of bolts) {
          const bx = camX + b.x * tileSize;
          const by = camY + b.y * tileSize;
          const bRad = tileSize * 1.5;
          const bGrad = lightCtx.createRadialGradient(bx, by, 2, bx, by, bRad);
          bGrad.addColorStop(0, 'rgba(0,0,0,0.9)');
          bGrad.addColorStop(1, 'rgba(0,0,0,0)');
          lightCtx.fillStyle = bGrad;
          lightCtx.beginPath();
          lightCtx.arc(bx, by, bRad, 0, Math.PI * 2);
          lightCtx.fill();
        }

        // 5. Faint shimmer on uncollected keys so players can spot them in the dark
        for (const k of keys) {
          if (k.collected) continue;
          const kx = camX + (k.x + 0.5) * tileSize;
          const ky = camY + (k.y + 0.5) * tileSize;
          const kRad = tileSize * 1.15;
          const kGrad = lightCtx.createRadialGradient(kx, ky, 2, kx, ky, kRad);
          kGrad.addColorStop(0, 'rgba(0,0,0,0.68)');
          kGrad.addColorStop(1, 'rgba(0,0,0,0)');
          lightCtx.fillStyle = kGrad;
          lightCtx.beginPath();
          lightCtx.arc(kx, ky, kRad, 0, Math.PI * 2);
          lightCtx.fill();
        }

        // 6. Exit Beacon & Activated Checkpoints
        const exitScreenX = camX + (level.exit.x + 0.5) * tileSize;
        const exitScreenY = camY + (level.exit.y + 0.5) * tileSize;
        const exitRad = tileSize * (exitUnlocked ? 2.0 : 1.45);
        const eGrad = lightCtx.createRadialGradient(exitScreenX, exitScreenY, 2, exitScreenX, exitScreenY, exitRad);
        eGrad.addColorStop(0, exitUnlocked ? 'rgba(0,0,0,0.88)' : 'rgba(0,0,0,0.65)');
        eGrad.addColorStop(1, 'rgba(0,0,0,0)');
        lightCtx.fillStyle = eGrad;
        lightCtx.beginPath();
        lightCtx.arc(exitScreenX, exitScreenY, exitRad, 0, Math.PI * 2);
        lightCtx.fill();

        for (const cp of checkpoints) {
          if (!cp.activated) continue;
          const cx = camX + (cp.x + 0.5) * tileSize;
          const cy = camY + (cp.y + 0.5) * tileSize;
          const cpRad = tileSize * 1.85;
          const cGrad = lightCtx.createRadialGradient(cx, cy, 2, cx, cy, cpRad);
          cGrad.addColorStop(0, 'rgba(0,0,0,0.75)');
          cGrad.addColorStop(1, 'rgba(0,0,0,0)');
          lightCtx.fillStyle = cGrad;
          lightCtx.beginPath();
          lightCtx.arc(cx, cy, cpRad, 0, Math.PI * 2);
          lightCtx.fill();
        }

        ctx.drawImage(lightCanvas, 0, 0);

        // Glowing red monster eyes piercing darkness
        for (const m of monsters) {
          if (m.dead) continue;
          const dist = Math.hypot(px - m.x, py - m.y);
          if (dist > 8.5 && !m.chasing) continue;
          const eyeAlpha = m.chasing
            ? 0.92
            : Math.max(0.18, Math.min(0.82, 1 - dist / 8.5));
          const sx = camX + m.x * tileSize;
          const sy = camY + m.y * tileSize;
          const mAng = Math.atan2(m.dirY || 1, m.dirX || 0);
          const fwdX = Math.cos(mAng) * tileSize * 0.1;
          const fwdY = Math.sin(mAng) * tileSize * 0.1;
          const perpX = -Math.sin(mAng) * tileSize * 0.085;
          const perpY = Math.cos(mAng) * tileSize * 0.085;

          ctx.fillStyle = `rgba(239, 68, 68, ${eyeAlpha})`;
          ctx.beginPath();
          ctx.arc(sx + fwdX - perpX, sy + fwdY - perpY, 2.2, 0, Math.PI * 2);
          ctx.arc(sx + fwdX + perpX, sy + fwdY + perpY, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      animId = requestAnimationFrame(tick);
    };

    animId = requestAnimationFrame(tick);

    return () => {
      skillActionRef.current = null;
      cancelAnimationFrame(animId);
      ro.disconnect();
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
    };
  }, [level, runId]);

  return (
    <div ref={containerRef} className="relative w-full h-full flex items-center justify-center overflow-hidden">
      <canvas ref={canvasRef} className="block w-full h-full touch-none" />
    </div>
  );
};
