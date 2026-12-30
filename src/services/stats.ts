import type { Concept, Guess, Option } from '../game/logic';
import { firebaseConfig, DATABASE } from './firebaseService';
import { readJson, writeJson } from './storage';

// Registro de gustos: qué eligió cada persona entre cuatro opciones y qué creyó el resto.
// No lleva nombres: cada jugador va con un código al azar que cambia al volver a armar la mesa.
const FILE = 'elecciones-pendientes.json';
const ROOT = `projects/${firebaseConfig.projectId}/databases/${DATABASE}/documents`;
const HOST = 'https://firestore.googleapis.com';
const TIMEOUT_MS = 12000;
const BATCH = 50;
const MAX_PENDING = 2000;

interface Choice {
  id: string;
  fecha: string;
  partida: string;
  jugador: string;
  concepto: string;
  categoria: string;
  opciones: string[];
  eligio: string;
  nombre: string;
  respuestas: Record<string, string>;
}

let pending: Choice[] = [];
let sending = false;

/** Nombre del archivo de la imagen: identifica la opción dentro de su concepto. */
const optionKey = (uri: string) => decodeURIComponent(uri.split('?')[0]).split('/').pop() ?? uri;

const text = (value: string) => ({ stringValue: value });

const toWrite = ({ id, fecha, opciones, respuestas, ...texts }: Choice) => ({
  update: {
    name: `${ROOT}/elecciones/${id}`,
    fields: {
      ...Object.fromEntries(Object.entries(texts).map(([key, value]) => [key, text(value)])),
      fecha: { timestampValue: fecha },
      opciones: { arrayValue: { values: opciones.map(text) } },
      respuestas: { mapValue: { fields: Object.fromEntries(Object.entries(respuestas).map(([key, value]) => [key, text(value)])) } },
    },
  },
});

/** Envía lo pendiente. Si falla queda guardado para la próxima vez; repetir un envío no duplica nada. */
export const sendStats = async () => {
  if (sending || __DEV__) return;
  sending = true;
  try {
    while (pending.length) {
      const batch = pending.slice(0, BATCH);
      const abort = new AbortController();
      const timer = setTimeout(() => abort.abort(), TIMEOUT_MS);
      const response = await fetch(`${HOST}/v1/${ROOT}:commit?key=${firebaseConfig.apiKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ writes: batch.map(toWrite) }),
        signal: abort.signal,
      }).finally(() => clearTimeout(timer));
      if (!response.ok) return;
      const sent = new Set(batch.map(c => c.id));
      pending = pending.filter(c => !sent.has(c.id));
      await writeJson(FILE, pending);
    }
  } catch {
    // Sin internet: se intenta más tarde
  } finally {
    sending = false;
  }
};

export const loadStats = async () => {
  const saved = await readJson<Choice[]>(FILE);
  if (Array.isArray(saved)) pending = [...saved, ...pending];
  sendStats();
};

export const recordChoice = (turn: { gameId: string; chooserId: string; concept: Concept; options: Option[]; choice: Option; guesses: Guess[] }) => {
  const { gameId, chooserId, concept, options, choice, guesses } = turn;
  pending = [...pending, {
    id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`,
    fecha: new Date().toISOString(),
    partida: gameId,
    jugador: chooserId,
    concepto: concept.id,
    categoria: concept.categoria ?? '',
    opciones: options.map(o => optionKey(o.uri)),
    eligio: optionKey(choice.uri),
    nombre: choice.nombre ?? '',
    respuestas: Object.fromEntries(guesses.map(g => [g.playerId, optionKey(g.uri)])),
  }].slice(-MAX_PENDING);
  writeJson(FILE, pending);
  sendStats();
};
