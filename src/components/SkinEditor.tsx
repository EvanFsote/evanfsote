import { Shuffle, ArrowLeft, Check } from 'lucide-react';
import {
  FACE_SWATCHES,
  FUR_SWATCHES,
} from '../shared/protocol';
import type {
  EyeStyle,
  FurPattern,
  Headgear,
  MonkeySkin,
  OutfitStyle,
} from '../shared/protocol';
import { SkinPreview } from './SkinPreview';

interface SkinEditorProps {
  skin: MonkeySkin;
  name: string;
  onNameChange: (name: string) => void;
  onChange: (skin: MonkeySkin) => void;
  onDone: () => void;
  doneLabel?: string;
}

const PATTERN_OPTIONS: { id: FurPattern; label: string }[] = [
  { id: 'solid', label: 'Liso' },
  { id: 'stripes', label: 'Rayas' },
  { id: 'spots', label: 'Manchas' },
  { id: 'bandages', label: 'Vendajes' },
  { id: 'toxic', label: 'Vetas tóxicas' },
];

const HEADGEAR_OPTIONS: { id: Headgear; label: string }[] = [
  { id: 'none', label: 'Ninguno' },
  { id: 'gilla_cap', label: 'Gorra Gilla' },
  { id: 'santa_hat', label: 'Gorro Santa' },
  { id: 'reindeer_antlers', label: 'Cuernos Reno' },
  { id: 'xmas_star', label: 'Estrella Nav.' },
  { id: 'goggles', label: 'Gafas' },
  { id: 'helmet', label: 'Casco lab' },
  { id: 'cap', label: 'Gorra roja' },
  { id: 'bandana', label: 'Bandana' },
  { id: 'mask', label: 'Mascarilla' },
  { id: 'headphones', label: 'Audífonos' },
  { id: 'antenna', label: 'Antena' },
  { id: 'crown', label: 'Corona' },
];

const EYE_OPTIONS: { id: EyeStyle; label: string }[] = [
  { id: 'normal', label: 'Normal' },
  { id: 'scared', label: 'Asustado' },
  { id: 'angry', label: 'Enojado' },
  { id: 'crazy', label: 'Loco' },
  { id: 'visor', label: 'Visor' },
  { id: 'patch', label: 'Parche' },
];

const OUTFIT_OPTIONS: { id: OutfitStyle; label: string }[] = [
  { id: 'none', label: 'Ninguno' },
  { id: 'xmas_scarf', label: 'Bufanda Nav.' },
  { id: 'collar', label: 'Collar' },
  { id: 'labcoat', label: 'Bata lab' },
  { id: 'vest', label: 'Chaleco' },
  { id: 'tie', label: 'Corbata' },
  { id: 'scarf', label: 'Bufanda' },
];

