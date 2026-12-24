import { ARM_REACH, PLATFORMS, PLAYER_RADIUS, WORLD_H, WORLD_W } from '../shared/protocol';
import type { AttackEventPayload, MonkeySkin, Platform, SurfaceType, Vec2 } from '../shared/protocol';

export interface CircleCollision {
  x: number;
  y: number;
  vx: number;
  vy: number;
  hit: boolean;
  grounded: boolean;
  nx: number;
  ny: number;
  surface: SurfaceType;
}

export function resolveCircleWorld(
  x: number,
  y: number,
  vx: number,
  vy: number,
  r: number,
  restitution = 0.22,
  platforms: Platform[] = PLATFORMS
): CircleCollision {
  let hit = false;
  let grounded = false;
  let lastNx = 0;
  let lastNy = -1;
  let surface: SurfaceType = 'concrete';

  for (const plat of platforms) {
    const cx = Math.max(plat.x, Math.min(x, plat.x + plat.w));
    const cy = Math.max(plat.y, Math.min(y, plat.y + plat.h));
    const dx = x - cx;
    const dy = y - cy;
    const distSq = dx * dx + dy * dy;

    if (distSq < r * r) {
      hit = true;
      surface = plat.surface;
      const dist = Math.sqrt(distSq);
      let nx = 0;
      let ny = -1;
      let overlap = r - dist;

      if (dist > 0.0001) {
        nx = dx / dist;
        ny = dy / dist;
      } else {
        const lPen = x - plat.x;
        const rPen = plat.x + plat.w - x;
        const tPen = y - plat.y;
        const bPen = plat.y + plat.h - y;
        const minP = Math.min(lPen, rPen, tPen, bPen);
        if (minP === tPen) { nx = 0; ny = -1; overlap = tPen + r; }
        else if (minP === bPen) { nx = 0; ny = 1; overlap = bPen + r; }
        else if (minP === lPen) { nx = -1; ny = 0; overlap = lPen + r; }
        else { nx = 1; ny = 0; overlap = rPen + r; }
      }

      x += nx * overlap;
      y += ny * overlap;
      lastNx = nx;
      lastNy = ny;

      const vn = vx * nx + vy * ny;
      if (vn < 0) {
        vx -= (1 + restitution) * vn * nx;
        vy -= (1 + restitution) * vn * ny;
      }

      if (ny < -0.5) {
        grounded = true;
        vx *= 0.91;
      }
    }
  }

  x = Math.max(r + 60, Math.min(WORLD_W - r - 60, x));
  y = Math.max(r + 70, Math.min(WORLD_H - r - 100, y));

  return { x, y, vx, vy, hit, grounded, nx: lastNx, ny: lastNy, surface };
}

export function pointInsideSurface(
  x: number,
  y: number,
  pad = 6,
  platforms: Platform[] = PLATFORMS
): { hit: boolean; surface: SurfaceType; nx: number; ny: number } {
  for (const plat of platforms) {
    if (x >= plat.x - pad && x <= plat.x + plat.w + pad && y >= plat.y - pad && y <= plat.y + plat.h + pad) {
      const l = Math.abs(x - plat.x);
      const r = Math.abs(plat.x + plat.w - x);
      const t = Math.abs(y - plat.y);
      const b = Math.abs(plat.y + plat.h - y);
      const m = Math.min(l, r, t, b);
      if (m === t) return { hit: true, surface: plat.surface, nx: 0, ny: -1 };
      if (m === b) return { hit: true, surface: plat.surface, nx: 0, ny: 1 };
      if (m === l) return { hit: true, surface: plat.surface, nx: -1, ny: 0 };
      return { hit: true, surface: plat.surface, nx: 1, ny: 0 };
    }
  }
  return { hit: false, surface: 'concrete', nx: 0, ny: -1 };
}

export function solveTwoBoneIK(shoulder: Vec2, target: Vec2, len1: number, len2: number, bendDir: number): Vec2 {
  const dx = target.x - shoulder.x;
  const dy = target.y - shoulder.y;
  const rawDist = Math.hypot(dx, dy);
  const maxReach = Math.max(0.001, len1 + len2 - 1);
  const minReach = Math.abs(len1 - len2) + 1;
  const dist = Math.max(minReach, Math.min(maxReach, rawDist));

  const baseAngle = Math.atan2(dy, dx);
  const cosAngle = (len1 * len1 + dist * dist - len2 * len2) / (2 * len1 * dist);
  const clamped = Math.max(-1, Math.min(1, cosAngle));
  const offset = Math.acos(clamped) * (bendDir >= 0 ? 1 : -1);

  return {
    x: shoulder.x + Math.cos(baseAngle + offset) * len1,
    y: shoulder.y + Math.sin(baseAngle + offset) * len1,
  };
}

