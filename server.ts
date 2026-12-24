import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import {
  BACKROOMS_HOLE_ZONE,
  BACKROOMS_SPAWN_POINT,
  BTM_DURATION_SEC,
  BTM_LOBBY_WAIT_SEC,
  BTM_REVEAL_DURATION_MS,
  BTM_REVEAL_INTERVAL_SEC,
  BTM_SPAWN_POINT,
  DEEP_MINE_ZONE,
  DEFAULT_SKIN,
  getPlatformsForMap,
  GRETTER_CAVE_SPOTS,
  INITIAL_ORES,
  KEYCARD_ZONE,
  LAB_FLOOR_Y,
  LOBBY_TOP_Y,
  MONSTER_PATROL_POINTS,
  MONSTER_RADIUS,
  ORE_LABELS,
  ORE_VALUES,
  PLAYER_RADIUS,
  POOL_SPAWN_POINT,
  SECRET_DOOR_ZONE,
  SHIELD_X,
  SPAWN_POINT,
  WORLD_H,
  WORLD_W,
} from './src/shared/protocol.ts';
import type {
  AttackEventPayload,
  AttackType,
  BloodDecal,
  BtmLobbyPhase,
  ChatMessage,
  ClientMessage,
  GameMode,
  KillFeedItem,
  LeaderboardEntry,
  MapId,
  MonkeySkin,
  MonsterState,
  MonsterVariant,
  MutantDogState,
  OreNode,
  PaleStomperState,
  PlayerState,
  RoomSnapshot,
  RoundPhase,
  ServerMessage,
} from './src/shared/protocol.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProd = process.env.NODE_ENV === 'production';

interface ConnectedClient {
  id: string;
  ws: WebSocket;
  roomCode: string;
}

interface Room {
  code: string;
  mode: GameMode;
  mapId: MapId;
  isGretter: boolean;
  isNuller: boolean;
  phase: RoundPhase;
  phaseTimer: number;
  roundNumber: number;
  elapsed: number;
  timeLimitSec: number;
  revealUntil: number;
  lastRevealBucket: number;
  btmPhase: BtmLobbyPhase;
  btmCountdown: number;
  btmVotes: Record<string, MapId>;
  secretDoorOpen: boolean;
  exitOpen: boolean;
  ores: OreNode[];
  players: Map<string, PlayerState>;
  clients: Map<string, WebSocket>;
  monster: MonsterState;
  paleStomper: PaleStomperState;
  mutantDog: MutantDogState;
  patrolIndex: number;
  stalkTimer: number;
  stalkSpotIndex: number;
  gretterWarnedAt: number;
  gretterPendingScream: boolean;
  nullerMsgTimer: number;
  nullerScreamTimer: number;
  jumpCooldown: number;
  decals: BloodDecal[];
  feed: KillFeedItem[];
  chat: ChatMessage[];
  lastActivityAt: number;
  lastBroadcastAt: number;
}

const rooms = new Map<string, Room>();
const clientMeta = new WeakMap<WebSocket, ConnectedClient>();

let seqId = 1;
function nextId(prefix: string): string {
  seqId += 1;
  return `${prefix}-${seqId}-${Math.floor(Math.random() * 999)}`;
}

function sanitizeRoomCode(raw: string | undefined): string {
  const cleaned = (raw || 'LAB-01').toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 12);
  return cleaned || 'LAB-01';
}

function sanitizeName(raw: string | undefined): string {
  const cleaned = (raw || 'Sujeto').trim().replace(/\s+/g, ' ').slice(0, 18);
  return cleaned || 'Sujeto';
}

