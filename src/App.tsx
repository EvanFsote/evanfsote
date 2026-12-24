import { useEffect, useState } from 'react';
import { Play, Users, RefreshCw } from 'lucide-react';
import { DEFAULT_SKIN } from './shared/protocol';
import type { CatalogItem, MonkeySkin, MonsterCatalogItem, MonsterVariant } from './shared/protocol';
import { SkinPreview } from './components/SkinPreview';
import { SkinEditor } from './components/SkinEditor';
import { GameCanvas } from './components/GameCanvas';

type Screen = 'TITLE_MENU' | 'SKIN_EDITOR' | 'PLAYING';

interface ActiveRoom {
  code: string;
  players: number;
  roundNumber: number;
}

const STORAGE_SKIN_KEY = 'gilla2d_skin_v2';
const STORAGE_NAME_KEY = 'gilla2d_name_v1';
const STORAGE_POINTS_KEY = 'gilla2d_points_v1';
const STORAGE_OWNED_KEY = 'gilla2d_owned_v1';
const STORAGE_MONSTERS_KEY = 'gilla2d_monsters_v1';
const STORAGE_SEL_MONSTER_KEY = 'gilla2d_sel_monster_v1';
const HERO_BACKDROP = '/src/assets/images/gilla_lab_backdrop_1798087976577.jpg';

function loadSavedSkin(): MonkeySkin {
  try {
    const raw = localStorage.getItem(STORAGE_SKIN_KEY);
    return raw ? { ...DEFAULT_SKIN, ...JSON.parse(raw) } : DEFAULT_SKIN;
  } catch { return DEFAULT_SKIN; }
}

function loadSavedName(): string {
  try { return localStorage.getItem(STORAGE_NAME_KEY) || ''; } catch { return ''; }
}

function loadSavedPoints(): number {
  try { return Math.max(0, Number(localStorage.getItem(STORAGE_POINTS_KEY) || '0') || 0); } catch { return 0; }
}

function loadSavedOwned(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_OWNED_KEY);
    return raw ? (JSON.parse(raw) as string[]) : ['hg-gilla_cap'];
  } catch { return ['hg-gilla_cap']; }
}

function loadSavedMonsters(): MonsterVariant[] {
  try {
    const raw = localStorage.getItem(STORAGE_MONSTERS_KEY);
    const parsed = raw ? (JSON.parse(raw) as MonsterVariant[]) : (['normal'] as MonsterVariant[]);
    return parsed.includes('normal') ? parsed : (['normal', ...parsed] as MonsterVariant[]);
  } catch { return ['normal']; }
}

function loadSelectedMonster(): MonsterVariant {
  try {
    const raw = localStorage.getItem(STORAGE_SEL_MONSTER_KEY) as MonsterVariant | null;
    return raw || 'normal';
  } catch { return 'normal'; }
}

function initialRoomFromUrl(): string {
  const fromUrl = new URLSearchParams(window.location.search).get('sala');
  return fromUrl ? fromUrl.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 12) || 'LAB-01' : 'LAB-01';
}

