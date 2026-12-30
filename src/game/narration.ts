import { CHOOSE, GUESS, RECAP, WINNER } from './lines';
import { Player } from './logic';

/** Un trozo de lo que dice el narrador: texto fijo o el nombre de un jugador. */
export type Part = string | { name: string };

/** Va sacando frases al azar y no repite ninguna hasta haberlas dicho todas. */
const deck = (lines: string[][]) => {
  let left: string[][] = [];
  let last: string[] | undefined;
  return (values: Record<string, Part>): Part[] => {
    if (left.length === 0) left = [...lines];
    const options = left.length > 1 ? left.filter(line => line !== last) : left;
    const line = options[Math.floor(Math.random() * options.length)];
    left = left.filter(l => l !== line);
    last = line;
    return line.map(part => values[part] ?? part);
  };
};

const nextChoose = deck(CHOOSE);
const nextGuess = deck(GUESS);

export const chooseLine = (name: string, question: string) => nextChoose({ '{a}': { name }, '{q}': question });
export const guessLine = (guesser: string, chooser: string) => nextGuess({ '{a}': { name: guesser }, '{b}': { name: chooser } });

/** Recuento al terminar una vuelta completa de la mesa. Los puntos se ven en pantalla. */
export const recapLine = (ranked: Player[], round: number, roundsLeft: number): Part[] => {
  const [first, second, third] = ranked;
  const podium: Part[] = first.score === second.score
    ? [RECAP.tie, first, RECAP.and, second]
    : [RECAP.runnerUp, second, RECAP.leader, first];
  return [
    round === 1 ? RECAP.first : RECAP.second,
    ...(third ? [RECAP.third, third] : []),
    ...podium,
    roundsLeft === 1 ? RECAP.oneLeft : RECAP.twoLeft,
  ];
};

export const winnerLine = (ranked: Player[], shared: boolean): Part[] => shared
  ? [WINNER.tie, ranked[0], RECAP.and, ranked[1], WINNER.applause]
  : [WINNER.one, ranked[0], WINNER.applause];