function sanitizeColor(raw: string | undefined, fallback: string): string {
  if (typeof raw === 'string' && /^#[0-9a-fA-F]{6}$/.test(raw)) return raw;
  return fallback;
}

function sanitizeMonsterVariant(raw: string | undefined): MonsterVariant {
  const allowed: MonsterVariant[] = ['normal', 'blade', 'hammer', 'harpoon', 'chainsaw', 'pickaxe'];
  return allowed.includes(raw as MonsterVariant) ? (raw as MonsterVariant) : 'normal';
}

function sanitizeSkin(raw: Partial<MonkeySkin> | undefined): MonkeySkin {
  const patterns = ['solid', 'stripes', 'spots', 'bandages', 'toxic'] as const;
  const headgear = [
    'none', 'gilla_cap', 'santa_hat', 'reindeer_antlers', 'xmas_star',
    'helmet', 'cap', 'goggles', 'bandana', 'antenna', 'crown', 'headphones', 'mask',
  ] as const;
  const eyes = ['normal', 'scared', 'angry', 'visor', 'patch', 'crazy'] as const;
  const outfits = ['none', 'xmas_scarf', 'labcoat', 'tie', 'collar', 'vest', 'scarf'] as const;
  return {
    furColor: sanitizeColor(raw?.furColor, DEFAULT_SKIN.furColor),
    faceColor: sanitizeColor(raw?.faceColor, DEFAULT_SKIN.faceColor),
    pattern: patterns.includes(raw?.pattern as typeof patterns[number]) ? (raw!.pattern as MonkeySkin['pattern']) : 'solid',
    headgear: headgear.includes(raw?.headgear as typeof headgear[number]) ? (raw!.headgear as MonkeySkin['headgear']) : 'gilla_cap',
    eyes: eyes.includes(raw?.eyes as typeof eyes[number]) ? (raw!.eyes as MonkeySkin['eyes']) : 'normal',
    outfit: outfits.includes(raw?.outfit as typeof outfits[number]) ? (raw!.outfit as MonkeySkin['outfit']) : 'none',
  };
}

function createFreshMonster(isGretter: boolean, isNuller = false): MonsterState {
  if (isNuller) {
    return {
      x: -9999,
      y: -9999,
      vx: 0,
      vy: 0,
      facing: -1,
      rot: 0,
      leftHand: { x: -9999, y: -9999 },
      rightHand: { x: -9999, y: -9999 },
      targetId: null,
      mode: 'patrol',
      rage: 0,
      roarAt: 0,
      attackAt: 0,
      shieldHitAt: 0,
      lastAttackType: null,
      jawOpen: 0,
      isGretter: false,
      controlledBy: null,
      variant: 'normal',
      stalkAlpha: 0,
    };
  }
  const spot = isGretter ? GRETTER_CAVE_SPOTS[0] : { x: 2560, y: 760 };
  return {
    x: spot.x,
    y: spot.y,
    vx: 0,
    vy: 0,
    facing: -1,
    rot: 0,
    leftHand: { x: spot.x - 40, y: spot.y + 40 },
    rightHand: { x: spot.x + 40, y: spot.y + 40 },
    targetId: null,
    mode: 'patrol',
    rage: 0,
    roarAt: 0,
    attackAt: 0,
    shieldHitAt: 0,
    lastAttackType: null,
    jawOpen: 0.1,
    isGretter,
    controlledBy: null,
    variant: 'normal',
    stalkPhase: isGretter ? 'lurk' : undefined,
    stalkAlpha: isGretter ? 0 : 1,
  };
}

function createFreshPaleStomper(): PaleStomperState {
  return {
    active: false,
    x: 2980,
    y: 1220,
    vx: 0,
    vy: 0,
    facing: -1,
    stompAt: 0,
  };
}

function createFreshDog(): MutantDogState {
  return { active: false, x: 1900, y: 1260, vx: 0, vy: 0, facing: 1, targetId: null, attackAt: 0 };
}

function createFreshPlayer(
  id: string,
  name: string,
  skin: MonkeySkin,
  index: number,
  spawnAt: { x: number; y: number } = SPAWN_POINT,
  preserve?: Partial<Pick<PlayerState, 'score' | 'oresMined' | 'kills' | 'escapes' | 'inventory' | 'monsterVariant' | 'hasKeycard'>>
): PlayerState {
  const offsetX = ((index % 5) - 2) * 32;
  const sx = spawnAt.x + offsetX;
  const sy = spawnAt.y;
  return {
    id,
    name,
    skin,
    x: sx,
    y: sy,
    vx: 0,
    vy: 0,
    rot: 0,
    facing: 1,
    leftHand: { x: sx - 32, y: sy + 18 },
    rightHand: { x: sx + 32, y: sy + 18 },
    leftAnchored: false,
    rightAnchored: false,
    limbs: { head: true, leftArm: true, rightArm: true, torsoIntact: true, legs: true },
    hp: 100,
    maxHp: 100,
    alive: true,
    escaped: false,
    isMonster: false,
    monsterVariant: preserve?.monsterVariant ?? 'normal',
    hasKeycard: preserve?.hasKeycard ?? false,
    inSecretBackrooms: false,
    inventory: preserve?.inventory ? { ...preserve.inventory } : { cyan: 0, green: 0, purple: 0 },
    score: preserve?.score ?? 0,
    oresMined: preserve?.oresMined ?? 0,
    kills: preserve?.kills ?? 0,
    escapes: preserve?.escapes ?? 0,
    respawnAt: 0,
    lastHitAt: 0,
    screamAt: 0,
    hitCount: 0,
    swingAt: 0,
  };
}

function getOrCreateRoom(code: string): Room {
  const cleanCode = sanitizeRoomCode(code);
  let room = rooms.get(cleanCode);
  if (!room) {
    // Secret psychological horror rooms — ZERO direct giveaway messages anywhere!
    const isGretter = cleanCode === 'GRETTER';
    const isNuller = cleanCode === 'NULLER';
    room = {
      code: cleanCode,
      mode: 'escape',
      mapId: 'lab',
      isGretter,
      isNuller,
      phase: 'playing',
      phaseTimer: 0,
      roundNumber: 1,
      elapsed: 0,
      timeLimitSec: 0,
      revealUntil: 0,
      lastRevealBucket: 0,
      btmPhase: 'playing',
      btmCountdown: 0,
      btmVotes: {},
      secretDoorOpen: false,
      exitOpen: false,
      ores: INITIAL_ORES.map((o) => ({ ...o })),
      players: new Map(),
      clients: new Map(),
      monster: createFreshMonster(isGretter, isNuller),
      paleStomper: createFreshPaleStomper(),
      mutantDog: createFreshDog(),
      patrolIndex: 0,
      stalkTimer: 7,
      stalkSpotIndex: 0,
      gretterWarnedAt: 0,
      gretterPendingScream: false,
      nullerMsgTimer: 28 + Math.random() * 16,
      nullerScreamTimer: 48 + Math.random() * 22,
      jumpCooldown: 0,
      decals: [],
      feed: [
        {
          id: nextId('feed'),
          text: `Sala ${cleanCode} activa · Sobrevive en el sector`,
          kind: 'round',
          at: Date.now(),
        },
      ],
      chat: [
        {
          id: nextId('chat'),
          senderId: 'system',
          senderName: 'LAB',
          senderColor: '#6b7679',
          text: 'Explora la tienda con espejo, los portales de modo, el túnel curvo hacia la caverna con antorchas y el lago oculto.',
          at: Date.now(),
        },
      ],
      lastActivityAt: Date.now(),
      lastBroadcastAt: 0,
    };
    rooms.set(cleanCode, room);
  }
  return room;
}

function pushFeed(room: Room, text: string, kind: KillFeedItem['kind']): KillFeedItem {
  const item: KillFeedItem = { id: nextId('feed'), text, kind, at: Date.now() };
  room.feed.push(item);
  if (room.feed.length > 24) room.feed.shift();
  return item;
}

function pushCreepyChat(room: Room, senderName: string, senderColor: string, text: string): void {
  const chatMsg: ChatMessage = {
    id: nextId('chat'),
    senderId: 'unknown',
    senderName,
    senderColor,
    text,
    at: Date.now(),
  };
  room.chat.push(chatMsg);
  if (room.chat.length > 35) room.chat.shift();
  broadcast(room, { type: 'chat', message: chatMsg });
}

function addDecal(room: Room, x: number, y: number, r: number, onWall = false): BloodDecal {
  const decal: BloodDecal = {
    x: Math.max(60, Math.min(WORLD_W - 60, x)),
    y: Math.max(60, Math.min(WORLD_H - 60, y)),
    r,
    seed: Math.random() * 1000,
    alpha: 0.65 + Math.random() * 0.3,
    onWall,
  };
  room.decals.push(decal);
  if (room.decals.length > 90) room.decals.shift();
  return decal;
}

function sendTo(ws: WebSocket, msg: ServerMessage): void {
  if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg));
}

function broadcast(room: Room, msg: ServerMessage, exceptId?: string): void {
  const raw = JSON.stringify(msg);
  for (const [id, ws] of room.clients.entries()) {
    if (id === exceptId) continue;
    if (ws.readyState === WebSocket.OPEN) ws.send(raw);
  }
}

function buildLeaderboard(room: Room): LeaderboardEntry[] {
  return Array.from(room.players.values())
    .map((p) => ({
      id: p.id,
      name: p.name,
      furColor: p.skin.furColor,
      isMonster: p.isMonster,
      score: p.score,
      oresMined: p.oresMined,
      kills: p.kills,
      escapes: p.escapes,
    }))
    .sort((a, b) => b.score - a.score || b.escapes - a.escapes || b.kills - a.kills);
}

function buildSnapshot(room: Room): RoomSnapshot {
  return {
    roomCode: room.code,
    mode: room.mode,
    mapId: room.mapId,
    isGretter: room.isGretter,
    isNuller: room.isNuller,
    phase: room.phase,
    phaseTimer: room.phaseTimer,
    roundNumber: room.roundNumber,
    elapsed: room.elapsed,
    timeLimitSec: room.timeLimitSec,
    revealUntil: room.revealUntil,
    btmPhase: room.btmPhase,
    btmCountdown: Math.max(0, room.btmCountdown),
    btmVotes: { ...room.btmVotes },
    secretDoorOpen: room.secretDoorOpen,
    exitOpen: room.exitOpen,
    fuses: [],
    ores: room.ores.map((o) => ({ ...o })),
    players: Array.from(room.players.values()),
    monster: {
      ...room.monster,
      leftHand: { ...room.monster.leftHand },
      rightHand: { ...room.monster.rightHand },
    },
    paleStomper: { ...room.paleStomper },
    mutantDog: { ...room.mutantDog },
    leaderboard: buildLeaderboard(room),
  };
}

function getSpawnForMap(mapId: MapId): { x: number; y: number } {
  if (mapId === 'poolrooms') return POOL_SPAWN_POINT;
  if (mapId === 'backrooms') return BACKROOMS_SPAWN_POINT;
  return SPAWN_POINT;
}

function isInSafeLobby(p: PlayerState): boolean {
  if (p.inSecretBackrooms) return false;
  return p.x < SHIELD_X && p.y > LOBBY_TOP_Y && p.y < LAB_FLOOR_Y + 20;
}

function isInBtmWaitingLobby(p: PlayerState): boolean {
  return p.y < 460 && p.x < 1300;
}

function isInCave(p: PlayerState): boolean {
  return p.x >= DEEP_MINE_ZONE.x;
}

