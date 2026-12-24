export interface Vec2 {
  x: number;
  y: number;
}

export type SurfaceType = 'concrete' | 'metal' | 'pipe' | 'hazard' | 'glass' | 'vent' | 'backrooms' | 'pool_tile' | 'stone';

export interface Platform {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  surface: SurfaceType;
  label?: string;
}

export interface RectZone {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface LabLight {
  x: number;
  y: number;
  w: number;
  color: string;
  intensity: number;
  coneH: number;
  coneSpread: number;
  flickerSpeed: number;
  seed: number;
  kind: 'fluorescent' | 'amber' | 'exit' | 'pool' | 'mine';
}

export interface LabProp {
  kind: 'tank' | 'broken_tank' | 'vat' | 'table' | 'monitor' | 'cable' | 'pipe_bg' | 'door_bg' | 'sign' | 'turbine' | 'shelf' | 'hazard_decal';
  x: number;
  y: number;
  w: number;
  h: number;
  text?: string;
  accent?: string;
}

export interface TorchNode {
  x: number;
  y: number;
}

export interface FuseNode {
  id: string;
  x: number;
  y: number;
  collected: boolean;
  collectedBy?: string;
}

export type GameMode = 'escape' | 'be_the_monster' | 'dont_splash' | 'mining';
export type MapId = 'lab' | 'backrooms' | 'poolrooms';
export type OreColor = 'cyan' | 'green' | 'purple';

export type MonsterVariant = 'normal' | 'blade' | 'hammer' | 'harpoon' | 'chainsaw' | 'pickaxe';

export interface MonsterCatalogItem {
  id: MonsterVariant;
  label: string;
  weapon: string;
  price: number;
  hasLegs: boolean;
  description: string;
  accent: string;
}

export const MONSTER_CATALOG: MonsterCatalogItem[] = [
  { id: 'normal', label: 'Mono Gris', weapon: 'Sin arma', price: 0, hasLegs: false, description: 'El mono gris infectado original.', accent: '#64748b' },
  { id: 'blade', label: 'Mano Cuchilla', weapon: 'Cuchilla', price: 120, hasLegs: false, description: 'Hoja afilada en el brazo para apuñalar.', accent: '#dc2626' },
  { id: 'hammer', label: 'Mano Mazo', weapon: 'Mazo pesado', price: 180, hasLegs: false, description: 'Mazo industrial aplastante.', accent: '#d97706' },
  { id: 'harpoon', label: 'Mano Arpón', weapon: 'Arpón', price: 200, hasLegs: false, description: 'Largo arpón metálico con punta barbada.', accent: '#0ea5e9' },
  { id: 'chainsaw', label: 'Mano Motosierra', weapon: 'Motosierra', price: 220, hasLegs: false, description: 'Sierra eléctrica sangrienta con dientes móviles.', accent: '#ef4444' },
  { id: 'pickaxe', label: 'Minero con Pico', weapon: 'Pico + piernas', price: 260, hasLegs: true, description: 'Tiene mano pico y piernas completas.', accent: '#a855f7' },
];

export interface OreNode {
  id: string;
  x: number;
  y: number;
  color: OreColor;
  hp: number;
  maxHp: number;
  respawnAt: number;
}

export interface Inventory {
  cyan: number;
  green: number;
  purple: number;
}

export const ORE_VALUES: Record<OreColor, number> = {
  cyan: 15,
  green: 25,
  purple: 45,
};

export const ORE_LABELS: Record<OreColor, string> = {
  cyan: 'Celeste',
  green: 'Verde',
  purple: 'Morado',
};

export type FurPattern = 'solid' | 'stripes' | 'spots' | 'bandages' | 'toxic';
export type Headgear =
  | 'none'
  | 'gilla_cap'
  | 'santa_hat'
  | 'reindeer_antlers'
  | 'xmas_star'
  | 'helmet'
  | 'cap'
  | 'goggles'
  | 'bandana'
  | 'antenna'
  | 'crown'
  | 'headphones'
  | 'mask';
export type EyeStyle = 'normal' | 'scared' | 'angry' | 'visor' | 'patch' | 'crazy';
export type OutfitStyle = 'none' | 'xmas_scarf' | 'labcoat' | 'tie' | 'collar' | 'vest' | 'scarf';

export interface MonkeySkin {
  furColor: string;
  faceColor: string;
  pattern: FurPattern;
  headgear: Headgear;
  eyes: EyeStyle;
  outfit: OutfitStyle;
}

export const DEFAULT_SKIN: MonkeySkin = {
  furColor: '#1236e0',
  faceColor: '#969a9c',
  pattern: 'solid',
  headgear: 'gilla_cap',
  eyes: 'normal',
  outfit: 'none',
};

export interface CatalogItem {
  id: string;
  kind: 'headgear' | 'outfit' | 'pattern';
  value: Headgear | OutfitStyle | FurPattern;
  label: string;
  price: number;
  description: string;
  seasonal?: boolean;
}

export const ACCESSORY_CATALOG: CatalogItem[] = [
  { id: 'hg-gilla_cap', kind: 'headgear', value: 'gilla_cap', label: 'Gorra Gilla', price: 0, description: 'Clásica gorra roja y amarilla.' },
  { id: 'hg-santa_hat', kind: 'headgear', value: 'santa_hat', label: 'Gorro de Santa', price: 40, description: 'Edición navideña con pompón blanco.', seasonal: true },
  { id: 'of-xmas_scarf', kind: 'outfit', value: 'xmas_scarf', label: 'Bufanda Navideña', price: 50, description: 'Tejida a rayas rojas y verdes.', seasonal: true },
  { id: 'hg-reindeer_antlers', kind: 'headgear', value: 'reindeer_antlers', label: 'Cuernos de Reno', price: 65, description: 'Astas festivas de temporada.', seasonal: true },
  { id: 'hg-xmas_star', kind: 'headgear', value: 'xmas_star', label: 'Estrella Navideña', price: 90, description: 'Brillo dorado para la oscuridad.', seasonal: true },
  { id: 'hg-goggles', kind: 'headgear', value: 'goggles', label: 'Gafas de Lab', price: 45, description: 'Protección contra salpicaduras.' },
  { id: 'hg-helmet', kind: 'headgear', value: 'helmet', label: 'Casco Minero', price: 75, description: 'Luz frontal para la cueva oscura.' },
  { id: 'pt-bandages', kind: 'pattern', value: 'bandages', label: 'Vendajes', price: 60, description: 'Marcas de supervivencia.' },
  { id: 'of-labcoat', kind: 'outfit', value: 'labcoat', label: 'Bata de Lab', price: 110, description: 'Bata blanca oficial del sector.' },
  { id: 'hg-crown', kind: 'headgear', value: 'crown', label: 'Corona Dorada', price: 160, description: 'Solo para leyendas de Gilla2D.' },
];

export const FUR_SWATCHES = [
  { name: 'Azul Gilla', color: '#1236e0' },
  { name: 'Rojo', color: '#dc2626' },
  { name: 'Verde', color: '#16a34a' },
  { name: 'Amarillo', color: '#eab308' },
  { name: 'Negro', color: '#181b1f' },
  { name: 'Blanco', color: '#eef2f5' },
  { name: 'Morado', color: '#7c3aed' },
  { name: 'Naranja', color: '#ea580c' },
  { name: 'Rosa', color: '#db2777' },
  { name: 'Celeste', color: '#0284c7' },
];

export const FACE_SWATCHES = [
  { name: 'Gris Gilla', color: '#969a9c' },
  { name: 'Ceniza claro', color: '#b8bdbd' },
  { name: 'Claro', color: '#e8c4a0' },
  { name: 'Canela', color: '#c99b76' },
  { name: 'Oscuro', color: '#7a5c4a' },
  { name: 'Pálido', color: '#d4d8d6' },
];

export interface LimbState {
  head: boolean;
  leftArm: boolean;
  rightArm: boolean;
  torsoIntact: boolean;
  legs: boolean;
}

export type AttackType =
  | 'punch'
  | 'rip_left_arm'
  | 'rip_right_arm'
  | 'decapitate'
  | 'bisect'
  | 'dismember';

export interface PlayerState {
  id: string;
  name: string;
  skin: MonkeySkin;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  facing: number;
  leftHand: Vec2;
  rightHand: Vec2;
  leftAnchored: boolean;
  rightAnchored: boolean;
  limbs: LimbState;
  hp: number;
  maxHp: number;
  alive: boolean;
  escaped: boolean;
  isMonster: boolean;
  monsterVariant: MonsterVariant;
  hasKeycard: boolean;
  inSecretBackrooms: boolean;
  inventory: Inventory;
  score: number;
  oresMined: number;
  kills: number;
  escapes: number;
  respawnAt: number;
  lastHitAt: number;
  screamAt: number;
  hitCount: number;
  swingAt: number;
}

export interface MonsterState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: number;
  rot: number;
  leftHand: Vec2;
  rightHand: Vec2;
  targetId: string | null;
  mode: 'patrol' | 'chase' | 'lunge' | 'attack_recover';
  rage: number;
  roarAt: number;
  attackAt: number;
  shieldHitAt: number;
  lastAttackType: AttackType | null;
  jawOpen: number;
  isGretter: boolean;
  controlledBy: string | null;
  variant: MonsterVariant;
  stalkPhase?: 'lurk' | 'peek' | 'vanish' | 'hunt';
  stalkAlpha?: number;
}

