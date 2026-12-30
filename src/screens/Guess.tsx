import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { playEffect } from '../audio/sound';
import { Option, POINTS, speedBonus } from '../game/logic';
import { guessLine } from '../game/narration';
import { holderIndex, useGameStore } from '../store/gameStore';
import Button from '../ui/Button';
import CardGrid from '../ui/CardGrid';
import OptionCard from '../ui/OptionCard';
import Screen from '../ui/Screen';
import SpokenTitle from '../ui/SpokenTitle';
import { C, FONT, T, fitBold } from '../ui/theme';
import GameBar from './GameBar';

/** Bono por rapidez. Va sin barra: parecía un límite de tiempo y no lo hay. */
const SpeedBonus = ({ startedAt }: { startedAt: number | null }) => {
  const [bonus, setBonus] = useState(POINTS.speedMax);

  useEffect(() => {
    if (!startedAt) return;
    const timer = setInterval(() => {
      const next = speedBonus(Date.now() - startedAt);
      setBonus(next);
      if (next === 0) clearInterval(timer);
    }, 250);
    return () => clearInterval(timer);
  }, [startedAt]);

  return <Text style={styles.speed}>{bonus > 0 ? `Bono por rapidez +${bonus}` : 'Sin bono, piénsalo bien'}</Text>;
};

const GuessScreen = ({ onExit }: { onExit: () => void }) => {
  const state = useGameStore();
  const { width } = useWindowDimensions();
  const { players, chooserIndex, round, step, addGuess } = state;
  const guesser = players[holderIndex(state)];
  const chooser = players[chooserIndex];
  const [selected, setSelected] = useState<Option | null>(null);
  const [double, setDouble] = useState(false);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [spoken] = useState(() => guessLine(guesser.name, chooser.name));
  const shown = useRef(0);

  // El tiempo corre desde que se ven las cuatro imágenes; con mala señal parte igual a los 6 s
  const start = () => setStartedAt(at => at ?? Date.now());
  useEffect(() => {
    const timer = setTimeout(start, 6000);
    return () => clearTimeout(timer);
  }, []);

  if (!round) return null;
  const title = `${guesser.name}, ¿qué eligió ${chooser.name}?`;

  const handleShown = () => {
    shown.current += 1;
    if (shown.current === round.options.length) start();
  };

  const toggle = (option: Option) => {
    playEffect('select');
    setSelected(selected?.uri === option.uri ? null : option);
  };

  return (
    <Screen color={guesser.color}>
      <GameBar onExit={onExit} />
      <SpokenTitle text={title} spoken={spoken} style={guesser.name.length + chooser.name.length > 11 && styles.longTitle} />
      <Text style={[T.strong, { marginBottom: 6, fontSize: fitBold(round.concept.pregunta, width - 36, 16, 11) }]} numberOfLines={1} allowFontScaling={false}>{round.concept.pregunta}</Text>
      <SpeedBonus startedAt={startedAt} />
      <CardGrid
        options={round.options}
        renderCard={(option, size, i) => (
          <OptionCard
            option={option}
            size={size}
            index={i}
            onShown={handleShown}
            state={!selected ? 'idle' : selected.uri === option.uri ? 'selected' : 'dimmed'}
            onPress={() => toggle(option)}
          />
        )}
      />
      <View style={styles.actions}>
        {guesser.doubleUsed ? (
          <Text style={[T.body, { fontSize: 14 }]}>Ya usaste tu doble o nada</Text>
        ) : (
          <Button
            label={double ? '¡Doble activado! Si fallas, −50' : 'Doble o nada (una vez por partida)'}
            icon="zap"
            color={double ? C.red : C.bone}
            textColor={double ? C.white : C.ink}
            onPress={() => { if (!double) playEffect('double'); setDouble(!double); }}
            small
          />
        )}
        <Button
          label={selected ? 'Confirmar' : 'Toca una imagen'}
          onPress={() => selected && addGuess(step, { uri: selected.uri, double, ms: startedAt ? Date.now() - startedAt : 0 })}
          disabled={!selected}
          sound="confirm"
        />
      </View>
    </Screen>
  );
};

const styles = StyleSheet.create({
  speed: { fontFamily: FONT.body, fontSize: 14, lineHeight: 20, color: C.white, textAlign: 'center', marginBottom: 10 },
  longTitle: { fontSize: 19, lineHeight: 25 },
  actions: { gap: 8, marginTop: 10 },
});

export default GuessScreen;