function enterBtmLobby(room: Room, reason: string): void {
  room.mode = 'be_the_monster';
  room.btmPhase = 'lobby';
  room.btmCountdown = BTM_LOBBY_WAIT_SEC;
  room.btmVotes = {};
  room.phase = 'playing';
  room.elapsed = 0;
  room.timeLimitSec = BTM_DURATION_SEC;
  room.revealUntil = 0;
  room.lastRevealBucket = 0;
  room.monster = createFreshMonster(room.isGretter);
  room.paleStomper = createFreshPaleStomper();

  let idx = 0;
  for (const p of room.players.values()) {
    const fresh = createFreshPlayer(p.id, p.name, p.skin, idx++, BTM_SPAWN_POINT, {
      score: p.score,
      oresMined: p.oresMined,
      kills: p.kills,
      escapes: p.escapes,
      inventory: p.inventory,
      monsterVariant: p.monsterVariant,
      hasKeycard: p.hasKeycard,
    });
    room.players.set(p.id, fresh);
  }
  const feedItem = pushFeed(room, reason, 'mode');
  broadcast(room, { type: 'round_reset', snapshot: buildSnapshot(room), feedItem });
}

function launchBtmMatch(room: Room): void {
  // Tally votes across lab & backrooms (default backrooms on tie)
  let labVotes = 0;
  let brVotes = 0;
  for (const vote of Object.values(room.btmVotes)) {
    if (vote === 'lab') labVotes += 1;
    else if (vote === 'backrooms') brVotes += 1;
  }
  const winningMap: MapId = labVotes > brVotes ? 'lab' : 'backrooms';
  room.mapId = winningMap;
  room.btmPhase = 'playing';
  room.btmCountdown = 0;
  room.elapsed = 0;
  room.timeLimitSec = BTM_DURATION_SEC;
  room.revealUntil = 0;
  room.lastRevealBucket = 0;
  room.roundNumber += 1;

  // Truly random monster selection across ALL players in the room!
  const ids = Array.from(room.players.keys());
  const assignedMonsterId = ids.length > 0 ? ids[Math.floor(Math.random() * ids.length)] : null;
  room.monster = createFreshMonster(room.isGretter);
  room.monster.controlledBy = assignedMonsterId;
  room.paleStomper = createFreshPaleStomper();
  if (winningMap === 'backrooms') {
    room.paleStomper.active = true;
  }

  const survivorSpawn = getSpawnForMap(winningMap);
  const monsterSpawn = { x: 3180, y: winningMap === 'backrooms' ? 920 : 740 };
  let idx = 0;
  for (const p of room.players.values()) {
    const isMon = p.id === assignedMonsterId;
    const fresh = createFreshPlayer(p.id, p.name, p.skin, idx++, isMon ? monsterSpawn : survivorSpawn, {
      score: p.score,
      oresMined: p.oresMined,
      kills: p.kills,
      escapes: p.escapes,
      inventory: p.inventory,
      monsterVariant: p.monsterVariant,
      hasKeycard: p.hasKeycard,
    });
    fresh.isMonster = isMon;
    if (isMon) room.monster.variant = fresh.monsterVariant;
    room.players.set(p.id, fresh);

    const ws = room.clients.get(p.id);
    if (ws) {
      sendTo(ws, { type: 'role_assigned', isMonster: isMon, mapId: winningMap });
    }
  }

  const mapName = winningMap === 'backrooms' ? 'Backrooms' : 'Laboratorio';
  const feedItem = pushFeed(room, `¡Inició Sé el Monstruo! Mapa elegido: ${mapName} (10 min)`, 'mode');
  broadcast(room, { type: 'round_reset', snapshot: buildSnapshot(room), feedItem });
}

function resetRound(room: Room, reason: string, keepInLobby = true): void {
  if (room.mode === 'be_the_monster' && keepInLobby) {
    enterBtmLobby(room, reason);
    return;
  }
  room.roundNumber += 1;
  room.phase = 'playing';
  room.phaseTimer = 0;
  room.elapsed = 0;
  room.timeLimitSec = room.mode === 'be_the_monster' ? BTM_DURATION_SEC : 0;
  room.revealUntil = 0;
  room.lastRevealBucket = 0;
  room.btmPhase = 'playing';
  room.exitOpen = false;
  room.ores = INITIAL_ORES.map((o) => ({ ...o }));
  room.monster = createFreshMonster(room.isGretter, room.isNuller);
  room.paleStomper = createFreshPaleStomper();
  if (room.mapId === 'backrooms') room.paleStomper.active = true;
  room.mutantDog = createFreshDog();
  room.patrolIndex = Math.floor(Math.random() * MONSTER_PATROL_POINTS.length);
  room.stalkTimer = 6 + Math.random() * 5;
  room.gretterPendingScream = false;
  room.jumpCooldown = 0;
  if (room.decals.length > 25) room.decals = room.decals.slice(-25);

  const spawn = keepInLobby ? SPAWN_POINT : getSpawnForMap(room.mapId);
  let idx = 0;
  for (const p of room.players.values()) {
    const fresh = createFreshPlayer(p.id, p.name, p.skin, idx++, spawn, {
      score: p.score,
      oresMined: p.oresMined,
      kills: p.kills,
      escapes: p.escapes,
      inventory: p.inventory,
      monsterVariant: p.monsterVariant,
      hasKeycard: p.hasKeycard,
    });
    room.players.set(p.id, fresh);
  }
  const feedItem = pushFeed(room, reason, 'round');
  broadcast(room, { type: 'round_reset', snapshot: buildSnapshot(room), feedItem });
}

function resolveCirclePlatforms(
  x: number,
  y: number,
  vx: number,
  vy: number,
  r: number,
  mapId: MapId
): { x: number; y: number; vx: number; vy: number; grounded: boolean; hitWall: boolean } {
  let grounded = false;
  let hitWall = false;
  const platforms = getPlatformsForMap(mapId);
  for (const plat of platforms) {
    const closestX = Math.max(plat.x, Math.min(x, plat.x + plat.w));
    const closestY = Math.max(plat.y, Math.min(y, plat.y + plat.h));
    const dx = x - closestX;
    const dy = y - closestY;
    const distSq = dx * dx + dy * dy;
    if (distSq < r * r) {
      const dist = Math.sqrt(distSq);
      let nx = 0;
      let ny = -1;
      let overlap = r - dist;
      if (dist > 0.0001) {
        nx = dx / dist;
        ny = dy / dist;
      } else {
        const leftPen = x - plat.x;
        const rightPen = plat.x + plat.w - x;
        const topPen = y - plat.y;
        const botPen = plat.y + plat.h - y;
        const minPen = Math.min(leftPen, rightPen, topPen, botPen);
        if (minPen === topPen) { nx = 0; ny = -1; overlap = topPen + r; }
        else if (minPen === botPen) { nx = 0; ny = 1; overlap = botPen + r; }
        else if (minPen === leftPen) { nx = -1; ny = 0; overlap = leftPen + r; }
        else { nx = 1; ny = 0; overlap = rightPen + r; }
      }
      x += nx * overlap;
      y += ny * overlap;
      const vn = vx * nx + vy * ny;
      if (vn < 0) {
        vx -= vn * nx * 1.15;
        vy -= vn * ny * 1.15;
      }
      if (ny < -0.5) grounded = true;
      if (Math.abs(nx) > 0.6) hitWall = true;
    }
  }
  return { x, y, vx, vy, grounded, hitWall };
}

function chooseAttack(player: PlayerState, rage: number, forceFatal = false): AttackType {
  if (forceFatal) {
    const f = Math.random();
    if (f < 0.34) return 'decapitate';
    if (f < 0.68) return 'bisect';
    return 'dismember';
  }
  const missingBothArms = !player.limbs.leftArm && !player.limbs.rightArm;
  if (player.hitCount === 0 && player.hp >= 95) {
    const r = Math.random();
    if (r < 0.35) return 'punch';
    if (r < 0.68) return 'rip_left_arm';
    return 'rip_right_arm';
  }
  const r = Math.random();
  const lethalBias = player.hp <= 42 || missingBothArms ? 0.68 : 0.36 + rage * 0.2;
  if (r < lethalBias) {
    const f = Math.random();
    if (f < 0.35) return 'decapitate';
    if (f < 0.7) return 'bisect';
    return 'dismember';
  }
  if (player.limbs.leftArm && player.limbs.rightArm) {
    return Math.random() < 0.5 ? 'rip_left_arm' : 'rip_right_arm';
  }
  if (player.limbs.leftArm) return 'rip_left_arm';
  if (player.limbs.rightArm) return 'rip_right_arm';
  return 'dismember';
}

