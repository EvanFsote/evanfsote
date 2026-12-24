import {
  ACCESSORY_ROOM,
  BACKROOMS_HOLE_ZONE,
  BTM_LOBBY_ZONE,
  BTM_VOTE_PADS,
  CAVE_LAKE_ZONE,
  COMPUTER_ZONE,
  CRUSHER_ZONE,
  DEEP_MINE_ZONE,
  DEFAULT_SKIN,
  getPlatformsForMap,
  KEYCARD_ZONE,
  LAB_FLOOR_Y,
  LAB_LIGHTS,
  LAB_PROPS,
  LEADERBOARD_ZONE,
  LOBBY_COLOR_BUTTONS,
  LOBBY_PORTALS,
  LOBBY_TOP_Y,
  MINE_TORCHES,
  MINE_WATER_ZONES,
  MIRROR_ZONE,
  MONSTER_CATALOG_ZONE,
  MONSTER_RADIUS,
  MONSTER_ROOM,
  PLAYER_RADIUS,
  POOLROOMS_WATER,
  SECRET_COMPUTER_ZONE,
  SECRET_DOOR_ZONE,
  SECRET_ROOM_ZONE,
  SECRET_VENT_ZONE,
  SHIELD_X,
  STORE_SHELVES,
  WORLD_H,
  WORLD_W,
} from '../shared/protocol';
import type {
  BloodDecal,
  BtmLobbyPhase,
  CatalogItem,
  GameMode,
  LabLight,
  LabProp,
  LeaderboardEntry,
  LimbState,
  MapId,
  MonkeySkin,
  MonsterState,
  MonsterVariant,
  MutantDogState,
  OreNode,
  PaleStomperState,
  Platform,
  PlayerState,
  Vec2,
} from '../shared/protocol';
import { solveTwoBoneIK } from './physics';
import type { GibPiece, Particle, SlashEffect } from './physics';

let darknessCanvas: HTMLCanvasElement | null = null;

// ============================================================
// GILLA-STYLE MONKEY CHARACTER (CLOSED MOUTH WHEN ALIVE)
// ============================================================

export interface DrawMonkeyOptions {
  x: number;
  y: number;
  rot: number;
  facing: number;
  skin: MonkeySkin;
  leftHand: Vec2;
  rightHand: Vec2;
  limbs: LimbState;
  leftAnchored?: boolean;
  rightAnchored?: boolean;
  hitFlash?: number;
  name?: string;
  hp?: number;
  maxHp?: number;
  isLocal?: boolean;
  escaped?: boolean;
  speech?: string | null;
  hasPickaxe?: boolean;
  swingAt?: number;
  time?: number;
  scale?: number;
}