export function clampHandToReach(shoulder: Vec2, target: Vec2, maxReach = ARM_REACH): Vec2 {
  const dx = target.x - shoulder.x;
  const dy = target.y - shoulder.y;
  const d = Math.hypot(dx, dy);
  if (d <= maxReach || d < 0.001) return { x: target.x, y: target.y };
  return {
    x: shoulder.x + (dx / d) * maxReach,
    y: shoulder.y + (dy / d) * maxReach,
  };
}

// ============================================================
// CLIENT-SIDE RAGDOLL GIBS & BLOOD PARTICLES
// ============================================================

export type GibKind = 'head' | 'arm_left' | 'arm_right' | 'torso_top' | 'torso_bottom' | 'leg' | 'chunk';

export interface GibPiece {
  id: number;
  kind: GibKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vrot: number;
  radius: number;
  skin: MonkeySkin;
  life: number;
  maxLife: number;
  bloodTrail: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  gravity: number;
  kind: 'blood' | 'spark' | 'dust' | 'scream_ring' | 'bone';
}

export interface SlashEffect {
  x: number;
  y: number;
  angle: number;
  attackType: AttackEventPayload['attackType'];
  life: number;
  maxLife: number;
  radius: number;
}

let gibSeq = 1;

export function spawnAttackGore(
  ev: AttackEventPayload,
  gibs: GibPiece[],
  particles: Particle[],
  slashes?: SlashEffect[]
): void {
  const baseLife = 18;
  const rand = (min: number, max: number) => min + Math.random() * (max - min);

  if (slashes) {
    const slashAngle = Math.atan2(ev.knockY, ev.knockX);
    const maxLife = ev.attackType === 'dismember' ? 0.55 : ev.attackType === 'punch' ? 0.3 : 0.42;
    slashes.push({
      x: ev.x,
      y: ev.y,
      angle: slashAngle,
      attackType: ev.attackType,
      life: maxLife,
      maxLife,
      radius: ev.attackType === 'dismember' ? 92 : ev.attackType === 'punch' ? 56 : 74,
    });
    if (slashes.length > 16) slashes.shift();
  }

  const pushGib = (kind: GibKind, vxOff: number, vyOff: number, radius: number) => {
    gibs.push({
      id: gibSeq++,
      kind,
      x: ev.x + rand(-10, 10),
      y: ev.y + rand(-10, 10),
      vx: ev.knockX * 0.45 + vxOff + rand(-180, 180),
      vy: ev.knockY * 0.42 + vyOff + rand(-260, -80),
      rot: rand(0, Math.PI * 2),
      vrot: rand(-14, 14),
      radius,
      skin: ev.skin,
      life: baseLife,
      maxLife: baseLife,
      bloodTrail: 0.9,
    });
  };

  if (ev.attackType === 'rip_left_arm') {
    pushGib('arm_left', -160, -180, 11);
  } else if (ev.attackType === 'rip_right_arm') {
    pushGib('arm_right', 160, -180, 11);
  } else if (ev.attackType === 'decapitate') {
    pushGib('head', rand(-120, 120), -340, 15);
    pushGib('chunk', rand(-180, 180), -180, 6);
  } else if (ev.attackType === 'bisect') {
    pushGib('torso_top', -180, -290, 18);
    pushGib('torso_bottom', 180, -160, 16);
    pushGib('chunk', rand(-220, 220), -220, 7);
    pushGib('chunk', rand(-220, 220), -160, 6);
  } else if (ev.attackType === 'dismember') {
    pushGib('head', rand(-140, 140), -420, 15);
    pushGib('arm_left', -320, -280, 11);
    pushGib('arm_right', 320, -260, 11);
    pushGib('torso_top', -160, -240, 17);
    pushGib('torso_bottom', 170, -150, 15);
    pushGib('leg', -220, -120, 10);
    pushGib('leg', 220, -120, 10);
    pushGib('chunk', rand(-280, 280), -280, 7);
  }

  // Stylized crimson blood burst + tiny white bone splinters on rips/bisects
  const count = ev.attackType === 'punch' ? 18 : ev.attackType === 'dismember' ? 62 : 42;
  for (let i = 0; i < count; i++) {
    const ang = rand(0, Math.PI * 2);
    const spd = rand(110, ev.attackType === 'dismember' ? 640 : 460);
    particles.push({
      x: ev.x + rand(-10, 10),
      y: ev.y + rand(-10, 10),
      vx: Math.cos(ang) * spd + ev.knockX * 0.28,
      vy: Math.sin(ang) * spd - rand(80, 240),
      size: rand(3, ev.attackType === 'punch' ? 6 : 9.5),
      color: i % 3 === 0 ? '#ef4444' : '#991b1b',
      alpha: 0.96,
      life: rand(0.5, 1.3),
      maxLife: 1.3,
      gravity: 980,
      kind: 'blood',
    });
  }

  if (ev.attackType !== 'punch') {
    const bones = ev.attackType === 'dismember' ? 10 : 5;
    for (let i = 0; i < bones; i++) {
      const ang = rand(0, Math.PI * 2);
      const spd = rand(160, 440);
      particles.push({
        x: ev.x,
        y: ev.y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 160,
        size: rand(2.5, 4.5),
        color: '#f2ece1',
        alpha: 0.95,
        life: rand(0.55, 1.05),
        maxLife: 1.05,
        gravity: 920,
        kind: 'bone',
      });
    }
  }

  // Cap memory
  if (gibs.length > 42) gibs.splice(0, gibs.length - 42);
  if (particles.length > 260) particles.splice(0, particles.length - 260);
}