// New pale armless entity in the Backrooms that stomps with its feet!
export interface PaleStomperState {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: number;
  stompAt: number;
}

export interface MutantDogState {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: number;
  targetId: string | null;
  attackAt: number;
}

export interface LeaderboardEntry {
  id: string;
  name: string;
  furColor: string;
  isMonster: boolean;
  score: number;
  oresMined: number;
  kills: number;
  escapes: number;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderColor: string;
  text: string;
  at: number;
}

export interface BloodDecal {
  x: number;
  y: number;
  r: number;
  seed: number;
  alpha: number;
  onWall?: boolean;
}

export type RoundPhase = 'playing' | 'escaped' | 'wiped';
export type BtmLobbyPhase = 'lobby' | 'playing';

export interface RoomSnapshot {
  roomCode: string;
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
  // Murder Mystery style Be The Monster Lobby
  btmPhase: BtmLobbyPhase;
  btmCountdown: number;
  btmVotes: Record<string, MapId>;
  secretDoorOpen: boolean;
  exitOpen: boolean;
  fuses: FuseNode[];
  ores: OreNode[];
  players: PlayerState[];
  monster: MonsterState;
  paleStomper: PaleStomperState;
  mutantDog: MutantDogState;
  leaderboard: LeaderboardEntry[];
}

