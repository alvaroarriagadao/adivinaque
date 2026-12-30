// Reglas del juego, sin dependencias de React Native para poder probarlas solas.

export interface Option {
  uri: string;
  nombre?: string;
}

export interface Concept {
  id: string;
  nombre: string;
  categoria?: string;
  pregunta: string;
  opciones: Option[];
}

export interface Player {
  id: string;
  name: string;
  color: string;
  score: number;
  hits: number; // Veces que adivinó
  guesses: number; // Veces que intentó adivinar
  streak: number; // Aciertos seguidos
  timeMs: number; // Tiempo total usado en adivinar
  doubleUsed: boolean; // Ya gastó su "doble o nada"
  knownBy: number; // Veces que lo adivinaron cuando eligió
  knows: Record<string, number>; // Aciertos por cada jugador que eligió
}

export interface Guess {
  playerId: string;
  uri: string;
  double: boolean;
  ms: number;
}

export interface PointPart {
  label: string;
  points: number;
}

export interface RoundResult {
  playerId: string;
  correct: boolean;
  isChooser: boolean;
  double: boolean;
  parts: PointPart[];
  points: number;
}

export const POINTS = {
  hit: 100,
  speedMax: 50,
  onlyOne: 50,
  streakStep: 25,
  streakMax: 75,
  doubleMiss: -50,
  chooserPerHit: 20,
};

export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 10;
export const MAX_NAME = 20;
export const OPTIONS_PER_ROUND = 4;

// El narrador alcanza a terminar la frase antes de que el bono empiece a bajar
const SPEED_FULL_MS = 4500;
const SPEED_ZERO_MS = 16500;
// Una pausa larga no debe arruinar el desempate por tiempo
const MAX_COUNTED_MS = 60000;

export const newPlayer = (id: string, name: string, color: string): Player => ({
  id, name, color, score: 0, hits: 0, guesses: 0, streak: 0, timeMs: 0, doubleUsed: false, knownBy: 0, knows: {},
});

/**
 * Dos letras para el círculo de cada jugador: nombre y apellido, o el comienzo del nombre.
 * Si se repiten ("Felipe Pérez" y "Felipe Pilsen"), usa la primera letra en que se distinguen.
 */
export const playerTags = (players: Pick<Player, 'id' | 'name'>[]): Record<string, string> => {
  const items = players.map(p => {
    const words = p.name.trim().toUpperCase().split(/\s+/);
    const letters = Array.from(words.join(''));
    const last = Array.from(words[words.length - 1]);
    return { id: p.id, letters, base: letters[0] + (words.length > 1 ? last[0] : letters[1] ?? '') };
  });
  const tags: Record<string, string> = {};
  const used = new Set<string>();
  const take = (id: string, tag: string) => { tags[id] = tag; used.add(tag); };

  items.filter(a => items.every(b => b === a || b.base !== a.base)).forEach(a => take(a.id, a.base));
  for (const item of items) {
    if (tags[item.id]) continue;
    const rivals = items.filter(b => b !== item && b.base === item.base);
    const options = item.letters
      .filter((letter, i) => i > 0 && rivals.every(r => r.letters[i] !== letter))
      .map(letter => item.letters[0] + letter);
    const free = [...options, item.base].find(tag => !used.has(tag));
    let number = 1;
    while (used.has(item.letters[0] + number)) number++;
    take(item.id, free ?? item.letters[0] + number);
  }
  return tags;
};

export const resetPlayer = (p: Player): Player => newPlayer(p.id, p.name, p.color);

export const roundsPerPlayer = (playerCount: number) => (playerCount >= 6 ? 2 : 3);

export const speedBonus = (ms: number): number => {
  const left = (SPEED_ZERO_MS - ms) / (SPEED_ZERO_MS - SPEED_FULL_MS);
  return Math.round(POINTS.speedMax * Math.min(1, Math.max(0, left)));
};

/**
 * El teléfono siempre avanza un asiento: elige A, adivinan B, C, D y vuelve a A,
 * que revela y se lo pasa a B para el turno siguiente.
 */
export const guesserIndex = (chooserIndex: number, guessesDone: number, playerCount: number) =>
  (chooserIndex + 1 + guessesDone) % playerCount;

