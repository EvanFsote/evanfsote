import { useEffect, useRef, useState } from 'react';
import {
  Volume2, VolumeX, RotateCcw, LogOut, Copy, Check, Shirt, Send,
  Monitor, X, RefreshCw, Trophy, Backpack, CheckCircle2, Skull, Radio, KeyRound,
} from 'lucide-react';
import {
  ARM_REACH,
  BACKROOMS_HOLE_ZONE,
  BTM_VOTE_PADS,
  COMPUTER_ZONE,
  CRUSHER_ZONE,
  getPlatformsForMap,
  INITIAL_ORES,
  isInsideMineWater,
  KEYCARD_ZONE,
  LAB_FLOOR_Y,
  LOBBY_COLOR_BUTTONS,
  LOBBY_PORTALS,
  LOBBY_TOP_Y,
  MONSTER_CATALOG,
  MONSTER_CATALOG_ZONE,
  ORE_VALUES,
  PLAYER_RADIUS,
  SECRET_COMPUTER_ZONE,
  SECRET_DOOR_ZONE,
  SHIELD_X,
  SPAWN_POINT,
  STORE_SHELVES,
  WORLD_H,
  WORLD_W,
} from '../shared/protocol';
import type {
  AttackType,
  BloodDecal,
  BtmLobbyPhase,
  CatalogItem,
  ChatMessage,
  ClientMessage,
  GameMode,
  Inventory,
  LeaderboardEntry,
  LimbState,
  MapId,
  MonkeySkin,
  MonsterCatalogItem,
  MonsterState,
  MonsterVariant,
  MutantDogState,
  OreNode,
  PaleStomperState,
  PlayerState,
  RoomSnapshot,
  RoundPhase,
  ServerMessage,
  Vec2,
} from '../shared/protocol';
import {
  clampHandToReach,
  getPlayerShoulder,
  pointInsideSurface,
  resolveCircleWorld,
  spawnAttackGore,
  spawnSlapSparks,
  stepGibsAndParticles,
} from '../game/physics';
import type { GibPiece, Particle, SlashEffect } from '../game/physics';
import { drawMonsterPreview, drawScientistsBackroomsPhoto, renderGameFrame } from '../game/renderer';
import { labAudio } from '../game/audio';

function MonsterThumb({ variant }: { variant: MonsterVariant }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    let raf = 0;
    const loop = (t: number) => {
      drawMonsterPreview(ctx, variant, c.width, c.height, t / 1000);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [variant]);
  return <canvas ref={ref} width={150} height={135} className="mx-auto block" />;
}

function SecretPhotoCanvas() {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    drawScientistsBackroomsPhoto(ctx, c.width, c.height);
  }, []);
  return <canvas ref={ref} width={520} height={320} className="w-full h-auto rounded border border-[#ca8a04]/50 block" />;
}

interface GameCanvasProps {
  roomCode: string;
  playerName: string;
  skin: MonkeySkin;
  points: number;
  ownedItems: string[];
  ownedMonsters: MonsterVariant[];
  selectedMonster: MonsterVariant;
  onSkinChange: (next: MonkeySkin) => void;
  onPointsChange: (next: number) => void;
  onBuyItem: (item: CatalogItem) => boolean;
  onBuyMonster: (item: MonsterCatalogItem) => boolean;
  onSelectMonster: (variant: MonsterVariant) => void;
  onExit: () => void;
  onOpenSkin: () => void;
  onSwitchRoom: (newCode: string) => void;
}

interface ActiveRoom {
  code: string;
  players: number;
  mode: GameMode;
  mapId: MapId;
  roundNumber: number;
}

interface HudSnapshot {
  connected: boolean;
  reconnecting: boolean;
  mode: GameMode;
  mapId: MapId;
  isMonster: boolean;
  btmPhase: BtmLobbyPhase;
  btmCountdown: number;
  btmVotes: Record<string, MapId>;
  hasKeycard: boolean;
  secretDoorOpen: boolean;
  inSecretBackrooms: boolean;
  playersCount: number;
  hp: number;
  limbs: LimbState;
  alive: boolean;
  escaped: boolean;
  inSafeLobby: boolean;
  inWater: boolean;
  inventory: Inventory;
  score: number;
  respawnSec: number;
  phase: RoundPhase;
  roundNumber: number;
  elapsed: number;
  timeLimitSec: number;
  revealActive: boolean;
  monsterDist: number;
  hideDist: boolean;
  leaderboard: LeaderboardEntry[];
  bannerText: string | null;
  bannerTone: 'red' | 'amber' | 'green';
}

const DEFAULT_LIMBS: LimbState = { head: true, leftArm: true, rightArm: true, torsoIntact: true, legs: true };

