import React from 'react';
import { useGameStore } from '../store/gameStore';
import TopBar from '../ui/TopBar';

const GameBar = ({ onExit }: { onExit: () => void }) => {
  const { players, turn, totalTurns } = useGameStore();
  const round = Math.ceil(turn / players.length);
  return (
    <TopBar
      left={{ icon: 'x', label: 'Salir de la partida', onPress: onExit }}
      title={`Ronda ${round} de ${totalTurns / players.length}`}
      progress={{ value: turn, total: totalTurns }}
    />
  );
};

export default GameBar;