export interface AttackEventPayload {
  id: string;
  targetId: string;
  targetName: string;
  attackType: AttackType;
  byDog?: boolean;
  byStomper?: boolean;
  isGretter?: boolean;
  isNuller?: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  knockX: number;
  knockY: number;
  skin: MonkeySkin;
  newLimbs: LimbState;
  newHp: number;
  killed: boolean;
  timestamp: number;
}

export interface KillFeedItem {
  id: string;
  text: string;
  kind: 'attack' | 'kill' | 'fuse' | 'escape' | 'join' | 'round' | 'mine' | 'mode';
  at: number;
}

export type ClientMessage =
  | { type: 'join'; roomCode: string; name: string; skin: MonkeySkin; score?: number; monsterVariant?: MonsterVariant }
  | { type: 'state'; x: number; y: number; vx: number; vy: number; rot: number; facing: number; leftHand: Vec2; rightHand: Vec2; leftAnchored: boolean; rightAnchored: boolean }
  | { type: 'skin_update'; skin: MonkeySkin; name: string }
  | { type: 'set_monster_variant'; variant: MonsterVariant }
  | { type: 'chat'; text: string }
  | { type: 'scream' }
  | { type: 'set_mode'; mode: GameMode; mapId: MapId }
  | { type: 'vote_map'; mapId: MapId }
  | { type: 'start_btm_now' }
  | { type: 'pickup_keycard' }
  | { type: 'open_secret_door' }
  | { type: 'enter_backrooms_hole' }
  | { type: 'mine_ore'; oreId: string }
  | { type: 'crush_ores' }
  | { type: 'spend_score'; amount: number }
  | { type: 'monster_strike' }
  | { type: 'splash_water' }
  | { type: 'request_respawn' }
  | { type: 'request_restart' };

export type ServerMessage =
  | { type: 'init'; playerId: string; snapshot: RoomSnapshot; decals: BloodDecal[]; feed: KillFeedItem[]; chat: ChatMessage[] }
  | { type: 'tick'; snapshot: RoomSnapshot }
  | { type: 'attack'; event: AttackEventPayload; feedItem: KillFeedItem }
  | { type: 'fuse'; fuseId: string; byName: string; exitOpen: boolean; feedItem: KillFeedItem }
  | { type: 'escape'; playerId: string; playerName: string; feedItem: KillFeedItem }
  | { type: 'chat'; message: ChatMessage }
  | { type: 'scream'; playerId: string; x: number; y: number; kind?: 'normal' | 'gretter_deep' | 'nuller_bacteria' }
  | { type: 'role_assigned'; isMonster: boolean; mapId: MapId }
  | { type: 'keycard_picked'; playerId: string }
  | { type: 'secret_door_opened'; byName: string }
  | { type: 'entered_backrooms'; playerId: string }
  | { type: 'ore_mined'; oreId: string; color: OreColor; playerId: string; inventory: Inventory }
  | { type: 'ores_crushed'; playerId: string; gained: number; totalScore: number; feedItem: KillFeedItem }
  | { type: 'decal'; decal: BloodDecal }
  | { type: 'feed'; feedItem: KillFeedItem }
  | { type: 'round_reset'; snapshot: RoomSnapshot; feedItem: KillFeedItem }
  | { type: 'error'; message: string };

// ============================================================
// MASSIVE WORLD CONSTANTS (Mine is as huge as Main Lab!)
// ============================================================

export const WORLD_W = 8600;
export const WORLD_H = 2260;
export const LAB_FLOOR_Y = 1320;
export const PLAYER_RADIUS = 22;
export const ARM_REACH = 114;
export const MONSTER_RADIUS = 30;
export const SHIELD_X = 1960;
export const LOBBY_TOP_Y = 520;

export const BTM_DURATION_SEC = 600; // 10 min survival timer
export const BTM_REVEAL_INTERVAL_SEC = 120; // Reveal positions every 2 min
export const BTM_REVEAL_DURATION_MS = 9000;
export const BTM_LOBBY_WAIT_SEC = 18; // Murder Mystery lobby voting countdown

// Murder Mystery style separate Waiting Lobby above the arena!
export const BTM_LOBBY_ZONE: RectZone = { x: 160, y: 120, w: 1080, h: 320 };
export const BTM_SPAWN_POINT: Vec2 = { x: 700, y: 360 };
export const BTM_VOTE_PADS: { mapId: MapId; label: string; x: number; y: number; w: number; h: number; color: string }[] = [
  { mapId: 'lab', label: 'LABORATORIO', x: 320, y: 382, w: 220, h: 48, color: '#38bdf8' },
  { mapId: 'backrooms', label: 'BACKROOMS', x: 840, y: 382, w: 220, h: 48, color: '#eab308' },
];

export const LOBBY_ZONE: RectZone = { x: 60, y: LOBBY_TOP_Y, w: SHIELD_X - 60, h: LAB_FLOOR_Y - LOBBY_TOP_Y };

// HUGE Gorilla Tag style Accessory Store Room (lower wing of lobby) with live MIRROR & physical shelves!
export const ACCESSORY_ROOM: RectZone = { x: 60, y: 940, w: 1240, h: 380 };
export const MIRROR_ZONE: RectZone = { x: 920, y: 990, w: 190, h: 280 };