function describeAttack(
  targetName: string,
  attackType: AttackType,
  byDog: boolean,
  byStomper: boolean,
  isGretter: boolean,
  isNuller: boolean
): string {
  if (byDog) return `¡Un perro mutante gigante devoró a ${targetName} por tocar el agua!`;
  if (byStomper) return `Una entidad pálida pisoteó y aplastó a ${targetName}`;
  const who = isGretter || isNuller ? 'Una presencia' : 'El mono gris';
  switch (attackType) {
    case 'punch': return `${who} golpeó brutalmente a ${targetName}`;
    case 'rip_left_arm': return `${who} le arrancó el brazo izquierdo a ${targetName}`;
    case 'rip_right_arm': return `${who} le arrancó el brazo derecho a ${targetName}`;
    case 'decapitate': return `${who} decapitó a ${targetName}`;
    case 'bisect': return `${who} partió en dos a ${targetName}`;
    case 'dismember': return `${who} descuartizó a ${targetName}`;
  }
}

function executeAttack(
  room: Room,
  player: PlayerState,
  attackerX: number,
  attackerY: number,
  now: number,
  opts: { byDog?: boolean; byStomper?: boolean; attackerPlayer?: PlayerState | null; forceFatal?: boolean } = {}
): void {
  const byDog = Boolean(opts.byDog);
  const byStomper = Boolean(opts.byStomper);
  const attackType = byStomper ? 'dismember' : chooseAttack(player, room.monster.rage, Boolean(opts.forceFatal || byDog));
  const dx = player.x - attackerX;
  const dy = player.y - attackerY;
  const len = Math.hypot(dx, dy) || 1;
  const nx = dx / len;
  const ny = dy / len;

  const newLimbs = { ...player.limbs };
  let damage = 0;
  let knockPower = byStomper ? 420 : 860;

  switch (attackType) {
    case 'punch': damage = 28; knockPower = 960; break;
    case 'rip_left_arm': newLimbs.leftArm = false; damage = 34; knockPower = 740; break;
    case 'rip_right_arm': newLimbs.rightArm = false; damage = 34; knockPower = 740; break;
    case 'decapitate': newLimbs.head = false; damage = 100; knockPower = 540; break;
    case 'bisect': newLimbs.torsoIntact = false; damage = 100; knockPower = 620; break;
    case 'dismember':
      newLimbs.head = false; newLimbs.leftArm = false; newLimbs.rightArm = false;
      newLimbs.torsoIntact = false; newLimbs.legs = false;
      damage = 100; knockPower = 700;
      break;
  }

  player.limbs = newLimbs;
  player.hp = Math.max(0, player.hp - damage);
  player.hitCount += 1;
  player.lastHitAt = now;

  const killed = player.hp <= 0 || !newLimbs.head || !newLimbs.torsoIntact;
  if (killed) {
    player.alive = false;
    player.inSecretBackrooms = false;
    player.respawnAt = now + 4800;
    if (opts.attackerPlayer) {
      opts.attackerPlayer.kills += 1;
      opts.attackerPlayer.score += 35;
    }
  }

  const knockX = nx * knockPower;
  const knockY = byStomper ? 380 : ny * knockPower - 340;
  player.vx = knockX;
  player.vy = knockY;

  if (!byDog && !byStomper) {
    room.monster.lastAttackType = attackType;
    room.monster.attackAt = now;
    room.monster.mode = 'attack_recover';
    room.monster.jawOpen = 1;
  }

  const decalCount = killed ? 3 : 1;
  for (let i = 0; i < decalCount; i++) {
    const decal = addDecal(
      room,
      player.x + (Math.random() - 0.5) * 90,
      Math.min(WORLD_H - 120, player.y + 18 + Math.random() * 22),
      killed ? 20 + Math.random() * 24 : 12 + Math.random() * 14,
      false
    );
    broadcast(room, { type: 'decal', decal });
  }

  const event: AttackEventPayload = {
    id: nextId('atk'),
    targetId: player.id,
    targetName: player.name,
    attackType,
    byDog,
    byStomper,
    isGretter: room.isGretter && !byDog && !byStomper,
    isNuller: room.isNuller && !byDog && !byStomper,
    x: player.x,
    y: player.y,
    vx: player.vx,
    vy: player.vy,
    knockX,
    knockY,
    skin: player.skin,
    newLimbs: { ...newLimbs },
    newHp: player.hp,
    killed,
    timestamp: now,
  };

  const feedItem = pushFeed(room, describeAttack(player.name, attackType, byDog, byStomper, room.isGretter, room.isNuller), killed ? 'kill' : 'attack');
  broadcast(room, { type: 'attack', event, feedItem });
}

function triggerSplashKill(room: Room, player: PlayerState, now: number): void {
  if (room.mode !== 'dont_splash' || !player.alive || isInSafeLobby(player)) return;
  const side = player.x > 2600 ? 1 : -1;
  room.mutantDog = {
    active: true,
    x: player.x + side * 260,
    y: 1220,
    vx: -side * 960,
    vy: -240,
    facing: -side,
    targetId: player.id,
    attackAt: now,
  };
  executeAttack(room, player, player.x + side * 40, player.y, now, { byDog: true, forceFatal: true });
}

