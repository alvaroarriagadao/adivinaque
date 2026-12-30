import { Player } from './logic';

// Lo que dice el narrador. Las frases no asumen el género de nadie.
type Line = (...names: string[]) => string;

const CHOOSE: Line[] = [
  (name, question) => `¡Es el turno de ${name}! Cuéntanos: ${question}`,
  (name, question) => `¡Vamos, ${name}! ${question}`,
  (name, question) => `¡Atención, que ahora le toca a ${name}! ${question}`,
  (name, question) => `¡Llegó tu momento, ${name}! Dinos: ${question}`,
  (name, question) => `¡Que nadie mire! ${name}, ${question}`,
  (name, question) => `¡Ahora sí, ${name}! La pregunta es: ${question}`,
  (name, question) => `¡A elegir con el corazón, ${name}! ${question}`,
  (name, question) => `¡Queremos saberlo todo de ${name}! ${question}`,
];

const GUESS: Line[] = [
  (name, chooser) => `¡Te toca, ${name}! ¿Qué eligió ${chooser}?`,
  (name, chooser) => `¡A ver, ${name}! ¿Con cuál se quedó ${chooser}?`,
  (name, chooser) => `¡Es el turno de ${name}! ¿Qué habrá elegido ${chooser}?`,
  (name, chooser) => `¡Vamos, ${name}! ¿Cuál es la favorita de ${chooser}?`,
  (name, chooser) => `¡Sin miedo, ${name}! ¿Qué eligió ${chooser}?`,
  (name, chooser) => `¡Demuéstralo, ${name}! ¿Cuánto conoces a ${chooser}?`,
  (name, chooser) => `¡${name}, lee la mente de ${chooser}! ¿Qué eligió?`,
  (name, chooser) => `¡Todo depende de ti, ${name}! ¿Qué eligió ${chooser}?`,
];

/** Va sacando frases al azar y no repite ninguna hasta haberlas dicho todas. */
const deck = (lines: Line[]) => {
  let left: Line[] = [];
  let last: Line | undefined;
  return (...names: string[]) => {
    if (left.length === 0) left = [...lines];
    const options = left.length > 1 ? left.filter(line => line !== last) : left;
    const line = options[Math.floor(Math.random() * options.length)];
    left = left.filter(l => l !== line);
    last = line;
    return line(...names);
  };
};

export const chooseLine = deck(CHOOSE);
export const guessLine = deck(GUESS);

const points = (n: number) => (n === 1 ? '1 punto' : `${n} puntos`).replace('-', 'menos ');

/** Recuento al terminar una vuelta completa de la mesa. */
export const recapLine = (ranked: Player[], round: number, roundsLeft: number) => {
  const [first, second, third] = ranked;
  const parts = [`¡Terminó la ${round === 1 ? 'primera' : 'segunda'} ronda! Vamos con el recuento.`];
  if (third) parts.push(`En tercer lugar, ${third.name}, con ${points(third.score)}.`);
  if (first.score === second.score) {
    parts.push(`¡Y empate en la punta! ${first.name} y ${second.name}, con ${points(first.score)}.`);
  } else {
    parts.push(`En segundo lugar, ${second.name}, con ${points(second.score)}.`);
    parts.push(`¡Y va ganando ${first.name}, con ${points(first.score)}!`);
  }
  parts.push(roundsLeft === 1 ? '¡Queda una ronda, todo puede pasar!' : `¡Quedan ${roundsLeft} rondas, todo puede pasar!`);
  return parts.join(' ');
};

export const winnerLine = (ranked: Player[], shared: boolean) => shared
  ? `¡Empate perfecto! Ganan ${ranked[0].name} y ${ranked[1].name}, con ${points(ranked[0].score)}. ¡Un aplauso!`
  : `¡Y ganó ${ranked[0].name}, con ${points(ranked[0].score)}! ¡Un aplauso!`;
