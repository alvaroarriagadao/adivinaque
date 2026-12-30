import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';
import { useSettingsStore } from '../store/settingsStore';
import { duckForVoice } from './sound';

type Speech = typeof import('expo-speech');

// Las instalaciones anteriores a la voz no traen este módulo: ahí el juego sigue igual, sin voz
const speech: Speech | null = requireOptionalNativeModule('ExpoSpeech') ? require('expo-speech') : null;
export const hasVoice = speech !== null;

// Voces de hombre conocidas: las latinas de Google, las de Samsung, las de España y las de iPhone
const MALE = [/es-us-x-es[df]/i, /es[-_](us|mx).*smtm/i, /es-es-x-ee[df]/i, /es[-_]es.*smtm/i, /es-(mx|us).*(juan|carlos|eddy)/i];
const LATIN = /es[-_](us|mx|cl|ar|co|419)/i;

interface Voice { id?: string; pitch: number }
// Si el teléfono no tiene voz de hombre, se usa la que haya en un tono más grave
const PHONE_VOICE: Voice = { pitch: 0.75 };
let voices: Voice[] = [PHONE_VOICE]; // De la preferida a la de reserva

/** Busca las mejores voces guardadas en el teléfono, que funcionen sin internet. */
export const initVoice = async () => {
  try {
    const ids = ((await speech?.getAvailableVoicesAsync()) ?? []).map(v => v.identifier).filter(id => !/network/i.test(id));
    const male = MALE.flatMap(pattern => ids.filter(id => pattern.test(id)));
    const latin = ids.find(id => LATIN.test(id) && !male.includes(id));
    voices = [...male.map(id => ({ id, pitch: 1.05 })), ...(latin ? [{ id: latin, pitch: 0.75 }] : []), PHONE_VOICE];
  } catch {
    // Sin lista de voces se usa la voz en español del teléfono
  }
};

let current = 0; // Solo el último aviso puede subir la música otra vez
let safety: ReturnType<typeof setTimeout> | undefined;

const finish = () => {
  clearTimeout(safety);
  duckForVoice(false);
};

const say = (text: string) => {
  const id = ++current;
  const voice = voices[0];
  const end = () => { if (id === current) finish(); };
  duckForVoice(true);
  clearTimeout(safety);
  safety = setTimeout(end, 5000 + text.length * 120); // Por si el teléfono nunca avisa que terminó
  speech?.speak(text, {
    language: Platform.OS === 'ios' ? 'es-MX' : 'es',
    voice: voice.id,
    pitch: voice.pitch,
    rate: 1.08,
    onDone: end,
    onStopped: end,
    // Si esa voz no está descargada, se pasa a la siguiente
    onError: () => {
      if (id !== current) return;
      if (voices.length > 1) {
        voices = voices.slice(1);
        say(text);
      } else end();
    },
  });
};

export const stopSpeaking = () => {
  current++;
  finish();
  speech?.stop().catch(() => {});
};

export const speak = (text: string) => {
  if (!speech || !useSettingsStore.getState().voiceOn) return;
  current++;
  speech.stop().catch(() => {});
  say(text);
};
