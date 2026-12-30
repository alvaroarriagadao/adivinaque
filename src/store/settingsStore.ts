import { create } from 'zustand';
import { readJson, writeJson } from '../services/storage';

const FILE = 'ajustes.json';

export type TrackId = 'original' | 'vibes' | 'funk' | 'house';

interface SavedSettings {
  musicOn: boolean;
  effectsOn: boolean;
  voiceOn: boolean; // Lee en voz alta el nombre y la pregunta
  track: TrackId;
  decks: string[];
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
  voiceOn: true,
  track: 'original',
  decks: [],
  offline: false,
  loaded: false,

  load: async () => {
    const saved = await readJson<Partial<SavedSettings> & { lastPlayers?: unknown }>(FILE);
    // Las versiones anteriores guardaban los nombres de los jugadores: se borran del teléfono
    const { lastPlayers, ...settings } = saved ?? {};
    set({ ...settings, loaded: true });
    if (lastPlayers) get().update({});
  },

  update: (changes) => {
    set(changes);
    const { musicOn, effectsOn, voiceOn, track, decks, offline } = get();
    writeJson(FILE, { musicOn, effectsOn, voiceOn, track, decks, offline });
  },
}));
