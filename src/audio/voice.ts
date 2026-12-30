import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';
import { useSettingsStore } from '../store/settingsStore';
import { duckForVoice } from './sound';

type Speech = typeof import('expo-speech');

// Las instalaciones anteriores a la voz no traen este módulo: ahí el juego sigue igual, sin voz
const speech: Speech | null = requireOptionalNativeModule('ExpoSpeech') ? require('expo-speech') : null;
export const hasVoice = speech !== null;

const LATIN = /es[-_](us|mx|cl|ar|co|419)/i;
let latinVoice: string | undefined;

/** Busca una voz latina guardada en el teléfono, que funcione sin internet. */
export const initVoice = async () => {
  if (Platform.OS !== 'android') return;
  try {
    const voices = (await speech?.getAvailableVoicesAsync()) ?? [];
    latinVoice = voices.find(v => LATIN.test(v.identifier) && !/network/i.test(v.identifier))?.identifier;
  } catch {
    // Sin lista de voces se usa la voz en español del teléfono
  }
};

let current = 0; // Solo el último aviso puede devolverle el volumen a la música

const say = (text: string, voice?: string) => {
  const id = ++current;
  const end = () => { if (id === current) duckForVoice(false); };
  duckForVoice(true);
  speech?.speak(text, {
    language: Platform.OS === 'ios' ? 'es-MX' : 'es',
    voice,
    onDone: end,
    onStopped: end,
    // Si esa voz no está descargada, se intenta con la que tenga el teléfono
    onError: () => { if (voice && id === current) { latinVoice = undefined; say(text); } else end(); },
  });
};

export const stopSpeaking = () => {
  current++;
  duckForVoice(false);
  speech?.stop().catch(() => {});
};

export const speak = (text: string) => {
  if (!speech || !useSettingsStore.getState().voiceOn) return;
  stopSpeaking();
  say(text, latinVoice);
};