export interface StoreShelfDef {
  item: CatalogItem;
  x: number;
  y: number;
  w: number;
  h: number;
}

// Physical walk-up accessories arrayed along the HUGE store room!
export const STORE_SHELVES: StoreShelfDef[] = ACCESSORY_CATALOG.map((item, i) => ({
  item,
  x: 92 + (i % 5) * 158,
  y: i < 5 ? 1005 : 1165,
  w: 136,
  h: 112,
}));

// Wall Color Buttons on the right wall inside the Huge Accessory Store Room
export const LOBBY_COLOR_BUTTONS = FUR_SWATCHES.slice(0, 8).map((sw, i) => ({
  x: 1158 + (i % 2) * 46,
  y: 1030 + Math.floor(i / 2) * 48,
  r: 15,
  name: sw.name,
  color: sw.color,
}));

// Monster Catalog Room (upper-left separate room)
export const MONSTER_ROOM: RectZone = { x: 60, y: 552, w: 480, h: 388 };
export const MONSTER_CATALOG_ZONE: RectZone = { x: 185, y: 790, w: 205, h: 115 };

// Crusher & Computer Hall (lower right of lobby)
export const CRUSHER_ZONE: RectZone = { x: 1360, y: 1140, w: 135, h: 145 };
export const COMPUTER_ZONE: RectZone = { x: 1555, y: 1165, w: 120, h: 115 };
export const LEADERBOARD_ZONE: RectZone = { x: 1625, y: 690, w: 265, h: 250 };

export interface PortalDef {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  mode: GameMode;
  mapId: MapId;
  label: string;
  subtitle: string;
  color: string;
}

export const LOBBY_PORTALS: PortalDef[] = [
  { id: 'portal-escape', x: 615, y: 760, w: 104, h: 150, mode: 'escape', mapId: 'lab', label: 'ESCAPE', subtitle: 'Sin límite', color: '#38bdf8' },
  { id: 'portal-btm', x: 765, y: 760, w: 104, h: 150, mode: 'be_the_monster', mapId: 'backrooms', label: 'MONSTRUO', subtitle: 'Lobby + 10m', color: '#dc2626' },
  { id: 'portal-splash', x: 915, y: 760, w: 104, h: 150, mode: 'dont_splash', mapId: 'poolrooms', label: 'DONT SPLASH', subtitle: 'Poolrooms', color: '#06b6d4' },
  { id: 'portal-mining', x: 1065, y: 760, w: 104, h: 150, mode: 'mining', mapId: 'lab', label: 'MINERÍA', subtitle: 'Cueva + lago', color: '#a855f7' },
];

export const SPAWN_POINT: Vec2 = { x: 1740, y: 1220 };
export const POOL_SPAWN_POINT: Vec2 = { x: 2120, y: 920 };
export const BACKROOMS_SPAWN_POINT: Vec2 = { x: 2120, y: 1160 };

// Secret Room entered through Lab Ventilation!
export const SECRET_VENT_ZONE: RectZone = { x: 2210, y: 310, w: 120, h: 70 };
export const SECRET_ROOM_ZONE: RectZone = { x: 2360, y: 100, w: 580, h: 240 };
export const SECRET_COMPUTER_ZONE: RectZone = { x: 2450, y: 205, w: 130, h: 105 };
export const KEYCARD_ZONE: RectZone = { x: 2740, y: 255, w: 68, h: 52 };

// Big Locked Blast Door in another zone of the lab -> leads to Hole -> Backrooms!
export const SECRET_DOOR_ZONE: RectZone = { x: 3440, y: 470, w: 64, h: 240 };
export const BACKROOMS_HOLE_ZONE: RectZone = { x: 3550, y: 690, w: 180, h: 75 };

// Curved U-shaped Water Tunnel in floor opening going DOWN -> ACROSS -> UP into the HUGE MINE!
export const MINE_WATER_ZONES: RectZone[] = [
  { x: 3740, y: 1320, w: 280, h: 620 }, // Down shaft
  { x: 3740, y: 1860, w: 860, h: 240 }, // Curved bottom
  { x: 4320, y: 1320, w: 280, h: 600 }, // Up shaft into huge cave
];

// ENORMOUS DARK MINE CAVERN (as big as the entire main map!)
export const DEEP_MINE_ZONE: RectZone = { x: 4260, y: 420, w: 4280, h: 1740 };

// Separate Secret Cave Lake Area inside the right/lower tunnel of the huge mine!
export const CAVE_LAKE_ZONE: RectZone = { x: 7060, y: 1620, w: 1460, h: 480 };

// Torches placed inside the dark mine tunnels!
export const MINE_TORCHES: TorchNode[] = [
  { x: 4680, y: 1290 }, { x: 4980, y: 1210 }, { x: 5280, y: 1120 },
  { x: 4860, y: 900 }, { x: 5340, y: 860 }, { x: 5820, y: 920 },
  { x: 6240, y: 1020 }, { x: 6620, y: 1180 }, { x: 6980, y: 1340 },
  { x: 5140, y: 1680 }, { x: 5680, y: 1740 }, { x: 6260, y: 1680 },
  { x: 6760, y: 1580 }, { x: 7240, y: 1520 }, { x: 7780, y: 1520 },
  { x: 8220, y: 1520 }, { x: 5980, y: 660 }, { x: 6720, y: 660 }, { x: 7540, y: 740 },
];