// GRETTER ONLY appears inside the dark caves (x >= DEEP_MINE_ZONE.x)
// Before screaming, sends "¿yo anybody here" in chat, then emits ultra-deep Slendytubbies scream!
function stepGretterCaveAI(room: Room, dt: number, now: number): void {
  const m = room.monster;
  m.isGretter = true;
  m.rage = Math.min(1, room.elapsed / 120);
  m.jawOpen = 0.05;

  let target: PlayerState | null = null;
  let bestDist = Infinity;
  for (const p of room.players.values()) {
    if (!p.alive || p.escaped || p.isMonster || !isInCave(p)) continue;
    const d = Math.hypot(p.x - m.x, p.y - m.y);
    if (d < bestDist) {
      bestDist = d;
      target = p;
    }
  }

  // Strictly stay hidden inside the cave if nobody is inside the cave yet!
  if (!target) {
    m.stalkPhase = 'lurk';
    m.stalkAlpha = 0;
    const sp = GRETTER_CAVE_SPOTS[room.stalkSpotIndex % GRETTER_CAVE_SPOTS.length];
    m.x = sp.x;
    m.y = sp.y;
    room.gretterPendingScream = false;
    return;
  }

  room.stalkTimer -= dt;

  // Handle warning -> deep scream transition!
  if (room.gretterPendingScream && now - room.gretterWarnedAt >= 2100) {
    room.gretterPendingScream = false;
    m.roarAt = now;
    m.stalkPhase = 'hunt';
    m.stalkAlpha = 1;
    room.stalkTimer = 8.5;
    broadcast(room, { type: 'scream', playerId: 'gretter', x: m.x, y: m.y, kind: 'gretter_deep' });
  }

  const pickCaveShadowSpot = () => {
    const behindDir = -target!.facing;
    const sx = Math.max(DEEP_MINE_ZONE.x + 120, Math.min(WORLD_W - 160, target!.x + behindDir * (380 + Math.random() * 280)));
    const sy = Math.max(DEEP_MINE_ZONE.y + 120, Math.min(WORLD_H - 180, target!.y + (Math.random() - 0.5) * 160));
    m.x = sx;
    m.y = sy;
    m.facing = target!.x >= m.x ? 1 : -1;
    m.vx = 0;
    m.vy = 0;
    m.leftHand = { x: m.x - 16, y: m.y + 42 };
    m.rightHand = { x: m.x + 16, y: m.y + 42 };
  };

  const phase = m.stalkPhase ?? 'lurk';

  if (phase === 'vanish') {
    m.stalkAlpha = Math.max(0, (m.stalkAlpha ?? 0) - dt * 2.2);
    if (room.stalkTimer <= 0) {
      pickCaveShadowSpot();
      m.stalkPhase = 'peek';
      room.stalkTimer = 4.5 + Math.random() * 4;
    }
    return;
  }

  if (phase === 'lurk') {
    m.stalkAlpha = Math.min(0.45, (m.stalkAlpha ?? 0) + dt * 0.35);
    m.facing = target.x >= m.x ? 1 : -1;
    if (m.x < DEEP_MINE_ZONE.x) pickCaveShadowSpot();
    if (room.stalkTimer <= 0) {
      pickCaveShadowSpot();
      m.stalkPhase = 'peek';
      room.stalkTimer = 4.5 + Math.random() * 3.5;
    }
    return;
  }

  if (phase === 'peek') {
    m.stalkAlpha = Math.min(0.88, (m.stalkAlpha ?? 0) + dt * 0.45);
    m.facing = target.x >= m.x ? 1 : -1;
    if (room.stalkTimer <= 0 && !room.gretterPendingScream) {
      // Exact required warning message before GRETTER's ultra-deep scream!
      room.gretterPendingScream = true;
      room.gretterWarnedAt = now;
      pushCreepyChat(room, '?', '#52525b', '¿yo anybody here');
      room.stalkTimer = 6;
    }
    return;
  }

  // HUNT inside the caves ONLY
  m.stalkAlpha = 1;
  const dx = target.x - m.x;
  const dy = target.y - m.y;
  const dist = Math.hypot(dx, dy) || 1;
  m.mode = bestDist < 280 ? 'lunge' : 'chase';
  m.facing = dx >= 0 ? 1 : -1;

  const speed = bestDist < 280 ? 440 : 320;
  m.vx = (dx / dist) * speed;
  m.vy = (dy / dist) * speed;
  m.x = Math.max(DEEP_MINE_ZONE.x + 20, Math.min(WORLD_W - 85, m.x + m.vx * dt));
  m.y = Math.max(DEEP_MINE_ZONE.y + 40, Math.min(WORLD_H - 120, m.y + m.vy * dt));
  const stride = now * 0.013;
  m.leftHand = { x: m.x + m.facing * 42 + Math.sin(stride) * 32, y: m.y + 8 + Math.cos(stride) * 24 };
  m.rightHand = { x: m.x + m.facing * 48 + Math.sin(stride + Math.PI) * 32, y: m.y + 8 + Math.cos(stride + Math.PI) * 24 };

  if (now - target.lastHitAt >= 1200 && Math.hypot(target.x - m.x, target.y - m.y) < MONSTER_RADIUS + PLAYER_RADIUS + 26) {
    executeAttack(room, target, m.x, m.y, now);
    m.stalkPhase = 'vanish';
    room.stalkTimer = 5.5 + Math.random() * 4;
    return;
  }

  if (room.stalkTimer <= 0) {
    m.stalkPhase = 'vanish';
    room.stalkTimer = 4.5 + Math.random() * 4;
  }
}

// NULLER psychological horror: cave-only, infrequent robotic chat warnings + Kane Pixels Bacteria scream!
function stepNullerHaunt(room: Room, dt: number, now: number): void {
  if (!room.isNuller) return;
  let hasPlayerInCave = false;
  let samplePos = { x: DEEP_MINE_ZONE.x + 700, y: DEEP_MINE_ZONE.y + 720 };
  for (const p of room.players.values()) {
    if (!p.alive || p.escaped || !isInCave(p)) continue;
    hasPlayerInCave = true;
    samplePos = { x: p.x, y: p.y };
    break;
  }

  if (!hasPlayerInCave) return;

  room.nullerMsgTimer -= dt;
  room.nullerScreamTimer -= dt;

  if (room.nullerMsgTimer <= 0) {
    room.nullerMsgTimer = 42 + Math.random() * 26;
    const msg = Math.random() < 0.5 ? 'get out' : 'leave me alone';
    pushCreepyChat(room, 'NULL', '#27272a', msg);
  }

  if (room.nullerScreamTimer <= 0) {
    room.nullerScreamTimer = 55 + Math.random() * 30;
    room.monster.roarAt = now;
    broadcast(room, { type: 'scream', playerId: 'nuller', x: samplePos.x, y: samplePos.y, kind: 'nuller_bacteria' });
  }
}

// Pale Armless Entity AI inside Backrooms that STOMPS players with its feet!
function stepPaleStomperAI(room: Room, dt: number, now: number): void {
  const st = room.paleStomper;
  const victims: PlayerState[] = [];
  for (const p of room.players.values()) {
    if (!p.alive || p.escaped || p.isMonster) continue;
    if (p.inSecretBackrooms || (room.mapId === 'backrooms' && !isInSafeLobby(p) && !isInBtmWaitingLobby(p))) {
      victims.push(p);
    }
  }

  if (victims.length === 0) {
    st.active = room.mapId === 'backrooms';
    st.vx *= Math.pow(0.15, dt);
    return;
  }

  st.active = true;
  let target = victims[0];
  let bestDist = Infinity;
  for (const v of victims) {
    const d = Math.hypot(v.x - st.x, v.y - st.y);
    if (d < bestDist) {
      bestDist = d;
      target = v;
    }
  }

  const dx = target.x - st.x;
  const dy = target.y - st.y;
  const dirX = Math.abs(dx) > 8 ? Math.sign(dx) : 0;
  st.facing = dirX !== 0 ? dirX : st.facing;

  // Heavy relentless stomping chase!
  st.vx += dirX * 920 * dt;
  const maxVx = 275;
  if (Math.abs(st.vx) > maxVx) st.vx = Math.sign(st.vx) * maxVx;
  st.vx *= Math.pow(0.32, dt);

  st.vy += 1100 * dt;
  st.x += st.vx * dt;
  st.y += st.vy * dt;

  const res = resolveCirclePlatforms(st.x, st.y, st.vx, st.vy, 30, 'backrooms');
  st.x = Math.max(SHIELD_X + 60, Math.min(WORLD_W - 80, res.x));
  st.y = Math.max(120, Math.min(LAB_FLOOR_Y - 30, res.y));
  st.vx = res.vx;
  st.vy = res.vy;

  if ((dy < -90 && res.grounded) || res.hitWall) {
    st.vy = -580;
  }

  if (now - target.lastHitAt >= 1100 && Math.hypot(target.x - st.x, target.y - st.y) < 58) {
    st.stompAt = now;
    executeAttack(room, target, st.x, st.y, now, { byStomper: true, forceFatal: true });
  }
}

