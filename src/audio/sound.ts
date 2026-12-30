import { Audio } from 'expo-av';
import { AppState, Platform, Vibration } from 'react-native';
import { TrackId, useSettingsStore } from '../store/settingsStore';

const EFFECTS = {
  tap: require('../../assets/sfx/tap.wav'),
  select: require('../../assets/sfx/select.wav'),
  confirm: require('../../assets/sfx/confirm.wav'),
  flip: require('../../assets/sfx/flip.wav'),
  shuffle: require('../../assets/sfx/shuffle.wav'),
  pass: require('../../assets/sfx/pass.wav'),
  turn: require('../../assets/sfx/turn.wav'),
  tick: require('../../assets/sfx/tick.wav'),
  drumroll: require('../../assets/sfx/drumroll.wav'),
  reveal: require('../../assets/sfx/reveal.wav'),
  correct: require('../../assets/sfx/correct.wav'),
  wrong: require('../../assets/sfx/wrong.wav'),
  double: require('../../assets/sfx/double.wav'),
  coin: require('../../assets/sfx/coin.wav'),
  win: require('../../assets/sfx/win.wav'),
};
export type EffectName = keyof typeof EFFECTS;

export const TRACKS: { id: TrackId; name: string; source: number }[] = [
  { id: 'original', name: 'La de siempre', source: require('../../assets/song.mp3') },
  { id: 'vibes', name: 'Happy Vibes', source: require('../../assets/music/vibes.m4a') },
  { id: 'funk', name: 'Funked Up', source: require('../../assets/music/funk.m4a') },
  { id: 'house', name: 'Funky House', source: require('../../assets/music/house.m4a') },
];

// La voz del teléfono no se puede subir: para que destaque, lo demás va más bajo
const MUSIC_VOLUME = 0.18;
const DUCKED_VOLUME = 0.06;
const VOICE_VOLUME = 0.03; // Música de fondo mientras habla el narrador
const EFFECTS_VOLUME = 0.5;

const loaded: Partial<Record<EffectName, Audio.Sound>> = {};

export const playEffect = (name: EffectName) => {
  if (!useSettingsStore.getState().effectsOn) return;
  loaded[name]?.replayAsync().catch(() => {});
};

export const stopEffect = (name: EffectName) => {
  loaded[name]?.stopAsync().catch(() => {});
};

export const vibrate = (pattern: number | number[]) => {
  if (Platform.OS !== 'web') Vibration.vibrate(pattern);
};

let music: { id: TrackId; sound: Audio.Sound } | null = null;
let ducked = false;
let voiceSpeaking = false;
const musicStatus = () => ({ shouldPlay: true, volume: voiceSpeaking ? VOICE_VOLUME : ducked ? DUCKED_VOLUME : MUSIC_VOLUME });
const applyMusic = () => { music?.sound.setStatusAsync(musicStatus()).catch(() => {}); };
let musicQueue: Promise<void> = Promise.resolve();

// Los cambios de música van en fila: así nunca suenan dos canciones a la vez
const syncMusic = () => {
  musicQueue = musicQueue.then(async () => {
    const { musicOn, track } = useSettingsStore.getState();
    if (music && (!musicOn || music.id !== track)) {
      const old = music.sound;
      music = null;
      await old.unloadAsync();
    }
    if (musicOn && !music) {
      const source = (TRACKS.find(t => t.id === track) ?? TRACKS[0]).source;
      const { sound } = await Audio.Sound.createAsync(source, { ...musicStatus(), isLooping: true });
      music = { id: track, sound };
      applyMusic(); // Mientras cargaba pudo empezar a hablar la voz
    }
  }).catch(() => {});
};

/** Baja la música en los momentos de suspenso. */
export const duckMusic = (on: boolean) => {
  ducked = on;
  applyMusic();
};

/** Deja la música muy de fondo mientras habla el narrador. */
export const duckForVoice = (on: boolean) => {
  if (voiceSpeaking === on) return;
  voiceSpeaking = on;
  applyMusic();
};

export const initAudio = async () => {
  await Audio.setAudioModeAsync({ playsInSilentModeIOS: true, staysActiveInBackground: false }).catch(() => {});
  syncMusic();
  useSettingsStore.subscribe((state, previous) => {
    if (state.musicOn !== previous.musicOn || state.track !== previous.track) syncMusic();
  });
  // Si el narrador terminó con la app en segundo plano, el volumen se corrige al volver
  AppState.addEventListener('change', state => { if (state === 'active') applyMusic(); });
  for (const name of Object.keys(EFFECTS) as EffectName[]) {
    try {
      loaded[name] = (await Audio.Sound.createAsync(EFFECTS[name], { volume: EFFECTS_VOLUME })).sound;
    } catch {
      // Un efecto que no carga no debe detener el juego
    }
  }
};