export function isInsideMineWater(x: number, y: number): boolean {
  for (const wz of MINE_WATER_ZONES) {
    if (x >= wz.x && x <= wz.x + wz.w && y >= wz.y && y <= wz.y + wz.h) return true;
  }
  return x >= CAVE_LAKE_ZONE.x && x <= CAVE_LAKE_ZONE.x + CAVE_LAKE_ZONE.w && y >= CAVE_LAKE_ZONE.y && y <= CAVE_LAKE_ZONE.y + CAVE_LAKE_ZONE.h;
}

export const POOLROOMS_WATER: RectZone[] = [
  { x: SHIELD_X, y: 1190, w: WORLD_W - SHIELD_X - 60, h: 160 },
];

export const INITIAL_FUSES: FuseNode[] = [];

export const INITIAL_ORES: OreNode[] = [
  // Entry cavern
  { id: 'ore-1', x: 4720, y: 1340, color: 'cyan', hp: 3, maxHp: 3, respawnAt: 0 },
  { id: 'ore-2', x: 5020, y: 1260, color: 'cyan', hp: 3, maxHp: 3, respawnAt: 0 },
  { id: 'ore-3', x: 5340, y: 1170, color: 'green', hp: 3, maxHp: 3, respawnAt: 0 },
  // Mid tunnels
  { id: 'ore-4', x: 4920, y: 950, color: 'green', hp: 3, maxHp: 3, respawnAt: 0 },
  { id: 'ore-5', x: 5420, y: 920, color: 'cyan', hp: 3, maxHp: 3, respawnAt: 0 },
  { id: 'ore-6', x: 5900, y: 980, color: 'purple', hp: 4, maxHp: 4, respawnAt: 0 },
  { id: 'ore-7', x: 6340, y: 1080, color: 'green', hp: 3, maxHp: 3, respawnAt: 0 },
  // Upper mine ridges
  { id: 'ore-8', x: 5180, y: 690, color: 'cyan', hp: 3, maxHp: 3, respawnAt: 0 },
  { id: 'ore-9', x: 5980, y: 710, color: 'green', hp: 3, maxHp: 3, respawnAt: 0 },
  { id: 'ore-10', x: 6760, y: 710, color: 'purple', hp: 4, maxHp: 4, respawnAt: 0 },
  { id: 'ore-11', x: 7580, y: 790, color: 'purple', hp: 4, maxHp: 4, respawnAt: 0 },
  { id: 'ore-12', x: 8140, y: 840, color: 'purple', hp: 4, maxHp: 4, respawnAt: 0 },
  // Deep torched lower tunnel
  { id: 'ore-13', x: 5220, y: 1790, color: 'green', hp: 3, maxHp: 3, respawnAt: 0 },
  { id: 'ore-14', x: 5760, y: 1850, color: 'purple', hp: 4, maxHp: 4, respawnAt: 0 },
  { id: 'ore-15', x: 6320, y: 1790, color: 'purple', hp: 4, maxHp: 4, respawnAt: 0 },
  { id: 'ore-16', x: 6820, y: 1690, color: 'green', hp: 3, maxHp: 3, respawnAt: 0 },
  // Separate Secret Cave Lake shores & depths!
  { id: 'ore-17', x: 7340, y: 1580, color: 'purple', hp: 4, maxHp: 4, respawnAt: 0 },
  { id: 'ore-18', x: 7780, y: 1580, color: 'cyan', hp: 3, maxHp: 3, respawnAt: 0 },
  { id: 'ore-19', x: 8220, y: 1580, color: 'purple', hp: 4, maxHp: 4, respawnAt: 0 },
  { id: 'ore-20', x: 7600, y: 1990, color: 'purple', hp: 4, maxHp: 4, respawnAt: 0 },
  { id: 'ore-21', x: 8100, y: 1990, color: 'purple', hp: 4, maxHp: 4, respawnAt: 0 },
  // Bottom U-tunnel bonus
  { id: 'ore-22', x: 4120, y: 2010, color: 'cyan', hp: 3, maxHp: 3, respawnAt: 0 },
];

// ============================================================
// MAP PLATFORMS
// ============================================================

const BTM_LOBBY_PLATFORMS: Platform[] = [
  { id: 'btm-floor', x: BTM_LOBBY_ZONE.x, y: BTM_LOBBY_ZONE.y + BTM_LOBBY_ZONE.h - 24, w: BTM_LOBBY_ZONE.w, h: 24, surface: 'metal', label: 'SALA DE ESPERA · VOTA UN MAPA' },
  { id: 'btm-wall-l', x: BTM_LOBBY_ZONE.x, y: BTM_LOBBY_ZONE.y, w: 24, h: BTM_LOBBY_ZONE.h, surface: 'glass' },
  { id: 'btm-wall-r', x: BTM_LOBBY_ZONE.x + BTM_LOBBY_ZONE.w - 24, y: BTM_LOBBY_ZONE.y, w: 24, h: BTM_LOBBY_ZONE.h, surface: 'glass' },
  { id: 'btm-ceil', x: BTM_LOBBY_ZONE.x, y: BTM_LOBBY_ZONE.y, w: BTM_LOBBY_ZONE.w, h: 20, surface: 'metal' },
];