export function SkinEditor({
  skin,
  name,
  onNameChange,
  onChange,
  onDone,
  doneLabel = 'Guardar y volver',
}: SkinEditorProps) {
  const randomize = () => {
    const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
    onChange({
      furColor: pick(FUR_SWATCHES).color,
      faceColor: pick(FACE_SWATCHES).color,
      pattern: pick(PATTERN_OPTIONS).id,
      headgear: pick(HEADGEAR_OPTIONS).id,
      eyes: pick(EYE_OPTIONS).id,
      outfit: pick(OUTFIT_OPTIONS).id,
    });
  };

  return (
    <div className="min-h-screen w-full bg-[#0e1214] text-[#e6ecea] flex flex-col">
      {/* Header */}
      <header className="flex items-center justify-between gap-6 px-6 md:px-10 py-4 border-b border-white/10">
        <button
          onClick={onDone}
          className="inline-flex items-center gap-2 text-sm font-medium text-[#b5c2be] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Volver
        </button>

        <h1 className="font-display text-2xl font-bold tracking-wide text-white whitespace-nowrap shrink-0">
          Personalizar skin
        </h1>

        <button
          onClick={randomize}
          className="inline-flex items-center gap-2 px-3 py-1.5 text-sm font-medium text-[#d8e0dd] border border-white/15 rounded-md hover:border-[#c8a438]/60 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Shuffle className="w-4 h-4" />
          Aleatorio
        </button>
      </header>

      {/* Main Split */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-6 md:px-10 py-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start overflow-y-auto">
        {/* Live Preview Column */}
        <section className="lg:col-span-5 flex flex-col items-center bg-[#141a1d] border border-white/10 rounded-lg p-6 lg:sticky lg:top-8">
          <SkinPreview skin={skin} width={280} height={280} label={name || 'Sujeto'} />

          <div className="w-full mt-6 pt-5 border-t border-white/10">
            <label htmlFor="monkey-name" className="block text-xs font-medium text-[#9fb0aa] mb-2">
              Nombre visible en multijugador
            </label>
            <input
              id="monkey-name"
              type="text"
              maxLength={18}
              value={name}
              onChange={(e) => onNameChange(e.target.value)}
              placeholder="Sujeto 042"
              className="w-full px-3.5 py-2.5 bg-[#0e1214] border border-white/15 rounded-md text-sm text-white placeholder:text-[#667570] focus:outline-none focus:border-[#c8a438] transition-colors"
            />
          </div>

          <button
            onClick={onDone}
            className="w-full mt-5 inline-flex items-center justify-center gap-2 px-5 py-3 bg-[#c8a438] hover:bg-[#d8b444] text-[#0e1214] font-semibold text-sm rounded-md transition-colors cursor-pointer"
          >
            <Check className="w-4 h-4" />
            {doneLabel}
          </button>
        </section>

        {/* Controls Column */}
        <section className="lg:col-span-7 flex flex-col gap-7 pb-10">
          {/* Fur Color */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold text-white">Color de pelaje</h2>
              <label className="inline-flex items-center gap-2 text-xs text-[#9fb0aa] cursor-pointer">
                <span>Libre</span>
                <input
                  type="color"
                  value={skin.furColor}
                  onChange={(e) => onChange({ ...skin, furColor: e.target.value })}
                  className="w-6 h-6 bg-transparent border border-white/20 rounded cursor-pointer"
                />
              </label>
            </div>
            <div className="grid grid-cols-5 sm:grid-cols-10 gap-2.5">
              {FUR_SWATCHES.map((sw) => {
                const active = skin.furColor.toLowerCase() === sw.color.toLowerCase();
                return (
                  <button
                    key={sw.color}
                    title={sw.name}
                    onClick={() => onChange({ ...skin, furColor: sw.color })}
                    className={`aspect-square rounded-md border transition-transform cursor-pointer ${
                      active ? 'border-[#c8a438] scale-110 ring-2 ring-[#c8a438]/40' : 'border-white/15 hover:scale-105'
                    }`}
                    style={{ backgroundColor: sw.color }}
                    aria-label={sw.name}
                  />
                );
              })}
            </div>
          </div>

          {/* Face Tone */}
          <div className="pt-5 border-t border-white/10">
            <h2 className="text-sm font-semibold text-white mb-3">Tono de cara y manos</h2>
            <div className="grid grid-cols-6 gap-2.5 max-w-md">
              {FACE_SWATCHES.map((sw) => {
                const active = skin.faceColor.toLowerCase() === sw.color.toLowerCase();
                return (
                  <button
                    key={sw.color}
                    title={sw.name}
                    onClick={() => onChange({ ...skin, faceColor: sw.color })}
                    className={`h-10 rounded-md border transition-transform cursor-pointer ${
                      active ? 'border-[#c8a438] ring-2 ring-[#c8a438]/40 scale-105' : 'border-white/15 hover:scale-105'
                    }`}
                    style={{ backgroundColor: sw.color }}
                    aria-label={sw.name}
                  />
                );
              })}
            </div>
          </div>

          {/* Fur Pattern */}
          <div className="pt-5 border-t border-white/10">
            <h2 className="text-sm font-semibold text-white mb-3">Patrón</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
              {PATTERN_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  onClick={() => onChange({ ...skin, pattern: opt.id })}
                  className={`px-3 py-2 text-sm rounded-md border transition-colors whitespace-nowrap cursor-pointer ${
                    skin.pattern === opt.id
                      ? 'bg-[#c8a438]/15 border-[#c8a438] text-[#f5d27a] font-semibold'
                      : 'bg-[#141a1d] border-white/10 text-[#b9c6c2] hover:border-white/30 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Headgear */}
          <div className="pt-5 border-t border-white/10">
            <h2 className="text-sm font-semibold text-white mb-3">Accesorio de cabeza</h2>
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
              {HEADGEAR_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  onClick={() => onChange({ ...skin, headgear: opt.id })}
                  className={`px-3 py-2 text-sm rounded-md border transition-colors whitespace-nowrap cursor-pointer ${
                    skin.headgear === opt.id
                      ? 'bg-[#c8a438]/15 border-[#c8a438] text-[#f5d27a] font-semibold'
                      : 'bg-[#141a1d] border-white/10 text-[#b9c6c2] hover:border-white/30 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Eyes */}
          <div className="pt-5 border-t border-white/10">
            <h2 className="text-sm font-semibold text-white mb-3">Expresión / ojos</h2>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              {EYE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  onClick={() => onChange({ ...skin, eyes: opt.id })}
                  className={`px-3 py-2 text-sm rounded-md border transition-colors whitespace-nowrap cursor-pointer ${
                    skin.eyes === opt.id
                      ? 'bg-[#c8a438]/15 border-[#c8a438] text-[#f5d27a] font-semibold'
                      : 'bg-[#141a1d] border-white/10 text-[#b9c6c2] hover:border-white/30 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Outfit */}
          <div className="pt-5 border-t border-white/10">
            <h2 className="text-sm font-semibold text-white mb-3">Vestimenta</h2>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              {OUTFIT_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  onClick={() => onChange({ ...skin, outfit: opt.id })}
                  className={`px-3 py-2 text-sm rounded-md border transition-colors whitespace-nowrap cursor-pointer ${
                    skin.outfit === opt.id
                      ? 'bg-[#c8a438]/15 border-[#c8a438] text-[#f5d27a] font-semibold'
                      : 'bg-[#141a1d] border-white/10 text-[#b9c6c2] hover:border-white/30 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
