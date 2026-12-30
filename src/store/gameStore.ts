import { AppState, Image } from 'react-native';
import { create } from 'zustand';
import {
  Concept, Guess, MAX_PLAYERS, MIN_PLAYERS, Option, Player, RoundResult,
  conceptsInDecks, guesserIndex, newPlayer, pickConcept, pickOptions, resetPlayer, roundsPerPlayer, scoreRound, shuffle,
} from '../game/logic';
import { fetchConcepts } from '../services/firebaseService';
import { loadStats, recordChoice, sendStats } from '../services/stats';
import { readJson, writeJson } from '../services/storage';
import { PLAYER_COLORS } from '../ui/theme';
import { localConcepts, localUri, useOfflineStore } from './offlineStore';
import { useSettingsStore } from './settingsStore';

const CONCEPTS_FILE = 'conceptos.json';
const HISTORY_FILE = 'conceptos-usados.json';
// Tras tanto rato fuera de la app se da por terminada la junta y se olvidan los jugadores
const FORGET_PLAYERS_MS = 6 * 60 * 60 * 1000;

export type Phase = 'lobby' | 'choosing' | 'guessing' | 'reveal' | 'recap' | 'final';

interface Round {
  concept: Concept;
  options: Option[];
}

interface GameState {
  concepts: Concept[];
  online: boolean | null; // Si respondió Firebase la última vez; null mientras no se sabe
  history: string[]; // Conceptos jugados, del más antiguo al más reciente
  seen: Record<string, string[]>; // Imágenes ya vistas de cada concepto, en orden

  gameId: string;
  players: Player[];
  phase: Phase;
  step: number; // Sube con cada cambio de manos; sirve para ignorar toques repetidos
  ready: boolean; // El jugador correcto ya confirmó que tiene el teléfono
  starting: boolean;

  chooserIndex: number;
  turn: number;
  totalTurns: number;

  round: Round | null;
  nextRound: Round | null; // Se prepara antes para que sus imágenes ya estén descargadas
  changeUsed: boolean;
  choice: Option | null;
  guesses: Guess[];
  results: RoundResult[];
  recentCategories: string[];

  load: () => Promise<void>;
  download: () => Promise<boolean>;
  playable: () => Concept[];
  addPlayer: (name: string) => void;
  removePlayer: (id: string) => void;
  movePlayer: (index: number, direction: -1 | 1) => void;
  cycleColor: (id: string) => void;
  startGame: () => Promise<boolean>;
  beginStep: (step: number) => void;
  choose: (step: number, option: Option) => void;
  addGuess: (step: number, guess: Omit<Guess, 'playerId'>) => void;
  nextTurn: (step: number) => void;
  changeImages: () => void;
  changeConcept: () => void;
  leaveGame: (keepPlayers: boolean) => void;
}

/** Quién debe tener el teléfono en este momento. */
export const holderIndex = (s: Pick<GameState, 'phase' | 'chooserIndex' | 'guesses' | 'players'>) =>
  s.phase === 'guessing' ? guesserIndex(s.chooserIndex, s.guesses.length, s.players.length) : s.chooserIndex;