const LOBBY_PLATFORMS: Platform[] = [
  ...BTM_LOBBY_PLATFORMS,
  { id: 'ceiling', x: 0, y: -40, w: WORLD_W, h: 110, surface: 'concrete' },
  { id: 'wall-l', x: -40, y: 0, w: 100, h: WORLD_H, surface: 'concrete' },
  { id: 'wall-r', x: WORLD_W - 60, y: 0, w: 100, h: WORLD_H, surface: 'concrete' },

  // Expanded Safe Lobby roof
  { id: 'lobby-roof', x: 60, y: LOBBY_TOP_Y, w: SHIELD_X - 20, h: 32, surface: 'metal', label: 'LOBBY PRINCIPAL' },
  // Floor dividing upper portals/monster room from HUGE Gorilla Tag Accessory Store Room!
  { id: 'lobby-mid-floor', x: 60, y: 916, w: 1240, h: 28, surface: 'hazard' },
  // Wall dividing Monster Catalog Room (upper left) from Portals Hall (doorway at y: 760..916)
  { id: 'mon-wall', x: 538, y: 552, w: 24, h: 196, surface: 'concrete' },
  // Wall separating HUGE Accessory Store Room from Crusher/Spawn Hall (wide doorway at y: 1110..1320)
  { id: 'store-wall', x: 1280, y: 944, w: 24, h: 170, surface: 'concrete' },
  // Easy climbing step in Lobby
  { id: 'lobby-step-r', x: 1320, y: 1020, w: 150, h: 22, surface: 'metal' },
  { id: 'lobby-step-out', x: 1980, y: 1160, w: 150, h: 24, surface: 'hazard' },
];

export const LAB_PLATFORMS: Platform[] = [
  ...LOBBY_PLATFORMS,
  // Main floor with pit opening at x: 3740..4020 for CURVED U-TUNNEL!
  { id: 'floor-left', x: 0, y: LAB_FLOOR_Y, w: 3740, h: 120, surface: 'concrete' },
  { id: 'floor-mid-divider', x: 4020, y: LAB_FLOOR_Y, w: 300, h: 540, surface: 'stone', label: 'POZO ↓' },
  { id: 'floor-under-lab', x: 0, y: 1440, w: 3620, h: 820, surface: 'stone' },

  // U-shaped curved tunnel boundaries
  { id: 'tunnel-wall-l', x: 3620, y: 1320, w: 120, h: 940, surface: 'stone' },
  { id: 'tunnel-bottom-floor', x: 3620, y: 2090, w: 4980, h: 170, surface: 'stone' },
  { id: 'tunnel-right-plug', x: 4600, y: 1420, w: 60, h: 670, surface: 'stone' },
  { id: 'mine-upper-wall', x: 4220, y: 70, w: 80, h: 1250, surface: 'stone', label: '← LAB | MINA →' },

  // SECRET ROOM above Lab entered via ventilation!
  { id: 'secret-floor', x: 2360, y: 310, w: 580, h: 30, surface: 'vent', label: 'CUARTO SECRETO' },
  { id: 'secret-wall-r', x: 2920, y: 70, w: 30, h: 270, surface: 'concrete' },
  { id: 'secret-wall-l', x: 2340, y: 70, w: 28, h: 175, surface: 'vent' }, // vent crawl opening below y:245!

  // Expanded Laboratory Zone (x: 1960..4220)
  { id: 'z1-pillar-2', x: 2180, y: 690, w: 56, h: 420, surface: 'concrete', label: 'A-02' },
  { id: 'z2-vent-step', x: 2140, y: 380, w: 260, h: 24, surface: 'vent', label: 'VENTILACIÓN ↑' },
  { id: 'z2-mid-pipe-1', x: 2360, y: 620, w: 360, h: 30, surface: 'pipe' },
  { id: 'z2-mid-plat', x: 2460, y: 920, w: 330, h: 28, surface: 'metal' },
  { id: 'z2-wall-low', x: 2680, y: 1080, w: 54, h: 240, surface: 'concrete' },
  { id: 'z3-pillar-c', x: 2960, y: 440, w: 60, h: 490, surface: 'concrete', label: 'B-04' },
  { id: 'z3-table-1', x: 3080, y: 1030, w: 300, h: 28, surface: 'metal' },
  { id: 'z3-catwalk-mid', x: 3060, y: 760, w: 420, h: 26, surface: 'hazard' },
  // Secret Big Blast Door deck leading to Backrooms Drop Hole!
  { id: 'z4-secret-door-deck', x: 3340, y: 710, w: 440, h: 32, surface: 'metal', label: 'ACCESO RESTRINGIDO' },
  { id: 'z4-secret-door-ceil', x: 3440, y: 420, w: 340, h: 50, surface: 'concrete' },
  { id: 'z4-tunnel-sign', x: 3690, y: 1120, w: 360, h: 24, surface: 'hazard', label: '↓ POZO HACIA LA GRAN MINA ↓' },

  // ENORMOUS DARK SUBTERRANEAN MINE CAVERN (x: 4300..8540, ~4240px wide!)
  { id: 'mine-ceil-rock', x: 4300, y: 70, w: 4260, h: 350, surface: 'stone', label: 'GRAN CAVERNA OSCURA · TÚNELES CON ANTORCHAS' },
  { id: 'mine-entry-lip', x: 4600, y: 1390, w: 360, h: 32, surface: 'stone' },
  { id: 'mine-mid-1', x: 4920, y: 1300, w: 340, h: 30, surface: 'stone' },
  { id: 'mine-mid-2', x: 5220, y: 1200, w: 360, h: 30, surface: 'stone' },
  { id: 'mine-mid-3', x: 4760, y: 990, w: 340, h: 28, surface: 'stone' },
  { id: 'mine-mid-4', x: 5240, y: 940, w: 420, h: 28, surface: 'stone' },
  { id: 'mine-mid-5', x: 5720, y: 1000, w: 420, h: 28, surface: 'stone' },
  { id: 'mine-mid-6', x: 6200, y: 1100, w: 420, h: 28, surface: 'stone' },
  { id: 'mine-mid-7', x: 6580, y: 1260, w: 400, h: 28, surface: 'stone' },
  // Upper vaulted tunnel ledges
  { id: 'mine-up-1', x: 4960, y: 730, w: 460, h: 28, surface: 'stone' },
  { id: 'mine-up-2', x: 5760, y: 740, w: 480, h: 28, surface: 'stone' },
  { id: 'mine-up-3', x: 6540, y: 740, w: 500, h: 28, surface: 'stone' },
  { id: 'mine-up-4', x: 7320, y: 820, w: 520, h: 28, surface: 'stone' },
  { id: 'mine-up-5', x: 7940, y: 870, w: 520, h: 28, surface: 'stone' },
  // Deep torched lower tunnel leading to the SEPARATE CAVE LAKE ZONE!
  { id: 'mine-low-1', x: 4960, y: 1830, w: 460, h: 32, surface: 'stone' },
  { id: 'mine-low-2', x: 5520, y: 1890, w: 520, h: 32, surface: 'stone' },
  { id: 'mine-low-3', x: 6140, y: 1830, w: 480, h: 32, surface: 'stone' },
  { id: 'mine-low-4', x: 6680, y: 1730, w: 380, h: 32, surface: 'stone', label: '→ LAGO SUBTERRÁNEO →' },
  // Ceiling arch framing the separate Lake Cavern
  { id: 'lake-arch-roof', x: 7060, y: 1220, w: 1480, h: 120, surface: 'stone', label: 'SANTUARIO DEL LAGO OCULTO' },
  { id: 'lake-shore-l', x: 7060, y: 1620, w: 360, h: 48, surface: 'stone' },
  { id: 'lake-shore-m', x: 7660, y: 1620, w: 260, h: 48, surface: 'stone' },
  { id: 'lake-shore-r', x: 8140, y: 1620, w: 400, h: 48, surface: 'stone' },
];