export default function App() {
  const [screen, setScreen] = useState<Screen>('TITLE_MENU');
  const [skin, setSkin] = useState<MonkeySkin>(loadSavedSkin);
  const [name, setName] = useState<string>(loadSavedName);
  const [points, setPoints] = useState<number>(loadSavedPoints);
  const [ownedItems, setOwnedItems] = useState<string[]>(loadSavedOwned);
  const [ownedMonsters, setOwnedMonsters] = useState<MonsterVariant[]>(loadSavedMonsters);
  const [selectedMonster, setSelectedMonster] = useState<MonsterVariant>(loadSelectedMonster);
  const [roomCode, setRoomCode] = useState<string>(initialRoomFromUrl);
  const [activeRooms, setActiveRooms] = useState<ActiveRoom[]>([]);
  const [loadingRooms, setLoadingRooms] = useState(false);

  const persistSkin = (next: MonkeySkin) => {
    setSkin(next);
    try { localStorage.setItem(STORAGE_SKIN_KEY, JSON.stringify(next)); } catch { /* ignore */ }
  };

  const persistName = (next: string) => {
    setName(next);
    try { localStorage.setItem(STORAGE_NAME_KEY, next); } catch { /* ignore */ }
  };

  const persistPoints = (next: number) => {
    const clamped = Math.max(0, Math.floor(next));
    setPoints(clamped);
    try { localStorage.setItem(STORAGE_POINTS_KEY, String(clamped)); } catch { /* ignore */ }
  };

  const handleBuyItem = (item: CatalogItem): boolean => {
    if (ownedItems.includes(item.id) || item.price === 0) return true;
    if (points < item.price) return false;
    persistPoints(points - item.price);
    const nextOwned = [...ownedItems, item.id];
    setOwnedItems(nextOwned);
    try { localStorage.setItem(STORAGE_OWNED_KEY, JSON.stringify(nextOwned)); } catch { /* ignore */ }
    return true;
  };

  const handleSelectMonster = (variant: MonsterVariant) => {
    setSelectedMonster(variant);
    try { localStorage.setItem(STORAGE_SEL_MONSTER_KEY, variant); } catch { /* ignore */ }
  };

  const handleBuyMonster = (item: MonsterCatalogItem): boolean => {
    if (ownedMonsters.includes(item.id) || item.price === 0) return true;
    if (points < item.price) return false;
    persistPoints(points - item.price);
    const nextOwned = [...ownedMonsters, item.id];
    setOwnedMonsters(nextOwned);
    try { localStorage.setItem(STORAGE_MONSTERS_KEY, JSON.stringify(nextOwned)); } catch { /* ignore */ }
    return true;
  };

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

  useEffect(() => {
    if (screen === 'TITLE_MENU') {
      fetchRooms();
      const iv = window.setInterval(fetchRooms, 6000);
      return () => window.clearInterval(iv);
    }
  }, [screen]);

  const enterGame = (codeOverride?: string) => {
    const clean = (codeOverride ?? roomCode).toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 12) || 'LAB-01';
    setRoomCode(clean);
    const url = new URL(window.location.href);
    url.searchParams.set('sala', clean);
    window.history.replaceState({}, '', url.toString());
    setScreen('PLAYING');
  };

  if (screen === 'SKIN_EDITOR') {
    return (
      <SkinEditor
        skin={skin}
        name={name}
        onNameChange={persistName}
        onChange={persistSkin}
        onDone={() => setScreen('PLAYING')}
        doneLabel="Aplicar y volver al juego"
      />
    );
  }

  if (screen === 'PLAYING') {
    return (
      <GameCanvas
        roomCode={roomCode}
        playerName={name.trim() || 'Sujeto'}
        skin={skin}
        points={points}
        ownedItems={ownedItems}
        ownedMonsters={ownedMonsters}
        selectedMonster={selectedMonster}
        onSkinChange={persistSkin}
        onPointsChange={persistPoints}
        onBuyItem={handleBuyItem}
        onBuyMonster={handleBuyMonster}
        onSelectMonster={handleSelectMonster}
        onExit={() => setScreen('TITLE_MENU')}
        onOpenSkin={() => setScreen('SKIN_EDITOR')}
        onSwitchRoom={(newCode) => enterGame(newCode)}
      />
    );
  }

  return (
    <div className="relative min-h-screen w-full overflow-y-auto bg-[#0e1214] text-[#e6ecea] flex flex-col">
      <div className="fixed inset-0 z-0 pointer-events-none">
        <img
          src={HERO_BACKDROP}
          alt="Laboratorio abandonado con luces fluorescentes"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover opacity-50"
          onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }}
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0e1214]/95 via-[#0e1214]/78 to-[#0e1214]/88" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0e1214] via-transparent to-[#0e1214]/70" />
      </div>

      <div className="relative z-10 flex-1 w-full max-w-6xl mx-auto px-6 md:px-10 py-10 md:py-14 flex flex-col justify-center">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <section className="lg:col-span-7 flex flex-col">
            <h1 className="font-display text-6xl sm:text-7xl md:text-8xl font-extrabold tracking-tight text-white leading-[0.95]">
              Gilla2D
            </h1>
            <p className="mt-4 text-base md:text-lg text-[#c5d1cd] max-w-xl leading-relaxed">
              Lobby enorme con cuartos de catálogo de accesorios navideños y monstruos, portales a Backrooms, Poolrooms, Sé el Monstruo y túnel de agua hacia la caverna oscura.
            </p>

            <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-3.5 max-w-lg">
              <div>
                <label htmlFor="player-name" className="block text-xs font-medium text-[#9fb0aa] mb-1.5">Tu nombre</label>
                <input id="player-name" type="text" maxLength={18} value={name} onChange={(e) => persistName(e.target.value)} placeholder="Sujeto 042" className="w-full px-3.5 py-2.5 bg-[#12181b]/90 border border-white/15 rounded-md text-sm text-white placeholder:text-[#667570] focus:outline-none focus:border-[#c8a438]" />
              </div>
              <div>
                <label htmlFor="room-code" className="block text-xs font-medium text-[#9fb0aa] mb-1.5">Código de sala</label>
                <input id="room-code" type="text" maxLength={12} value={roomCode} onChange={(e) => setRoomCode(e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, ''))} placeholder="LAB-01" className="w-full px-3.5 py-2.5 bg-[#12181b]/90 border border-white/15 rounded-md text-sm font-mono-tabular text-[#f5d27a] placeholder:text-[#667570] focus:outline-none focus:border-[#c8a438]" />
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button onClick={() => enterGame()} className="inline-flex items-center justify-center gap-2.5 px-8 py-3 bg-[#c8a438] hover:bg-[#d9b545] text-[#0e1214] font-semibold text-sm rounded-md cursor-pointer">
                <Play className="w-4 h-4 fill-current" />
                Jugar
              </button>
            </div>

            <div className="mt-8 pt-6 border-t border-white/10 max-w-lg">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2 text-xs font-medium text-[#9fb0aa]">
                  <Users className="w-3.5 h-3.5" />
                  <span>Salas activas en vivo</span>
                </div>
                <button onClick={fetchRooms} className="inline-flex items-center gap-1 text-xs text-[#9fb0aa] hover:text-white cursor-pointer">
                  <RefreshCw className={`w-3 h-3 ${loadingRooms ? 'animate-spin' : ''}`} />
                  Actualizar
                </button>
              </div>
              {activeRooms.length === 0 ? (
                <p className="text-xs text-[#7c8e88]">Pulsa Jugar para abrir la sala {roomCode || 'LAB-01'}.</p>
              ) : (
                <div className="flex flex-col gap-2">
                  {activeRooms.map((r) => (
                    <button key={r.code} onClick={() => enterGame(r.code)} className="flex items-center justify-between px-3.5 py-2 bg-[#141b1f]/85 hover:bg-[#1c252b] border border-white/10 rounded-md text-xs cursor-pointer">
                      <span className="font-mono-tabular font-semibold text-[#f5d27a]">{r.code}</span>
                      <span className="text-[#b5c2be] font-mono-tabular">{r.players} jug. · Ronda {r.roundNumber}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </section>

          <section className="lg:col-span-5 flex flex-col items-center justify-center">
            <div className="bg-[#12181b]/75 backdrop-blur-sm border border-white/10 rounded-lg p-6 flex flex-col items-center w-full max-w-sm">
              <SkinPreview skin={skin} width={280} height={280} label={name.trim() || 'Sujeto'} />
              <div className="w-full pt-4 mt-2 border-t border-white/10 flex items-center justify-between text-xs text-[#9fb0aa]">
                <span className="font-mono-tabular text-[#fde68a]">{points} puntos</span>
                <span className="text-[#9fb0aa]">Personaliza en el lobby</span>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