export const useGameStore = create<GameState>((set, get) => {
  const prefetch = (options: Option[]) => options.forEach(o => { if (localUri(o.uri) === o.uri) Image.prefetch(o.uri).catch(() => {}); });

  const prepareRound = (excludeIds: string[]): Round => {
    const { playable, history, recentCategories, seen } = get();
    const concept = pickConcept(playable(), history, recentCategories, excludeIds);
    const options = pickOptions(concept, seen[concept.id] ?? []);
    prefetch(options);
    return { concept, options };
  };

  const markSeen = (seen: Record<string, string[]>, { concept, options }: Round) => {
    const uris = options.map(o => o.uri);
    return { ...seen, [concept.id]: [...(seen[concept.id] ?? []).filter(uri => !uris.includes(uri)), ...uris] };
  };

  /** Pone una ronda en juego, la anota en el historial y deja lista la siguiente. */
  const playRound = (round: Round) => {
    const { history, seen, recentCategories } = get();
    set({
      round,
      history: [...history.filter(id => id !== round.concept.id), round.concept.id],
      seen: markSeen(seen, round),
      recentCategories: [...recentCategories, round.concept.categoria ?? ''].slice(-2),
    });
    writeJson(HISTORY_FILE, { history: get().history, seen: get().seen });
    set({ nextRound: prepareRound([round.concept.id]) });
  };

  let refreshing: Promise<void> | null = null;
  const refreshConcepts = () => {
    refreshing ??= (async () => {
      try {
        const concepts = await fetchConcepts();
        if (concepts.length === 0) throw new Error('Firebase no devolvió conceptos');
        set({ concepts, online: true });
        useOfflineStore.getState().measure(concepts);
        writeJson(CONCEPTS_FILE, concepts);
      } catch (error) {
        set({ online: false });
        throw error;
      } finally {
        refreshing = null;
      }
    })();
    return refreshing;
  };

  /** Actualiza los conceptos y, si se pidió jugar sin internet, baja las imágenes nuevas. */
  const update = async () => {
    await refreshConcepts().catch(() => {}); // Sin conexión se juega con lo guardado
    if (useSettingsStore.getState().offline) useOfflineStore.getState().sync(get().concepts, !!get().online);
  };

  const localInDecks = () => conceptsInDecks(localConcepts(get().concepts), useSettingsStore.getState().decks);
  /** Con la mayoría guardada se juega solo con eso, haya o no internet. */
  const enoughLocal = (local: Concept[]) =>
    local.length > 0 && local.length >= conceptsInDecks(get().concepts, useSettingsStore.getState().decks).length / 2;

  const pass = (changes: Partial<GameState>) => set({ ...changes, ready: false, step: get().step + 1 });

  return {
    concepts: [],
    online: null,
    history: [],
    seen: {},
    gameId: '',
    players: [],
    phase: 'lobby',
    step: 0,
    ready: false,
    starting: false,
    chooserIndex: 0,
    turn: 0,
    totalTurns: 0,
    round: null,
    nextRound: null,
    changeUsed: false,
    choice: null,
    guesses: [],
    results: [],
    recentCategories: [],

    load: async () => {
      const [cached, saved] = await Promise.all([
        readJson<Concept[]>(CONCEPTS_FILE),
        readJson<string[] | { history: string[]; seen: Record<string, string[]> }>(HISTORY_FILE),
        useOfflineStore.getState().load(),
      ]);
      if (cached?.length) {
        set({ concepts: cached });
        useOfflineStore.getState().measure(cached);
      }
      // La versión anterior guardaba solo la lista de ids
      if (Array.isArray(saved)) set({ history: saved });
      else if (saved) set({ history: saved.history ?? [], seen: saved.seen ?? {} });
      update();
      loadStats();
      // Al volver a la app se retoma lo que quedó pendiente por falta de internet
      let leftAt: number | null = null;
      AppState.addEventListener('change', state => {
        if (state === 'background') leftAt = Date.now();
        if (state === 'active') {
          if (leftAt !== null && Date.now() - leftAt > FORGET_PLAYERS_MS) get().leaveGame(false);
          leftAt = null;
        }
        if (state === 'active') sendStats();
        const { done, total, downloading } = useOfflineStore.getState();
        const pending = useSettingsStore.getState().offline && done < total && !downloading;
        if (state === 'active' && (!get().online || pending)) update();
      });
    },

    download: async () => {
      try {
        if (get().concepts.length === 0) await refreshConcepts();
      } catch {
        return false;
      }
      useSettingsStore.getState().update({ offline: true });
      const before = useOfflineStore.getState().done;
      await useOfflineStore.getState().sync(get().concepts, !!get().online);
      const { done, total, downloading } = useOfflineStore.getState();
      return downloading || done === total || done > before; // Si algo avanzó, el botón ofrece seguir
    },

    playable: () => {
      const { concepts, online } = get();
      const local = localInDecks();
      if (local.length && (online === false || enoughLocal(local))) return local;
      if (online === false) {
        const anyLocal = localConcepts(concepts);
        if (anyLocal.length) return anyLocal;
      }
      const pool = conceptsInDecks(concepts, useSettingsStore.getState().decks);
      return pool.length ? pool : concepts;
    },

    addPlayer: (name) => {
      const { players } = get();
      const clean = name.trim();
      if (!clean || players.length >= MAX_PLAYERS) return;
      const color = PLAYER_COLORS.find(c => !players.some(p => p.color === c)) ?? PLAYER_COLORS[0];
      const id = `p${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      set({ players: [...players, newPlayer(id, clean, color)] });
    },

    removePlayer: (id) => set({ players: get().players.filter(p => p.id !== id) }),

    movePlayer: (index, direction) => {
      const players = [...get().players];
      const target = index + direction;
      if (!players[index] || !players[target]) return;
      [players[index], players[target]] = [players[target], players[index]];
      set({ players });
    },

    cycleColor: (id) => {
      const { players } = get();
      const current = PLAYER_COLORS.indexOf(players.find(p => p.id === id)?.color ?? '');
      const order = PLAYER_COLORS.map((_, i) => PLAYER_COLORS[(current + 1 + i) % PLAYER_COLORS.length]);
      const color = order.find(c => !players.some(p => p.color === c));
      if (color) set({ players: players.map(p => (p.id === id ? { ...p, color } : p)) });
    },

    startGame: async () => {
      const { players, starting } = get();
      if (starting || players.length < MIN_PLAYERS) return true;
      set({ starting: true });
      try {
        if (!enoughLocal(localInDecks())) {
          if (get().online === null) await refreshConcepts().catch(() => {});
          // Sin nada guardado hace falta internet: se intenta otra vez antes de avisar
          if (!get().online && localConcepts(get().concepts).length === 0) await refreshConcepts();
        }
        playRound(prepareRound([]));
        pass({
          gameId: `g${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
          players: get().players.map(resetPlayer),
          phase: 'choosing',
          chooserIndex: Math.floor(Math.random() * players.length),
          turn: 1,
          totalTurns: players.length * roundsPerPlayer(players.length),
          changeUsed: false,
          choice: null,
          guesses: [],
          results: [],
        });
        return true;
      } catch {
        return false;
      } finally {
        set({ starting: false });
      }
    },

    beginStep: (step) => {
      if (step === get().step) set({ ready: true });
    },

    choose: (step, option) => {
      const s = get();
      if (s.step !== step || s.phase !== 'choosing' || !s.ready || !s.round) return;
      // Se barajan para que la posición no delate la elección
      pass({ phase: 'guessing', choice: option, round: { ...s.round, options: shuffle(s.round.options) } });
    },

    addGuess: (step, guess) => {
      const s = get();
      if (s.step !== step || s.phase !== 'guessing' || !s.ready || !s.choice) return;
      const guesser = s.players[holderIndex(s)];
      const guesses = [...s.guesses, { ...guess, playerId: guesser.id, double: guess.double && !guesser.doubleUsed }];
      if (guesses.length < s.players.length - 1) {
        pass({ guesses });
        return;
      }
      if (s.round) recordChoice({ gameId: s.gameId, chooserId: s.players[s.chooserIndex].id, ...s.round, choice: s.choice, guesses });
      pass({ guesses, phase: 'reveal', ...scoreRound(s.players, s.chooserIndex, s.choice.uri, guesses) });
    },

    nextTurn: (step) => {
      const s = get();
      if (s.step !== step || (s.phase !== 'reveal' && s.phase !== 'recap') || !s.ready) return;
      if (s.turn >= s.totalTurns) {
        pass({ phase: 'final' });
        return;
      }
      // Al completar una vuelta de la mesa se muestra cómo van
      if (s.phase === 'reveal' && s.turn % s.players.length === 0) {
        set({ phase: 'recap', step: s.step + 1 });
        return;
      }
      playRound(s.nextRound ?? prepareRound([]));
      pass({
        phase: 'choosing',
        chooserIndex: (s.chooserIndex + 1) % s.players.length,
        turn: s.turn + 1,
        changeUsed: false,
        choice: null,
        guesses: [],
        results: [],
      });
    },

    changeImages: () => {
      const { round, changeUsed, phase, seen } = get();
      if (!round || changeUsed || phase !== 'choosing') return;
      const next = { ...round, options: pickOptions(round.concept, seen[round.concept.id] ?? []) };
      prefetch(next.options);
      set({ round: next, changeUsed: true, seen: markSeen(seen, next) });
      writeJson(HISTORY_FILE, { history: get().history, seen: get().seen });
    },

    changeConcept: () => {
      const { round, nextRound, changeUsed, phase } = get();
      if (!round || changeUsed || phase !== 'choosing') return;
      set({ changeUsed: true });
      playRound(nextRound ?? prepareRound([round.concept.id]));
    },

    leaveGame: (keepPlayers) => set({
      players: keepPlayers ? get().players.map(resetPlayer) : [],
      phase: 'lobby',
      step: get().step + 1,
      ready: false,
      round: null,
      choice: null,
      guesses: [],
      results: [],
    }),
  };
});