function formatTimer(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

function attackBanner(type: AttackType, byDog?: boolean, byStomper?: boolean): string {
  if (byDog) return '¡PERRO MUTANTE GIGANTE TE MATÓ!';
  if (byStomper) return '¡LA ENTIDAD PÁLIDA TE APLASTÓ!';
  switch (type) {
    case 'punch': return 'GOLPE BRUTAL';
    case 'rip_left_arm': return 'TE ARRANCÓ EL BRAZO IZQUIERDO';
    case 'rip_right_arm': return 'TE ARRANCÓ EL BRAZO DERECHO';
    case 'decapitate': return 'DECAPITADO';
    case 'bisect': return 'PARTIDO EN DOS';
    case 'dismember': return 'DESCUARTIZADO';
  }
}

export function GameCanvas({
  roomCode, playerName, skin, points, ownedItems, ownedMonsters, selectedMonster,
  onSkinChange, onPointsChange, onBuyItem, onBuyMonster, onSelectMonster, onExit, onOpenSkin, onSwitchRoom,
}: GameCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const chatInputRef = useRef<HTMLInputElement | null>(null);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);

  const [muted, setMuted] = useState(labAudio.isMuted());
  const [copied, setCopied] = useState(false);

  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatDraft, setChatDraft] = useState('');
  const [chatFocused, setChatFocused] = useState(false);

  // Room Modals
  const [computerOpen, setComputerOpen] = useState(false);
  const [secretPhotoOpen, setSecretPhotoOpen] = useState(false);
  const [monsterCatalogOpen, setMonsterCatalogOpen] = useState(false);
  const [portalOpen, setPortalOpen] = useState(false);
  const [leaderboardOpen, setLeaderboardOpen] = useState(false);
  const [selectedPortalMode, setSelectedPortalMode] = useState<GameMode>('escape');
  const [selectedMap, setSelectedMap] = useState<MapId>('lab');

  const [terminalCode, setTerminalCode] = useState(roomCode);
  const [activeRooms, setActiveRooms] = useState<ActiveRoom[]>([]);
  const [loadingRooms, setLoadingRooms] = useState(false);

  const modalOpenRef = useRef(false);
  modalOpenRef.current = computerOpen || secretPhotoOpen || monsterCatalogOpen || portalOpen || chatFocused;

  const skinRef = useRef(skin);
  const nameRef = useRef(playerName);
  const pointsRef = useRef(points);
  pointsRef.current = points;
  const ownedItemsRef = useRef(ownedItems);
  ownedItemsRef.current = ownedItems;
  const selectedMonsterRef = useRef(selectedMonster);
  selectedMonsterRef.current = selectedMonster;

  const onSkinChangeRef = useRef(onSkinChange);
  onSkinChangeRef.current = onSkinChange;
  const onPointsChangeRef = useRef(onPointsChange);
  onPointsChangeRef.current = onPointsChange;
  const onBuyItemRef = useRef(onBuyItem);
  onBuyItemRef.current = onBuyItem;

  const [hud, setHud] = useState<HudSnapshot>({
    connected: false, reconnecting: false, mode: 'escape', mapId: 'lab', isMonster: false,
    btmPhase: 'playing', btmCountdown: 0, btmVotes: {}, hasKeycard: false, secretDoorOpen: false, inSecretBackrooms: false,
    playersCount: 1, hp: 100, limbs: DEFAULT_LIMBS, alive: true, escaped: false,
    inSafeLobby: true, inWater: false, inventory: { cyan: 0, green: 0, purple: 0 },
    score: points, respawnSec: 0, phase: 'playing', roundNumber: 1,
    elapsed: 0, timeLimitSec: 0, revealActive: false, monsterDist: 40, hideDist: false,
    leaderboard: [], bannerText: null, bannerTone: 'red',
  });

  useEffect(() => {
    skinRef.current = skin;
    nameRef.current = playerName;
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'skin_update', skin, name: playerName } satisfies ClientMessage));
    }
  }, [skin, playerName]);

  useEffect(() => { setTerminalCode(roomCode); }, [roomCode]);
  useEffect(() => {
    if (chatScrollRef.current) chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
  }, [chatMessages]);

  const fetchRooms = async () => {
    setLoadingRooms(true);
    try {
      const res = await fetch('/api/rooms');
      if (res.ok) {
        const data = (await res.json()) as { rooms: ActiveRoom[] };
        setActiveRooms(data.rooms || []);
      }
    } catch { /* ignore */ }
    finally { setLoadingRooms(false); }
  };

  useEffect(() => { if (computerOpen) fetchRooms(); }, [computerOpen]);

  const speechMapRef = useRef<Map<string, { text: string; until: number }>>(new Map());

  useEffect(() => {
    labAudio.unlock();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let destroyed = false;
    let reconnectTimer: number | null = null;
    let localId: string | null = null;

    let currentMode: GameMode = 'escape';
    let currentMapId: MapId = 'lab';
    let currentIsGretter = false;
    let currentIsNuller = false;
    let btmPhase: BtmLobbyPhase = 'playing';
    let btmCountdown = 0;
    let btmVotes: Record<string, MapId> = {};
    let secretDoorOpen = false;

    let localPlayer: PlayerState = {
      id: 'local', name: nameRef.current, skin: skinRef.current,
      x: SPAWN_POINT.x, y: SPAWN_POINT.y, vx: 0, vy: 0, rot: 0, facing: 1,
      leftHand: { x: SPAWN_POINT.x - 38, y: SPAWN_POINT.y + 18 },
      rightHand: { x: SPAWN_POINT.x + 38, y: SPAWN_POINT.y + 18 },
      leftAnchored: false, rightAnchored: false,
      limbs: { ...DEFAULT_LIMBS },
      hp: 100, maxHp: 100, alive: true, escaped: false, isMonster: false,
      monsterVariant: selectedMonsterRef.current,
      hasKeycard: false, inSecretBackrooms: false,
      inventory: { cyan: 0, green: 0, purple: 0 },
      score: pointsRef.current, oresMined: 0, kills: 0, escapes: 0,
      respawnAt: 0, lastHitAt: 0, screamAt: 0, hitCount: 0, swingAt: 0,
    };

    let prevLeftHand: Vec2 = { ...localPlayer.leftHand };
    let prevRightHand: Vec2 = { ...localPlayer.rightHand };
    let lastSlapTime = 0;
    let coyoteTimer = 0;
    let dashCooldown = 0;
    let lastSplashSent = 0;
    let lastMineAt = 0;
    let lastRevealSeen = 0;
    let lastWhisperAt = 0;

    let remotePlayers = new Map<string, PlayerState>();
    let monster: MonsterState = {
      x: 2560, y: 760, vx: 0, vy: 0, facing: -1, rot: 0,
      leftHand: { x: 2500, y: 820 }, rightHand: { x: 2620, y: 820 },
      targetId: null, mode: 'patrol', rage: 0, roarAt: 0, attackAt: 0, shieldHitAt: 0,
      lastAttackType: null, jawOpen: 0.1, isGretter: false, controlledBy: null, variant: 'normal',
    };
    let serverMonsterTarget: MonsterState = { ...monster, leftHand: { ...monster.leftHand }, rightHand: { ...monster.rightHand } };
    let paleStomper: PaleStomperState = { active: false, x: 2980, y: 1220, vx: 0, vy: 0, facing: -1, stompAt: 0 };
    let mutantDog: MutantDogState = { active: false, x: 1900, y: 1260, vx: 0, vy: 0, facing: 1, targetId: null, attackAt: 0 };

    let ores: OreNode[] = INITIAL_ORES.map((o) => ({ ...o }));
    let leaderboard: LeaderboardEntry[] = [];
    let phase: RoundPhase = 'playing';
    let roundNumber = 1;
    let elapsed = 0;
    let timeLimitSec = 0;
    let revealUntil = 0;
    let decals: BloodDecal[] = [];
    let gibs: GibPiece[] = [];
    let particles: Particle[] = [];
    let slashes: SlashEffect[] = [];

    let hitstopTimer = 0;
    let shakePower = 0;
    let screamShakeUntil = 0;
    let lastRoarHeard = 0;
    let lastShieldSound = 0;
    let dangerVignette = 0;
    let bannerText: string | null = null;
    let bannerTone: 'red' | 'amber' | 'green' = 'red';
    let bannerUntil = 0;

    const showBanner = (text: string, tone: 'red' | 'amber' | 'green', ms = 2600) => {
      bannerText = text; bannerTone = tone; bannerUntil = Date.now() + ms;
    };

    const handleShelfBuyOrEquip = (item: CatalogItem) => {
      const owned = item.price === 0 || ownedItemsRef.current.includes(item.id);
      if (!owned) {
        if (!onBuyItemRef.current(item)) {
          showBanner(`NECESITAS ${item.price} PTS`, 'amber', 2000);
          return;
        }
        wsRef.current?.send(JSON.stringify({ type: 'spend_score', amount: item.price } satisfies ClientMessage));
        labAudio.playFusePickup(true);
        showBanner(`COMPRADO: ${item.label.toUpperCase()}`, 'green', 2200);
      } else {
        labAudio.playSlap('metal', 0.4);
        showBanner(`EQUIPADO: ${item.label.toUpperCase()}`, 'green', 1500);
      }
      const next = { ...skinRef.current };
      if (item.kind === 'headgear') next.headgear = item.value as MonkeySkin['headgear'];
      if (item.kind === 'outfit') next.outfit = item.value as MonkeySkin['outfit'];
      if (item.kind === 'pattern') next.pattern = item.value as MonkeySkin['pattern'];
      skinRef.current = next;
      localPlayer.skin = next;
      onSkinChangeRef.current(next);
    };

    let camX = Math.max(0, localPlayer.x - window.innerWidth / 2);
    let camY = Math.max(0, localPlayer.y - window.innerHeight / 2);
    const pointerScreen: Vec2 = { x: window.innerWidth * 0.56, y: window.innerHeight * 0.45 };
    const cursorWorld: Vec2 = { x: localPlayer.x + 56, y: localPlayer.y };
    let grabHint: Vec2 | null = null;
    let mouseDownLeft = false;
    let mouseDownRight = false;
    let anchorSide: 'left' | 'right' | null = null;
    let anchorPos: Vec2 = { x: 0, y: 0 };
    const keys = new Set<string>();
    let jumpBuffered = false;
    let dashBuffered = false;

    const applySnapshot = (snap: RoomSnapshot, fullReset = false) => {
      currentMode = snap.mode;
      currentMapId = snap.mapId;
      currentIsGretter = snap.isGretter;
      currentIsNuller = snap.isNuller;
      btmPhase = snap.btmPhase;
      btmCountdown = snap.btmCountdown;
      btmVotes = snap.btmVotes || {};
      secretDoorOpen = snap.secretDoorOpen;
      phase = snap.phase;
      roundNumber = snap.roundNumber;
      elapsed = snap.elapsed;
      timeLimitSec = snap.timeLimitSec || 0;
      revealUntil = snap.revealUntil || 0;
      ores = snap.ores;
      leaderboard = snap.leaderboard || [];
      serverMonsterTarget = snap.monster;
      paleStomper = snap.paleStomper;
      mutantDog = snap.mutantDog;

      if (revealUntil > Date.now() && revealUntil !== lastRevealSeen) {
        lastRevealSeen = revealUntil;
        labAudio.playRadarPing();
        showBanner('RADAR: POSICIONES REVELADAS', 'amber', 3200);
      }

      if (snap.monster.roarAt > lastRoarHeard && snap.monster.roarAt > 0) {
        lastRoarHeard = snap.monster.roarAt;
        if (!snap.isGretter && !snap.isNuller) {
          const dist = Math.hypot(snap.monster.x - localPlayer.x, snap.monster.y - localPlayer.y);
          labAudio.playRoar(Math.max(0, 1 - dist / 1500));
        }
      }

      // Subtle distant whisper when GRETTER peeks in cave (no UI text!)
      if (snap.isGretter && snap.monster.stalkPhase === 'peek' && Date.now() - lastWhisperAt > 14000) {
        const d = Math.hypot(snap.monster.x - localPlayer.x, snap.monster.y - localPlayer.y);
        if (d < 900 && localPlayer.x >= 4260) {
          lastWhisperAt = Date.now();
          labAudio.playEerieWhisper();
        }
      }

      if (snap.monster.shieldHitAt > lastShieldSound && snap.monster.shieldHitAt > 0) {
        lastShieldSound = snap.monster.shieldHitAt;
        labAudio.playSlap('glass', 0.9);
        shakePower = Math.max(shakePower, 6);
      }

      const nextRemotes = new Map<string, PlayerState>();
      for (const p of snap.players) {
        if (p.id === localId) {
          localPlayer.hp = p.hp; localPlayer.limbs = { ...p.limbs };
          localPlayer.escaped = p.escaped; localPlayer.isMonster = p.isMonster;
          localPlayer.monsterVariant = p.monsterVariant;
          localPlayer.hasKeycard = p.hasKeycard;
          localPlayer.inSecretBackrooms = p.inSecretBackrooms;
          localPlayer.inventory = { ...p.inventory }; localPlayer.respawnAt = p.respawnAt;
          if (p.score > localPlayer.score) {
            localPlayer.score = p.score; onPointsChangeRef.current(p.score);
          } else localPlayer.score = p.score;
          if (fullReset || (!localPlayer.alive && p.alive)) {
            localPlayer.x = p.x; localPlayer.y = p.y; localPlayer.vx = p.vx; localPlayer.vy = p.vy;
            localPlayer.rot = 0; localPlayer.alive = p.alive;
            localPlayer.leftHand = { ...p.leftHand }; localPlayer.rightHand = { ...p.rightHand };
            localPlayer.leftAnchored = false; localPlayer.rightAnchored = false; anchorSide = null;
          } else localPlayer.alive = p.alive;
        } else {
          const prev = remotePlayers.get(p.id);
          if (prev && !fullReset) {
            nextRemotes.set(p.id, {
              ...p,
              x: prev.x + (p.x - prev.x) * 0.45,
              y: prev.y + (p.y - prev.y) * 0.45,
              leftHand: { x: prev.leftHand.x + (p.leftHand.x - prev.leftHand.x) * 0.5, y: prev.leftHand.y + (p.leftHand.y - prev.leftHand.y) * 0.5 },
              rightHand: { x: prev.rightHand.x + (p.rightHand.x - prev.rightHand.x) * 0.5, y: prev.rightHand.y + (p.rightHand.y - prev.rightHand.y) * 0.5 },
            });
          } else nextRemotes.set(p.id, p);
        }
      }
      remotePlayers = nextRemotes;
    };

    const connectWS = (isReconnect = false) => {
      if (destroyed) return;
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${proto}//${window.location.host}/ws`);
      wsRef.current = ws;
      if (isReconnect) setHud((prev) => ({ ...prev, reconnecting: true }));

      ws.onopen = () => {
        if (destroyed) return ws.close();
        ws.send(JSON.stringify({
          type: 'join', roomCode, name: nameRef.current, skin: skinRef.current,
          score: pointsRef.current, monsterVariant: selectedMonsterRef.current,
        } satisfies ClientMessage));
        setHud((prev) => ({ ...prev, connected: true, reconnecting: false }));
      };

      ws.onmessage = (evt) => {
        if (destroyed) return;
        let msg: ServerMessage;
        try { msg = JSON.parse(String(evt.data)) as ServerMessage; } catch { return; }

        if (msg.type === 'init') {
          localId = msg.playerId; localPlayer.id = msg.playerId;
          decals = msg.decals.slice(-90); setChatMessages(msg.chat || []);
          applySnapshot(msg.snapshot, true);
          monster = { ...msg.snapshot.monster, leftHand: { ...msg.snapshot.monster.leftHand }, rightHand: { ...msg.snapshot.monster.rightHand } };
          showBanner(`SALA ${msg.snapshot.roomCode} · LOBBY SEGURO`, 'green', 2600);
        } else if (msg.type === 'tick') {
          applySnapshot(msg.snapshot, false);
        } else if (msg.type === 'chat') {
          setChatMessages((prev) => [...prev.slice(-34), msg.message]);
          if (msg.message.senderId !== 'unknown') {
            speechMapRef.current.set(msg.message.senderId, { text: msg.message.text, until: Date.now() + 4500 });
          } else if (msg.message.senderName === 'NULL') {
            labAudio.playRoboticLoquendoVoice(msg.message.text);
          }
        } else if (msg.type === 'role_assigned') {
          showBanner(
            msg.isMonster ? '¡ERES EL MONSTRUO! CAZA A TODOS' : '¡ERES SOBREVIVIENTE! RESISTE 10 MIN',
            msg.isMonster ? 'red' : 'green',
            4500
          );
          labAudio.playRadarPing();
        } else if (msg.type === 'keycard_picked') {
          if (msg.playerId === localId) {
            localPlayer.hasKeycard = true;
            labAudio.playFusePickup(true);
            showBanner('TARJETA DE ACCESO OBTENIDA', 'green', 3000);
          }
        } else if (msg.type === 'secret_door_opened') {
          secretDoorOpen = true;
          labAudio.playSlap('metal', 1);
          showBanner(`${msg.byName.toUpperCase()} ABRIÓ LA PUERTA RESTRINGIDA`, 'amber', 3200);
        } else if (msg.type === 'entered_backrooms') {
          if (msg.playerId === localId) {
            localPlayer.inSecretBackrooms = true;
            showBanner('CAÍSTE EN LOS BACKROOMS…', 'red', 4000);
            labAudio.playHeavyStomp();
          }
        } else if (msg.type === 'attack') {
          const ev = msg.event;
          spawnAttackGore(ev, gibs, particles, slashes);
          const isLocal = ev.targetId === localId;
          if (ev.byDog) labAudio.playDogSnarl();
          else if (ev.byStomper) labAudio.playHeavyStomp();
          else if (ev.isGretter) labAudio.playGretterDeepScream(isLocal ? 1 : 0.65);
          else if (ev.isNuller) labAudio.playNullerBacteriaScream(isLocal ? 1 : 0.65);
          labAudio.playAttack(ev.attackType, isLocal);

          if (isLocal) {
            localPlayer.vx = ev.knockX; localPlayer.vy = ev.knockY;
            localPlayer.hp = ev.newHp; localPlayer.limbs = { ...ev.newLimbs };
            localPlayer.lastHitAt = Date.now();
            if (ev.killed) { localPlayer.alive = false; localPlayer.inSecretBackrooms = false; anchorSide = null; }
            hitstopTimer = ev.attackType === 'dismember' ? 0.16 : ev.killed ? 0.12 : 0.08;
            shakePower = ev.byStomper ? 42 : ev.killed ? 32 : 20;
            dangerVignette = 0.85;
            showBanner(attackBanner(ev.attackType, ev.byDog, ev.byStomper), 'red', 3200);
          }
        } else if (msg.type === 'decal') {
          decals.push(msg.decal);
          if (decals.length > 90) decals.shift();
        } else if (msg.type === 'ore_mined') {
          if (msg.playerId === localId) {
            localPlayer.inventory = { ...msg.inventory };
            labAudio.playFusePickup(false);
            showBanner(`MINERAL ${msg.color === 'purple' ? 'MORADO' : msg.color === 'green' ? 'VERDE' : 'CELESTE'} GUARDADO`, 'amber', 1500);
          }
        } else if (msg.type === 'ores_crushed') {
          if (msg.playerId === localId) {
            localPlayer.inventory = { cyan: 0, green: 0, purple: 0 };
            localPlayer.score = msg.totalScore;
            onPointsChangeRef.current(msg.totalScore);
            labAudio.playCrusherGrind();
            showBanner(`¡TRITURADO! +${msg.gained} PUNTOS`, 'green', 2600);
          }
        } else if (msg.type === 'scream') {
          const ringColor = msg.kind === 'gretter_deep' ? '#000000' : msg.kind === 'nuller_bacteria' ? '#71717a' : '#d97706';
          particles.push({ x: msg.x, y: msg.y, vx: 0, vy: 0, size: 16, color: ringColor, alpha: 0.9, life: 0.65, maxLife: 0.65, gravity: 0, kind: 'scream_ring' });
          const dist = Math.hypot(msg.x - localPlayer.x, msg.y - localPlayer.y);
          if (msg.kind === 'gretter_deep') {
            shakePower = Math.max(shakePower, 34);
            screamShakeUntil = Date.now() + 5400;
            dangerVignette = Math.max(dangerVignette, 0.96);
            labAudio.playGretterDeepScream(1);
          } else if (msg.kind === 'nuller_bacteria') {
            shakePower = Math.max(shakePower, 30);
            screamShakeUntil = Date.now() + 5100;
            dangerVignette = Math.max(dangerVignette, 0.9);
            labAudio.playNullerBacteriaScream(1);
          } else {
            labAudio.playMonkeyScream(Math.max(0, 1 - dist / 1200));
          }
        } else if (msg.type === 'round_reset') {
          gibs = []; particles = []; slashes = [];
          applySnapshot(msg.snapshot, true);
          showBanner(msg.feedItem.text, 'amber', 3200);
        }
      };

      ws.onclose = () => {
        if (destroyed) return;
        setHud((prev) => ({ ...prev, connected: false, reconnecting: true }));
        reconnectTimer = window.setTimeout(() => connectWS(true), 1600);
      };
      ws.onerror = () => ws.close();
    };

    connectWS(false);

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = window.innerWidth * dpr; canvas.height = window.innerHeight * dpr;
      canvas.style.width = `${window.innerWidth}px`; canvas.style.height = `${window.innerHeight}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const hitRect = (wx: number, wy: number, r: { x: number; y: number; w: number; h: number }, pad = 12) =>
      wx >= r.x - pad && wx <= r.x + r.w + pad && wy >= r.y - pad && wy <= r.y + r.h + pad;

    const tryMineNearbyOre = () => {
      if (currentMode !== 'mining' || currentMapId !== 'lab') return false;
      const now = Date.now();
      if (now - lastMineAt < 260) return false;
      const nearest = ores.find((o) => o.hp > 0 && Math.hypot(localPlayer.x - o.x, localPlayer.y - o.y) < 130);
      if (nearest && wsRef.current?.readyState === WebSocket.OPEN) {
        lastMineAt = now; localPlayer.swingAt = now;
        labAudio.playPickaxeHit();
        wsRef.current.send(JSON.stringify({ type: 'mine_ore', oreId: nearest.id } satisfies ClientMessage));
        return true;
      }
      return false;
    };

    const tryCrushOres = () => {
      const total = localPlayer.inventory.cyan + localPlayer.inventory.green + localPlayer.inventory.purple;
      if (total <= 0) { showBanner('TU MOCHILA ESTÁ VACÍA · BAJA POR EL POZO A LA MINA', 'amber', 2400); return; }
      wsRef.current?.send(JSON.stringify({ type: 'crush_ores' } satisfies ClientMessage));
    };

    const tryInteractNearby = () => {
      // BTM Vote pads
      if (currentMode === 'be_the_monster' && btmPhase === 'lobby') {
        for (const pad of BTM_VOTE_PADS) {
          if (hitRect(localPlayer.x, localPlayer.y, { x: pad.x, y: pad.y - 44, w: pad.w, h: pad.h + 26 }, 55)) {
            wsRef.current?.send(JSON.stringify({ type: 'vote_map', mapId: pad.mapId } satisfies ClientMessage));
            labAudio.playSlap('metal', 0.5);
            return;
          }
        }
      }
      // Physical walk-up accessory store shelves!
      for (const shelf of STORE_SHELVES) {
        if (hitRect(localPlayer.x, localPlayer.y, shelf, 34)) {
          handleShelfBuyOrEquip(shelf.item);
          return;
        }
      }
      // Secret Lab features
      if (hitRect(localPlayer.x, localPlayer.y, SECRET_COMPUTER_ZONE, 60)) { setSecretPhotoOpen(true); return; }
      if (!localPlayer.hasKeycard && hitRect(localPlayer.x, localPlayer.y, KEYCARD_ZONE, 60)) {
        wsRef.current?.send(JSON.stringify({ type: 'pickup_keycard' } satisfies ClientMessage));
        return;
      }
      if (!secretDoorOpen && hitRect(localPlayer.x, localPlayer.y, SECRET_DOOR_ZONE, 70)) {
        if (!localPlayer.hasKeycard) { showBanner('NECESITAS LA TARJETA DEL CUARTO SECRETO', 'amber', 2400); return; }
        wsRef.current?.send(JSON.stringify({ type: 'open_secret_door' } satisfies ClientMessage));
        return;
      }
      if (secretDoorOpen && hitRect(localPlayer.x, localPlayer.y, BACKROOMS_HOLE_ZONE, 70)) {
        wsRef.current?.send(JSON.stringify({ type: 'enter_backrooms_hole' } satisfies ClientMessage));
        return;
      }

      if (hitRect(localPlayer.x, localPlayer.y, COMPUTER_ZONE, 65)) { setComputerOpen(true); return; }
      if (hitRect(localPlayer.x, localPlayer.y, MONSTER_CATALOG_ZONE, 65)) { setMonsterCatalogOpen(true); return; }
      if (hitRect(localPlayer.x, localPlayer.y, CRUSHER_ZONE, 65)) { tryCrushOres(); return; }
      for (const p of LOBBY_PORTALS) {
        if (hitRect(localPlayer.x, localPlayer.y, p, 42)) {
          setSelectedPortalMode(p.mode); setSelectedMap(p.mapId); setPortalOpen(true); return;
        }
      }
      tryMineNearbyOre();
    };

    const onPointerMove = (e: PointerEvent) => { pointerScreen.x = e.clientX; pointerScreen.y = e.clientY; };

    const tryAnchor = (preferredSide: 'left' | 'right' | 'auto') => {
      if (!localPlayer.alive || localPlayer.escaped || modalOpenRef.current) return;
      labAudio.unlock();
      if (localPlayer.isMonster && currentMode === 'be_the_monster') {
        wsRef.current?.send(JSON.stringify({ type: 'monster_strike' } satisfies ClientMessage));
      }
      const canL = localPlayer.limbs.leftArm;
      const canR = localPlayer.limbs.rightArm;
      if (!canL && !canR) return;
      let chosen: 'left' | 'right' = canL ? 'left' : 'right';
      if (preferredSide === 'left' && canL) chosen = 'left';
      else if (preferredSide === 'right' && canR) chosen = 'right';
      else if (canL && canR) chosen = cursorWorld.x >= localPlayer.x ? 'right' : 'left';
      const shoulder = getPlayerShoulder(localPlayer.x, localPlayer.y, chosen, localPlayer.facing);
      const aim = clampHandToReach(shoulder, cursorWorld, ARM_REACH);
      const activeMap: MapId = localPlayer.inSecretBackrooms ? 'backrooms' : currentMapId;
      const platforms = getPlatformsForMap(activeMap);
      const aimHit = pointInsideSurface(aim.x, aim.y, 26, platforms);
      if (aimHit.hit) {
        anchorSide = chosen; anchorPos = { x: aim.x, y: aim.y };
        localPlayer.vx += aimHit.nx * 290; localPlayer.vy += aimHit.ny * 330;
        labAudio.playSlap(aimHit.surface, 0.85);
        spawnSlapSparks(aim.x, aim.y, aimHit.nx, aimHit.ny, aimHit.surface, particles);
      } else {
        const dx = aim.x - localPlayer.x; const dy = aim.y - localPlayer.y;
        const d = Math.hypot(dx, dy) || 1;
        if (Math.hypot(localPlayer.vx, localPlayer.vy) < 420) {
          localPlayer.vx += (dx / d) * 185; localPlayer.vy += (dy / d) * 115;
        }
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      if (modalOpenRef.current) return;
      const wx = e.clientX + camX; const wy = e.clientY + camY;

      // BTM Vote pads click
      if (currentMode === 'be_the_monster' && btmPhase === 'lobby') {
        for (const pad of BTM_VOTE_PADS) {
          if (hitRect(wx, wy, { x: pad.x, y: pad.y - 44, w: pad.w, h: pad.h + 26 }, 8)) {
            wsRef.current?.send(JSON.stringify({ type: 'vote_map', mapId: pad.mapId } satisfies ClientMessage));
            labAudio.playSlap('metal', 0.5);
            return;
          }
        }
      }

      // Physical walk-up accessory store shelves click!
      for (const shelf of STORE_SHELVES) {
        if (hitRect(wx, wy, shelf, 6)) {
          handleShelfBuyOrEquip(shelf.item);
          return;
        }
      }

      // Wall color buttons beside mirror
      for (const btn of LOBBY_COLOR_BUTTONS) {
        if (Math.hypot(wx - btn.x, wy - btn.y) <= btn.r + 8) {
          const next = { ...skinRef.current, furColor: btn.color };
          skinRef.current = next; localPlayer.skin = next;
          onSkinChangeRef.current(next);
          labAudio.playFusePickup(false);
          showBanner(`COLOR: ${btn.name.toUpperCase()}`, 'green', 1200);
          return;
        }
      }

      // Secret lab clicks
      if (hitRect(wx, wy, SECRET_COMPUTER_ZONE, 18)) { setSecretPhotoOpen(true); return; }
      if (!localPlayer.hasKeycard && hitRect(wx, wy, KEYCARD_ZONE, 20)) {
        wsRef.current?.send(JSON.stringify({ type: 'pickup_keycard' } satisfies ClientMessage));
        return;
      }
      if (!secretDoorOpen && hitRect(wx, wy, SECRET_DOOR_ZONE, 22)) {
        if (!localPlayer.hasKeycard) { showBanner('NECESITAS LA TARJETA DEL CUARTO SECRETO', 'amber', 2400); return; }
        wsRef.current?.send(JSON.stringify({ type: 'open_secret_door' } satisfies ClientMessage));
        return;
      }
      if (secretDoorOpen && hitRect(wx, wy, BACKROOMS_HOLE_ZONE, 20)) {
        wsRef.current?.send(JSON.stringify({ type: 'enter_backrooms_hole' } satisfies ClientMessage));
        return;
      }

      if (hitRect(wx, wy, COMPUTER_ZONE, 18)) { setComputerOpen(true); return; }
      if (hitRect(wx, wy, MONSTER_CATALOG_ZONE, 18)) { setMonsterCatalogOpen(true); return; }
      if (hitRect(wx, wy, CRUSHER_ZONE, 18)) { tryCrushOres(); return; }
      for (const p of LOBBY_PORTALS) {
        if (hitRect(wx, wy, p, 12)) {
          setSelectedPortalMode(p.mode); setSelectedMap(p.mapId); setPortalOpen(true); return;
        }
      }
      if (tryMineNearbyOre()) return;
      if (e.button === 2) { mouseDownRight = true; tryAnchor('right'); }
      else { mouseDownLeft = true; tryAnchor('auto'); }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (e.button === 2) { mouseDownRight = false; if (anchorSide === 'right') anchorSide = null; }
      else { mouseDownLeft = false; if (anchorSide === 'left' || !mouseDownRight) anchorSide = null; }
    };
    const onContextMenu = (e: MouseEvent) => e.preventDefault();

    const onKeyDown = (e: KeyboardEvent) => {
      const code = e.code;
      if (code === 'Escape') {
        setComputerOpen(false); setSecretPhotoOpen(false); setMonsterCatalogOpen(false);
        setPortalOpen(false); setLeaderboardOpen(false);
        chatInputRef.current?.blur(); return;
      }
      if (code === 'Tab') { e.preventDefault(); setLeaderboardOpen((v) => !v); return; }
      if (!modalOpenRef.current && (code === 'KeyT' || code === 'Enter')) {
        e.preventDefault(); chatInputRef.current?.focus(); return;
      }
      if (modalOpenRef.current) return;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) e.preventDefault();
      keys.add(code);
      if (code === 'Space' || code === 'KeyW' || code === 'ArrowUp') jumpBuffered = true;
      if (code === 'ShiftLeft' || code === 'ShiftRight') dashBuffered = true;
      if (code === 'KeyF') tryInteractNearby();
      if (code === 'KeyE') wsRef.current?.send(JSON.stringify({ type: 'scream' } satisfies ClientMessage));
      if (code === 'KeyR' && !localPlayer.alive && phase === 'playing') {
        wsRef.current?.send(JSON.stringify({ type: 'request_respawn' } satisfies ClientMessage));
      }
    };
    const onKeyUp = (e: KeyboardEvent) => { keys.delete(e.code); };

    window.addEventListener('resize', resize);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('contextmenu', onContextMenu);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    let raf = 0;
    let lastTime = performance.now();
    let netSendAccum = 0;
    let hudUpdateAccum = 0;

    const frame = (nowPerf: number) => {
      if (destroyed) return;
      const dt = Math.min(0.05, Math.max(0.001, (nowPerf - lastTime) / 1000));
      lastTime = nowPerf;
      const timeSec = nowPerf / 1000;
      const viewW = window.innerWidth;
      const viewH = window.innerHeight;
      const activeMap: MapId = localPlayer.inSecretBackrooms ? 'backrooms' : currentMapId;
      const platforms = getPlatformsForMap(activeMap);

      if (hitstopTimer > 0) {
        hitstopTimer -= dt;
      } else {
        monster.x += (serverMonsterTarget.x - monster.x) * Math.min(1, dt * 14);
        monster.y += (serverMonsterTarget.y - monster.y) * Math.min(1, dt * 14);
        monster.vx = serverMonsterTarget.vx; monster.vy = serverMonsterTarget.vy;
        monster.rot = serverMonsterTarget.rot; monster.facing = serverMonsterTarget.facing;
        monster.mode = serverMonsterTarget.mode; monster.rage = serverMonsterTarget.rage;
        monster.jawOpen = serverMonsterTarget.jawOpen;
        monster.shieldHitAt = serverMonsterTarget.shieldHitAt;
        monster.isGretter = serverMonsterTarget.isGretter;
        monster.variant = serverMonsterTarget.variant;
        monster.stalkPhase = serverMonsterTarget.stalkPhase;
        monster.stalkAlpha = serverMonsterTarget.stalkAlpha;
        monster.leftHand.x += (serverMonsterTarget.leftHand.x - monster.leftHand.x) * Math.min(1, dt * 18);
        monster.leftHand.y += (serverMonsterTarget.leftHand.y - monster.leftHand.y) * Math.min(1, dt * 18);
        monster.rightHand.x += (serverMonsterTarget.rightHand.x - monster.rightHand.x) * Math.min(1, dt * 18);
        monster.rightHand.y += (serverMonsterTarget.rightHand.y - monster.rightHand.y) * Math.min(1, dt * 18);

        cursorWorld.x = pointerScreen.x + camX;
        cursorWorld.y = pointerScreen.y + camY;
        dashCooldown = Math.max(0, dashCooldown - dt);

        const inWaterTunnel = activeMap === 'lab' && isInsideMineWater(localPlayer.x, localPlayer.y);

        if (localPlayer.alive && !localPlayer.escaped) {
          const canL = localPlayer.limbs.leftArm;
          const canR = localPlayer.limbs.rightArm;
          const shoulderL = getPlayerShoulder(localPlayer.x, localPlayer.y, 'left', localPlayer.facing);
          const shoulderR = getPlayerShoulder(localPlayer.x, localPlayer.y, 'right', localPlayer.facing);
          const offsetDir = cursorWorld.x >= localPlayer.x ? 1 : -1;
          localPlayer.facing = offsetDir;

          const targetL = clampHandToReach(shoulderL, { x: cursorWorld.x - 16 * offsetDir, y: cursorWorld.y + 8 }, ARM_REACH);
          const targetR = clampHandToReach(shoulderR, { x: cursorWorld.x + 16 * offsetDir, y: cursorWorld.y - 6 }, ARM_REACH);
          const hintAim = clampHandToReach(offsetDir > 0 ? shoulderR : shoulderL, cursorWorld, ARM_REACH);
          grabHint = (canL || canR) && pointInsideSurface(hintAim.x, hintAim.y, 24, platforms).hit ? hintAim : null;

          prevLeftHand = { ...localPlayer.leftHand };
          prevRightHand = { ...localPlayer.rightHand };

          if (anchorSide === 'left' && canL) { localPlayer.leftHand = { ...anchorPos }; localPlayer.leftAnchored = true; localPlayer.rightAnchored = false; localPlayer.rightHand = targetR; }
          else if (anchorSide === 'right' && canR) { localPlayer.rightHand = { ...anchorPos }; localPlayer.rightAnchored = true; localPlayer.leftAnchored = false; localPlayer.leftHand = targetL; }
          else {
            localPlayer.leftAnchored = false; localPlayer.rightAnchored = false;
            localPlayer.leftHand.x += (targetL.x - localPlayer.leftHand.x) * Math.min(1, dt * 24);
            localPlayer.leftHand.y += (targetL.y - localPlayer.leftHand.y) * Math.min(1, dt * 24);
            localPlayer.rightHand.x += (targetR.x - localPlayer.rightHand.x) * Math.min(1, dt * 24);
            localPlayer.rightHand.y += (targetR.y - localPlayer.rightHand.y) * Math.min(1, dt * 24);
          }

          if ((mouseDownLeft || mouseDownRight) && !anchorSide) tryAnchor(mouseDownRight ? 'right' : 'auto');

          if (anchorSide) {
            const activeShoulder = anchorSide === 'left' ? shoulderL : shoulderR;
            const desiredBodyX = anchorPos.x + Math.max(-ARM_REACH, Math.min(ARM_REACH, (anchorPos.x - cursorWorld.x) * 1.1));
            const desiredBodyY = anchorPos.y + Math.max(-ARM_REACH, Math.min(ARM_REACH, (anchorPos.y - cursorWorld.y) * 1.1));
            localPlayer.vx += (desiredBodyX - localPlayer.x) * 21 * dt;
            localPlayer.vy += (desiredBodyY - localPlayer.y) * 21 * dt;
            if (Math.hypot(anchorPos.x - activeShoulder.x, anchorPos.y - activeShoulder.y) > ARM_REACH + 34) anchorSide = null;
          }

          const checkAutoSlap = (hand: Vec2, prev: Vec2, enabled: boolean) => {
            if (!enabled || anchorSide) return;
            const hvx = (hand.x - prev.x) / dt; const hvy = (hand.y - prev.y) / dt;
            const speed = Math.hypot(hvx, hvy);
            if (speed < 230 || timeSec - lastSlapTime < 0.08) return;
            const hit = pointInsideSurface(hand.x, hand.y, 14, platforms);
            if (hit.hit) {
              const mult = canL && canR ? 0.56 : 0.44;
              localPlayer.vx = localPlayer.vx * 0.45 + Math.max(-700, Math.min(700, -hvx * mult + hit.nx * 215));
              localPlayer.vy = localPlayer.vy * 0.45 + Math.max(-740, Math.min(640, -hvy * mult + hit.ny * 260));
              lastSlapTime = timeSec;
              labAudio.playSlap(hit.surface, Math.min(1, speed / 850));
              spawnSlapSparks(hand.x, hand.y, hit.nx, hit.ny, hit.surface, particles);
            }
          };
          checkAutoSlap(localPlayer.leftHand, prevLeftHand, canL);
          checkAutoSlap(localPlayer.rightHand, prevRightHand, canR);

          const moveL = !modalOpenRef.current && (keys.has('KeyA') || keys.has('ArrowLeft'));
          const moveR = !modalOpenRef.current && (keys.has('KeyD') || keys.has('ArrowRight'));
          const moveU = !modalOpenRef.current && (keys.has('KeyW') || keys.has('ArrowUp') || keys.has('Space'));
          const moveD = !modalOpenRef.current && (keys.has('KeyS') || keys.has('ArrowDown'));
          const armFactor = localPlayer.isMonster ? 1.15 : (!canL && !canR ? 0.45 : canL && canR ? 1.0 : 0.78);

          if (inWaterTunnel) {
            if (moveL) localPlayer.vx -= 1120 * dt;
            if (moveR) localPlayer.vx += 1120 * dt;
            if (moveU) localPlayer.vy -= 1180 * dt;
            if (moveD) localPlayer.vy += 860 * dt;
            localPlayer.vy += 110 * dt;
            localPlayer.vx *= Math.pow(0.18, dt);
            localPlayer.vy *= Math.pow(0.22, dt);
          } else {
            if (moveL) localPlayer.vx -= 1420 * armFactor * dt;
            if (moveR) localPlayer.vx += 1420 * armFactor * dt;
            if (dashBuffered && dashCooldown <= 0) {
              dashBuffered = false; dashCooldown = 0.75;
              const dx = cursorWorld.x - localPlayer.x; const dy = cursorWorld.y - localPlayer.y;
              const d = Math.hypot(dx, dy) || 1;
              localPlayer.vx += (dx / d) * 440 * armFactor;
              localPlayer.vy += Math.min(-140, (dy / d) * 380 * armFactor);
              labAudio.playSlap('metal', 0.65);
            } else dashBuffered = false;
            localPlayer.vy += 1080 * dt;
            localPlayer.vx *= Math.pow(0.28, dt);
          }

          localPlayer.vx = Math.max(-980, Math.min(980, localPlayer.vx));
          localPlayer.vy = Math.max(-960, Math.min(1080, localPlayer.vy));
          localPlayer.x += localPlayer.vx * dt;
          localPlayer.y += localPlayer.vy * dt;

          const col = resolveCircleWorld(localPlayer.x, localPlayer.y, localPlayer.vx, localPlayer.vy, PLAYER_RADIUS, 0.2, platforms);
          localPlayer.x = col.x; localPlayer.y = col.y;
          localPlayer.vx = col.vx; localPlayer.vy = col.vy;

          if (col.grounded) coyoteTimer = 0.14;
          else coyoteTimer = Math.max(0, coyoteTimer - dt);

          if (jumpBuffered && !inWaterTunnel) {
            const nearWall = col.hit && Math.abs(col.nx) > 0.5;
            const canReach = (canL && pointInsideSurface(localPlayer.leftHand.x, localPlayer.leftHand.y, 20, platforms).hit)
              || (canR && pointInsideSurface(localPlayer.rightHand.x, localPlayer.rightHand.y, 20, platforms).hit);
            if (coyoteTimer > 0 || nearWall || canReach) {
              localPlayer.vy = -620 * armFactor;
              if (nearWall) localPlayer.vx += col.nx * 460 * armFactor;
              coyoteTimer = 0; labAudio.playSlap(col.surface, 0.72);
            }
            jumpBuffered = false;
          } else jumpBuffered = false;

          if (currentMode === 'dont_splash' && localPlayer.x > SHIELD_X && localPlayer.y > 1185 && timeSec - lastSplashSent > 0.8) {
            lastSplashSent = timeSec; labAudio.playSplash();
            wsRef.current?.send(JSON.stringify({ type: 'splash_water' } satisfies ClientMessage));
          }

          localPlayer.rot += (Math.max(-0.42, Math.min(0.42, localPlayer.vx * 0.0007)) - localPlayer.rot) * Math.min(1, dt * 10);
        } else if (!localPlayer.alive && phase === 'playing' && localPlayer.respawnAt > 0 && Date.now() >= localPlayer.respawnAt) {
          wsRef.current?.send(JSON.stringify({ type: 'request_respawn' } satisfies ClientMessage));
          localPlayer.respawnAt = Date.now() + 900;
        }

        for (let i = slashes.length - 1; i >= 0; i--) {
          slashes[i].life -= dt;
          if (slashes[i].life <= 0) slashes.splice(i, 1);
        }
        stepGibsAndParticles(gibs, particles, dt);
      }

      const focusX = localPlayer.alive ? localPlayer.x : (Array.from(remotePlayers.values()).find((p) => p.alive && !p.escaped)?.x ?? monster.x);
      const focusY = localPlayer.alive ? localPlayer.y : (Array.from(remotePlayers.values()).find((p) => p.alive && !p.escaped)?.y ?? monster.y);
      camX += (Math.max(0, Math.min(Math.max(0, WORLD_W - viewW), focusX - viewW / 2)) - camX) * Math.min(1, dt * 7);
      camY += (Math.max(0, Math.min(Math.max(0, WORLD_H - viewH), focusY - viewH / 2)) - camY) * Math.min(1, dt * 7);

      if (Date.now() < screamShakeUntil) {
        shakePower = Math.max(shakePower, 16);
        dangerVignette = Math.max(dangerVignette, 0.65);
      }
      shakePower *= Math.pow(0.02, dt);
      if (shakePower < 0.3) shakePower = 0;

      const inSafeLobby = !localPlayer.inSecretBackrooms && localPlayer.x < SHIELD_X && localPlayer.y > LOBBY_TOP_Y && localPlayer.y < LAB_FLOOR_Y + 20;
      const inWater = activeMap === 'lab' && isInsideMineWater(localPlayer.x, localPlayer.y);
      const mDistPx = Math.hypot(monster.x - localPlayer.x, monster.y - localPlayer.y);
      const proxVig = localPlayer.alive && !localPlayer.escaped && !inSafeLobby && !localPlayer.isMonster && (!currentIsGretter || (monster.stalkAlpha ?? 0) > 0.4)
        ? Math.max(0, (440 - mDistPx) / 440) * 0.44
        : 0;
      dangerVignette = Math.max(proxVig, dangerVignette * Math.pow(0.18, dt));

      const nowMs = Date.now();
      const speechByPlayer = new Map<string, string>();
      for (const [id, entry] of speechMapRef.current.entries()) {
        if (nowMs < entry.until) speechByPlayer.set(id, entry.text);
        else speechMapRef.current.delete(id);
      }

      renderGameFrame({
        ctx, viewW, viewH, camX, camY,
        shakeX: (Math.random() - 0.5) * shakePower, shakeY: (Math.random() - 0.5) * shakePower,
        time: timeSec, roomCode, mode: currentMode, mapId: currentMapId,
        isGretter: currentIsGretter, isNuller: currentIsNuller,
        btmPhase, btmCountdown, btmVotes, secretDoorOpen,
        ownedItems: ownedItemsRef.current,
        revealActive: nowMs < revealUntil,
        localId, localPlayer, remotePlayers: Array.from(remotePlayers.values()),
        monster, paleStomper, mutantDog, ores, leaderboard, decals, gibs, particles, slashes,
        speechByPlayer, cursorWorld, grabHint, dangerVignette,
      });

      netSendAccum += dt;
      if (netSendAccum >= 0.05 && wsRef.current?.readyState === WebSocket.OPEN && localPlayer.alive) {
        netSendAccum = 0;
        wsRef.current.send(JSON.stringify({
          type: 'state', x: localPlayer.x, y: localPlayer.y, vx: localPlayer.vx, vy: localPlayer.vy,
          rot: localPlayer.rot, facing: localPlayer.facing,
          leftHand: localPlayer.leftHand, rightHand: localPlayer.rightHand,
          leftAnchored: localPlayer.leftAnchored, rightAnchored: localPlayer.rightAnchored,
        } satisfies ClientMessage));
      }

      hudUpdateAccum += dt;
      if (hudUpdateAccum >= 0.12) {
        hudUpdateAccum = 0;
        setHud((prev) => ({
          ...prev,
          mode: currentMode, mapId: currentMapId, isMonster: localPlayer.isMonster,
          btmPhase, btmCountdown, btmVotes: { ...btmVotes },
          hasKeycard: localPlayer.hasKeycard, secretDoorOpen, inSecretBackrooms: localPlayer.inSecretBackrooms,
          playersCount: remotePlayers.size + 1,
          hp: Math.round(localPlayer.hp), limbs: { ...localPlayer.limbs },
          alive: localPlayer.alive, escaped: localPlayer.escaped,
          inSafeLobby, inWater, inventory: { ...localPlayer.inventory }, score: localPlayer.score,
          respawnSec: !localPlayer.alive && localPlayer.respawnAt > Date.now() ? Math.ceil((localPlayer.respawnAt - Date.now()) / 1000) : 0,
          phase, roundNumber, elapsed: Math.floor(elapsed), timeLimitSec,
          revealActive: Date.now() < revealUntil,
          monsterDist: Math.max(0, Math.round(mDistPx / 36)),
          hideDist: currentIsGretter || currentIsNuller,
          leaderboard: [...leaderboard],
          bannerText: bannerText && Date.now() < bannerUntil ? bannerText : null,
          bannerTone,
        }));
      }

      raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);
    return () => {
      destroyed = true; cancelAnimationFrame(raf);
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      wsRef.current?.close();
      window.removeEventListener('resize', resize);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [roomCode]);

  const sendChat = (e: React.FormEvent) => {
    e.preventDefault();
    const text = chatDraft.trim();
    if (!text) { chatInputRef.current?.blur(); return; }
    wsRef.current?.send(JSON.stringify({ type: 'chat', text } satisfies ClientMessage));
    setChatDraft(''); chatInputRef.current?.blur();
  };

  const handleApplyMode = (mode: GameMode, mapId: MapId) => {
    wsRef.current?.send(JSON.stringify({ type: 'set_mode', mode, mapId } satisfies ClientMessage));
    setPortalOpen(false);
  };

  const handleBuyOrEquipMonster = (item: MonsterCatalogItem) => {
    const owned = item.price === 0 || ownedMonsters.includes(item.id);
    if (!owned) {
      if (!onBuyMonster(item)) return;
      wsRef.current?.send(JSON.stringify({ type: 'spend_score', amount: item.price } satisfies ClientMessage));
      labAudio.playFusePickup(true);
    }
    onSelectMonster(item.id);
    wsRef.current?.send(JSON.stringify({ type: 'set_monster_variant', variant: item.id } satisfies ClientMessage));
  };

  const submitRoomSwitch = (codeRaw: string) => {
    const clean = codeRaw.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 12) || 'LAB-01';
    setComputerOpen(false);
    if (clean !== roomCode) onSwitchRoom(clean);
  };

  const copyInvite = () => {
    navigator.clipboard?.writeText(`${window.location.origin}${window.location.pathname}?sala=${encodeURIComponent(roomCode)}`).catch(() => {});
    setCopied(true); window.setTimeout(() => setCopied(false), 1800);
  };

  const modeLabel: Record<GameMode, string> = {
    escape: 'Sobrevivir', be_the_monster: 'Sé el Monstruo', dont_splash: "Don't Splash", mining: 'Minería',
  };
  const invTotal = hud.inventory.cyan + hud.inventory.green + hud.inventory.purple;
  const timerLabel = hud.timeLimitSec > 0 ? formatTimer(hud.timeLimitSec - hud.elapsed) : formatTimer(hud.elapsed);

  const labVotes = Object.values(hud.btmVotes).filter((v) => v === 'lab').length;
  const brVotes = Object.values(hud.btmVotes).filter((v) => v === 'backrooms').length;

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#d4d8d6]">
      <canvas ref={canvasRef} className="block w-full h-full cursor-crosshair" />

      {/* Top HUD */}
      <div className="pointer-events-none fixed top-0 left-0 right-0 flex items-start justify-between gap-4 px-4 md:px-6 pt-3.5 z-20">
        <div className="pointer-events-auto flex flex-col gap-1 bg-[#141a1d]/88 backdrop-blur-sm border border-white/15 rounded-md px-3.5 py-2 text-[#e6ecea]">
          <div className="flex items-center gap-2.5 text-xs">
            <span className="font-display text-lg font-bold text-white leading-none">Gilla2D</span>
            <span className="text-white/25">·</span>
            <button onClick={copyInvite} className="inline-flex items-center gap-1 font-mono-tabular text-[#facc15] hover:text-white cursor-pointer">
              {roomCode} {copied ? <Check className="w-3.5 h-3.5 text-[#10b981]" /> : <Copy className="w-3.5 h-3.5 opacity-80" />}
            </button>
            <span className="text-white/25">·</span>
            <span className="font-mono-tabular">{hud.playersCount} jug.</span>
          </div>
          <div className="flex items-center gap-2.5 text-xs font-mono-tabular text-[#cbd5d1]">
            <span>{modeLabel[hud.mode]}</span>
            <span>/</span>
            <span className={hud.timeLimitSec > 0 && hud.timeLimitSec - hud.elapsed < 60 ? 'text-[#f87171]' : 'text-[#e2e8f0]'}>{timerLabel}</span>
            <span>/</span>
            <span className="text-[#fde68a] font-semibold">{points} pts</span>
            {hud.revealActive && <span className="inline-flex items-center gap-1 text-[#38bdf8]"><Radio className="w-3 h-3 animate-pulse" />Radar</span>}
            {hud.inWater && <span className="text-[#38bdf8]">/ Agua</span>}
          </div>
        </div>

        {/* Center Banner or BTM Murder Mystery Waiting Lobby Card */}
        <div className="flex flex-col items-center gap-2">
          {hud.bannerText && (
            <div className={`px-4 py-2 rounded-md border font-display text-xl md:text-2xl font-bold tracking-wider text-center shadow-lg ${
              hud.bannerTone === 'red' ? 'bg-[#2a0c0c]/92 border-[#dc2626]/80 text-[#fecaca]'
                : hud.bannerTone === 'green' ? 'bg-[#09231a]/92 border-[#10b981]/80 text-[#a7f3d0]'
                : 'bg-[#241b09]/92 border-[#f59e0b]/80 text-[#fde68a]'
            }`}>
              {hud.bannerText}
            </div>
          )}

          {hud.mode === 'be_the_monster' && hud.btmPhase === 'lobby' && (
            <div className="pointer-events-auto bg-[#0f172a]/92 border border-[#dc2626]/70 rounded-md px-4 py-2.5 text-xs text-white flex flex-col items-center gap-2 shadow-lg">
              <div className="font-display text-base font-bold tracking-wide text-[#fca5a5]">
                VOTACIÓN · MONSTRUO ALEATORIO EN {Math.ceil(hud.btmCountdown)}s
              </div>
              <div className="flex items-center gap-2 font-mono-tabular">
                <button
                  onClick={() => wsRef.current?.send(JSON.stringify({ type: 'vote_map', mapId: 'lab' } satisfies ClientMessage))}
                  className="px-2.5 py-1 rounded bg-[#0c4a6e] hover:bg-[#0284c7] text-white cursor-pointer"
                >
                  Lab ({labVotes})
                </button>
                <button
                  onClick={() => wsRef.current?.send(JSON.stringify({ type: 'vote_map', mapId: 'backrooms' } satisfies ClientMessage))}
                  className="px-2.5 py-1 rounded bg-[#713f12] hover:bg-[#ca8a04] text-white cursor-pointer"
                >
                  Backrooms ({brVotes})
                </button>
                <button
                  onClick={() => wsRef.current?.send(JSON.stringify({ type: 'start_btm_now' } satisfies ClientMessage))}
                  className="px-2.5 py-1 rounded bg-[#dc2626] hover:bg-[#ef4444] text-white font-semibold cursor-pointer"
                >
                  Iniciar ahora
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="pointer-events-auto flex items-center gap-1 bg-[#141a1d]/88 backdrop-blur-sm border border-white/15 rounded-md p-1 text-[#e6ecea]">
          <button onClick={() => setPortalOpen(true)} className="px-2.5 py-2 text-xs font-medium text-[#7dd3fc] hover:bg-white/10 rounded cursor-pointer whitespace-nowrap">Modos</button>
          <button onClick={() => setMonsterCatalogOpen(true)} className="inline-flex items-center gap-1 px-2.5 py-2 text-xs font-medium text-[#fca5a5] hover:bg-white/10 rounded cursor-pointer whitespace-nowrap"><Skull className="w-3.5 h-3.5" />Monstruos</button>
          <button onClick={() => setLeaderboardOpen((v) => !v)} className="inline-flex items-center gap-1 px-2.5 py-2 text-xs font-medium text-[#cbd5d1] hover:bg-white/10 rounded cursor-pointer whitespace-nowrap"><Trophy className="w-3.5 h-3.5" />Tabla</button>
          <button onClick={() => setComputerOpen(true)} className="p-2 text-[#a7f3d0] hover:bg-white/10 rounded cursor-pointer" title="Computadora"><Monitor className="w-4 h-4" /></button>
          <button onClick={() => { const n = !muted; setMuted(n); labAudio.setMuted(n); }} className="p-2 text-[#cbd5d1] hover:bg-white/10 rounded cursor-pointer">{muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}</button>
          <button onClick={onOpenSkin} className="p-2 text-[#cbd5d1] hover:bg-white/10 rounded cursor-pointer" title="Editor de skin"><Shirt className="w-4 h-4" /></button>
          <button onClick={() => wsRef.current?.send(JSON.stringify({ type: 'request_restart' } satisfies ClientMessage))} className="p-2 text-[#cbd5d1] hover:bg-white/10 rounded cursor-pointer" title="Reiniciar"><RotateCcw className="w-4 h-4" /></button>
          <button onClick={onExit} className="p-2 text-[#cbd5d1] hover:text-[#fca5a5] hover:bg-white/10 rounded cursor-pointer" title="Salir"><LogOut className="w-4 h-4" /></button>
        </div>
      </div>

      {/* Bottom Left: Backpack + Keycard + Status */}
      <div className="pointer-events-none fixed bottom-4 left-4 md:left-6 z-20 flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <div className="bg-[#141a1d]/88 backdrop-blur-sm border border-white/15 rounded-md px-3.5 py-2 text-xs text-[#e6ecea] flex items-center gap-3 font-mono-tabular">
            <Backpack className="w-4 h-4 text-[#c084fc] shrink-0" />
            <span className="text-[#22d3ee]">Cel {hud.inventory.cyan}</span>
            <span className="text-[#22c55e]">Ver {hud.inventory.green}</span>
            <span className="text-[#c084fc]">Mor {hud.inventory.purple}</span>
            {invTotal > 0 && <span className="text-[#fde68a]">({hud.inventory.cyan * ORE_VALUES.cyan + hud.inventory.green * ORE_VALUES.green + hud.inventory.purple * ORE_VALUES.purple}p)</span>}
          </div>
          {hud.hasKeycard && (
            <div className="bg-[#0c4a6e]/90 border border-[#38bdf8]/70 rounded-md px-2.5 py-2 text-xs text-[#e0f2fe] flex items-center gap-1.5 font-mono-tabular">
              <KeyRound className="w-3.5 h-3.5 text-[#fde047]" />Tarjeta
            </div>
          )}
        </div>

        {hud.alive && !hud.escaped && (
          <div className="bg-[#141a1d]/88 backdrop-blur-sm border border-white/15 rounded-md px-3.5 py-2.5 min-w-[240px] text-[#e6ecea]">
            <div className="flex items-center justify-between text-xs font-mono-tabular mb-1.5">
              <span className="font-semibold">
                {hud.isMonster ? 'ERES EL MONSTRUO' : hud.inSecretBackrooms ? 'BACKROOMS' : hud.inSafeLobby ? 'LOBBY SEGURO' : `VIDA ${hud.hp}/100`}
              </span>
              <span className="text-[#9fb0aa]">{hud.isMonster ? 'Clic ataca' : hud.hideDist || hud.btmPhase === 'lobby' ? '' : `Mono ${hud.monsterDist}m`}</span>
            </div>
            <div className="w-full h-2 bg-white/15 rounded-sm overflow-hidden">
              <div className={`h-full transition-all duration-150 ${hud.isMonster ? 'bg-[#dc2626]' : hud.inSafeLobby ? 'bg-[#38bdf8]' : hud.hp > 60 ? 'bg-[#10b981]' : hud.hp > 30 ? 'bg-[#d4a626]' : 'bg-[#dc2626]'}`} style={{ width: `${Math.max(0, hud.inSafeLobby || hud.isMonster ? 100 : hud.hp)}%` }} />
            </div>
            <div className="mt-1.5 text-[11px] text-[#cbd5d1]">A/D/Espacio · Clic agarra/compra · F interactúa · Tab tabla</div>
          </div>
        )}

        {!hud.alive && (
          <div className="bg-[#230a0a]/92 border border-[#dc2626]/70 rounded-md px-4 py-3 text-sm text-[#fecaca]">
            <div className="font-display text-xl font-bold text-white">FUISTE ELIMINADO</div>
            <div className="text-xs font-mono-tabular mt-0.5">Regenerando en {hud.respawnSec}s…</div>
          </div>
        )}
      </div>

      {/* Bottom Right: Chat */}
      <div className="fixed bottom-4 right-4 md:right-6 z-20 w-72 sm:w-80 flex flex-col gap-1.5">
        <div ref={chatScrollRef} className="max-h-36 overflow-y-auto flex flex-col gap-1 px-2.5 py-2 rounded-md bg-[#141a1d]/82 backdrop-blur-sm border border-white/12 text-xs text-[#e6ecea]">
          {chatMessages.map((m) => (
            <div key={m.id} className="leading-snug break-words">
              <span className="font-semibold mr-1.5" style={{ color: m.senderColor === '#1236e0' ? '#7aa2ff' : m.senderColor }}>{m.senderName}:</span>
              <span>{m.text}</span>
            </div>
          ))}
        </div>
        <form onSubmit={sendChat} className="flex items-center gap-1.5">
          <input ref={chatInputRef} type="text" maxLength={140} value={chatDraft} onFocus={() => setChatFocused(true)} onBlur={() => setChatFocused(false)} onChange={(e) => setChatDraft(e.target.value)} placeholder="Chat (T o Enter)" className="flex-1 px-3 py-1.5 text-xs bg-[#141a1d]/90 border border-white/20 rounded-md text-white placeholder:text-[#9fb0aa] focus:outline-none focus:border-[#c8a438]" />
          <button type="submit" className="p-2 bg-[#c8a438] hover:bg-[#d9b545] text-[#111417] rounded-md cursor-pointer"><Send className="w-3.5 h-3.5" /></button>
        </form>
      </div>

      {/* Leaderboard Overlay */}
      {leaderboardOpen && (
        <div className="fixed top-20 right-4 md:right-6 z-30 w-72 bg-[#141a1d]/95 border border-[#c8a438]/60 rounded-lg shadow-xl p-4 text-[#e6ecea]">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-display text-lg font-bold text-[#facc15]">Tabla de jugadores</h3>
            <button onClick={() => setLeaderboardOpen(false)} className="text-[#9fb0aa] hover:text-white cursor-pointer"><X className="w-4 h-4" /></button>
          </div>
          <div className="flex flex-col gap-1.5 text-xs font-mono-tabular">
            {hud.leaderboard.map((e, idx) => (
              <div key={e.id} className="flex items-center justify-between px-2 py-1.5 rounded bg-white/5">
                <div className="flex items-center gap-2 truncate">
                  <span className="text-[#9fb0aa]">{idx + 1}.</span>
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: e.furColor }} />
                  <span className="truncate text-white">{e.name}</span>
                </div>
                <span className="text-[#fde68a] shrink-0">{e.score} pts</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Secret Computer Photo Modal (Two Scientist Monkeys in the Backrooms!) */}
      {secretPhotoOpen && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
          <div className="w-full max-w-xl bg-[#181712] border-2 border-[#ca8a04]/70 rounded-lg shadow-2xl overflow-hidden text-[#fef9c3]">
            <div className="flex items-center justify-between px-5 py-3 border-b border-white/10">
              <div className="font-display text-xl font-bold tracking-wide">Archivo Secreto · Expedición Backrooms</div>
              <button onClick={() => setSecretPhotoOpen(false)} className="p-1 text-[#cbd5d1] hover:text-white cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <div className="p-5 flex flex-col gap-3">
              <SecretPhotoCanvas />
              <p className="text-xs text-[#e5e0c2]">
                Dos monos científicos fueron fotografiados dentro del sector amarillo antes del sello. Recoge la tarjeta de acceso en esta sala para abrir la puerta grande hacia el hueco.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Monster Catalog Room Modal */}
      {monsterCatalogOpen && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-3xl max-h-[88vh] flex flex-col bg-[#161012] border border-[#dc2626]/65 rounded-lg shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10">
              <div>
                <h2 className="font-display text-2xl font-bold text-white">Catálogo de Monstruos</h2>
                <p className="text-xs text-[#fca5a5] font-mono-tabular">Tienes {points} puntos · Para el modo Sé el Monstruo</p>
              </div>
              <button onClick={() => setMonsterCatalogOpen(false)} className="p-1 text-[#9fb0aa] hover:text-white cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <div className="p-5 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5">
              {MONSTER_CATALOG.map((item) => {
                const owned = item.price === 0 || ownedMonsters.includes(item.id);
                const equipped = selectedMonster === item.id;
                const canAfford = points >= item.price;
                return (
                  <div key={item.id} className={`flex flex-col justify-between p-3.5 rounded-md border ${equipped ? 'border-[#dc2626] bg-[#dc2626]/15' : 'border-white/10 bg-[#0d0a0b]'}`}>
                    <div>
                      <div className="bg-[#1b1517] rounded border border-white/5 mb-2.5 overflow-hidden">
                        <MonsterThumb variant={item.id} />
                      </div>
                      <div className="font-semibold text-sm text-white flex items-center justify-between gap-1">
                        <span>{item.label}</span>
                        {equipped && <CheckCircle2 className="w-4 h-4 text-[#f87171] shrink-0" />}
                      </div>
                      <div className="text-[11px] font-mono-tabular mt-0.5" style={{ color: item.accent }}>{item.weapon}</div>
                      <p className="text-xs text-[#9fb0aa] mt-1">{item.description}</p>
                    </div>
                    <button
                      onClick={() => handleBuyOrEquipMonster(item)}
                      disabled={!owned && !canAfford}
                      className={`mt-3 w-full py-1.5 text-xs font-semibold rounded transition-colors cursor-pointer ${
                        equipped ? 'bg-white/15 text-white' : owned ? 'bg-[#10b981] hover:bg-[#34d399] text-[#052e16]' : canAfford ? 'bg-[#dc2626] hover:bg-[#ef4444] text-white' : 'bg-white/5 text-[#64748b] cursor-not-allowed'
                      }`}
                    >
                      {equipped ? 'Equipado' : item.price === 0 ? 'Equipar (Gratis)' : owned ? 'Equipar' : `Comprar (${item.price} pts)`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Mode Portals Modal */}
      {portalOpen && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg bg-[#141a1d] border border-[#38bdf8]/60 rounded-lg shadow-2xl p-5 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-bold text-white">Portales de Modo</h2>
              <button onClick={() => setPortalOpen(false)} className="text-[#9fb0aa] hover:text-white cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {LOBBY_PORTALS.map((p) => (
                <button
                  key={p.id}
                  onClick={() => { setSelectedPortalMode(p.mode); setSelectedMap(p.mapId); }}
                  className={`p-3 rounded-md border text-left transition-colors cursor-pointer ${selectedPortalMode === p.mode ? 'border-[#facc15] bg-white/10' : 'border-white/10 bg-[#0e1214] hover:border-white/30'}`}
                >
                  <div className="font-display text-lg font-bold" style={{ color: p.color }}>{p.label}</div>
                  <div className="text-xs text-[#b5c2be]">{p.subtitle}</div>
                </button>
              ))}
            </div>
            {selectedPortalMode === 'escape' && (
              <div className="pt-3 border-t border-white/10">
                <div className="text-xs text-[#9fb0aa] mb-2">Selecciona el mapa</div>
                <div className="flex gap-2">
                  <button onClick={() => setSelectedMap('lab')} className={`flex-1 py-2 text-sm rounded-md border cursor-pointer ${selectedMap === 'lab' ? 'border-[#38bdf8] bg-[#38bdf8]/15 text-white font-semibold' : 'border-white/10 text-[#9fb0aa]'}`}>Laboratorio</button>
                  <button onClick={() => setSelectedMap('backrooms')} className={`flex-1 py-2 text-sm rounded-md border cursor-pointer ${selectedMap === 'backrooms' ? 'border-[#eab308] bg-[#eab308]/15 text-white font-semibold' : 'border-white/10 text-[#9fb0aa]'}`}>Backrooms</button>
                </div>
              </div>
            )}
            {selectedPortalMode === 'be_the_monster' && (
              <p className="text-xs text-[#fca5a5] pt-2 border-t border-white/10">
                Entrarás al lobby de votación estilo Murder Mystery: todos votan el mapa y el monstruo se elige al azar entre los jugadores.
              </p>
            )}
            <button
              onClick={() => handleApplyMode(selectedPortalMode, selectedPortalMode === 'dont_splash' ? 'poolrooms' : selectedPortalMode === 'mining' ? 'lab' : selectedMap)}
              className="w-full py-2.5 bg-[#c8a438] hover:bg-[#d9b545] text-[#111417] font-semibold text-sm rounded-md cursor-pointer"
            >
              Entrar al modo
            </button>
          </div>
        </div>
      )}

      {/* Lobby Computer Modal */}
      {computerOpen && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4">
          <div className="w-full max-w-md bg-[#12191c] border-2 border-[#38bdf8]/60 rounded-lg shadow-2xl overflow-hidden text-[#e6ecea]">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10 bg-[#0d1417]">
              <div className="flex items-center gap-2">
                <Monitor className="w-4 h-4 text-[#6ee7b7]" />
                <h2 className="font-display text-xl font-bold text-white">Computadora del Lobby</h2>
              </div>
              <button onClick={() => setComputerOpen(false)} className="p-1 text-[#9fb0aa] hover:text-white cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <div className="p-5 flex flex-col gap-5">
              <form onSubmit={(e) => { e.preventDefault(); submitRoomSwitch(terminalCode); }} className="flex gap-2">
                <input type="text" maxLength={12} value={terminalCode} onChange={(e) => setTerminalCode(e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, ''))} placeholder="EJ: CAOS-9" className="flex-1 px-3.5 py-2.5 bg-[#090f12] border border-[#6ee7b7]/40 rounded-md text-sm font-mono-tabular text-[#6ee7b7] focus:outline-none focus:border-[#6ee7b7]" />
                <button type="submit" className="px-4 py-2.5 bg-[#10b981] hover:bg-[#34d399] text-[#062118] font-semibold text-sm rounded-md cursor-pointer">Conectar</button>
              </form>
              <div className="pt-4 border-t border-white/10">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs text-[#9fb0aa]">Salas activas</span>
                  <button onClick={fetchRooms} className="inline-flex items-center gap-1 text-xs text-[#9fb0aa] hover:text-white cursor-pointer"><RefreshCw className={`w-3 h-3 ${loadingRooms ? 'animate-spin' : ''}`} />Actualizar</button>
                </div>
                {activeRooms.length === 0 ? <p className="text-xs text-[#7c8e88]">Solo esta sala está abierta.</p> : (
                  <div className="flex flex-col gap-1.5 max-h-36 overflow-y-auto">
                    {activeRooms.map((r) => (
                      <button key={r.code} onClick={() => submitRoomSwitch(r.code)} className={`flex items-center justify-between px-3 py-2 rounded-md border text-xs cursor-pointer ${r.code === roomCode ? 'bg-[#10b981]/15 border-[#10b981]/60 text-[#6ee7b7]' : 'bg-[#0b1114] border-white/10 text-[#d4ded9]'}`}>
                        <span className="font-mono-tabular font-semibold">{r.code}</span>
                        <span className="font-mono-tabular">{r.players} jug.</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
