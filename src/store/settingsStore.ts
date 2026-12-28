import { create } from 'zustand';
import { readJson, writeJson } from '../services/storage';

const FILE = 'ajustes.json';

export type TrackId = 'original' | 'vibes' | 'funk' | 'house';

interface SavedSettings {
  musicOn: boolean;
  effectsOn: boolean;
  track: TrackId;
  decks: string[];
  lastPlayers: { name: string; color: string }[];
  offline: boolean; // Pidió guardar las imágenes en el teléfono
}

interface SettingsState extends SavedSettings {
  loaded: boolean;
  load: () => Promise<void>;
  update: (changes: Partial<SavedSettings>) => void;
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
  musicOn: true,
  effectsOn: true,
  track: 'original',
  decks: [],
  lastPlayers: [],
  offline: false,
  loaded: false,

  load: async () => {
    const saved = await readJson<Partial<SavedSettings>>(FILE);
    set({ ...saved, loaded: true });
  },

  update: (changes) => {
    set(changes);
    const { musicOn, effectsOn, track, decks, lastPlayers, offline } = get();
    writeJson(FILE, { musicOn, effectsOn, track, decks, lastPlayers, offline });
  },
}));