export const BACKROOMS_PLATFORMS: Platform[] = [
  ...LOBBY_PLATFORMS,
  { id: 'floor-br', x: 0, y: LAB_FLOOR_Y, w: WORLD_W, h: WORLD_H - LAB_FLOOR_Y, surface: 'backrooms' },
  { id: 'br-p1', x: 2100, y: 990, w: 360, h: 28, surface: 'backrooms' },
  { id: 'br-w1', x: 2280, y: 420, w: 48, h: 360, surface: 'backrooms' },
  { id: 'br-p2', x: 2520, y: 820, w: 400, h: 28, surface: 'backrooms' },
  { id: 'br-w2', x: 2720, y: 980, w: 50, h: 340, surface: 'backrooms' },
  { id: 'br-p3', x: 2380, y: 390, w: 500, h: 28, surface: 'backrooms' },
  { id: 'br-w3', x: 3020, y: 260, w: 48, h: 480, surface: 'backrooms' },
  { id: 'br-p4', x: 3080, y: 680, w: 440, h: 28, surface: 'backrooms' },
  { id: 'br-p5', x: 2960, y: 1030, w: 460, h: 28, surface: 'backrooms' },
  { id: 'br-w4', x: 3540, y: 520, w: 52, h: 520, surface: 'backrooms' },
  { id: 'br-p6', x: 3580, y: 375, w: 360, h: 32, surface: 'backrooms' },
  { id: 'br-p7', x: 3680, y: 920, w: 400, h: 28, surface: 'backrooms' },
  { id: 'br-p8', x: 4060, y: 640, w: 380, h: 28, surface: 'backrooms' },
  { id: 'br-p9', x: 4480, y: 880, w: 420, h: 28, surface: 'backrooms' },
  { id: 'br-p10', x: 5160, y: 620, w: 420, h: 28, surface: 'backrooms' },
  { id: 'br-p11', x: 5780, y: 940, w: 440, h: 28, surface: 'backrooms' },
  { id: 'br-p12', x: 6460, y: 690, w: 420, h: 28, surface: 'backrooms' },
];