export const scoreRound = (players: Player[], chooserIndex: number, choiceUri: string, guesses: Guess[]) => {
  const chooser = players[chooserIndex];
  const hitCount = guesses.filter(g => g.uri === choiceUri).length;

  const results: RoundResult[] = players.map(player => {
    if (player.id === chooser.id) {
      const points = hitCount * POINTS.chooserPerHit;
      const label = hitCount === 1 ? '1 te conoce' : `${hitCount} te conocen`;
      return {
        playerId: player.id, correct: false, isChooser: true, double: false, points,
        parts: hitCount ? [{ label, points }] : [],
      };
    }

    const guess = guesses.find(g => g.playerId === player.id);
    const base = { playerId: player.id, isChooser: false, double: !!guess?.double };
    if (!guess || guess.uri !== choiceUri) {
      // Nadie baja de cero
      const points = guess?.double ? Math.max(POINTS.doubleMiss, -player.score) : 0;
      return { ...base, correct: false, points, parts: points ? [{ label: 'Doble o nada', points }] : [] };
    }

    const parts: PointPart[] = [{ label: 'Acierto', points: POINTS.hit }];
    const speed = speedBonus(guess.ms);
    if (speed) parts.push({ label: 'Rapidez', points: speed });
    if (hitCount === 1 && guesses.length > 1) parts.push({ label: 'Solo tú', points: POINTS.onlyOne });
    if (player.streak > 0) {
      parts.push({ label: `Racha de ${player.streak + 1}`, points: Math.min(POINTS.streakMax, POINTS.streakStep * player.streak) });
    }
    const sum = parts.reduce((total, part) => total + part.points, 0);
    if (guess.double) parts.push({ label: 'Doble', points: sum });
    return { ...base, correct: true, parts, points: guess.double ? sum * 2 : sum };
  });

  const updated = players.map((player, index): Player => {
    const result = results[index];
    const score = player.score + result.points;
    if (result.isChooser) return { ...player, score, knownBy: player.knownBy + hitCount };
    const guess = guesses.find(g => g.playerId === player.id);
    if (!guess) return player;
    return {
      ...player,
      score,
      guesses: player.guesses + 1,
      hits: player.hits + (result.correct ? 1 : 0),
      streak: result.correct ? player.streak + 1 : 0,
      timeMs: player.timeMs + Math.min(MAX_COUNTED_MS, guess.ms),
      doubleUsed: player.doubleUsed || guess.double,
      knows: result.correct ? { ...player.knows, [chooser.id]: (player.knows[chooser.id] || 0) + 1 } : player.knows,
    };
  });

  return { players: updated, results };
};

const averageMs = (p: Player) => (p.guesses ? p.timeMs / p.guesses : Infinity);

/** Orden final: puntos, después aciertos y después quién respondió más rápido. */
export const comparePlayers = (a: Player, b: Player) =>
  b.score - a.score || b.hits - a.hits || averageMs(a) - averageMs(b) || 0;

export const rankPlayers = (players: Player[]) => [...players].sort(comparePlayers);

/** Explica por qué ganó el primero si empató en puntos con el segundo. */
export const tieBreakReason = (ranked: Player[]): 'hits' | 'speed' | 'shared' | null => {
  const [first, second] = ranked;
  if (!first || !second || first.score !== second.score) return null;
  if (first.hits !== second.hits) return 'hits';
  return comparePlayers(first, second) === 0 ? 'shared' : 'speed';
};

export interface Award {
  icon: 'link' | 'zap' | 'book-open' | 'lock';
  title: string;
  detail: string;
}