function stepRoom(room: Room, dt: number, now: number): void {
  if (room.players.size === 0) return;

  // Handle Murder Mystery style BTM waiting lobby countdown!
  if (room.mode === 'be_the_monster' && room.btmPhase === 'lobby') {
    room.btmCountdown -= dt;
    if (room.btmCountdown <= 0) {
      launchBtmMatch(room);
    }
    return;
  }

  room.elapsed += dt;

  // Respawn depleted mine ores
  for (const ore of room.ores) {
    if (ore.hp <= 0 && ore.respawnAt > 0 && now >= ore.respawnAt) {
      ore.hp = ore.maxHp;
      ore.respawnAt = 0;
    }
  }

  // Decay mutant dog after splash attack
  if (room.mutantDog.active) {
    room.mutantDog.x += room.mutantDog.vx * dt;
    room.mutantDog.y = Math.min(1260, room.mutantDog.y + room.mutantDog.vy * dt);
    room.mutantDog.vy += 600 * dt;
    if (now - room.mutantDog.attackAt > 1800) room.mutantDog.active = false;
  }

  if (room.phase === 'escaped' || room.phase === 'wiped') {
    room.phaseTimer -= dt;
    if (room.phaseTimer <= 0) resetRound(room, `Ronda ${room.roundNumber + 1} iniciada`, true);
    return;
  }

  // Be The Monster: 10-minute timer & 2-minute position radar reveal!
  if (room.mode === 'be_the_monster') {
    const bucket = Math.floor(room.elapsed / BTM_REVEAL_INTERVAL_SEC);
    if (bucket > room.lastRevealBucket && room.elapsed < BTM_DURATION_SEC) {
      room.lastRevealBucket = bucket;
      room.revealUntil = now + BTM_REVEAL_DURATION_MS;
      const fi = pushFeed(room, '¡RADAR ACTIVO! Posiciones de todos reveladas por 9s', 'mode');
      broadcast(room, { type: 'feed', feedItem: fi });
    }
    if (room.elapsed >= BTM_DURATION_SEC) {
      for (const p of room.players.values()) {
        if (!p.isMonster && p.alive) {
          p.score += 80;
          p.escapes += 1;
        }
      }
      enterBtmLobby(room, '¡Tiempo cumplido! Los sobrevivientes resistieron 10 minutos (+80 pts)');
      return;
    }
  }

  // Poolrooms splash check
  let activeSurvivorsOutside = 0;
  for (const p of room.players.values()) {
    if (!p.alive || p.escaped || p.isMonster) continue;
    if (!isInSafeLobby(p) && !isInBtmWaitingLobby(p)) activeSurvivorsOutside += 1;
    if (room.mode === 'dont_splash' && p.x > SHIELD_X && p.y > 1185) {
      triggerSplashKill(room, p, now);
    }
  }

  // Pale armless entity inside Backrooms / Secret Hole!
  stepPaleStomperAI(room, dt, now);

  // NULLER haunting messages & Kane Pixels Bacteria scream
  stepNullerHaunt(room, dt, now);

  const m = room.monster;
  const controlledPlayer = m.controlledBy ? room.players.get(m.controlledBy) : null;

  if (controlledPlayer && room.mode === 'be_the_monster') {
    m.x = controlledPlayer.x;
    m.y = controlledPlayer.y;
    m.vx = controlledPlayer.vx;
    m.vy = controlledPlayer.vy;
    m.facing = controlledPlayer.facing;
    m.rot = controlledPlayer.rot;
    m.leftHand = { ...controlledPlayer.leftHand };
    m.rightHand = { ...controlledPlayer.rightHand };
    m.variant = controlledPlayer.monsterVariant;
    m.jawOpen = Math.max(0.18, m.jawOpen - dt * 1.4);
    m.isGretter = room.isGretter;
    m.stalkAlpha = 1;
    return;
  }

  if (room.mode === 'dont_splash' && !room.isGretter) {
    m.x = 7600;
    m.y = 600;
    return;
  }

  // GRETTER ONLY stalks inside the dark caves!
  if (room.isGretter) {
    stepGretterCaveAI(room, dt, now);
    return;
  }

  // No grey monster in NULLER rooms — keep parked harmlessly out of play
  if (room.isNuller) {
    m.x = -9999;
    m.y = -9999;
    m.vx = 0;
    m.vy = 0;
    m.stalkAlpha = 0;
    m.targetId = null;
    m.isGretter = false;
    return;
  }

  // Normal Skinny Grey Monster AI
  m.isGretter = false;
  m.variant = 'normal';
  m.stalkAlpha = 1;
  m.rage = Math.min(1, room.elapsed / 120);
  m.jawOpen = Math.max(0.12, m.jawOpen - dt * 1.4);
  room.jumpCooldown = Math.max(0, room.jumpCooldown - dt);

  let target: PlayerState | null = null;
  let bestDist = Infinity;
  for (const p of room.players.values()) {
    if (!p.alive || p.escaped || isInSafeLobby(p) || isInBtmWaitingLobby(p) || p.isMonster || p.inSecretBackrooms) continue;
    const d = Math.hypot(p.x - m.x, p.y - m.y);
    if (d < bestDist) {
      bestDist = d;
      target = p;
    }
  }

  if (m.mode === 'attack_recover') {
    if (now - m.attackAt > 950 - m.rage * 220) {
      m.mode = target ? 'chase' : 'patrol';
    }
  }

  let goalX = m.x;
  let goalY = m.y;
  const detectRange = room.mode === 'mining' ? 680 : 1480 + m.rage * 600;

  if (m.mode !== 'attack_recover') {
    if (target && bestDist < detectRange) {
      if (m.mode !== 'chase' && m.mode !== 'lunge' && now - m.roarAt > 4400) {
        m.roarAt = now;
        m.jawOpen = 1;
      }
      m.mode = bestDist < 260 ? 'lunge' : 'chase';
      m.targetId = target.id;
      goalX = target.x;
      goalY = target.y;
    } else {
      m.mode = 'patrol';
      m.targetId = null;
      const wp = MONSTER_PATROL_POINTS[room.patrolIndex];
      goalX = wp.x;
      goalY = wp.y;
      if (Math.hypot(wp.x - m.x, wp.y - m.y) < 95) {
        room.patrolIndex = (room.patrolIndex + 1) % MONSTER_PATROL_POINTS.length;
      }
    }
  }

  const dx = goalX - m.x;
  const dy = goalY - m.y;
  const dirX = Math.abs(dx) > 12 ? Math.sign(dx) : 0;
  const speedBase = m.mode === 'patrol' ? 235 : 335 + m.rage * 120;
  const accel = m.mode === 'lunge' ? 1650 : 1200;

  if (m.mode !== 'attack_recover') m.vx += dirX * accel * dt;
  const maxVx = m.mode === 'lunge' ? speedBase + 150 : speedBase;
  m.vx *= Math.pow(0.18, dt);
  if (Math.abs(m.vx) > maxVx) m.vx = Math.sign(m.vx) * maxVx;

  m.vy += 1100 * dt;
  m.x += m.vx * dt;
  m.y += m.vy * dt;
  const res = resolveCirclePlatforms(m.x, m.y, m.vx, m.vy, MONSTER_RADIUS, room.mapId);
  m.x = Math.max(85, Math.min(WORLD_W - 85, res.x));
  m.y = Math.max(95, Math.min(WORLD_H - 120, res.y));
  m.vx = res.vx;
  m.vy = res.vy;

  // Crystal Shield Barrier strictly blocks monster outside Lobby!
  if (m.y > LOBBY_TOP_Y - MONSTER_RADIUS && m.x < SHIELD_X + MONSTER_RADIUS + 14) {
    m.x = SHIELD_X + MONSTER_RADIUS + 14;
    if (m.vx < -80 && now - m.shieldHitAt > 360) {
      m.shieldHitAt = now;
      m.jawOpen = 1;
    }
    m.vx = Math.abs(m.vx) * 0.65 + 150;
  }

  if (room.jumpCooldown <= 0 && m.mode !== 'attack_recover') {
    const needJumpUp = dy < -60 && (res.grounded || res.hitWall);
    const hitObstacle = res.hitWall;
    const lungeLeap = m.mode === 'lunge' && res.grounded && Math.abs(dx) < 250;
    const patrolHop = m.mode === 'patrol' && res.grounded && Math.random() < 0.03;

    if (needJumpUp || hitObstacle) {
      m.vy = dy < -200 ? -740 : -590;
      m.vx += dirX * 260;
      room.jumpCooldown = 0.52;
      m.jawOpen = Math.max(m.jawOpen, 0.7);
    } else if (lungeLeap) {
      m.vy = Math.max(-680, Math.min(-340, dy * 2.1 - 240));
      m.vx += dirX * 330;
      room.jumpCooldown = 0.85;
      m.jawOpen = 0.95;
    } else if (patrolHop) {
      m.vy = -420;
      room.jumpCooldown = 1.1;
    }
  }

  if (Math.abs(dx) > 10) m.facing = Math.sign(dx);
  else if (Math.abs(m.vx) > 20) m.facing = Math.sign(m.vx);
  m.rot = Math.max(-0.35, Math.min(0.35, m.vx * 0.00055));

  const stride = now * (m.mode === 'patrol' ? 0.005 : 0.0115);
  const reachMult = m.mode === 'lunge' ? 1.55 : 1.05;
  m.leftHand.x = m.x + m.facing * 32 * reachMult + Math.sin(stride) * 44;
  m.leftHand.y = m.y + (m.mode === 'lunge' ? -14 : 30) + Math.cos(stride) * 32;
  m.rightHand.x = m.x + m.facing * 38 * reachMult + Math.sin(stride + Math.PI) * 44;
  m.rightHand.y = m.y + (m.mode === 'lunge' ? -18 : 30) + Math.cos(stride + Math.PI) * 32;

  if (activeSurvivorsOutside > 0 && m.mode !== 'attack_recover') {
    for (const p of room.players.values()) {
      if (!p.alive || p.escaped || isInSafeLobby(p) || isInBtmWaitingLobby(p) || p.isMonster || p.inSecretBackrooms) continue;
      if (now - p.lastHitAt < 980) continue;
      const d = Math.hypot(p.x - m.x, p.y - m.y);
      if (d < MONSTER_RADIUS + PLAYER_RADIUS + 20) {
        executeAttack(room, p, m.x, m.y, now);
        break;
      }
    }
  }
}