function drawFurPattern(ctx: CanvasRenderingContext2D, r: number, skin: MonkeySkin): void {
  if (skin.pattern === 'solid') return;
  ctx.save();
  if (skin.pattern === 'stripes') {
    ctx.strokeStyle = 'rgba(0,0,0,0.26)';
    ctx.lineWidth = 3.5;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(-r * 0.9, i * 6.5 - 2);
      ctx.quadraticCurveTo(0, i * 6.5 + 3, r * 0.9, i * 6.5 - 2);
      ctx.stroke();
    }
  } else if (skin.pattern === 'spots') {
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    const pts = [[-9, -6, 4.5], [7, -8, 3.8], [-5, 9, 4.2], [9, 6, 5], [0, -1, 3]];
    for (const [px, py, pr] of pts) {
      ctx.beginPath(); ctx.arc(px, py, pr, 0, Math.PI * 2); ctx.fill();
    }
  } else if (skin.pattern === 'bandages') {
    ctx.strokeStyle = '#e5e0d5'; ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-r, -5); ctx.lineTo(r, 7);
    ctx.moveTo(-r * 0.8, 10); ctx.lineTo(r * 0.7, -9);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(130, 25, 25, 0.55)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-4, -2); ctx.lineTo(5, 4); ctx.stroke();
  } else if (skin.pattern === 'toxic') {
    ctx.strokeStyle = 'rgba(132, 204, 22, 0.72)'; ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-10, -12); ctx.lineTo(-2, -2); ctx.lineTo(8, -10);
    ctx.moveTo(-2, -2); ctx.lineTo(2, 11); ctx.moveTo(2, 5); ctx.lineTo(12, 9);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawHeadgear(ctx: CanvasRenderingContext2D, r: number, headgear: MonkeySkin['headgear'], t: number): void {
  if (headgear === 'none') return;
  ctx.save();
  if (headgear === 'gilla_cap') {
    ctx.strokeStyle = '#14171a'; ctx.lineWidth = 2;
    ctx.fillStyle = '#d4a626';
    ctx.beginPath(); ctx.arc(0, -6, r + 4.5, Math.PI, 0, false); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#b91c1c';
    ctx.beginPath(); ctx.moveTo(-r * 0.55, -7); ctx.quadraticCurveTo(-r * 0.45, -r - 8, 0, -r - 9); ctx.quadraticCurveTo(r * 0.45, -r - 8, r * 0.55, -7); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#c82323';
    ctx.beginPath(); ctx.roundRect(-r + 1, -10, (r - 1) * 2, 6, 3); ctx.fill(); ctx.stroke();
  } else if (headgear === 'santa_hat') {
    ctx.strokeStyle = '#1b1414'; ctx.lineWidth = 1.8;
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.moveTo(-r - 1, -10);
    ctx.quadraticCurveTo(-6, -r - 22, 12, -r - 14);
    ctx.quadraticCurveTo(22, -r - 8, 18, -10);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath(); ctx.roundRect(-r - 3, -14, (r + 3) * 2, 8, 4); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(17 + Math.sin(t * 4) * 1.5, -r - 11, 5.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  } else if (headgear === 'reindeer_antlers') {
    ctx.strokeStyle = '#6d4c3d'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    [-1, 1].forEach((side) => {
      ctx.beginPath();
      ctx.moveTo(side * 9, -r + 2);
      ctx.lineTo(side * 16, -r - 14);
      ctx.moveTo(side * 13, -r - 7); ctx.lineTo(side * 22, -r - 9);
      ctx.moveTo(side * 12, -r - 5); ctx.lineTo(side * 6, -r - 15);
      ctx.stroke();
    });
    ctx.fillStyle = '#dc2626';
    ctx.beginPath(); ctx.arc(0, -r + 1, 3.6, 0, Math.PI * 2); ctx.fill();
  } else if (headgear === 'xmas_star') {
    ctx.strokeStyle = '#eab308'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, -r + 2); ctx.lineTo(0, -r - 12); ctx.stroke();
    ctx.save();
    ctx.translate(0, -r - 16);
    ctx.rotate(Math.sin(t * 2.5) * 0.14);
    ctx.shadowColor = '#facc15'; ctx.shadowBlur = 12;
    ctx.fillStyle = '#fde047'; ctx.strokeStyle = '#854d0e'; ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const ang = (i * Math.PI) / 5 - Math.PI / 2;
      const rad = i % 2 === 0 ? 11 : 4.5;
      if (i === 0) ctx.moveTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
      else ctx.lineTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  } else if (headgear === 'helmet') {
    ctx.fillStyle = '#d4a635'; ctx.strokeStyle = '#1b1f22'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, -5, r + 3, Math.PI, 0, false); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#b58b25'; ctx.fillRect(-r - 5, -7, (r + 5) * 2, 5); ctx.strokeRect(-r - 5, -7, (r + 5) * 2, 5);
    ctx.fillStyle = '#e6f7f2'; ctx.beginPath(); ctx.arc(0, -13, 4.5, 0, Math.PI * 2); ctx.fill();
  } else if (headgear === 'cap') {
    ctx.fillStyle = '#b83c3c'; ctx.strokeStyle = '#1a1d1f'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, -5, r + 1.5, Math.PI, 0, false); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#912c2c'; ctx.beginPath(); ctx.roundRect(-r - 12, -8, 16, 6, 3); ctx.fill(); ctx.stroke();
  } else if (headgear === 'goggles') {
    ctx.strokeStyle = '#2e3438'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-r - 1, -8); ctx.lineTo(r + 1, -8); ctx.stroke();
    [-6.5, 6.5].forEach((gx) => {
      ctx.fillStyle = '#47555e'; ctx.strokeStyle = '#181c1e'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.arc(gx, -9, 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#9ad1c9'; ctx.beginPath(); ctx.arc(gx, -9, 3.8, 0, Math.PI * 2); ctx.fill();
    });
  } else if (headgear === 'bandana') {
    ctx.fillStyle = '#a82c2c'; ctx.fillRect(-r - 1, -13, (r + 1) * 2, 7);
    ctx.strokeStyle = '#1a1d1f'; ctx.lineWidth = 1.5; ctx.strokeRect(-r - 1, -13, (r + 1) * 2, 7);
    ctx.beginPath(); ctx.moveTo(-r, -11); ctx.lineTo(-r - 10, -16 + Math.sin(t * 7) * 2); ctx.lineTo(-r - 8, -7 + Math.cos(t * 7) * 2); ctx.closePath(); ctx.fill();
  } else if (headgear === 'antenna') {
    ctx.strokeStyle = '#475559'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(0, -r); ctx.quadraticCurveTo(6, -r - 8, 2, -r - 16); ctx.stroke();
    ctx.fillStyle = Math.sin(t * 8) > 0 ? '#f59e0b' : '#b45309';
    ctx.beginPath(); ctx.arc(2, -r - 16, 4.2, 0, Math.PI * 2); ctx.fill();
  } else if (headgear === 'crown') {
    ctx.fillStyle = '#e5b842'; ctx.strokeStyle = '#5c400b'; ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-11, -r + 2); ctx.lineTo(-12, -r - 10); ctx.lineTo(-5, -r - 4);
    ctx.lineTo(0, -r - 13); ctx.lineTo(5, -r - 4); ctx.lineTo(12, -r - 10); ctx.lineTo(11, -r + 2);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  } else if (headgear === 'headphones') {
    ctx.strokeStyle = '#2b3036'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, -2, r + 2, Math.PI * 1.05, Math.PI * -0.05, false); ctx.stroke();
    ctx.fillStyle = '#c8a438';
    ctx.beginPath(); ctx.roundRect(-r - 5, -5, 7, 13, 3); ctx.roundRect(r - 2, -5, 7, 13, 3); ctx.fill();
  } else if (headgear === 'mask') {
    ctx.fillStyle = '#e5e9e7'; ctx.strokeStyle = '#384247'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.roundRect(-11, 2, 22, 11, 3); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#526066'; ctx.beginPath(); ctx.arc(0, 7.5, 3.2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

export function drawMonkeyEyes(ctx: CanvasRenderingContext2D, eyeStyle: MonkeySkin['eyes'], dead = false): void {
  if (dead) {
    ctx.strokeStyle = '#111315'; ctx.lineWidth = 2.6;
    [-6.2, 6.2].forEach((ex) => {
      ctx.beginPath(); ctx.moveTo(ex - 3.5, -5.5); ctx.lineTo(ex + 3.5, 1.5);
      ctx.moveTo(ex + 3.5, -5.5); ctx.lineTo(ex - 3.5, 1.5); ctx.stroke();
    });
    return;
  }
  if (eyeStyle === 'visor') {
    ctx.fillStyle = '#1a2026'; ctx.strokeStyle = '#c8a438'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.roundRect(-12, -7, 24, 9, 3); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(125, 211, 198, 0.78)'; ctx.fillRect(-9, -4.5, 18, 3.5);
    return;
  }
  [-6.2, 6.2].forEach((ex, i) => {
    if (eyeStyle === 'patch' && i === 0) {
      ctx.strokeStyle = '#14171a'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-13, -7); ctx.lineTo(4, 1); ctx.stroke();
      ctx.fillStyle = '#14171a'; ctx.beginPath(); ctx.ellipse(ex, -2, 5.2, 4.2, -0.1, 0, Math.PI * 2); ctx.fill();
      return;
    }
    const rX = eyeStyle === 'scared' ? 5.2 : eyeStyle === 'crazy' && i === 1 ? 5.6 : 4.8;
    const rY = eyeStyle === 'scared' ? 5.6 : 5.0;
    ctx.fillStyle = '#f8fafc'; ctx.strokeStyle = '#1a1d1f'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.ellipse(ex, -2.5, rX, rY, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    const pr = eyeStyle === 'scared' ? 2.2 : eyeStyle === 'crazy' ? (i === 0 ? 1.8 : 3.4) : 3.2;
    ctx.fillStyle = '#090b0d'; ctx.beginPath(); ctx.arc(ex + (eyeStyle === 'crazy' ? (i === 0 ? -1 : 1) : 0.2), -1.6, pr, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.65)'; ctx.beginPath(); ctx.arc(ex - 1, -3.4, 1.1, 0, Math.PI * 2); ctx.fill();
    if (eyeStyle === 'angry') {
      ctx.strokeStyle = '#181a1c'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(ex - 5, i === 0 ? -8 : -4); ctx.lineTo(ex + 5, i === 0 ? -4 : -8); ctx.stroke();
    }
  });
}

export function drawMonkeyHead(
  ctx: CanvasRenderingContext2D,
  skin: MonkeySkin,
  x: number,
  y: number,
  rot: number,
  facing: number,
  t: number,
  dead = false
): void {
  const r = 17.5;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(facing >= 0 ? 1 : -1, 1);

  [-r + 1.5, r - 1.5].forEach((ex) => {
    ctx.fillStyle = skin.faceColor; ctx.strokeStyle = '#14171a'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.ellipse(ex, -1, 4.8, 6.8, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  });

  ctx.fillStyle = skin.furColor; ctx.strokeStyle = '#14171a'; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.roundRect(-r, -r, r * 2, r * 2.05, 14); ctx.fill();
  ctx.save(); ctx.clip(); drawFurPattern(ctx, r, skin); ctx.restore();
  ctx.stroke();

  ctx.fillStyle = skin.faceColor;
  ctx.beginPath(); ctx.roundRect(-13.5, -10.5, 27, 26.5, [10, 10, 12, 12]); ctx.fill();

  ctx.save(); ctx.translate(0, -1.5); drawMonkeyEyes(ctx, skin.eyes, dead); ctx.restore();

  ctx.fillStyle = '#212426';
  ctx.beginPath(); ctx.arc(-2.5, 3.2, 1.35, 0, Math.PI * 2); ctx.arc(2.5, 3.2, 1.35, 0, Math.PI * 2); ctx.fill();

  if (dead) {
    ctx.fillStyle = '#110b0b'; ctx.beginPath(); ctx.roundRect(-7, 6.5, 14, 6.5, 3); ctx.fill();
    ctx.fillStyle = '#8b3a44'; ctx.beginPath(); ctx.ellipse(0, 12, 4.5, 2.2, 0, Math.PI, 0, false); ctx.fill();
  } else {
    ctx.strokeStyle = '#1e2224'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-6.5, 9.2); ctx.quadraticCurveTo(0, 10.6, 6.5, 9.2); ctx.stroke();
  }

  drawHeadgear(ctx, r, skin.headgear, t);
  ctx.restore();
}

function drawPickaxe(ctx: CanvasRenderingContext2D, hand: Vec2, facing: number, swingAt: number): void {
  const age = Date.now() - swingAt;
  const swingAngle = age < 220 ? Math.sin((age / 220) * Math.PI) * 1.15 : 0;
  ctx.save();
  ctx.translate(hand.x, hand.y);
  ctx.rotate((facing >= 0 ? -0.45 : 0.45) + swingAngle * facing);
  ctx.fillStyle = '#8a5a32'; ctx.strokeStyle = '#1b140d'; ctx.lineWidth = 2;
  ctx.fillRect(-3, -34, 6, 36); ctx.strokeRect(-3, -34, 6, 36);
  ctx.fillStyle = '#cbd5e1';
  ctx.beginPath(); ctx.moveTo(-18, -28); ctx.quadraticCurveTo(0, -40, 18, -28); ctx.lineTo(15, -23); ctx.quadraticCurveTo(0, -32, -15, -23); ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.restore();
}

function drawArm(
  ctx: CanvasRenderingContext2D,
  shoulder: Vec2,
  target: Vec2,
  skin: MonkeySkin,
  bendDir: number,
  anchored: boolean,
  isRight: boolean
): void {
  const elbow = solveTwoBoneIK(shoulder, target, 54, 58, bendDir);
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.strokeStyle = '#111417'; ctx.lineWidth = 19;
  ctx.beginPath(); ctx.moveTo(shoulder.x, shoulder.y); ctx.lineTo(elbow.x, elbow.y); ctx.lineTo(target.x, target.y); ctx.stroke();
  ctx.strokeStyle = skin.furColor; ctx.lineWidth = 14;
  ctx.beginPath(); ctx.moveTo(shoulder.x, shoulder.y); ctx.lineTo(elbow.x, elbow.y); ctx.lineTo(target.x, target.y); ctx.stroke();

  if (skin.outfit === 'labcoat') {
    ctx.strokeStyle = '#eff2f0'; ctx.lineWidth = 15;
    ctx.beginPath(); ctx.moveTo(shoulder.x, shoulder.y); ctx.lineTo((shoulder.x + elbow.x) * 0.52, (shoulder.y + elbow.y) * 0.52); ctx.stroke();
  }

  const ang = Math.atan2(target.y - elbow.y, target.x - elbow.x);
  ctx.save();
  ctx.translate(target.x, target.y); ctx.rotate(ang);
  ctx.fillStyle = anchored ? '#d9a426' : skin.furColor;
  ctx.strokeStyle = '#111417'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.roundRect(-7, -9, 18, 18, 7); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(2, isRight ? -10 : 10, 5.5, 3.6, isRight ? -0.6 : 0.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = anchored ? '#fef08a' : skin.faceColor;
  ctx.beginPath(); ctx.ellipse(2.5, 0, 5.8, 5.6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  if (anchored) {
    ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(target.x, target.y, 15, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
}

export function drawMonkey(ctx: CanvasRenderingContext2D, opts: DrawMonkeyOptions): void {
  const {
    x, y, rot, facing, skin, leftHand, rightHand, limbs,
    leftAnchored = false, rightAnchored = false, hitFlash = 0,
    name, hp, maxHp = 100, isLocal = false, escaped = false,
    speech = null, hasPickaxe = false, swingAt = 0, time = 0, scale = 1,
  } = opts;

  ctx.save();
  if (escaped) ctx.globalAlpha = 0.55;

  const leftShoulder: Vec2 = { x: x - 16 * facing, y: y - 5 };
  const rightShoulder: Vec2 = { x: x + 16 * facing, y: y - 5 };

  if (limbs.leftArm) drawArm(ctx, leftShoulder, leftHand, skin, -facing, leftAnchored, false);

  ctx.save();
  ctx.translate(x, y); ctx.rotate(rot); ctx.scale(scale, scale);

  ctx.fillStyle = hitFlash > 0 ? '#ef4444' : skin.furColor;
  ctx.strokeStyle = '#111417'; ctx.lineWidth = 2.8;
  ctx.beginPath();
  if (limbs.torsoIntact) {
    ctx.moveTo(-21, -8); ctx.quadraticCurveTo(-22, -17, 0, -17); ctx.quadraticCurveTo(22, -17, 21, -8);
    ctx.lineTo(17, 17); ctx.quadraticCurveTo(16, 22, 9, 22); ctx.lineTo(-9, 22); ctx.quadraticCurveTo(-16, 22, -17, 17); ctx.closePath();
  } else {
    ctx.moveTo(-21, -8); ctx.quadraticCurveTo(-22, -17, 0, -17); ctx.quadraticCurveTo(22, -17, 21, -8);
    ctx.lineTo(18, 5); ctx.lineTo(8, 1); ctx.lineTo(0, 7); ctx.lineTo(-9, 1); ctx.lineTo(-18, 6); ctx.closePath();
  }
  ctx.fill();
  ctx.save(); ctx.clip(); drawFurPattern(ctx, 22, skin); ctx.restore();
  ctx.stroke();

  ctx.fillStyle = skin.faceColor;
  ctx.beginPath(); ctx.roundRect(-10.5, -5, 21, limbs.torsoIntact ? 24 : 9, 9); ctx.fill();

  if (skin.outfit === 'labcoat') {
    ctx.fillStyle = '#edf1ef'; ctx.strokeStyle = '#2f373a'; ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-19, -12); ctx.lineTo(-7, -12); ctx.lineTo(-6, 20); ctx.lineTo(-16, 19); ctx.closePath();
    ctx.moveTo(19, -12); ctx.lineTo(7, -12); ctx.lineTo(6, 20); ctx.lineTo(16, 19); ctx.closePath();
    ctx.fill(); ctx.stroke();
  } else if (skin.outfit === 'xmas_scarf') {
    ctx.fillStyle = '#dc2626';
    ctx.beginPath(); ctx.roundRect(-17, -15, 34, 8, 3); ctx.fill();
    ctx.fillStyle = '#16a34a';
    for (let sx = -13; sx <= 10; sx += 9) ctx.fillRect(sx, -15, 4, 8);
    ctx.fillStyle = '#dc2626'; ctx.fillRect(facing * 6, -9, 7, 18);
    ctx.fillStyle = '#16a34a'; ctx.fillRect(facing * 6, -3, 7, 4); ctx.fillRect(facing * 6, 4, 7, 4);
    ctx.fillStyle = '#f8fafc'; ctx.fillRect(facing * 6, 8, 7, 2.5);
  } else if (skin.outfit === 'tie') {
    ctx.fillStyle = '#991b1b';
    ctx.beginPath(); ctx.moveTo(-3, -10); ctx.lineTo(3, -10); ctx.lineTo(4, 8); ctx.lineTo(0, 14); ctx.lineTo(-4, 8); ctx.closePath(); ctx.fill();
  } else if (skin.outfit === 'collar') {
    ctx.strokeStyle = '#d4a635'; ctx.lineWidth = 4.2;
    ctx.beginPath(); ctx.moveTo(-14, -12); ctx.quadraticCurveTo(0, -8, 14, -12); ctx.stroke();
    ctx.fillStyle = '#262d30'; ctx.beginPath(); ctx.arc(0, -8, 4.2, 0, Math.PI * 2); ctx.fill();
  } else if (skin.outfit === 'vest') {
    ctx.fillStyle = '#d98a1c'; ctx.strokeStyle = '#1b1f22'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.roundRect(-16, -9, 32, 24, 5); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f1f5f4'; ctx.fillRect(-15, 3, 30, 3.5);
  } else if (skin.outfit === 'scarf') {
    ctx.fillStyle = '#1f6f66'; ctx.beginPath(); ctx.roundRect(-16, -15, 32, 7.5, 3); ctx.fill();
    ctx.fillRect(facing * 5, -10, 6, 16);
  }

  const drawStump = (sx: number, sy: number, phase: number) => {
    ctx.fillStyle = '#7f1d1d'; ctx.strokeStyle = '#120808'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(sx, sy, 7.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f2ece1'; ctx.beginPath(); ctx.arc(sx, sy, 2.8, 0, Math.PI * 2); ctx.fill();
    const drip = (time * 3.5 + phase) % 1;
    ctx.fillStyle = '#dc2626'; ctx.beginPath(); ctx.arc(sx, sy + 5 + drip * 11, 2.8 * (1 - drip * 0.45), 0, Math.PI * 2); ctx.fill();
  };

  if (!limbs.leftArm) drawStump(-19, -6, 0.2);
  if (!limbs.rightArm) drawStump(19, -6, 0.7);

  if (limbs.head) {
    drawMonkeyHead(ctx, skin, 0, -25, rot * 0.22, facing, time, false);
  } else {
    ctx.fillStyle = '#7f1d1d'; ctx.beginPath(); ctx.ellipse(0, -16, 10, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f2ece1'; ctx.beginPath(); ctx.arc(0, -18, 3.6, 0, Math.PI * 2); ctx.fill();
  }

  ctx.restore();

  if (limbs.rightArm) {
    drawArm(ctx, rightShoulder, rightHand, skin, facing, rightAnchored, true);
    if (hasPickaxe) drawPickaxe(ctx, rightHand, facing, swingAt);
  }

  if (name) {
    ctx.save();
    ctx.font = '600 12px "DM Sans", sans-serif'; ctx.textAlign = 'center';
    const labelY = y - 58;
    const tw = ctx.measureText(name).width;
    ctx.fillStyle = 'rgba(20, 26, 28, 0.82)';
    ctx.beginPath(); ctx.roundRect(x - tw / 2 - 7, labelY - 12, tw + 14, 18, 4); ctx.fill();
    ctx.fillStyle = isLocal ? '#facc15' : '#f1f5f4';
    ctx.fillText(name, x, labelY + 1);

    if (typeof hp === 'number' && hp < maxHp) {
      const bw = 42;
      const ratio = Math.max(0, Math.min(1, hp / maxHp));
      ctx.fillStyle = 'rgba(20,26,28,0.85)'; ctx.fillRect(x - bw / 2, labelY + 8, bw, 4.5);
      ctx.fillStyle = ratio > 0.5 ? '#d4a626' : '#dc2626'; ctx.fillRect(x - bw / 2, labelY + 8, bw * ratio, 4.5);
    }

    if (speech) {
      ctx.font = '500 12px "DM Sans", sans-serif';
      const clipped = speech.length > 42 ? `${speech.slice(0, 42)}…` : speech;
      const bw = Math.max(46, ctx.measureText(clipped).width + 18);
      const by = labelY - 38;
      ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#252e32'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.roundRect(x - bw / 2, by, bw, 24, 6); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#121618'; ctx.fillText(clipped, x, by + 16);
    }
    ctx.restore();
  }
  ctx.restore();
}

// ============================================================
// MONSTER WEAPON ARMS & VARIANTS
// ============================================================

function drawMonsterWeapon(
  ctx: CanvasRenderingContext2D,
  variant: MonsterVariant,
  hand: Vec2,
  facing: number,
  time: number,
  attacking: boolean
): void {
  if (variant === 'normal') return;
  ctx.save();
  ctx.translate(hand.x, hand.y);
  ctx.scale(facing >= 0 ? 1 : -1, 1);
  if (attacking) ctx.rotate(0.45);

  if (variant === 'blade') {
    ctx.fillStyle = '#334155'; ctx.fillRect(-6, -6, 16, 12);
    ctx.fillStyle = '#cbd5e1'; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(10, -7); ctx.lineTo(56, 0); ctx.lineTo(10, 7); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#b91c1c';
    ctx.beginPath(); ctx.moveTo(32, -3.5); ctx.lineTo(56, 0); ctx.lineTo(32, 3.5); ctx.closePath(); ctx.fill();
  } else if (variant === 'chainsaw') {
    ctx.fillStyle = '#b91c1c'; ctx.strokeStyle = '#111417'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(-8, -11, 24, 22, 4); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#64748b';
    ctx.beginPath(); ctx.roundRect(14, -6, 46, 12, 5); ctx.fill(); ctx.stroke();
    const offset = (time * 90) % 10;
    ctx.fillStyle = '#e2e8f0';
    for (let tx = 14 + offset; tx < 56; tx += 10) {
      ctx.beginPath(); ctx.moveTo(tx, -6); ctx.lineTo(tx + 4, -12); ctx.lineTo(tx + 7, -6); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(tx, 6); ctx.lineTo(tx + 4, 12); ctx.lineTo(tx + 7, 6); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#991b1b'; ctx.fillRect(42, -5, 16, 10);
  } else if (variant === 'hammer') {
    ctx.fillStyle = '#5c4033'; ctx.strokeStyle = '#14171a'; ctx.lineWidth = 2;
    ctx.fillRect(-4, -4, 46, 8); ctx.strokeRect(-4, -4, 46, 8);
    ctx.fillStyle = '#475569';
    ctx.beginPath(); ctx.roundRect(32, -20, 22, 40, 4); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#d97706'; ctx.fillRect(34, -18, 18, 5);
  } else if (variant === 'harpoon') {
    ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(54, 0); ctx.stroke();
    ctx.fillStyle = '#e2e8f0'; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(64, 0); ctx.lineTo(44, -10); ctx.lineTo(49, 0); ctx.lineTo(44, 10);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#0ea5e9'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-6, 2); ctx.quadraticCurveTo(18, 16, 36, 0); ctx.stroke();
  } else if (variant === 'pickaxe') {
    ctx.fillStyle = '#7c4d25'; ctx.strokeStyle = '#14171a'; ctx.lineWidth = 2;
    ctx.fillRect(-4, -4, 42, 8); ctx.strokeRect(-4, -4, 42, 8);
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.moveTo(30, -24); ctx.quadraticCurveTo(50, 0, 30, 24);
    ctx.lineTo(25, 19); ctx.quadraticCurveTo(38, 0, 25, -19);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#a855f7';
    ctx.beginPath(); ctx.arc(38, 0, 3.2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

export function drawInfectedMonster(ctx: CanvasRenderingContext2D, m: MonsterState, time: number): void {
  const { x, y, facing, rot, leftHand, rightHand, jawOpen, mode, rage, isGretter, variant = 'normal' } = m;

  // GRETTER ONLY appears inside the dark caves (x >= DEEP_MINE_ZONE.x)
  if (isGretter) {
    if (x < DEEP_MINE_ZONE.x - 10) return;
    const alpha = Math.max(0, Math.min(1, m.stalkAlpha ?? 0.35));
    if (alpha < 0.04) return;
    ctx.save();
    ctx.globalAlpha = alpha;

    const drawVoidArm = (shoulder: Vec2, target: Vec2, bend: number) => {
      const elbow = solveTwoBoneIK(shoulder, target, 84, 88, bend);
      ctx.save();
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#020203'; ctx.lineWidth = 12;
      ctx.beginPath(); ctx.moveTo(shoulder.x, shoulder.y); ctx.lineTo(elbow.x, elbow.y); ctx.lineTo(target.x, target.y); ctx.stroke();
      ctx.lineWidth = 2.2;
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath(); ctx.moveTo(target.x, target.y);
        ctx.lineTo(target.x + facing * 22 + Math.sin(time * 18 + i) * 3, target.y + i * 7); ctx.stroke();
      }
      ctx.restore();
    };

    drawVoidArm({ x: x - 10 * facing, y: y - 34 }, leftHand, -facing);
    ctx.save();
    const jitterX = mode === 'lunge' ? Math.sin(time * 42) * 2.5 : Math.sin(time * 6) * 0.6;
    const jitterY = mode === 'lunge' ? Math.cos(time * 36) * 2.5 : 0;
    ctx.translate(x + jitterX, y + jitterY);
    ctx.rotate(rot);

    ctx.fillStyle = '#030304';
    ctx.beginPath(); ctx.ellipse(0, -18, 17, 56, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(facing * 4, -68, 20, 26, 0, 0, Math.PI * 2); ctx.fill();

    ctx.shadowColor = '#ffffff'; ctx.shadowBlur = mode === 'lunge' ? 24 : 14;
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.ellipse(facing * 4 - 6.5, -70, 3.8, 5.4, -0.08, 0, Math.PI * 2);
    ctx.ellipse(facing * 4 + 6.5, -70, 3.8, 5.4, 0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.restore();

    drawVoidArm({ x: x + 10 * facing, y: y - 34 }, rightHand, facing);
    ctx.restore();
    return;
  }

  const auraR = 78 + rage * 28 + (mode === 'lunge' ? 24 : 0);
  const grad = ctx.createRadialGradient(x, y, 8, x, y, auraR);
  grad.addColorStop(0, `rgba(185, 28, 28, ${mode === 'lunge' ? 0.28 : 0.12 + rage * 0.06})`);
  grad.addColorStop(1, 'rgba(185, 28, 28, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(x, y, auraR, 0, Math.PI * 2); ctx.fill();

  const drawSpindlyArm = (shoulder: Vec2, target: Vec2, bend: number, withWeapon: boolean) => {
    const elbow = solveTwoBoneIK(shoulder, target, 72, 78, bend);
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = '#141618'; ctx.lineWidth = 14;
    ctx.beginPath(); ctx.moveTo(shoulder.x, shoulder.y); ctx.lineTo(elbow.x, elbow.y); ctx.lineTo(target.x, target.y); ctx.stroke();
    ctx.strokeStyle = '#606669'; ctx.lineWidth = 9;
    ctx.beginPath(); ctx.moveTo(shoulder.x, shoulder.y); ctx.lineTo(elbow.x, elbow.y); ctx.lineTo(target.x, target.y); ctx.stroke();
    ctx.strokeStyle = '#991b1b'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(shoulder.x, shoulder.y); ctx.lineTo(elbow.x, elbow.y); ctx.lineTo(target.x, target.y); ctx.stroke();
    ctx.fillStyle = '#4c5254'; ctx.strokeStyle = '#141618'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(elbow.x, elbow.y, 6.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    if (withWeapon) {
      drawMonsterWeapon(ctx, variant, target, facing, time, mode === 'lunge' || Date.now() - m.attackAt < 260);
    } else {
      ctx.fillStyle = '#3f4547';
      ctx.beginPath(); ctx.arc(target.x, target.y, 9.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#991b1b'; ctx.lineWidth = 2.4;
      for (let c = -1; c <= 1; c++) {
        ctx.beginPath();
        ctx.moveTo(target.x + facing * 7, target.y + c * 5);
        ctx.lineTo(target.x + facing * 23, target.y + c * 9 + 5);
        ctx.stroke();
      }
    }
    ctx.restore();
  };

  drawSpindlyArm({ x: x - 11 * facing, y: y - 24 }, leftHand, -facing, false);

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(facing >= 0 ? 1 : -1, 1);

  if (variant === 'pickaxe') {
    const legStride = Math.abs(m.vx) > 20 ? Math.sin(time * 14) * 14 : 0;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#141618'; ctx.lineWidth = 13;
    ctx.beginPath();
    ctx.moveTo(-6, 18); ctx.lineTo(-10 + legStride, 42); ctx.lineTo(-4 + legStride, 54);
    ctx.moveTo(4, 18); ctx.lineTo(8 - legStride, 42); ctx.lineTo(14 - legStride, 54);
    ctx.stroke();
    ctx.strokeStyle = '#52585c'; ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(-6, 18); ctx.lineTo(-10 + legStride, 42); ctx.lineTo(-4 + legStride, 54);
    ctx.moveTo(4, 18); ctx.lineTo(8 - legStride, 42); ctx.lineTo(14 - legStride, 54);
    ctx.stroke();
    ctx.fillStyle = '#27272a';
    ctx.fillRect(-10 + legStride, 51, 15, 7);
    ctx.fillRect(8 - legStride, 51, 15, 7);
  }

  ctx.fillStyle = '#4f5558'; ctx.strokeStyle = '#111417'; ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(-11, -34); ctx.quadraticCurveTo(10, -37, 13, -24); ctx.lineTo(10, -4);
  ctx.quadraticCurveTo(4, 10, 6, 22); ctx.lineTo(-9, 22); ctx.quadraticCurveTo(-13, 6, -15, -14); ctx.closePath();
  ctx.fill(); ctx.stroke();

  ctx.fillStyle = '#3b4042';
  for (let i = 0; i < 4; i++) {
    const sy = -28 + i * 11;
    ctx.beginPath(); ctx.moveTo(-14, sy); ctx.lineTo(-21, sy - 3); ctx.lineTo(-14, sy + 5); ctx.closePath(); ctx.fill();
  }
  ctx.strokeStyle = '#d1d5db'; ctx.lineWidth = 2;
  for (let r = 0; r < 4; r++) {
    const ry = -22 + r * 6.5;
    ctx.beginPath(); ctx.moveTo(-5, ry); ctx.quadraticCurveTo(4, ry + 1.5, 9 - r * 0.6, ry - 0.8); ctx.stroke();
  }
  ctx.strokeStyle = '#b91c1c'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-2, -16); ctx.lineTo(6, 4); ctx.stroke();
  ctx.strokeStyle = '#4a5053'; ctx.lineWidth = 8;
  ctx.beginPath(); ctx.moveTo(2, -32); ctx.lineTo(8, -46); ctx.stroke();

  const twitchX = Math.sin(time * 28) * (mode === 'lunge' ? 2.4 : 0.7);
  const twitchY = Math.cos(time * 24) * (mode === 'lunge' ? 2 : 0.5);
  ctx.save();
  ctx.translate(9 + twitchX, -52 + twitchY);
  ctx.fillStyle = '#4a5053'; ctx.strokeStyle = '#111417'; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.ellipse(-14, -4, 5.5, 8, -0.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#606669'; ctx.beginPath(); ctx.ellipse(0, -2, 16, 19, 0.1, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

  if (variant === 'pickaxe') {
    ctx.fillStyle = '#4c1d95'; ctx.beginPath(); ctx.arc(0, -10, 17, Math.PI, 0, false); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#e879f9'; ctx.beginPath(); ctx.arc(10, -14, 4, 0, Math.PI * 2); ctx.fill();
  }

  const eyePulse = 0.78 + Math.sin(time * 18) * 0.22;
  ctx.fillStyle = '#090a0b';
  ctx.beginPath(); ctx.ellipse(-1, -6, 5.5, 4.8, -0.2, 0, Math.PI * 2); ctx.ellipse(10, -7, 5, 4.4, 0.16, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = `rgba(239, 68, 68, ${eyePulse})`;
  ctx.beginPath(); ctx.arc(0, -6, 2.3, 0, Math.PI * 2); ctx.arc(10.5, -7, 2.2, 0, Math.PI * 2); ctx.fill();

  const jawDrop = 7 + jawOpen * 19;
  ctx.fillStyle = '#1a0606'; ctx.strokeStyle = '#111417'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(-6, 4, 21, jawDrop, [2, 2, 7, 7]); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ececec';
  for (let i = 0; i < 4; i++) {
    const fx = -3 + i * 5;
    ctx.beginPath(); ctx.moveTo(fx, 4); ctx.lineTo(fx + 1.8, 10.5); ctx.lineTo(fx + 3.6, 4); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(fx, 4 + jawDrop); ctx.lineTo(fx + 1.6, 4 + jawDrop - 5); ctx.lineTo(fx + 3.4, 4 + jawDrop); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  ctx.restore();

  drawSpindlyArm({ x: x + 11 * facing, y: y - 24 }, rightHand, facing, variant !== 'normal');
}

export function drawMonsterPreview(ctx: CanvasRenderingContext2D, variant: MonsterVariant, w: number, h: number, time: number): void {
  ctx.clearRect(0, 0, w, h);
  ctx.save();
  ctx.translate(w / 2 - 12, h / 2 + 12);
  ctx.scale(0.82, 0.82);
  drawInfectedMonster(ctx, {
    x: 0, y: 0, vx: 60, vy: 0, facing: 1, rot: 0,
    leftHand: { x: -34, y: 12 }, rightHand: { x: 42, y: 4 },
    targetId: null, mode: 'patrol', rage: 0, roarAt: 0, attackAt: 0, shieldHitAt: 0,
    lastAttackType: null, jawOpen: 0.25, isGretter: false, controlledBy: null, variant,
  }, time);
  ctx.restore();
}

// ============================================================
// NEW PALE ARMLESS BACKROOMS ENTITY (STOMPS WITH FEET!)
// ============================================================

function drawPaleArmlessEntity(ctx: CanvasRenderingContext2D, st: PaleStomperState, time: number): void {
  if (!st.active) return;
  const stompAge = Date.now() - st.stompAt;
  const stompLift = stompAge < 280 ? Math.sin((stompAge / 280) * Math.PI) * 18 : 0;
  const walk = Math.abs(st.vx) > 12 ? Math.sin(time * 9.5) : 0;

  ctx.save();
  ctx.translate(st.x, st.y);
  ctx.scale(st.facing >= 0 ? 1 : -1, 1);

  // Subtle cold aura
  const g = ctx.createRadialGradient(0, -35, 10, 0, -35, 90);
  g.addColorStop(0, 'rgba(241, 245, 249, 0.24)');
  g.addColorStop(1, 'rgba(241, 245, 249, 0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(0, -35, 90, 0, Math.PI * 2); ctx.fill();

  // Heavy muscular stomping legs & big bare feet (NO ARMS!)
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#9ca3af'; ctx.lineWidth = 17;
  ctx.beginPath();
  ctx.moveTo(-10, -4); ctx.lineTo(-14 + walk * 16, 26 - stompLift); ctx.lineTo(-10 + walk * 18, 46 - stompLift);
  ctx.moveTo(10, -4); ctx.lineTo(14 - walk * 16, 26); ctx.lineTo(18 - walk * 18, 46);
  ctx.stroke();

  ctx.strokeStyle = '#f1f0ea'; ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.moveTo(-10, -4); ctx.lineTo(-14 + walk * 16, 26 - stompLift); ctx.lineTo(-10 + walk * 18, 46 - stompLift);
  ctx.moveTo(10, -4); ctx.lineTo(14 - walk * 16, 26); ctx.lineTo(18 - walk * 18, 46);
  ctx.stroke();

  // Huge flat pale feet for stomping
  ctx.fillStyle = '#e5e2d9'; ctx.strokeStyle = '#6b7280'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(-20 + walk * 18, 42 - stompLift, 28, 12, 4); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.roundRect(6 - walk * 18, 42, 28, 12, 4); ctx.fill(); ctx.stroke();

  // Tall pale boneless armless torso
  ctx.fillStyle = '#f4f3ee'; ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.ellipse(0, -34, 18, 38, 0, 0, Math.PI * 2);
  ctx.fill(); ctx.stroke();

  // Faint ribcage creases
  ctx.strokeStyle = 'rgba(100,116,139,0.45)'; ctx.lineWidth = 1.6;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath(); ctx.arc(2, -46 + i * 9, 10, 0.2, Math.PI - 0.2); ctx.stroke();
  }

  // Elongated pale head with deep hollow eyes
  ctx.fillStyle = '#f8f7f2'; ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.ellipse(3, -84, 16, 22, 0.08, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

  ctx.fillStyle = '#09090b';
  ctx.beginPath();
  ctx.ellipse(1, -88, 3.8, 5.2, -0.1, 0, Math.PI * 2);
  ctx.ellipse(11, -87, 3.8, 5.2, 0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath(); ctx.ellipse(6, -73, 4.5, 2.2, 0, 0, Math.PI * 2); ctx.fill();

  ctx.restore();
}

// ============================================================
// TWO SCIENTIST MONKEYS IN THE BACKROOMS PHOTO (Secret Computer!)
// ============================================================

export function drawScientistsBackroomsPhoto(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  // Yellow Backrooms hallway background
  ctx.fillStyle = '#d4c98e';
  ctx.fillRect(0, 0, w, h);

  // Perspective wallpaper walls
  ctx.fillStyle = '#c2b574';
  ctx.fillRect(0, h * 0.62, w, h * 0.38);
  ctx.fillStyle = '#dfd59b';
  for (let x = 0; x < w; x += Math.max(12, Math.floor(w / 14))) {
    ctx.fillRect(x, 0, Math.max(3, Math.floor(w / 45)), h * 0.62);
  }

  // Harsh fluorescent ceiling panels
  ctx.fillStyle = '#fef9c3';
  ctx.fillRect(w * 0.18, h * 0.04, w * 0.22, h * 0.06);
  ctx.fillRect(w * 0.6, h * 0.04, w * 0.22, h * 0.06);

  // Back wall corner line
  ctx.strokeStyle = 'rgba(92, 82, 40, 0.45)';
  ctx.lineWidth = Math.max(1, w * 0.006);
  ctx.strokeRect(w * 0.28, h * 0.16, w * 0.44, h * 0.46);

  // Draw two Gilla scientist monkeys wearing white lab coats!
  const scale = Math.max(0.28, w / 340);
  const s1: MonkeySkin = { ...DEFAULT_SKIN, furColor: '#1e3a8a', outfit: 'labcoat', headgear: 'goggles', eyes: 'scared' };
  const s2: MonkeySkin = { ...DEFAULT_SKIN, furColor: '#374151', outfit: 'labcoat', headgear: 'none', eyes: 'normal' };

  const yPos = h * 0.61;
  ctx.save();
  ctx.translate(w * 0.36, yPos);
  ctx.scale(scale, scale);
  drawMonkey(ctx, {
    x: 0, y: 0, rot: -0.05, facing: 1, skin: s1,
    leftHand: { x: -34, y: 20 }, rightHand: { x: 32, y: 12 },
    limbs: { head: true, leftArm: true, rightArm: true, torsoIntact: true, legs: true },
  });
  ctx.restore();

  ctx.save();
  ctx.translate(w * 0.64, yPos);
  ctx.scale(scale, scale);
  drawMonkey(ctx, {
    x: 0, y: 0, rot: 0.04, facing: -1, skin: s2,
    leftHand: { x: -30, y: 14 }, rightHand: { x: 36, y: 22 },
    limbs: { head: true, leftArm: true, rightArm: true, torsoIntact: true, legs: true },
  });
  ctx.restore();

  // Subtle faded polaroid timestamp & grain
  if (w >= 140) {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(0, h - 24, w, 24);
    ctx.fillStyle = '#fde68a';
    ctx.font = '600 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText('ARCHIVO: EXP-BACKROOMS_02.JPG', 10, h - 8);
  }
}

// ============================================================
// ~2X LARGER MUTANT DOG (Poolrooms Don't Splash!)
// ============================================================

function drawMutantDog(ctx: CanvasRenderingContext2D, dog: MutantDogState, time: number): void {
  if (!dog.active) return;
  ctx.save();
  ctx.translate(dog.x, dog.y - 26);
  ctx.scale((dog.facing >= 0 ? 1 : -1) * 2.05, 2.05);

  // Dark menacing shadow glow
  const g = ctx.createRadialGradient(8, 0, 6, 8, 0, 56);
  g.addColorStop(0, 'rgba(185, 28, 28, 0.38)');
  g.addColorStop(1, 'rgba(185, 28, 28, 0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(8, 0, 56, 0, Math.PI * 2); ctx.fill();

  ctx.fillStyle = '#383d40'; ctx.strokeStyle = '#120b0b'; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.ellipse(0, 0, 36, 17, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

  // Spine ridges
  ctx.fillStyle = '#1f2426';
  for (let rx = -24; rx <= 18; rx += 9) {
    ctx.beginPath(); ctx.moveTo(rx - 4, -14); ctx.lineTo(rx, -23); ctx.lineTo(rx + 4, -14); ctx.closePath(); ctx.fill();
  }

  const stride = Math.sin(time * 30) * 16;
  ctx.strokeStyle = '#2d3234'; ctx.lineWidth = 8; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-22, 8); ctx.lineTo(-22 + stride, 28); ctx.moveTo(20, 8); ctx.lineTo(20 - stride, 28); ctx.stroke();
  ctx.fillStyle = '#4e5457'; ctx.beginPath(); ctx.ellipse(32, -8, 19, 15, 0.15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#1a0505'; ctx.beginPath(); ctx.moveTo(30, -4); ctx.lineTo(59, -3); ctx.lineTo(51, 13); ctx.lineTo(29, 7); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f8fafc';
  for (let i = 0; i < 4; i++) {
    ctx.beginPath(); ctx.moveTo(34 + i * 5, -3); ctx.lineTo(36 + i * 5, 5); ctx.lineTo(38 + i * 5, -3); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(35 + i * 4.5, 9); ctx.lineTo(37 + i * 4.5, 3); ctx.lineTo(39 + i * 4.5, 9); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#ef4444'; ctx.shadowColor = '#ef4444'; ctx.shadowBlur = 8;
  ctx.beginPath(); ctx.arc(36, -12, 3.6, 0, Math.PI * 2); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.restore();
}

function drawSlashEffects(ctx: CanvasRenderingContext2D, slashes: SlashEffect[]): void {
  for (const s of slashes) {
    const progress = 1 - s.life / s.maxLife;
    const alpha = Math.max(0, 1 - progress);
    const r = s.radius * (0.55 + progress * 0.72);
    ctx.save();
    ctx.translate(s.x, s.y); ctx.rotate(s.angle); ctx.globalAlpha = alpha;
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 6 * (1 - progress);
    ctx.beginPath(); ctx.arc(0, 0, r * 0.65, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = s.attackType === 'punch' ? '#facc15' : '#dc2626';
    ctx.lineWidth = (s.attackType === 'dismember' ? 9 : 6) * (1 - progress * 0.6); ctx.lineCap = 'round';
    const arcOffsets = s.attackType === 'punch' ? [0] : [-18, 0, 18];
    for (const off of arcOffsets) { ctx.beginPath(); ctx.arc(-18, off, r * 0.85, -0.75, 0.75); ctx.stroke(); }
    ctx.restore();
  }
}

export function drawGib(ctx: CanvasRenderingContext2D, g: GibPiece, time: number): void {
  const fade = g.life < 2 ? Math.max(0, g.life / 2) : 1;
  ctx.save();
  ctx.globalAlpha = fade;
  if (g.kind === 'head') { drawMonkeyHead(ctx, g.skin, g.x, g.y, g.rot, 1, time, true); ctx.restore(); return; }
  ctx.translate(g.x, g.y); ctx.rotate(g.rot);
  if (g.kind === 'arm_left' || g.kind === 'arm_right') {
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#111417'; ctx.lineWidth = 17; ctx.beginPath(); ctx.moveTo(-20, 0); ctx.lineTo(20, 0); ctx.stroke();
    ctx.strokeStyle = g.skin.furColor; ctx.lineWidth = 12; ctx.beginPath(); ctx.moveTo(-20, 0); ctx.lineTo(20, 0); ctx.stroke();
    ctx.fillStyle = '#991b1b'; ctx.beginPath(); ctx.arc(-20, 0, 6.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f2ece1'; ctx.beginPath(); ctx.arc(-21, 0, 2.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = g.skin.furColor; ctx.strokeStyle = '#111417'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(14, -7.5, 14, 15, 5); ctx.fill(); ctx.stroke();
    ctx.fillStyle = g.skin.faceColor; ctx.beginPath(); ctx.arc(21, 0, 4, 0, Math.PI * 2); ctx.fill();
  } else if (g.kind === 'torso_top') {
    ctx.fillStyle = g.skin.furColor; ctx.strokeStyle = '#111417'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(0, 0, 18, Math.PI, 0, false); ctx.lineTo(16, 6); ctx.lineTo(-16, 6); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#991b1b'; ctx.fillRect(-15, 3, 30, 5);
  } else if (g.kind === 'torso_bottom') {
    ctx.fillStyle = g.skin.furColor; ctx.strokeStyle = '#111417'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.roundRect(-16, -6, 32, 18, [0, 0, 8, 8]); ctx.fill(); ctx.stroke();
    ctx.fillStyle = g.skin.faceColor; ctx.beginPath(); ctx.roundRect(-10, -2, 20, 11, 4); ctx.fill();
    ctx.fillStyle = '#991b1b'; ctx.fillRect(-15, -7, 30, 5);
    ctx.fillStyle = '#f2ece1'; ctx.beginPath(); ctx.arc(0, -6, 3.2, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.fillStyle = '#991b1b'; ctx.beginPath(); ctx.arc(0, 0, g.radius, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

// ============================================================
// MAPS, HUGE DARK CAVERN, TORCHES, LAKE & SECRET ROOM
// ============================================================

function drawMapBackground(ctx: CanvasRenderingContext2D, camX: number, camY: number, viewW: number, viewH: number, mapId: MapId, isGretter: boolean, isNuller: boolean): void {
  if (isGretter) ctx.fillStyle = '#1c1f22';
  else if (isNuller) ctx.fillStyle = '#cacfcd';
  else if (mapId === 'backrooms') ctx.fillStyle = '#d4c98e';
  else if (mapId === 'poolrooms') ctx.fillStyle = '#d8efef';
  else ctx.fillStyle = '#d4d8d6';
  ctx.fillRect(0, 0, viewW, viewH);

  ctx.save();
  ctx.translate(-camX, -camY);

  if (!isGretter) {
    if (mapId === 'lab') {
      ctx.fillStyle = isNuller ? '#d9dddd' : '#e6e9e7';
      ctx.fillRect(0, 60, DEEP_MINE_ZONE.x, 680);
      ctx.fillStyle = isNuller ? '#b4bab8' : '#c4cac8';
      ctx.fillRect(0, 740, DEEP_MINE_ZONE.x, 580);
    } else if (mapId === 'backrooms') {
      ctx.fillStyle = '#dfd59b'; ctx.fillRect(SHIELD_X, 60, WORLD_W - SHIELD_X, 1260);
      ctx.fillStyle = '#c4b87e'; ctx.fillRect(SHIELD_X, 980, WORLD_W - SHIELD_X, 340);
      ctx.fillStyle = 'rgba(130, 118, 60, 0.1)';
      for (let x = SHIELD_X; x < WORLD_W; x += 36) ctx.fillRect(x, 60, 10, 1260);
    } else if (mapId === 'poolrooms') {
      ctx.fillStyle = '#ebf8f8'; ctx.fillRect(SHIELD_X, 60, WORLD_W - SHIELD_X, 1260);
    }
  }

  // ENORMOUS dark subterranean cavern backdrop!
  if (mapId === 'lab') {
    ctx.fillStyle = '#090a0f';
    ctx.fillRect(DEEP_MINE_ZONE.x, DEEP_MINE_ZONE.y - 20, DEEP_MINE_ZONE.w + 100, DEEP_MINE_ZONE.h + 140);
    // Cavern rock pillars & stalactites spanning the full 4280px width!
    ctx.fillStyle = '#131620';
    for (let x = DEEP_MINE_ZONE.x + 80; x < WORLD_W - 120; x += 240) {
      ctx.fillRect(x, 420, 44, 1670);
      ctx.beginPath(); ctx.moveTo(x - 16, 420); ctx.lineTo(x + 28, 520 + ((x * 13) % 90)); ctx.lineTo(x + 68, 420); ctx.closePath(); ctx.fill();
    }
    // Underground stone behind curved water tunnel
    ctx.fillStyle = '#181b22';
    ctx.fillRect(3620, 1320, 1040, 780);
  }

  const tile = mapId === 'poolrooms' ? 64 : 96;
  const startX = Math.floor(camX / tile) * tile;
  const startY = Math.floor(camY / tile) * tile;
  ctx.strokeStyle = isGretter ? 'rgba(255,255,255,0.03)' : mapId === 'poolrooms' ? 'rgba(14,116,144,0.14)' : 'rgba(42,54,58,0.07)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = startX; x <= Math.min(mapId === 'lab' ? DEEP_MINE_ZONE.x : WORLD_W, camX + viewW + tile); x += tile) {
    ctx.moveTo(x, Math.max(0, camY)); ctx.lineTo(x, Math.min(LAB_FLOOR_Y, camY + viewH));
  }
  for (let y = startY; y <= Math.min(LAB_FLOOR_Y, camY + viewH + tile); y += tile) {
    ctx.moveTo(Math.max(0, camX), y); ctx.lineTo(Math.min(mapId === 'lab' ? DEEP_MINE_ZONE.x : WORLD_W, camX + viewW), y);
  }
  ctx.stroke();

  ctx.restore();
}

function drawMineTorches(ctx: CanvasRenderingContext2D, time: number): void {
  for (let i = 0; i < MINE_TORCHES.length; i++) {
    const t = MINE_TORCHES[i];
    const flick = 0.85 + Math.sin(time * 9 + i * 2.1) * 0.15;
    // Warm orange wall glow
    const g = ctx.createRadialGradient(t.x, t.y - 16, 4, t.x, t.y - 16, 170 * flick);
    g.addColorStop(0, 'rgba(251, 146, 60, 0.55)');
    g.addColorStop(0.45, 'rgba(234, 88, 12, 0.18)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(t.x, t.y - 16, 170 * flick, 0, Math.PI * 2); ctx.fill();

    // Wooden torch handle + flame
    ctx.fillStyle = '#5c3a21';
    ctx.fillRect(t.x - 4, t.y - 10, 8, 28);
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.moveTo(t.x - 8, t.y - 10);
    ctx.quadraticCurveTo(t.x + Math.sin(time * 12 + i) * 3, t.y - 34 * flick, t.x + 8, t.y - 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(t.x, t.y - 15, 4.8 * flick, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawWaterZones(ctx: CanvasRenderingContext2D, mapId: MapId, time: number): void {
  if (mapId === 'lab') {
    ctx.save();
    // 1. Curved U-shaped water tunnel from lab floor into the huge mine
    const wg = ctx.createLinearGradient(0, 1320, 0, 2090);
    wg.addColorStop(0, 'rgba(14, 165, 233, 0.48)');
    wg.addColorStop(1, 'rgba(2, 62, 138, 0.86)');
    ctx.fillStyle = wg;
    for (const wz of MINE_WATER_ZONES) {
      ctx.fillRect(wz.x, wz.y, wz.w, wz.h);
    }

    // 2. Separate Secret Cave Lake Sanctuary!
    const lk = CAVE_LAKE_ZONE;
    const lg = ctx.createLinearGradient(0, lk.y, 0, lk.y + lk.h);
    lg.addColorStop(0, 'rgba(45, 212, 191, 0.56)');
    lg.addColorStop(0.5, 'rgba(14, 116, 144, 0.78)');
    lg.addColorStop(1, 'rgba(8, 47, 73, 0.92)');
    ctx.fillStyle = lg;
    ctx.fillRect(lk.x, lk.y, lk.w, lk.h);

    // Lake shimmer waves
    ctx.strokeStyle = 'rgba(153, 246, 228, 0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let x = lk.x; x <= lk.x + lk.w; x += 28) {
      const wy = lk.y + 6 + Math.sin(time * 3 + x * 0.03) * 3.5;
      if (x === lk.x) ctx.moveTo(x, wy); else ctx.lineTo(x, wy);
    }
    ctx.stroke();

    // U-tunnel curved indicator stroke
    ctx.strokeStyle = '#0ea5e9';
    ctx.lineWidth = 8;
    ctx.globalAlpha = 0.28;
    ctx.beginPath();
    ctx.moveTo(3880, 1320);
    ctx.lineTo(3880, 1810);
    ctx.quadraticCurveTo(3880, 1980, 4050, 1980);
    ctx.lineTo(4290, 1980);
    ctx.quadraticCurveTo(4460, 1980, 4460, 1810);
    ctx.lineTo(4460, 1340);
    ctx.stroke();
    ctx.globalAlpha = 1;

    ctx.fillStyle = 'rgba(224, 242, 254, 0.45)';
    for (let i = 0; i < 24; i++) {
      const shaftX = i % 2 === 0 ? 3760 + ((i * 31) % 240) : 4340 + ((i * 29) % 240);
      const by = 2040 - (((time * (36 + (i % 4) * 10) + i * 47) % 680));
      ctx.beginPath(); ctx.arc(shaftX, by, 3 + (i % 3), 0, Math.PI * 2); ctx.fill();
    }

    ctx.strokeStyle = 'rgba(224, 242, 254, 0.85)'; ctx.lineWidth = 3;
    ctx.beginPath();
    for (let x = 3740; x <= 4020; x += 20) {
      const wy = 1324 + Math.sin(time * 4 + x * 0.05) * 3;
      if (x === 3740) ctx.moveTo(x, wy); else ctx.lineTo(x, wy);
    }
    ctx.stroke();

    ctx.fillStyle = '#e0f2fe'; ctx.font = '700 13px "Barlow Condensed", sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('↓ BAJA Y CURVA HACIA LA MINA →', 3880, 1364);
    ctx.fillText('↑ SUBE A LA GRAN CAVERNA ↑', 4460, 1380);
    ctx.fillStyle = '#99f6e4';
    ctx.font = '700 15px "Barlow Condensed", sans-serif';
    ctx.fillText('LAGO SUBTERRÁNEO', lk.x + lk.w / 2, lk.y - 16);
    ctx.restore();
  }

  if (mapId === 'poolrooms') {
    for (const wz of POOLROOMS_WATER) {
      const wg = ctx.createLinearGradient(0, wz.y, 0, wz.y + wz.h);
      wg.addColorStop(0, 'rgba(34, 211, 238, 0.52)');
      wg.addColorStop(1, 'rgba(8, 145, 178, 0.85)');
      ctx.fillStyle = wg; ctx.fillRect(wz.x, wz.y, wz.w, wz.h);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)'; ctx.lineWidth = 3;
      ctx.beginPath();
      for (let x = wz.x; x <= wz.x + wz.w; x += 28) {
        const wy = wz.y + Math.sin(time * 4 + x * 0.04) * 3.5;
        if (x === wz.x) ctx.moveTo(x, wy); else ctx.lineTo(x, wy);
      }
      ctx.stroke();
    }
  }
}

function drawOres(ctx: CanvasRenderingContext2D, ores: OreNode[], time: number, playerPos: Vec2 | null, canMine: boolean): void {
  const palette = {
    cyan: { fill: '#22d3ee', glow: 'rgba(34, 211, 238, 0.62)', rim: '#cffafe' },
    green: { fill: '#22c55e', glow: 'rgba(34, 197, 94, 0.62)', rim: '#dcfce7' },
    purple: { fill: '#a855f7', glow: 'rgba(168, 85, 247, 0.72)', rim: '#f3e8ff' },
  };
  for (const ore of ores) {
    if (ore.hp <= 0) continue;
    const p = palette[ore.color];
    const pulse = 0.86 + Math.sin(time * 4 + ore.x * 0.01) * 0.14;
    const g = ctx.createRadialGradient(ore.x, ore.y - 10, 6, ore.x, ore.y - 10, 86 * pulse);
    g.addColorStop(0, p.glow); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(ore.x, ore.y - 10, 86 * pulse, 0, Math.PI * 2); ctx.fill();

    ctx.save();
    ctx.translate(ore.x, ore.y);
    ctx.strokeStyle = '#090a0f'; ctx.lineWidth = 2; ctx.fillStyle = p.fill;
    const shards = [[-16, -28, -0.35], [0, -40, 0], [16, -25, 0.35]];
    for (const [sx, h, ang] of shards) {
      ctx.save(); ctx.translate(sx, 0); ctx.rotate(ang);
      ctx.beginPath(); ctx.moveTo(-9, 10); ctx.lineTo(0, h); ctx.lineTo(9, 10); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = p.rim; ctx.beginPath(); ctx.moveTo(-3, 2); ctx.lineTo(0, h + 6); ctx.lineTo(3, 2); ctx.closePath(); ctx.fill();
      ctx.fillStyle = p.fill; ctx.restore();
    }
    if (ore.hp < ore.maxHp) {
      ctx.fillStyle = '#0f172a'; ctx.fillRect(-20, 14, 40, 5);
      ctx.fillStyle = p.fill; ctx.fillRect(-20, 14, 40 * (ore.hp / ore.maxHp), 5);
    }
    if (canMine && playerPos && Math.hypot(playerPos.x - ore.x, playerPos.y - ore.y) < 125) {
      ctx.fillStyle = '#0e1214'; ctx.beginPath(); ctx.roundRect(-36, -66, 72, 20, 4); ctx.fill();
      ctx.fillStyle = '#fde68a'; ctx.font = '600 10px "DM Sans", sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('[F/Clic] Picar', 0, -52);
    }
    ctx.restore();
  }
}

function drawSecretLabFeatures(
  ctx: CanvasRenderingContext2D,
  time: number,
  player: PlayerState | null,
  secretDoorOpen: boolean
): void {
  const near = (z: { x: number; y: number; w: number; h: number }, d = 145) =>
    player ? Math.hypot(player.x - (z.x + z.w / 2), player.y - (z.y + z.h / 2)) < d : false;

  // Secret Room backdrop inside upper vent
  ctx.fillStyle = '#2a3036';
  ctx.fillRect(SECRET_ROOM_ZONE.x, SECRET_ROOM_ZONE.y - 30, SECRET_ROOM_ZONE.w, SECRET_ROOM_ZONE.h + 10);
  ctx.fillStyle = '#fde68a'; ctx.font = '700 12px "Barlow Condensed", sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('ARCHIVO SECRETO · ACCESO VENTILACIÓN', SECRET_ROOM_ZONE.x + SECRET_ROOM_ZONE.w / 2, SECRET_ROOM_ZONE.y + 10);

  // Vent label clue below vent opening
  ctx.fillStyle = '#64748b'; ctx.font = '600 11px "JetBrains Mono", monospace';
  ctx.fillText('VENT ↑', SECRET_VENT_ZONE.x + SECRET_VENT_ZONE.w / 2, SECRET_VENT_ZONE.y + 20);

  // Secret Computer showing PHOTO OF TWO MONKEY SCIENTISTS IN THE BACKROOMS!
  const sc = SECRET_COMPUTER_ZONE;
  ctx.fillStyle = '#1e293b'; ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2;
  ctx.fillRect(sc.x + 12, sc.y + 52, 106, 54);
  ctx.beginPath(); ctx.roundRect(sc.x, sc.y, sc.w, 66, 5); ctx.fill(); ctx.stroke();
  ctx.save();
  ctx.translate(sc.x + 8, sc.y + 6);
  drawScientistsBackroomsPhoto(ctx, sc.w - 16, 52);
  ctx.restore();
  if (near(sc, 125)) {
    ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.roundRect(sc.x - 10, sc.y - 28, sc.w + 20, 22, 4); ctx.fill();
    ctx.fillStyle = '#fde68a'; ctx.font = '600 10px "DM Sans", sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('[F/Clic] Ver foto', sc.x + sc.w / 2, sc.y - 13);
  }

  // Glowing Keycard pickup!
  if (!player?.hasKeycard) {
    const kc = KEYCARD_ZONE;
    const bob = Math.sin(time * 4.5) * 4;
    ctx.save();
    ctx.shadowColor = '#38bdf8'; ctx.shadowBlur = 14;
    ctx.fillStyle = '#0ea5e9'; ctx.strokeStyle = '#f0f9ff'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(kc.x + 14, kc.y + 12 + bob, 40, 26, 4); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fde047'; ctx.fillRect(kc.x + 19, kc.y + 18 + bob, 10, 7);
    ctx.restore();
    if (near(kc, 120)) {
      ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.roundRect(kc.x - 24, kc.y - 22, 116, 22, 4); ctx.fill();
      ctx.fillStyle = '#7dd3fc'; ctx.font = '600 10px "DM Sans", sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('[F/Clic] Tomar tarjeta', kc.x + 34, kc.y - 7);
    }
  }

  // Big Locked Blast Door in another zone of the lab -> Backrooms Drop Hole!
  const sd = SECRET_DOOR_ZONE;
  if (!secretDoorOpen) {
    ctx.fillStyle = '#334155'; ctx.strokeStyle = '#dc2626'; ctx.lineWidth = 3;
    ctx.fillRect(sd.x, sd.y, sd.w, sd.h); ctx.strokeRect(sd.x, sd.y, sd.w, sd.h);
    ctx.fillStyle = '#dc2626';
    for (let y = sd.y + 18; y < sd.y + sd.h - 10; y += 36) {
      ctx.fillRect(sd.x + 8, y, sd.w - 16, 10);
    }
    ctx.fillStyle = '#fecaca'; ctx.font = '700 11px "Barlow Condensed", sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('TARJETA', sd.x + sd.w / 2, sd.y - 8);
    if (near(sd, 150)) {
      ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.roundRect(sd.x - 42, sd.y - 36, sd.w + 84, 24, 4); ctx.fill();
      ctx.fillStyle = player?.hasKeycard ? '#4ade80' : '#fca5a5';
      ctx.font = '600 10px "DM Sans", sans-serif';
      ctx.fillText(player?.hasKeycard ? '[F/Clic] Abrir puerta' : 'Necesitas la tarjeta', sd.x + sd.w / 2, sd.y - 20);
    }
  } else {
    // Open door frame
    ctx.strokeStyle = '#22c55e'; ctx.lineWidth = 3;
    ctx.strokeRect(sd.x, sd.y, sd.w, sd.h);
  }

  // Dark Swirling Backrooms Drop Hole behind the blast door!
  const bh = BACKROOMS_HOLE_ZONE;
  const hg = ctx.createRadialGradient(bh.x + bh.w / 2, bh.y + 18, 12, bh.x + bh.w / 2, bh.y + 18, bh.w * 0.58);
  hg.addColorStop(0, '#020203');
  hg.addColorStop(0.7, '#272009');
  hg.addColorStop(1, '#ca8a04');
  ctx.fillStyle = hg;
  ctx.beginPath(); ctx.ellipse(bh.x + bh.w / 2, bh.y + 20, bh.w / 2, 22, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fde047'; ctx.font = '700 11px "Barlow Condensed", sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('HUECO → BACKROOMS', bh.x + bh.w / 2, bh.y - 8);
  if (secretDoorOpen && near(bh, 140)) {
    ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.roundRect(bh.x + 10, bh.y - 38, bh.w - 20, 22, 4); ctx.fill();
    ctx.fillStyle = '#fde047'; ctx.font = '600 10px "DM Sans", sans-serif';
    ctx.fillText('[F/Clic] Saltar al hueco', bh.x + bh.w / 2, bh.y - 23);
  }
}

function drawBtmWaitingLobby(
  ctx: CanvasRenderingContext2D,
  btmPhase: BtmLobbyPhase,
  btmCountdown: number,
  btmVotes: Record<string, MapId>,
  localId: string | null,
  playerPos: Vec2 | null
): void {
  const bz = BTM_LOBBY_ZONE;
  ctx.save();
  ctx.fillStyle = btmPhase === 'lobby' ? 'rgba(15, 23, 42, 0.94)' : 'rgba(15, 23, 42, 0.6)';
  ctx.fillRect(bz.x, bz.y, bz.w, bz.h);
  ctx.strokeStyle = '#dc2626'; ctx.lineWidth = 3;
  ctx.strokeRect(bz.x, bz.y, bz.w, bz.h);

  ctx.fillStyle = '#f8fafc'; ctx.font = '700 22px "Barlow Condensed", sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(
    btmPhase === 'lobby'
      ? `SALA DE ESPERA · MONSTRUO ALEATORIO EN ${Math.ceil(btmCountdown)}s`
      : 'SALA DE ESPERA · SÉ EL MONSTRUO',
    bz.x + bz.w / 2,
    bz.y + 44
  );
  ctx.fillStyle = '#94a3b8'; ctx.font = '500 12px "DM Sans", sans-serif';
  ctx.fillText('Pisa o haz clic en un panel para votar el mapa', bz.x + bz.w / 2, bz.y + 68);

  const voteCounts: Record<MapId, number> = { lab: 0, backrooms: 0, poolrooms: 0 };
  for (const v of Object.values(btmVotes)) voteCounts[v] = (voteCounts[v] || 0) + 1;

  for (const pad of BTM_VOTE_PADS) {
    const myVote = localId ? btmVotes[localId] === pad.mapId : false;
    const isClose = playerPos ? Math.hypot(playerPos.x - (pad.x + pad.w / 2), playerPos.y - (pad.y + pad.h / 2)) < 130 : false;
    ctx.fillStyle = myVote ? pad.color : '#1e293b';
    ctx.strokeStyle = myVote || isClose ? '#facc15' : pad.color;
    ctx.lineWidth = myVote ? 3.5 : 2.5;
    ctx.beginPath(); ctx.roundRect(pad.x, pad.y - 44, pad.w, pad.h + 26, 6); ctx.fill(); ctx.stroke();

    ctx.fillStyle = myVote ? '#09090b' : '#f8fafc';
    ctx.font = '700 16px "Barlow Condensed", sans-serif';
    ctx.fillText(pad.label, pad.x + pad.w / 2, pad.y - 16);
    ctx.font = '700 12px "JetBrains Mono", monospace';
    ctx.fillText(`${voteCounts[pad.mapId] || 0} votos`, pad.x + pad.w / 2, pad.y + 8);
  }
  ctx.restore();
}

function drawShelfItemIcon(ctx: CanvasRenderingContext2D, item: CatalogItem, cx: number, cy: number, time: number): void {
  ctx.save();
  ctx.translate(cx, cy);
  if (item.kind === 'headgear') {
    ctx.translate(0, 14);
    drawHeadgear(ctx, 16, item.value as MonkeySkin['headgear'], time);
  } else if (item.kind === 'outfit') {
    if (item.value === 'xmas_scarf') {
      ctx.fillStyle = '#dc2626'; ctx.beginPath(); ctx.roundRect(-20, -6, 40, 10, 3); ctx.fill();
      ctx.fillStyle = '#16a34a'; ctx.fillRect(-12, -6, 6, 10); ctx.fillRect(6, -6, 6, 10);
      ctx.fillStyle = '#dc2626'; ctx.fillRect(8, 2, 8, 16);
    } else if (item.value === 'labcoat') {
      ctx.fillStyle = '#f8fafc'; ctx.strokeStyle = '#334155'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.roundRect(-14, -14, 28, 28, 4); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, -14); ctx.lineTo(0, 14); ctx.stroke();
    }
  } else {
    // Bandages pattern preview
    ctx.fillStyle = '#475569'; ctx.beginPath(); ctx.roundRect(-16, -14, 32, 28, 6); ctx.fill();
    ctx.strokeStyle = '#e5e0d5'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(-14, -6); ctx.lineTo(14, 6); ctx.moveTo(-12, 8); ctx.lineTo(12, -8); ctx.stroke();
  }
  ctx.restore();
}

function drawChristmasTree(ctx: CanvasRenderingContext2D, x: number, y: number, time: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#5c4033'; ctx.fillRect(-10, -24, 20, 24);
  ctx.fillStyle = '#15803d'; ctx.strokeStyle = '#052e16'; ctx.lineWidth = 2;
  [[-46, -24, 46, -24, 0, -90], [-38, -58, 38, -58, 0, -118], [-28, -88, 28, -88, 0, -142]].forEach(([x1, y1, x2, y2, x3, y3]) => {
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.closePath(); ctx.fill(); ctx.stroke();
  });
  const bulbs = [[-22, -34, '#ef4444'], [18, -40, '#facc15'], [-10, -68, '#38bdf8'], [14, -74, '#ef4444'], [0, -104, '#facc15']] as const;
  bulbs.forEach(([bx, by, col], i) => {
    ctx.fillStyle = col;
    ctx.globalAlpha = 0.7 + Math.sin(time * 4 + i * 1.4) * 0.3;
    ctx.beginPath(); ctx.arc(bx, by, 4.2, 0, Math.PI * 2); ctx.fill();
  });
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#fde047';
  ctx.beginPath(); ctx.arc(0, -148, 7, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawExpandedLobby(
  ctx: CanvasRenderingContext2D,
  monster: MonsterState,
  time: number,
  localPlayer: PlayerState | null,
  roomCode: string,
  leaderboard: LeaderboardEntry[],
  activeMode: GameMode,
  ownedItems: string[]
): void {
  const localSkin = localPlayer?.skin ?? DEFAULT_SKIN;
  const playerPos = localPlayer ? { x: localPlayer.x, y: localPlayer.y } : null;

  ctx.save();
  ctx.fillStyle = 'rgba(244, 247, 246, 0.78)';
  ctx.fillRect(60, LOBBY_TOP_Y + 32, SHIELD_X - 60, LAB_FLOOR_Y - LOBBY_TOP_Y - 32);

  // HUGE Gorilla Tag style Accessory Store Room!
  ctx.fillStyle = 'rgba(200, 164, 56, 0.14)';
  ctx.fillRect(ACCESSORY_ROOM.x, ACCESSORY_ROOM.y, ACCESSORY_ROOM.w, ACCESSORY_ROOM.h);
  ctx.fillStyle = '#78350f'; ctx.font = '700 14px "Barlow Condensed", sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('TIENDA DE ACCESORIOS · ACÉRCATE A LOS ESTANTES Y MÍRATE EN EL ESPEJO', ACCESSORY_ROOM.x + ACCESSORY_ROOM.w / 2, ACCESSORY_ROOM.y + 24);

  // Monster Catalog Room (upper left)
  ctx.fillStyle = 'rgba(185, 28, 28, 0.12)';
  ctx.fillRect(MONSTER_ROOM.x, MONSTER_ROOM.y, MONSTER_ROOM.w, MONSTER_ROOM.h);
  ctx.fillStyle = '#991b1b'; ctx.font = '700 13px "Barlow Condensed", sans-serif';
  ctx.fillText('CUARTO DE MONSTRUOS · ARMAS', MONSTER_ROOM.x + MONSTER_ROOM.w / 2, MONSTER_ROOM.y + 26);

  // Subtle Christmas string lights
  for (let x = 90; x < SHIELD_X - 30; x += 48) {
    const col = x % 96 === 0 ? '#ef4444' : x % 144 === 0 ? '#22c55e' : '#facc15';
    ctx.fillStyle = col;
    ctx.globalAlpha = 0.65 + Math.sin(time * 3 + x * 0.03) * 0.3;
    ctx.beginPath(); ctx.arc(x, LOBBY_TOP_Y + 38, 3.8, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;

  drawChristmasTree(ctx, 1345, LAB_FLOOR_Y, time);

  const near = (zone: { x: number; y: number; w: number; h: number }, d = 140) =>
    playerPos ? Math.hypot(playerPos.x - (zone.x + zone.w / 2), playerPos.y - (zone.y + zone.h / 2)) < d : false;

  // --- 1. Mode Portals ---
  for (const portal of LOBBY_PORTALS) {
    const isActive = portal.mode === activeMode;
    const isClose = near(portal, 98);
    const pg = ctx.createRadialGradient(portal.x + portal.w / 2, portal.y + portal.h / 2, 10, portal.x + portal.w / 2, portal.y + portal.h / 2, 85);
    pg.addColorStop(0, `${portal.color}${isActive ? '88' : '44'}`); pg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = pg; ctx.fillRect(portal.x - 30, portal.y - 30, portal.w + 60, portal.h + 60);

    ctx.fillStyle = '#0f172a'; ctx.strokeStyle = isActive || isClose ? '#facc15' : portal.color;
    ctx.lineWidth = isActive ? 4 : 3;
    ctx.beginPath(); ctx.roundRect(portal.x, portal.y, portal.w, portal.h, [42, 42, 4, 4]); ctx.fill(); ctx.stroke();

    ctx.strokeStyle = portal.color; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(portal.x + portal.w / 2, portal.y + portal.h / 2, 22 + Math.sin(time * 4 + portal.x) * 4, time * 2, time * 2 + Math.PI * 1.4); ctx.stroke();

    ctx.fillStyle = '#141a1d'; ctx.font = '700 12px "Barlow Condensed", sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(portal.label, portal.x + portal.w / 2, portal.y - 16);
    ctx.fillStyle = '#475569'; ctx.font = '600 10px "DM Sans", sans-serif';
    ctx.fillText(portal.subtitle, portal.x + portal.w / 2, portal.y - 4);
    if (isClose) {
      ctx.fillStyle = '#141a1d'; ctx.beginPath(); ctx.roundRect(portal.x - 4, portal.y + 52, portal.w + 8, 22, 4); ctx.fill();
      ctx.fillStyle = '#fde68a'; ctx.font = '600 10px "DM Sans", sans-serif';
      ctx.fillText('[F/Clic] Entrar', portal.x + portal.w / 2, portal.y + 66);
    }
  }

  // --- 2. PHYSICAL WALK-UP STORE SHELVES (Gorilla Tag Style!) ---
  for (const shelf of STORE_SHELVES) {
    const { item } = shelf;
    const owned = item.price === 0 || ownedItems.includes(item.id);
    const equipped =
      (item.kind === 'headgear' && localSkin.headgear === item.value)
      || (item.kind === 'outfit' && localSkin.outfit === item.value)
      || (item.kind === 'pattern' && localSkin.pattern === item.value);
    const isClose = near(shelf, 105);

    ctx.fillStyle = equipped ? 'rgba(200, 164, 56, 0.28)' : item.seasonal ? 'rgba(185, 28, 28, 0.14)' : 'rgba(255,255,255,0.85)';
    ctx.strokeStyle = equipped ? '#b45309' : isClose ? '#0ea5e9' : item.seasonal ? '#dc2626' : '#475569';
    ctx.lineWidth = equipped || isClose ? 3 : 2;
    ctx.beginPath(); ctx.roundRect(shelf.x, shelf.y, shelf.w, shelf.h, 8); ctx.fill(); ctx.stroke();

    // Physical item perched on shelf
    drawShelfItemIcon(ctx, item, shelf.x + shelf.w / 2, shelf.y + 42, time);

    ctx.fillStyle = '#111827'; ctx.font = '700 11px "Barlow Condensed", sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(item.label, shelf.x + shelf.w / 2, shelf.y + 78);
    ctx.font = '600 10px "JetBrains Mono", monospace';
    ctx.fillStyle = equipped ? '#15803d' : owned ? '#0369a1' : '#b45309';
    ctx.fillText(equipped ? 'EQUIPADO' : owned ? 'EQUIPAR' : `${item.price} PTS`, shelf.x + shelf.w / 2, shelf.y + 96);

    if (isClose) {
      ctx.fillStyle = '#141a1d'; ctx.beginPath(); ctx.roundRect(shelf.x + 8, shelf.y - 24, shelf.w - 16, 20, 4); ctx.fill();
      ctx.fillStyle = '#fde68a'; ctx.font = '600 9.5px "DM Sans", sans-serif';
      ctx.fillText(equipped ? 'Puesto' : owned ? '[F/Clic] Equipar' : `[F/Clic] Comprar`, shelf.x + shelf.w / 2, shelf.y - 10);
    }
  }

  // --- 3. GIANT LIVE MIRROR inside the Accessory Store Room! ---
  const mir = MIRROR_ZONE;
  ctx.save();
  const mg = ctx.createLinearGradient(mir.x, mir.y, mir.x + mir.w, mir.y + mir.h);
  mg.addColorStop(0, '#dbeafe');
  mg.addColorStop(0.5, '#f0f9ff');
  mg.addColorStop(1, '#bae6fd');
  ctx.fillStyle = mg;
  ctx.strokeStyle = '#334155'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.roundRect(mir.x, mir.y, mir.w, mir.h, 8); ctx.fill(); ctx.stroke();

  // Clip & render LIVE REFLECTION of your monkey (flipped horizontally!)
  ctx.save();
  ctx.beginPath(); ctx.roundRect(mir.x + 4, mir.y + 4, mir.w - 8, mir.h - 8, 6); ctx.clip();
  ctx.globalAlpha = 0.9;
  const reflX = mir.x + mir.w / 2;
  const reflY = mir.y + mir.h * 0.6;
  ctx.translate(reflX, reflY);
  ctx.scale(-1.95, 1.95);
  drawMonkey(ctx, {
    x: 0, y: 0, rot: localPlayer ? -localPlayer.rot * 0.6 : 0,
    facing: localPlayer ? localPlayer.facing : 1,
    skin: localSkin,
    leftHand: { x: -34 + Math.sin(time * 2.5) * 6, y: 14 },
    rightHand: { x: 34 + Math.cos(time * 2.5) * 6, y: 14 },
    limbs: localPlayer ? localPlayer.limbs : { head: true, leftArm: true, rightArm: true, torsoIntact: true, legs: true },
    time,
  });
  ctx.restore();

  // Diagonal reflective glass streaks
  ctx.fillStyle = 'rgba(255,255,255,0.34)';
  ctx.beginPath();
  ctx.moveTo(mir.x + 14, mir.y + mir.h);
  ctx.lineTo(mir.x + 76, mir.y);
  ctx.lineTo(mir.x + 106, mir.y);
  ctx.lineTo(mir.x + 44, mir.y + mir.h);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#0f172a'; ctx.font = '700 12px "Barlow Condensed", sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('ESPEJO EN VIVO', mir.x + mir.w / 2, mir.y - 10);
  ctx.restore();

  // --- 4. Wall Color Buttons beside the Mirror ---
  ctx.fillStyle = '#1e293b'; ctx.font = '700 11px "Barlow Condensed", sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('COLOR', 1181, 1004);
  for (const btn of LOBBY_COLOR_BUTTONS) {
    const selected = localSkin.furColor.toLowerCase() === btn.color.toLowerCase();
    ctx.fillStyle = btn.color; ctx.strokeStyle = selected ? '#facc15' : '#1e293b'; ctx.lineWidth = selected ? 3.5 : 2;
    ctx.beginPath(); ctx.arc(btn.x, btn.y, btn.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }

  // --- 5. Monster Catalog Counter ---
  const mz = MONSTER_CATALOG_ZONE;
  ctx.fillStyle = '#271316'; ctx.strokeStyle = '#dc2626'; ctx.lineWidth = 2.4;
  ctx.fillRect(mz.x, mz.y + 40, mz.w, 72); ctx.strokeRect(mz.x, mz.y + 40, mz.w, 72);
  ctx.fillStyle = '#dc2626'; ctx.fillRect(mz.x + 8, mz.y + 46, mz.w - 16, 10);
  ctx.fillStyle = '#090a0f'; ctx.beginPath(); ctx.roundRect(mz.x + 10, mz.y + 2, mz.w - 20, 36, 4); ctx.fill();
  ctx.fillStyle = '#fca5a5'; ctx.font = '700 12px "Barlow Condensed", sans-serif';
  ctx.fillText('CATÁLOGO DE MONSTRUOS', mz.x + mz.w / 2, mz.y + 24);
  if (near(mz)) {
    ctx.fillStyle = '#141a1d'; ctx.beginPath(); ctx.roundRect(mz.x + 8, mz.y - 26, mz.w - 16, 22, 4); ctx.fill();
    ctx.fillStyle = '#fca5a5'; ctx.font = '600 10px "DM Sans", sans-serif';
    ctx.fillText('[F/Clic] Elegir monstruo', mz.x + mz.w / 2, mz.y - 11);
  }

  // --- 6. Ore Crusher Machine ---
  const cr = CRUSHER_ZONE;
  ctx.fillStyle = '#475569'; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.roundRect(cr.x, cr.y + 24, cr.w, cr.h - 24, 6); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#d97706';
  ctx.beginPath(); ctx.moveTo(cr.x - 10, cr.y); ctx.lineTo(cr.x + cr.w + 10, cr.y); ctx.lineTo(cr.x + cr.w - 12, cr.y + 28); ctx.lineTo(cr.x + 12, cr.y + 28); ctx.closePath(); ctx.fill(); ctx.stroke();
  [cr.x + 38, cr.x + cr.w - 38].forEach((gx, i) => {
    ctx.save(); ctx.translate(gx, cr.y + 72); ctx.rotate(time * (i === 0 ? 2.4 : -2.4));
    ctx.fillStyle = '#cbd5e1'; ctx.beginPath(); ctx.arc(0, 0, 18, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#334155'; ctx.fillRect(-16, -4, 32, 8); ctx.fillRect(-4, -16, 8, 32);
    ctx.restore();
  });
  ctx.fillStyle = '#f8fafc'; ctx.font = '700 11px "Barlow Condensed", sans-serif';
  ctx.fillText('TRITURADORA', cr.x + cr.w / 2, cr.y + 128);
  if (near(cr)) {
    ctx.fillStyle = '#141a1d'; ctx.beginPath(); ctx.roundRect(cr.x - 10, cr.y - 28, cr.w + 20, 22, 4); ctx.fill();
    ctx.fillStyle = '#c084fc'; ctx.font = '600 10px "DM Sans", sans-serif';
    ctx.fillText('[F/Clic] Depositar minerales', cr.x + cr.w / 2, cr.y - 13);
  }

  // --- 7. Room Code Computer Terminal (NO secret giveaway!) ---
  const cx = COMPUTER_ZONE.x;
  const cy = COMPUTER_ZONE.y;
  ctx.fillStyle = '#475358';
  ctx.fillRect(cx + 10, cy + 56, 12, 56); ctx.fillRect(cx + 98, cy + 56, 12, 56);
  ctx.fillStyle = '#627075'; ctx.strokeStyle = '#252e32'; ctx.lineWidth = 2;
  ctx.fillRect(cx, cy + 44, COMPUTER_ZONE.w, 14); ctx.strokeRect(cx, cy + 44, COMPUTER_ZONE.w, 14);
  ctx.fillStyle = '#262f33'; ctx.beginPath(); ctx.roundRect(cx + 16, cy - 12, 86, 52, 5); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#0f2922'; ctx.fillRect(cx + 22, cy - 6, 74, 38);
  ctx.fillStyle = '#6ee7b7'; ctx.font = '700 11px "JetBrains Mono", monospace';
  ctx.fillText(roomCode, cx + 59, cy + 12);
  ctx.fillStyle = '#a7f3d0'; ctx.font = '500 8px "JetBrains Mono", monospace';
  ctx.fillText('CÓDIGO SALA', cx + 59, cy + 25);
  if (near(COMPUTER_ZONE)) {
    ctx.fillStyle = '#141a1d'; ctx.beginPath(); ctx.roundRect(cx - 8, cy - 42, 134, 22, 4); ctx.fill();
    ctx.fillStyle = '#fde68a'; ctx.font = '600 10px "DM Sans", sans-serif';
    ctx.fillText('[F/Clic] Códigos', cx + 59, cy - 27);
  }

  // --- 8. Live Wall Leaderboard ---
  const lb = LEADERBOARD_ZONE;
  ctx.fillStyle = '#141a1d'; ctx.strokeStyle = '#c8a438'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.roundRect(lb.x, lb.y, lb.w, lb.h, 6); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#facc15'; ctx.font = '700 13px "Barlow Condensed", sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('TABLA DE JUGADORES', lb.x + lb.w / 2, lb.y + 24);
  ctx.strokeStyle = 'rgba(255,255,255,0.14)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(lb.x + 12, lb.y + 32); ctx.lineTo(lb.x + lb.w - 12, lb.y + 32); ctx.stroke();
  ctx.textAlign = 'left'; ctx.font = '600 11px "JetBrains Mono", monospace';
  leaderboard.slice(0, 7).forEach((entry, i) => {
    const ry = lb.y + 52 + i * 25;
    ctx.fillStyle = entry.furColor === '#1236e0' ? '#7aa2ff' : entry.furColor;
    ctx.fillRect(lb.x + 14, ry - 9, 8, 8);
    ctx.fillStyle = '#eef2f0'; ctx.fillText(`${i + 1}. ${entry.name.slice(0, 11)}`, lb.x + 28, ry);
    ctx.textAlign = 'right'; ctx.fillStyle = '#fde68a'; ctx.fillText(`${entry.score} pts`, lb.x + lb.w - 14, ry);
    ctx.textAlign = 'left';
  });

  // --- 9. Crystal Shield Barrier ---
  const shieldTop = LOBBY_TOP_Y + 32;
  const shieldH = LAB_FLOOR_Y - shieldTop;
  const hitAge = Date.now() - monster.shieldHitAt;
  const hitFlash = hitAge < 420 ? 1 - hitAge / 420 : 0;
  const sg = ctx.createLinearGradient(SHIELD_X - 18, 0, SHIELD_X + 18, 0);
  sg.addColorStop(0, `rgba(56, 189, 248, ${0.18 + hitFlash * 0.35})`);
  sg.addColorStop(0.5, `rgba(186, 230, 253, ${0.42 + hitFlash * 0.4})`);
  sg.addColorStop(1, `rgba(14, 165, 233, ${0.18 + hitFlash * 0.35})`);
  ctx.fillStyle = sg; ctx.fillRect(SHIELD_X - 10, shieldTop, 20, shieldH);
  ctx.strokeStyle = `rgba(255, 255, 255, ${0.5 + hitFlash * 0.4})`; ctx.lineWidth = 2;
  ctx.beginPath();
  for (let y = shieldTop + 20; y < shieldTop + shieldH; y += 52) {
    ctx.moveTo(SHIELD_X - 8, y); ctx.lineTo(SHIELD_X + 8, y - 24);
  }
  ctx.stroke();
  ctx.fillStyle = '#334145';
  ctx.fillRect(SHIELD_X - 16, shieldTop, 32, 18);
  ctx.fillRect(SHIELD_X - 16, shieldTop + shieldH - 18, 32, 18);
  ctx.fillStyle = '#0c4a6e'; ctx.font = '700 12px "Barlow Condensed", sans-serif'; ctx.textAlign = 'center';
  ctx.save(); ctx.translate(SHIELD_X - 24, shieldTop + 310); ctx.rotate(-Math.PI / 2);
  ctx.fillText('ESCUDO DE CRISTAL ANTI-MONO · PUEDES PASAR →', 0, 0);
  ctx.restore();

  ctx.restore();
}

function drawPlatform(ctx: CanvasRenderingContext2D, p: Platform): void {
  ctx.save();
  if (p.surface === 'concrete') {
    ctx.fillStyle = '#8b9598'; ctx.fillRect(p.x, p.y, p.w, p.h);
    ctx.fillStyle = '#f2f5f3'; ctx.fillRect(p.x, p.y, p.w, 4);
    ctx.strokeStyle = '#3c464a'; ctx.lineWidth = 2; ctx.strokeRect(p.x, p.y, p.w, p.h);
  } else if (p.surface === 'backrooms') {
    ctx.fillStyle = '#b9ab6e'; ctx.fillRect(p.x, p.y, p.w, p.h);
    ctx.fillStyle = '#e8dfad'; ctx.fillRect(p.x, p.y, p.w, 4);
    ctx.strokeStyle = '#6f663c'; ctx.lineWidth = 2; ctx.strokeRect(p.x, p.y, p.w, p.h);
  } else if (p.surface === 'pool_tile') {
    ctx.fillStyle = '#d1f0ef'; ctx.fillRect(p.x, p.y, p.w, p.h);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(p.x, p.y, p.w, 4);
    ctx.strokeStyle = '#0e7490'; ctx.lineWidth = 2; ctx.strokeRect(p.x, p.y, p.w, p.h);
  } else if (p.surface === 'stone') {
    ctx.fillStyle = '#272c38'; ctx.fillRect(p.x, p.y, p.w, p.h);
    ctx.fillStyle = '#475066'; ctx.fillRect(p.x, p.y, p.w, 4);
    ctx.strokeStyle = '#11141d'; ctx.lineWidth = 2; ctx.strokeRect(p.x, p.y, p.w, p.h);
  } else if (p.surface === 'metal') {
    ctx.fillStyle = '#627075'; ctx.fillRect(p.x, p.y, p.w, p.h);
    ctx.fillStyle = '#cdd6d4'; ctx.fillRect(p.x, p.y, p.w, 3);
    ctx.strokeStyle = '#2c363a'; ctx.lineWidth = 2; ctx.strokeRect(p.x, p.y, p.w, p.h);
  } else if (p.surface === 'pipe') {
    const g = ctx.createLinearGradient(0, p.y, 0, p.y + p.h);
    g.addColorStop(0, '#c8d1cf'); g.addColorStop(0.4, '#7d8a8e'); g.addColorStop(1, '#434e52');
    ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(p.x, p.y, p.w, p.h, 8); ctx.fill();
    ctx.strokeStyle = '#2c3539'; ctx.lineWidth = 2; ctx.stroke();
  } else if (p.surface === 'hazard') {
    ctx.fillStyle = '#566368'; ctx.fillRect(p.x, p.y, p.w, p.h);
    ctx.save(); ctx.beginPath(); ctx.rect(p.x, p.y, p.w, Math.min(18, p.h)); ctx.clip();
    ctx.fillStyle = '#d4a626'; ctx.fillRect(p.x, p.y, p.w, 18);
    ctx.fillStyle = '#1f2426';
    for (let sx = -18; sx < p.w + 18; sx += 28) {
      ctx.beginPath(); ctx.moveTo(p.x + sx, p.y); ctx.lineTo(p.x + sx + 12, p.y); ctx.lineTo(p.x + sx - 4, p.y + 18); ctx.lineTo(p.x + sx - 16, p.y + 18); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    ctx.strokeStyle = '#283236'; ctx.lineWidth = 2; ctx.strokeRect(p.x, p.y, p.w, p.h);
  } else if (p.surface === 'vent') {
    ctx.fillStyle = '#7b888c'; ctx.fillRect(p.x, p.y, p.w, p.h);
    ctx.strokeStyle = '#3e4a4e'; ctx.lineWidth = 2;
    for (let vy = p.y + 16; vy < p.y + p.h - 10; vy += 24) {
      ctx.beginPath(); ctx.moveTo(p.x + 6, vy); ctx.lineTo(p.x + p.w - 6, vy); ctx.stroke();
    }
    ctx.strokeRect(p.x, p.y, p.w, p.h);
  } else if (p.surface === 'glass') {
    ctx.fillStyle = 'rgba(186, 230, 253, 0.35)'; ctx.fillRect(p.x, p.y, p.w, p.h);
    ctx.strokeStyle = 'rgba(14, 116, 144, 0.65)'; ctx.lineWidth = 2; ctx.strokeRect(p.x, p.y, p.w, p.h);
  }

  if (p.label) {
    ctx.fillStyle = p.surface === 'stone' ? '#cbd5e1' : '#f8fafc';
    ctx.font = '700 13px "Barlow Condensed", sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(p.label, p.x + p.w / 2, p.y + 20);
  }
  ctx.restore();
}

function drawFluorescentLights(ctx: CanvasRenderingContext2D, lights: LabLight[], time: number, isGretter: boolean): void {
  for (const light of lights) {
    const flick = light.flickerSpeed > 0 && Math.sin(time * light.flickerSpeed + light.seed) > 0.72 ? 0.3 : 0.94;
    const alpha = light.intensity * flick * (isGretter ? 0.42 : 1);
    const cx = light.x + light.w / 2;
    ctx.fillStyle = '#485458'; ctx.fillRect(light.x - 4, light.y - 6, light.w + 8, 9);
    ctx.fillStyle = light.color; ctx.globalAlpha = Math.max(0.25, alpha);
    ctx.fillRect(light.x + 4, light.y + 1, light.w - 8, 5);
    ctx.globalAlpha = 1;
    const grad = ctx.createLinearGradient(0, light.y, 0, light.y + light.coneH);
    grad.addColorStop(0, `rgba(255,255,255,${0.22 * alpha})`);
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(light.x + 8, light.y + 6); ctx.lineTo(light.x + light.w - 8, light.y + 6);
    ctx.lineTo(cx + light.w / 2 + light.coneSpread, light.y + light.coneH);
    ctx.lineTo(cx - light.w / 2 - light.coneSpread, light.y + light.coneH);
    ctx.closePath(); ctx.fill();
  }
}

function drawProp(ctx: CanvasRenderingContext2D, prop: LabProp, time: number): void {
  ctx.save();
  if (prop.kind === 'pipe_bg') {
    ctx.fillStyle = '#9aa4a7'; ctx.fillRect(prop.x, prop.y, prop.w, prop.h);
  } else if (prop.kind === 'sign') {
    ctx.fillStyle = '#263034'; ctx.strokeStyle = '#c8a438'; ctx.lineWidth = 1.8;
    ctx.fillRect(prop.x, prop.y, prop.w, prop.h); ctx.strokeRect(prop.x, prop.y, prop.w, prop.h);
    ctx.fillStyle = '#f1f5f4'; ctx.font = '700 13px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(prop.text || '', prop.x + prop.w / 2, prop.y + prop.h / 2 + 1);
  } else if (prop.kind === 'tank' || prop.kind === 'vat') {
    const col = prop.accent || '#4f8f76';
    ctx.fillStyle = '#c6d1cf'; ctx.strokeStyle = '#4c575b'; ctx.lineWidth = 2;
    ctx.fillRect(prop.x, prop.y, prop.w, prop.h); ctx.strokeRect(prop.x, prop.y, prop.w, prop.h);
    ctx.fillStyle = `${col}77`; ctx.fillRect(prop.x + 8, prop.y + 34, prop.w - 16, prop.h - 56);
    ctx.fillStyle = '#5c686d'; ctx.fillRect(prop.x - 4, prop.y, prop.w + 8, 22); ctx.fillRect(prop.x - 4, prop.y + prop.h - 22, prop.w + 8, 22);
  } else if (prop.kind === 'table') {
    ctx.fillStyle = '#637075'; ctx.fillRect(prop.x, prop.y + 12, prop.w, 12);
    ctx.fillRect(prop.x + 10, prop.y + 24, 10, prop.h - 24); ctx.fillRect(prop.x + prop.w - 20, prop.y + 24, 10, prop.h - 24);
  } else if (prop.kind === 'monitor') {
    ctx.fillStyle = '#394448'; ctx.fillRect(prop.x, prop.y, prop.w, prop.h - 20);
    ctx.fillStyle = '#15332d'; ctx.fillRect(prop.x + 6, prop.y + 6, prop.w - 12, prop.h - 32);
    ctx.fillStyle = '#475358'; ctx.fillRect(prop.x + prop.w * 0.35, prop.y + prop.h - 20, prop.w * 0.3, 20);
  } else if (prop.kind === 'turbine') {
    ctx.fillStyle = '#738085'; ctx.fillRect(prop.x, prop.y, prop.w, prop.h);
    const cx = prop.x + prop.w / 2; const cy = prop.y + prop.h * 0.42;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(time * 0.9); ctx.fillStyle = '#48555a';
    for (let i = 0; i < 6; i++) { ctx.rotate(Math.PI / 3); ctx.fillRect(-6, -44, 12, 38); }
    ctx.restore();
  } else if (prop.kind === 'cable') {
    const sway = Math.sin(time * 1.4 + prop.x * 0.01) * 14;
    ctx.strokeStyle = '#3b4549'; ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.moveTo(prop.x, prop.y); ctx.quadraticCurveTo(prop.x + prop.w / 2 + sway, prop.y + prop.h, prop.x + prop.w, prop.y); ctx.stroke();
  }
  ctx.restore();
}

function drawEdgeMarker(ctx: CanvasRenderingContext2D, camX: number, camY: number, viewW: number, viewH: number, tx: number, ty: number, color: string, label: string): void {
  const sx = tx - camX;
  const sy = ty - camY;
  if (sx >= 16 && sx <= viewW - 16 && sy >= 16 && sy <= viewH - 16) return;
  const ang = Math.atan2(sy - viewH / 2, sx - viewW / 2);
  const mx = Math.max(42, Math.min(viewW - 42, viewW / 2 + Math.cos(ang) * (viewW * 0.45)));
  const my = Math.max(76, Math.min(viewH - 42, viewH / 2 + Math.sin(ang) * (viewH * 0.43)));
  ctx.save();
  ctx.translate(mx, my);
  ctx.fillStyle = 'rgba(20,26,28,0.9)'; ctx.strokeStyle = color; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.arc(0, 0, 15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.rotate(ang); ctx.fillStyle = color;
  ctx.beginPath(); ctx.moveTo(9, 0); ctx.lineTo(-4, -5); ctx.lineTo(-2, 0); ctx.lineTo(-4, 5); ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.save(); ctx.font = '700 10px "JetBrains Mono", monospace'; ctx.fillStyle = color; ctx.textAlign = 'center';
  ctx.fillText(label, mx, my + 27); ctx.restore();
}

function drawCaveDarknessOverlay(
  mainCtx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  camX: number,
  camY: number,
  lp: PlayerState,
  time: number
): void {
  if (!darknessCanvas) darknessCanvas = document.createElement('canvas');
  if (darknessCanvas.width !== viewW || darknessCanvas.height !== viewH) {
    darknessCanvas.width = viewW;
    darknessCanvas.height = viewH;
  }
  const dctx = darknessCanvas.getContext('2d');
  if (!dctx) return;

  dctx.clearRect(0, 0, viewW, viewH);
  dctx.fillStyle = 'rgba(3, 4, 9, 0.88)';
  dctx.fillRect(0, 0, viewW, viewH);

  dctx.save();
  dctx.globalCompositeOperation = 'destination-out';

  const punch = (wx: number, wy: number, r: number) => {
    const sx = wx - camX;
    const sy = wy - camY;
    if (sx < -r || sx > viewW + r || sy < -r || sy > viewH + r) return;
    const g = dctx.createRadialGradient(sx, sy, r * 0.14, sx, sy, r);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(0.65, 'rgba(0,0,0,0.68)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    dctx.fillStyle = g;
    dctx.beginPath(); dctx.arc(sx, sy, r, 0, Math.PI * 2); dctx.fill();
  };

  // Player headlamp
  punch(lp.x, lp.y, lp.skin.headgear === 'helmet' ? 370 : 250);

  // Every flickering cave torch carves a warm glowing tunnel hole!
  for (let i = 0; i < MINE_TORCHES.length; i++) {
    const t = MINE_TORCHES[i];
    punch(t.x, t.y - 14, 195 + Math.sin(time * 8 + i) * 14);
  }

  // Separate subterranean lake glows serenely!
  punch(CAVE_LAKE_ZONE.x + CAVE_LAKE_ZONE.w * 0.25, CAVE_LAKE_ZONE.y + 40, 340);
  punch(CAVE_LAKE_ZONE.x + CAVE_LAKE_ZONE.w * 0.55, CAVE_LAKE_ZONE.y + 40, 340);
  punch(CAVE_LAKE_ZONE.x + CAVE_LAKE_ZONE.w * 0.82, CAVE_LAKE_ZONE.y + 40, 320);

  dctx.restore();

  // Only cover the cave side of the screen
  const caveScreenX = Math.max(0, DEEP_MINE_ZONE.x - camX);
  if (caveScreenX < viewW) {
    mainCtx.drawImage(darknessCanvas, caveScreenX, 0, viewW - caveScreenX, viewH, caveScreenX, 0, viewW - caveScreenX, viewH);
  }
}

export interface RenderFrameParams {
  ctx: CanvasRenderingContext2D;
  viewW: number;
  viewH: number;
  camX: number;
  camY: number;
  shakeX: number;
  shakeY: number;
  time: number;
  roomCode: string;
  mode: GameMode;
  mapId: MapId;
  isGretter: boolean;
  isNuller: boolean;
  btmPhase: BtmLobbyPhase;
  btmCountdown: number;
  btmVotes: Record<string, MapId>;
  secretDoorOpen: boolean;
  ownedItems: string[];
  revealActive: boolean;
  localId: string | null;
  localPlayer: PlayerState | null;
  remotePlayers: PlayerState[];
  monster: MonsterState;
  paleStomper: PaleStomperState;
  mutantDog: MutantDogState;
  ores: OreNode[];
  leaderboard: LeaderboardEntry[];
  decals: BloodDecal[];
  gibs: GibPiece[];
  particles: Particle[];
  slashes: SlashEffect[];
  speechByPlayer: Map<string, string>;
  cursorWorld: Vec2;
  grabHint: Vec2 | null;
  dangerVignette: number;
}

export function renderGameFrame(p: RenderFrameParams): void {
  const { ctx, viewW, viewH, time } = p;
  const cx = p.camX + p.shakeX;
  const cy = p.camY + p.shakeY;
  const activeMap: MapId = p.localPlayer?.inSecretBackrooms ? 'backrooms' : p.mapId;

  drawMapBackground(ctx, cx, cy, viewW, viewH, activeMap, p.isGretter, p.isNuller);

  ctx.save();
  ctx.translate(-cx, -cy);

  drawFluorescentLights(ctx, LAB_LIGHTS, time, p.isGretter);
  if (activeMap === 'lab') {
    for (const prop of LAB_PROPS) drawProp(ctx, prop, time);
    drawSecretLabFeatures(ctx, time, p.localPlayer, p.secretDoorOpen);
  }

  drawBtmWaitingLobby(ctx, p.btmPhase, p.btmCountdown, p.btmVotes, p.localId, p.localPlayer ? { x: p.localPlayer.x, y: p.localPlayer.y } : null);

  drawExpandedLobby(ctx, p.monster, time, p.localPlayer, p.roomCode, p.leaderboard, p.mode, p.ownedItems);

  for (const plat of getPlatformsForMap(activeMap)) drawPlatform(ctx, plat);
  drawWaterZones(ctx, activeMap, time);

  if (activeMap === 'lab') {
    drawMineTorches(ctx, time);
    drawOres(ctx, p.ores, time, p.localPlayer ? { x: p.localPlayer.x, y: p.localPlayer.y } : null, p.mode === 'mining');
  }

  for (const decal of p.decals) {
    ctx.save(); ctx.globalAlpha = decal.alpha * 0.85;
    ctx.fillStyle = '#7f1d1d'; ctx.beginPath(); ctx.ellipse(decal.x, decal.y, decal.r, decal.r * 0.34, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#dc2626'; ctx.beginPath(); ctx.ellipse(decal.x, decal.y - 1, decal.r * 0.45, decal.r * 0.18, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  for (const gib of p.gibs) drawGib(ctx, gib, time);

  // Pickaxe ONLY shown when actually in Mining Mode!
  const showPickaxe = p.mode === 'mining';

  for (const rp of p.remotePlayers) {
    if (!rp.alive || rp.isMonster) continue;
    drawMonkey(ctx, {
      x: rp.x, y: rp.y, rot: rp.rot, facing: rp.facing, skin: rp.skin,
      leftHand: rp.leftHand, rightHand: rp.rightHand, limbs: rp.limbs,
      leftAnchored: rp.leftAnchored, rightAnchored: rp.rightAnchored,
      name: rp.name, hp: rp.hp, maxHp: rp.maxHp, escaped: rp.escaped,
      speech: p.speechByPlayer.get(rp.id) || null,
      hasPickaxe: showPickaxe, swingAt: rp.swingAt, time,
    });
  }

  if (p.localPlayer && p.localPlayer.alive && !p.localPlayer.isMonster) {
    const lp = p.localPlayer;
    drawMonkey(ctx, {
      x: lp.x, y: lp.y, rot: lp.rot, facing: lp.facing, skin: lp.skin,
      leftHand: lp.leftHand, rightHand: lp.rightHand, limbs: lp.limbs,
      leftAnchored: lp.leftAnchored, rightAnchored: lp.rightAnchored,
      hitFlash: Date.now() - lp.lastHitAt < 220 ? 1 : 0,
      name: lp.name, hp: lp.hp, maxHp: lp.maxHp, isLocal: true, escaped: lp.escaped,
      speech: p.speechByPlayer.get(lp.id) || null,
      hasPickaxe: showPickaxe, swingAt: lp.swingAt, time,
    });
    if (p.grabHint) {
      ctx.save(); ctx.strokeStyle = '#d97706'; ctx.fillStyle = 'rgba(250,204,21,0.28)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(p.grabHint.x, p.grabHint.y, 12, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
  }

  if (!p.isNuller && (p.mode !== 'dont_splash' || p.isGretter)) {
    drawInfectedMonster(ctx, p.monster, time);
  }
  if (activeMap === 'backrooms') {
    drawPaleArmlessEntity(ctx, p.paleStomper, time);
  }
  drawMutantDog(ctx, p.mutantDog, time);
  drawSlashEffects(ctx, p.slashes);

  for (const pt of p.particles) {
    ctx.save(); ctx.globalAlpha = Math.max(0, pt.alpha);
    if (pt.kind === 'scream_ring') {
      ctx.strokeStyle = pt.color; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2); ctx.stroke();
    } else if (pt.kind === 'bone') {
      ctx.translate(pt.x, pt.y); ctx.rotate(pt.life * 14);
      ctx.fillStyle = pt.color; ctx.fillRect(-pt.size, -1.6, pt.size * 2, 3.2);
    } else {
      ctx.fillStyle = pt.color; ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  if (p.revealActive) {
    const pulseR = 32 + ((time * 90) % 44);
    for (const rp of p.remotePlayers) {
      if (!rp.alive || rp.isMonster) continue;
      ctx.save(); ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2.6; ctx.globalAlpha = 0.85;
      ctx.beginPath(); ctx.arc(rp.x, rp.y, pulseR, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
    if (!p.isNuller) {
      ctx.save(); ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 3; ctx.globalAlpha = 0.9;
      ctx.beginPath(); ctx.arc(p.monster.x, p.monster.y, pulseR + 8, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
  }

  ctx.restore();

  // Cave Darkness with flickering torches, cave lake shimmer & headlamp holes!
  if (activeMap === 'lab' && p.localPlayer && p.localPlayer.x > DEEP_MINE_ZONE.x - 160) {
    drawCaveDarknessOverlay(ctx, viewW, viewH, cx, cy, p.localPlayer, time);
  }

  // Edge markers (NEVER show for GRETTER or NULLER!)
  if (!p.isGretter && !p.isNuller && p.mode !== 'dont_splash' && p.btmPhase !== 'lobby') {
    const distM = p.localPlayer ? Math.round(Math.hypot(p.monster.x - p.localPlayer.x, p.monster.y - p.localPlayer.y) / 36) : 0;
    drawEdgeMarker(ctx, cx, cy, viewW, viewH, p.monster.x, p.monster.y, '#dc2626', p.revealActive ? `MONSTRUO ${distM}m` : `${distM}m`);
  }
  if (p.revealActive) {
    for (const rp of p.remotePlayers) {
      if (!rp.alive || rp.isMonster) continue;
      drawEdgeMarker(ctx, cx, cy, viewW, viewH, rp.x, rp.y, '#38bdf8', rp.name.slice(0, 8));
    }
  }
  if (p.mode === 'mining') {
    drawEdgeMarker(ctx, cx, cy, viewW, viewH, DEEP_MINE_ZONE.x + 700, DEEP_MINE_ZONE.y + 720, '#a855f7', 'CAVERNA');
  }

  if (p.dangerVignette > 0.01) {
    const vg = ctx.createRadialGradient(viewW / 2, viewH / 2, Math.min(viewW, viewH) * 0.25, viewW / 2, viewH / 2, Math.max(viewW, viewH) * 0.72);
    vg.addColorStop(0, 'rgba(185,28,28,0)');
    vg.addColorStop(1, p.isGretter || p.isNuller ? `rgba(0,0,0,${Math.min(0.86, p.dangerVignette + 0.16)})` : `rgba(153,27,27,${Math.min(0.62, p.dangerVignette)})`);
    ctx.fillStyle = vg; ctx.fillRect(0, 0, viewW, viewH);
  }
}

export { PLAYER_RADIUS, MONSTER_RADIUS };