export function spawnSlapSparks(x: number, y: number, nx: number, ny: number, surface: SurfaceType, particles: Particle[]): void {
  const isMetal = surface === 'metal' || surface === 'pipe' || surface === 'vent';
  const count = isMetal ? 8 : 5;
  for (let i = 0; i < count; i++) {
    const spread = (Math.random() - 0.5) * 2.1;
    const base = Math.atan2(ny, nx);
    const spd = 80 + Math.random() * 190;
    particles.push({
      x,
      y,
      vx: Math.cos(base + spread) * spd,
      vy: Math.sin(base + spread) * spd,
      size: isMetal ? 2.5 + Math.random() * 2 : 3 + Math.random() * 3.5,
      color: isMetal ? '#f4c76c' : surface === 'glass' ? '#d4f1f4' : '#9aa6a3',
      alpha: 0.9,
      life: 0.24 + Math.random() * 0.22,
      maxLife: 0.45,
      gravity: isMetal ? 450 : 120,
      kind: isMetal ? 'spark' : 'dust',
    });
  }
}

export function stepGibsAndParticles(
  gibs: GibPiece[],
  particles: Particle[],
  dt: number
): void {
  for (let i = gibs.length - 1; i >= 0; i--) {
    const g = gibs[i];
    g.life -= dt;
    if (g.life <= 0) {
      gibs.splice(i, 1);
      continue;
    }
    g.vy += 1080 * dt;
    g.x += g.vx * dt;
    g.y += g.vy * dt;
    g.rot += g.vrot * dt;

    const col = resolveCircleWorld(g.x, g.y, g.vx, g.vy, g.radius, 0.38);
    g.x = col.x;
    g.y = col.y;
    g.vx = col.vx;
    g.vy = col.vy;

    if (col.grounded) {
      g.vx *= 0.88;
      g.vrot *= 0.82;
    }

    if (g.bloodTrail > 0 && Math.hypot(g.vx, g.vy) > 90 && Math.random() < 0.32) {
      particles.push({
        x: g.x,
        y: g.y,
        vx: (Math.random() - 0.5) * 40,
        vy: -Math.random() * 30,
        size: 2.5 + Math.random() * 2.5,
        color: '#991b1b',
        alpha: 0.8,
        life: 0.4,
        maxLife: 0.4,
        gravity: 780,
        kind: 'blood',
      });
      g.bloodTrail -= dt * 0.35;
    }
  }

  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      particles.splice(i, 1);
      continue;
    }
    if (p.kind === 'scream_ring') {
      p.size += dt * 260;
      p.alpha = p.life / p.maxLife;
      continue;
    }
    p.vy += p.gravity * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.alpha = (p.life / p.maxLife) * (p.kind === 'blood' ? 0.92 : 0.75);

    if (p.kind === 'blood') {
      const hit = pointInsideSurface(p.x, p.y, 1);
      if (hit.hit) {
        p.vx = 0;
        p.vy = 0;
        p.gravity = 0;
      }
    }
  }
}

export function getPlayerShoulder(x: number, y: number, side: 'left' | 'right', facing: number): Vec2 {
  const spread = side === 'left' ? -13 : 13;
  return { x: x + spread * (facing >= 0 ? 1 : 0.95), y: y - 4 };
}

export { PLAYER_RADIUS };