export const getAwards = (players: Player[]): Award[] => {
  const awards: Award[] = [];

  let pair: { a: Player; b: Player; hits: number } | null = null;
  players.forEach((a, i) => players.slice(i + 1).forEach(b => {
    const hits = (a.knows[b.id] || 0) + (b.knows[a.id] || 0);
    if (hits > (pair?.hits ?? 0)) pair = { a, b, hits };
  }));
  if (pair && players.length > 2) {
    const { a, b, hits } = pair as { a: Player; b: Player; hits: number };
    awards.push({ icon: 'link', title: 'La mejor dupla', detail: `${a.name} y ${b.name} se adivinaron ${hits} ${hits === 1 ? 'vez' : 'veces'}` });
  }

  const fastest = players.filter(p => p.hits > 0).sort((a, b) => averageMs(a) - averageMs(b))[0];
  if (fastest) awards.push({ icon: 'zap', title: 'Rayo', detail: `${fastest.name} respondió en ${(averageMs(fastest) / 1000).toFixed(1).replace('.', ',')} s en promedio` });

  const byKnown = [...players].sort((a, b) => b.knownBy - a.knownBy);
  const most = byKnown[0];
  const least = byKnown[byKnown.length - 1];
  if (most && most.knownBy > least.knownBy) {
    awards.push({ icon: 'book-open', title: 'Libro abierto', detail: `A ${most.name} lo adivinaron ${most.knownBy} ${most.knownBy === 1 ? 'vez' : 'veces'}` });
    awards.push({ icon: 'lock', title: 'Caja fuerte', detail: least.knownBy === 0 ? `Nadie pudo adivinar a ${least.name}` : `A ${least.name} casi nadie lo adivinó` });
  }
  return awards;
};

export const shuffle = <T>(items: T[], random = Math.random): T[] => {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

/**
 * Elige el siguiente concepto. `history` va del más antiguo al más reciente.
 * Primero salen los que nunca se jugaron; cuando no quedan, los que hace más tiempo no salen.
 * Si se puede, evita las categorías de los últimos turnos.
 */
export const pickConcept = (
  concepts: Concept[], history: string[], recentCategories: string[], excludeIds: string[] = [], random = Math.random,
): Concept => {
  let pool = concepts.filter(c => !excludeIds.includes(c.id));
  if (pool.length === 0) pool = concepts;

  const lastPlayed = new Map(history.map((id, index) => [id, index]));
  let candidates = pool.filter(c => !lastPlayed.has(c.id));
  if (candidates.length === 0) {
    candidates = [...pool]
      .sort((a, b) => lastPlayed.get(a.id)! - lastPlayed.get(b.id)!)
      .slice(0, Math.max(1, Math.floor(pool.length / 4)));
  }
  const varied = candidates.filter(c => !c.categoria || !recentCategories.includes(c.categoria));
  if (varied.length > 0) candidates = varied;
  return candidates[Math.floor(random() * candidates.length)];
};

/** Elige las imágenes del turno; prefiere las que todavía no se han visto de ese concepto. */
export const pickOptions = (concept: Concept, seen: string[], random = Math.random): Option[] => {
  const fresh = shuffle(concept.opciones.filter(o => !seen.includes(o.uri)), random);
  const lastSeen = new Map(seen.map((uri, index) => [uri, index]));
  const known = concept.opciones
    .filter(o => lastSeen.has(o.uri))
    .sort((a, b) => lastSeen.get(a.uri)! - lastSeen.get(b.uri)!);
  return shuffle([...fresh, ...known].slice(0, OPTIONS_PER_ROUND), random);
};

export interface Deck {
  id: string;
  label: string;
  categories: string[];
}

export const DECKS: Deck[] = [
  { id: 'estilo', label: 'Estilo', categories: ['moda'] },
  { id: 'comida', label: 'Comida', categories: ['comida'] },
  { id: 'lugares', label: 'Casa y lugares', categories: ['hogar', 'lugares'] },
  { id: 'accion', label: 'Motores y aventura', categories: ['vehiculos', 'experiencias', 'deportes'] },
  { id: 'musica', label: 'Música', categories: ['musica'] },
  { id: 'pantalla', label: 'Series, cine y anime', categories: ['entretencion', 'series', 'anime', 'cine'] },
  { id: 'humor', label: 'Humor', categories: ['humor'] },
  { id: 'natura', label: 'Animales y arte', categories: ['animales', 'naturaleza', 'arte'] },
];

/** Sin mazos elegidos se juega con todo. */
export const conceptsInDecks = (concepts: Concept[], deckIds: string[]) => {
  if (deckIds.length === 0) return concepts;
  const categories = DECKS.filter(d => deckIds.includes(d.id)).flatMap(d => d.categories);
  return concepts.filter(c => c.categoria && categories.includes(c.categoria));
};