// ============================================================
// EXPRESS + WEBSOCKET SERVER BOOTSTRAP
// ============================================================

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json());

  app.get('/api/rooms', (_req, res) => {
    const list = Array.from(rooms.values())
      .filter((r) => r.players.size > 0)
      .map((r) => ({
        code: r.code,
        players: r.players.size,
        mode: r.mode,
        mapId: r.mapId,
        roundNumber: r.roundNumber,
      }));
    res.json({ rooms: list });
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: rooms.size });
  });

  if (isProd) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api') || req.path.startsWith('/ws')) return next();
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) res.sendFile(indexFile);
      else next();
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    ws.on('message', (data) => {
      let msg: ClientMessage;
      try {
        msg = JSON.parse(String(data)) as ClientMessage;
      } catch {
        return;
      }

      if (msg.type === 'join') {
        const prev = clientMeta.get(ws);
        if (prev) {
          const prevRoom = rooms.get(prev.roomCode);
          if (prevRoom) {
            prevRoom.clients.delete(prev.id);
            prevRoom.players.delete(prev.id);
            delete prevRoom.btmVotes[prev.id];
          }
        }

        const room = getOrCreateRoom(msg.roomCode);
        const playerId = nextId('ply');
        const name = sanitizeName(msg.name);
        const skin = sanitizeSkin(msg.skin);
        const variant = sanitizeMonsterVariant(msg.monsterVariant);
        const spawn = room.mode === 'be_the_monster' && room.btmPhase === 'lobby' ? BTM_SPAWN_POINT : SPAWN_POINT;
        const player = createFreshPlayer(playerId, name, skin, room.players.size, spawn, {
          score: typeof msg.score === 'number' && Number.isFinite(msg.score) ? Math.max(0, Math.floor(msg.score)) : 0,
          monsterVariant: variant,
        });

        room.clients.set(playerId, ws);
        room.players.set(playerId, player);
        room.lastActivityAt = Date.now();
        clientMeta.set(ws, { id: playerId, ws, roomCode: room.code });

        const joinFeed = pushFeed(room, `${name} entró al lobby`, 'join');
        sendTo(ws, {
          type: 'init',
          playerId,
          snapshot: buildSnapshot(room),
          decals: room.decals,
          feed: room.feed,
          chat: room.chat,
        });
        broadcast(room, { type: 'feed', feedItem: joinFeed }, playerId);
        return;
      }

      const meta = clientMeta.get(ws);
      if (!meta) return;
      const room = rooms.get(meta.roomCode);
      if (!room) return;
      const player = room.players.get(meta.id);
      if (!player) return;

      room.lastActivityAt = Date.now();

      if (msg.type === 'state') {
        if (!player.alive || player.escaped) return;
        const clamp = (v: number, lo: number, hi: number) => (Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : lo);
        player.x = clamp(msg.x, 40, WORLD_W - 40);
        player.y = clamp(msg.y, 40, WORLD_H - 40);
        player.vx = clamp(msg.vx, -2000, 2000);
        player.vy = clamp(msg.vy, -2000, 2000);
        player.rot = clamp(msg.rot, -Math.PI * 2, Math.PI * 2);
        player.facing = msg.facing < 0 ? -1 : 1;
        player.leftHand = { x: clamp(msg.leftHand?.x ?? player.x, 0, WORLD_W), y: clamp(msg.leftHand?.y ?? player.y, 0, WORLD_H) };
        player.rightHand = { x: clamp(msg.rightHand?.x ?? player.x, 0, WORLD_W), y: clamp(msg.rightHand?.y ?? player.y, 0, WORLD_H) };
        player.leftAnchored = Boolean(msg.leftAnchored) && player.limbs.leftArm;
        player.rightAnchored = Boolean(msg.rightAnchored) && player.limbs.rightArm;
      } else if (msg.type === 'skin_update') {
        player.skin = sanitizeSkin(msg.skin);
        player.name = sanitizeName(msg.name);
      } else if (msg.type === 'set_monster_variant') {
        const v = sanitizeMonsterVariant(msg.variant);
        player.monsterVariant = v;
        if (room.monster.controlledBy === player.id) room.monster.variant = v;
      } else if (msg.type === 'chat') {
        const cleanText = String(msg.text || '').trim().replace(/\s+/g, ' ').slice(0, 140);
        if (cleanText.length > 0) {
          const chatMsg: ChatMessage = {
            id: nextId('chat'),
            senderId: player.id,
            senderName: player.name,
            senderColor: player.skin.furColor,
            text: cleanText,
            at: Date.now(),
          };
          room.chat.push(chatMsg);
          if (room.chat.length > 35) room.chat.shift();
          broadcast(room, { type: 'chat', message: chatMsg });
        }
      } else if (msg.type === 'set_mode') {
        const modes: GameMode[] = ['escape', 'be_the_monster', 'dont_splash', 'mining'];
        const maps: MapId[] = ['lab', 'backrooms', 'poolrooms'];
        const nextMode: GameMode = modes.includes(msg.mode) ? msg.mode : 'escape';
        if (nextMode === 'be_the_monster') {
          enterBtmLobby(room, `${player.name} abrió la sala de votación de Sé el Monstruo`);
          return;
        }
        const nextMap: MapId = nextMode === 'dont_splash' ? 'poolrooms' : maps.includes(msg.mapId) ? msg.mapId : 'lab';
        room.mode = nextMode;
        room.mapId = nextMap;
        room.btmPhase = 'playing';
        room.monster.controlledBy = null;
        const labelMap: Record<GameMode, string> = {
          escape: 'Escape (sin límite)',
          be_the_monster: 'Sé el Monstruo',
          dont_splash: "Don't Splash (Poolrooms)",
          mining: 'Minería Profunda',
        };
        const mapName = nextMap === 'backrooms' ? 'Backrooms' : nextMap === 'poolrooms' ? 'Poolrooms' : 'Laboratorio';
        resetRound(room, `${player.name} cambió al modo ${labelMap[nextMode]} · Mapa: ${mapName}`, false);
      } else if (msg.type === 'vote_map') {
        if (room.mode === 'be_the_monster' && room.btmPhase === 'lobby') {
          const voted: MapId = msg.mapId === 'lab' ? 'lab' : 'backrooms';
          room.btmVotes[player.id] = voted;
        }
      } else if (msg.type === 'start_btm_now') {
        if (room.mode === 'be_the_monster' && room.btmPhase === 'lobby') {
          launchBtmMatch(room);
        }
      } else if (msg.type === 'pickup_keycard') {
        const dist = Math.hypot(player.x - (KEYCARD_ZONE.x + KEYCARD_ZONE.w / 2), player.y - (KEYCARD_ZONE.y + KEYCARD_ZONE.h / 2));
        if (dist <= 180) {
          player.hasKeycard = true;
          broadcast(room, { type: 'keycard_picked', playerId: player.id });
        }
      } else if (msg.type === 'open_secret_door') {
        const dist = Math.hypot(player.x - (SECRET_DOOR_ZONE.x + SECRET_DOOR_ZONE.w / 2), player.y - (SECRET_DOOR_ZONE.y + SECRET_DOOR_ZONE.h / 2));
        if (player.hasKeycard && dist <= 220) {
          room.secretDoorOpen = true;
          const fi = pushFeed(room, `${player.name} abrió la puerta restringida`, 'mode');
          broadcast(room, { type: 'secret_door_opened', byName: player.name });
          broadcast(room, { type: 'feed', feedItem: fi });
        }
      } else if (msg.type === 'enter_backrooms_hole') {
        const dist = Math.hypot(player.x - (BACKROOMS_HOLE_ZONE.x + BACKROOMS_HOLE_ZONE.w / 2), player.y - (BACKROOMS_HOLE_ZONE.y + BACKROOMS_HOLE_ZONE.h / 2));
        if (room.secretDoorOpen && dist <= 220) {
          player.inSecretBackrooms = true;
          player.x = BACKROOMS_SPAWN_POINT.x;
          player.y = BACKROOMS_SPAWN_POINT.y;
          player.vx = 0;
          player.vy = 0;
          room.paleStomper.active = true;
          broadcast(room, { type: 'entered_backrooms', playerId: player.id });
        }
      } else if (msg.type === 'mine_ore') {
        const ore = room.ores.find((o) => o.id === msg.oreId);
        if (!ore || ore.hp <= 0) return;
        if (Math.hypot(player.x - ore.x, player.y - ore.y) > 155) return;
        ore.hp -= 1;
        player.swingAt = Date.now();
        if (ore.hp <= 0) {
          ore.respawnAt = Date.now() + 14000;
          player.inventory[ore.color] += 1;
          player.oresMined += 1;
          broadcast(room, {
            type: 'ore_mined',
            oreId: ore.id,
            color: ore.color,
            playerId: player.id,
            inventory: { ...player.inventory },
          });
          const fi = pushFeed(room, `${player.name} minó cristal ${ORE_LABELS[ore.color]}`, 'mine');
          broadcast(room, { type: 'feed', feedItem: fi });
        }
      } else if (msg.type === 'crush_ores') {
        const inv = player.inventory;
        const totalItems = inv.cyan + inv.green + inv.purple;
        if (totalItems <= 0) return;
        const gained = inv.cyan * ORE_VALUES.cyan + inv.green * ORE_VALUES.green + inv.purple * ORE_VALUES.purple;
        player.inventory = { cyan: 0, green: 0, purple: 0 };
        player.score += gained;
        const feedItem = pushFeed(room, `${player.name} trituró ${totalItems} mineral(es) (+${gained} pts)`, 'mine');
        broadcast(room, { type: 'ores_crushed', playerId: player.id, gained, totalScore: player.score, feedItem });
      } else if (msg.type === 'spend_score') {
        const amt = Math.floor(Number(msg.amount) || 0);
        if (amt > 0 && player.score >= amt) player.score -= amt;
      } else if (msg.type === 'monster_strike') {
        if (!player.isMonster || room.mode !== 'be_the_monster') return;
        const now = Date.now();
        if (now - room.monster.attackAt < 650) return;
        for (const target of room.players.values()) {
          if (target.id === player.id || !target.alive || target.escaped || isInSafeLobby(target) || isInBtmWaitingLobby(target)) continue;
          if (Math.hypot(target.x - player.x, target.y - player.y) < MONSTER_RADIUS + PLAYER_RADIUS + 58) {
            executeAttack(room, target, player.x, player.y, now, { attackerPlayer: player });
            break;
          }
        }
      } else if (msg.type === 'splash_water') {
        triggerSplashKill(room, player, Date.now());
      } else if (msg.type === 'scream') {
        const now = Date.now();
        if (now - player.screamAt > 800) {
          player.screamAt = now;
          const kind = room.isGretter && player.isMonster ? 'gretter_deep' : room.isNuller && player.isMonster ? 'nuller_bacteria' : 'normal';
          broadcast(room, { type: 'scream', playerId: player.id, x: player.x, y: player.y, kind });
        }
      } else if (msg.type === 'request_respawn') {
        if (!player.alive && room.phase === 'playing' && Date.now() >= player.respawnAt) {
          const spawn = room.mode === 'be_the_monster' && room.btmPhase === 'lobby' ? BTM_SPAWN_POINT : SPAWN_POINT;
          const fresh = createFreshPlayer(player.id, player.name, player.skin, 0, spawn, {
            score: player.score,
            oresMined: player.oresMined,
            kills: player.kills,
            escapes: player.escapes,
            inventory: player.inventory,
            monsterVariant: player.monsterVariant,
            hasKeycard: player.hasKeycard,
          });
          fresh.isMonster = player.isMonster;
          room.players.set(player.id, fresh);
          const feedItem = pushFeed(room, `${player.name} volvió al lobby`, 'join');
          broadcast(room, { type: 'feed', feedItem });
        }
      } else if (msg.type === 'request_restart') {
        resetRound(room, `${player.name} reinició la ronda ${room.roundNumber + 1}`, true);
      }
    });

    ws.on('close', () => {
      const meta = clientMeta.get(ws);
      if (!meta) return;
      const room = rooms.get(meta.roomCode);
      if (!room) return;
      const p = room.players.get(meta.id);
      room.clients.delete(meta.id);
      room.players.delete(meta.id);
      delete room.btmVotes[meta.id];
      if (room.monster.controlledBy === meta.id) room.monster.controlledBy = null;
      room.lastActivityAt = Date.now();
      if (p) {
        const feedItem = pushFeed(room, `${p.name} salió del laboratorio`, 'join');
        broadcast(room, { type: 'feed', feedItem });
      }
      if (room.players.size === 0) rooms.delete(room.code);
    });
  });

  const TICK_MS = 33;
  let lastLoop = Date.now();
  setInterval(() => {
    const now = Date.now();
    const dt = Math.min(0.06, Math.max(0.001, (now - lastLoop) / 1000));
    lastLoop = now;
    for (const [code, room] of rooms.entries()) {
      if (room.players.size === 0 && now - room.lastActivityAt > 60000) {
        rooms.delete(code);
        continue;
      }
      stepRoom(room, dt, now);
      if (now - room.lastBroadcastAt >= 48) {
        room.lastBroadcastAt = now;
        broadcast(room, { type: 'tick', snapshot: buildSnapshot(room) });
      }
    }
  }, TICK_MS);

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Gilla2D server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Gilla2D server:', err);
  process.exit(1);
});