export const POOLROOMS_PLATFORMS: Platform[] = [
  ...LOBBY_PLATFORMS,
  { id: 'floor-pool', x: 0, y: LAB_FLOOR_Y, w: WORLD_W, h: WORLD_H - LAB_FLOOR_Y, surface: 'pool_tile' },
  { id: 'pl-1', x: 2080, y: 1040, w: 240, h: 32, surface: 'pool_tile' },
  { id: 'pl-2', x: 2420, y: 930, w: 240, h: 32, surface: 'pool_tile' },
  { id: 'pl-3', x: 2760, y: 1000, w: 230, h: 32, surface: 'pool_tile' },
  { id: 'pl-4', x: 2600, y: 680, w: 280, h: 30, surface: 'pool_tile' },
  { id: 'pl-5', x: 2210, y: 620, w: 240, h: 30, surface: 'pipe' },
  { id: 'pl-6', x: 3080, y: 820, w: 260, h: 32, surface: 'pool_tile' },
  { id: 'pl-7', x: 3420, y: 980, w: 240, h: 32, surface: 'pool_tile' },
  { id: 'pl-8', x: 3260, y: 550, w: 300, h: 30, surface: 'pool_tile' },
  { id: 'pl-9', x: 3740, y: 810, w: 240, h: 32, surface: 'pool_tile' },
  { id: 'pl-10', x: 4120, y: 960, w: 280, h: 32, surface: 'pool_tile' },
  { id: 'pl-11', x: 4520, y: 780, w: 280, h: 32, surface: 'pool_tile' },
  { id: 'pl-12', x: 4920, y: 940, w: 300, h: 32, surface: 'pool_tile' },
  { id: 'pl-13', x: 5380, y: 760, w: 280, h: 32, surface: 'pool_tile' },
];

export function getPlatformsForMap(mapId: MapId): Platform[] {
  if (mapId === 'backrooms') return BACKROOMS_PLATFORMS;
  if (mapId === 'poolrooms') return POOLROOMS_PLATFORMS;
  return LAB_PLATFORMS;
}

export const PLATFORMS: Platform[] = LAB_PLATFORMS;

export const LAB_LIGHTS: LabLight[] = [
  { x: 2120, y: 74, w: 180, color: '#ffffff', intensity: 0.85, coneH: 720, coneSpread: 260, flickerSpeed: 6.2, seed: 2.3, kind: 'fluorescent' },
  { x: 2640, y: 74, w: 180, color: '#ffffff', intensity: 0.88, coneH: 700, coneSpread: 260, flickerSpeed: 0, seed: 3.1, kind: 'fluorescent' },
  { x: 3140, y: 74, w: 180, color: '#f5ebd4', intensity: 0.78, coneH: 740, coneSpread: 270, flickerSpeed: 8.5, seed: 4.4, kind: 'amber' },
  { x: 3660, y: 74, w: 180, color: '#e0f2fe', intensity: 0.9, coneH: 620, coneSpread: 240, flickerSpeed: 0, seed: 5.7, kind: 'fluorescent' },
  // Huge Lobby bright lights
  { x: 180, y: 944, w: 240, color: '#ffffff', intensity: 0.96, coneH: 360, coneSpread: 200, flickerSpeed: 0, seed: 6.0, kind: 'fluorescent' },
  { x: 580, y: 944, w: 240, color: '#ffffff', intensity: 0.96, coneH: 360, coneSpread: 200, flickerSpeed: 0, seed: 6.1, kind: 'fluorescent' },
  { x: 960, y: 944, w: 240, color: '#ffffff', intensity: 0.96, coneH: 360, coneSpread: 200, flickerSpeed: 0, seed: 6.2, kind: 'fluorescent' },
  { x: 760, y: 552, w: 240, color: '#ffffff', intensity: 0.98, coneH: 380, coneSpread: 220, flickerSpeed: 0, seed: 6.5, kind: 'fluorescent' },
  { x: 1580, y: 552, w: 240, color: '#ffffff', intensity: 0.98, coneH: 580, coneSpread: 250, flickerSpeed: 0, seed: 6.8, kind: 'fluorescent' },
];

export const LAB_PROPS: LabProp[] = [
  { kind: 'pipe_bg', x: 1960, y: 150, w: 2260, h: 18 },
  { kind: 'pipe_bg', x: 1960, y: 1090, w: 1780, h: 14 },
  { kind: 'pipe_bg', x: 2840, y: 70, w: 22, h: 1250 },
  { kind: 'sign', x: 2440, y: 470, w: 190, h: 40, text: 'DUCTO NORTE' },
  { kind: 'sign', x: 3120, y: 600, w: 190, h: 40, text: 'BIOQUÍMICA' },
  { kind: 'sign', x: 3700, y: 910, w: 280, h: 42, text: 'POZO A LA CAVERNA OSCURA ↓' },
  { kind: 'tank', x: 2100, y: 1020, w: 92, h: 300, accent: '#6fa88d' },
  { kind: 'vat', x: 3180, y: 860, w: 74, h: 170, accent: '#a7c454' },
  { kind: 'table', x: 2380, y: 1250, w: 140, h: 70 },
  { kind: 'monitor', x: 2520, y: 845, w: 90, h: 75 },
  { kind: 'turbine', x: 3440, y: 1040, w: 180, h: 280 },
  { kind: 'cable', x: 2180, y: 70, w: 180, h: 150 },
  { kind: 'cable', x: 2920, y: 70, w: 200, h: 200 },
];

export const MONSTER_PATROL_POINTS: Vec2[] = [
  { x: 2600, y: 690 }, { x: 2480, y: 840 }, { x: 2220, y: 550 },
  { x: 2780, y: 1180 }, { x: 3250, y: 840 }, { x: 3560, y: 540 }, { x: 3040, y: 950 },
];

export const GRETTER_CAVE_SPOTS: Vec2[] = [
  { x: 4880, y: 1220 },
  { x: 5420, y: 880 },
  { x: 6180, y: 1020 },
  { x: 6780, y: 1220 },
  { x: 5760, y: 1760 },
  { x: 6560, y: 1720 },
  { x: 7580, y: 1540 },
  { x: 8160, y: 1540 },
];
