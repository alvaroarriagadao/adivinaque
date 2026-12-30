import { Asset } from 'expo-asset';
import { Audio } from 'expo-av';
import * as FileSystem from 'expo-file-system';
import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';
import type { Part } from '../game/narration';
import { useGameStore } from '../store/gameStore';
import { useSettingsStore } from '../store/settingsStore';
import { duckForVoice } from './sound';
import { FRAME_BYTES, SPELLING, VOICE_INDEX } from './voiceIndex';

// El narrador usa trozos grabados con una voz de IA (tools/voz): frases, preguntas y nombres comunes.
// Si falta alguno, como un nombre poco común, habla la voz del teléfono.
type Speech = typeof import('expo-speech');
// Las instalaciones antiguas no traen este módulo: ahí un nombre sin grabar simplemente se omite
const speech: Speech | null = requireOptionalNativeModule('ExpoSpeech') ? require('expo-speech') : null;

const key = (text: string) => text.toLowerCase().normalize('NFD').replace(/n\u0303/g, 'ñ').replace(/[\u0300-\u036f]/g, '')
  .replace(/[^a-z0-9ñ ]/g, ' ').trim().replace(/\s+/g, ' ');

// Letras distintas que suenan igual: así "Cristian" sirve para "Christian" y "Nicol" para "Nicole"
const SOUNDS: [RegExp, string][] = [
  [/chr/g, 'kr'], [/ch|sh/g, '1'], [/ph/g, 'f'], [/th/g, 't'], [/ts/g, 's'], [/ll/g, 'y'], [/qu/g, 'k'], [/c(?=[ei])/g, 's'], [/ck|c|q/g, 'k'],
  [/z/g, 's'], [/v/g, 'b'], [/w/g, 'u'], [/h/g, ''], [/y/g, 'i'], [/(.)\1/g, '$1'],
];
const sound = (text: string) => SOUNDS.reduce((s, [from, to]) => s.replace(from, to), key(text));
let bySound: Map<string, string> | undefined;

const recorded = (text: string): string | undefined => {
  const exact = key(text);
  if (VOICE_INDEX[exact]) return exact;
  bySound ??= new Map(Object.keys(VOICE_INDEX).map(k => [sound(k), k]));
  return bySound.get(sound(text));
};

/** Trozos para decir un nombre: el de pila, y también el apellido si hay dos iguales en la mesa. */
const nameKeys = (name: string): string[] | null => {
  const given = (full: string) => {
    const words = key(full).split(' ');
    const double = words.length > 1 ? recorded(words.slice(0, 2).join(' ')) : undefined;
    const clip = double ?? recorded(words[0]);
    return { clip, rest: words.slice(double ? 2 : 1) };
  };
  const { clip, rest } = given(name);
  if (!clip) return null;
  const shared = useGameStore.getState().players.filter(p => given(p.name).clip === clip).length > 1;
  if (!shared) return [clip];
  const surname = rest[0] && recorded(rest[0]);
  return surname ? [clip, surname] : rest.length ? null : [clip];
};

const partKeys = (part: Part) => {
  if (typeof part !== 'string') return nameKeys(part.name);
  const clip = recorded(part);
  return clip ? [clip] : null;
};

/** La voz del teléfono lee los nombres como están escritos: "Alvaro" necesita su tilde para sonar bien. */
const spelled = (part: Part) => (typeof part === 'string'
  ? part.replace('…', '')
  : part.name.split(/\s+/).map(word => SPELLING[key(word)] ?? word).join(' '));

let pack: Promise<string> | undefined;
const packUri = () => (pack ??= Asset.fromModule(require('../../assets/voz/narrador.dat')).downloadAsync().then(asset => {
  if (!asset.localUri) throw new Error('Sin archivo de voz');
  return asset.localUri;
}).catch(error => { pack = undefined; throw error; }));

// Voces de hombre conocidas: las latinas de Google, las de Samsung, las de España y las de iPhone
const MALE = [/es-us-x-es[df]/i, /es[-_](us|mx).*smtm/i, /es-es-x-ee[df]/i, /es[-_]es.*smtm/i, /es-(mx|us).*(juan|carlos|eddy)/i];
const LATIN = /es[-_](us|mx|cl|ar|co|419)/i;

interface Voice { id?: string; pitch: number }
// Si el teléfono no tiene voz de hombre, se usa la que haya en un tono más grave
const PHONE_VOICE: Voice = { pitch: 0.75 };
let voices: Voice[] = [PHONE_VOICE]; // De la preferida a la de reserva

/** Busca las mejores voces guardadas en el teléfono, que funcionen sin internet. */
export const initVoice = async () => {
  packUri().catch(() => {});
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
let playing: Audio.Sound | undefined;

const finish = () => {
  clearTimeout(safety);
  duckForVoice(false);
};

/** Une los trozos en un solo archivo. Cada cuadro mide un múltiplo de 3 bytes: el base64 se puede pegar tal cual. */
const buildFile = async (keys: string[], id: number) => {
  const source = await packUri();
  const chunks = await Promise.all(keys.map(k => FileSystem.readAsStringAsync(source, {
    encoding: 'base64', position: VOICE_INDEX[k][0] * FRAME_BYTES, length: VOICE_INDEX[k][1] * FRAME_BYTES,
  })));
  const file = `${FileSystem.cacheDirectory}narrador-${id % 4}.mp3`;
  await FileSystem.writeAsStringAsync(file, chunks.join(''), { encoding: 'base64' });
  return file;
};

const playRecorded = async (keys: string[], id: number) => {
  const file = await buildFile(keys, id);
  if (id !== current) return;
  duckForVoice(true);
  const frames = keys.reduce((total, k) => total + VOICE_INDEX[k][1], 0);
  safety = setTimeout(() => { if (id === current) stopSpeaking(); }, 5000 + frames * 24); // Cada cuadro dura 24 ms
  const { sound: clip } = await Audio.Sound.createAsync({ uri: file }, { shouldPlay: true, volume: 1 }, status => {
    if (status.isLoaded && status.didJustFinish && id === current) stopSpeaking();
  });
  if (id === current) playing = clip;
  else clip.unloadAsync().catch(() => {});
};

const sayWithPhone = (text: string, id: number) => {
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
        sayWithPhone(text, id);
      } else end();
    },
  });
};

export const stopSpeaking = () => {
  current++;
  finish();
  playing?.unloadAsync().catch(() => {});
  playing = undefined;
  speech?.stop().catch(() => {});
};

export const speak = (parts: Part[]) => {
  if (!useSettingsStore.getState().voiceOn) return;
  stopSpeaking();
  const id = current;
  const keys = parts.map(partKeys);
  const withPhone = () => { if (speech && id === current) sayWithPhone(parts.map(spelled).join(' '), id); };
  if (keys.includes(null) && speech) {
    withPhone();
    return;
  }
  // Sin voz del teléfono se dicen solo las partes que tienen sentido sin el nombre
  const complete = keys.includes(null) ? parts.map((part, i) => (typeof part === 'string' && !part.endsWith('…') ? keys[i] : null)) : keys;
  const clips = complete.flatMap(k => k ?? []);
  if (clips.length) playRecorded(clips, id).catch(withPhone);
};
