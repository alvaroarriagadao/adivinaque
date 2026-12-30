import React from 'react';
import { useGameStore } from '../store/gameStore';
import TopBar from '../ui/TopBar';

const GameBar = ({ onExit }: { onExit: () => void }) => {
  const { turn, totalTurns } = useGameStore();
  return (
    <TopBar
      left={{ icon: 'x', label: 'Salir de la partida', onPress: onExit }}
      narrator
      title={`Turno ${turn} de ${totalTurns}`}
    />
  );
};

export default GameBar;
