import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { playEffect } from '../audio/sound';
import { Option, POINTS, SPEED_ZERO_MS, speedBonus } from '../game/logic';
import { holderIndex, useGameStore } from '../store/gameStore';
import Button from '../ui/Button';
import CardGrid from '../ui/CardGrid';
import OptionCard from '../ui/OptionCard';
import Screen from '../ui/Screen';
import { C, FONT, T, fitBold } from '../ui/theme';
import GameBar from './GameBar';

/** Bono por rapidez que se va gastando. */
const SpeedBar = ({ startedAt }: { startedAt: number | null }) => {
  const [bonus, setBonus] = useState(POINTS.speedMax);
  const left = useSharedValue(1);

  useEffect(() => {
    if (!startedAt) return;
    left.value = withDelay(3000, withTiming(0, { duration: SPEED_ZERO_MS - 3000, easing: Easing.linear }));
    const timer = setInterval(() => {
      const next = speedBonus(Date.now() - startedAt);
      setBonus(next);
      if (next === 0) clearInterval(timer);
    }, 250);
    return () => { clearInterval(timer); cancelAnimation(left); };
  }, [startedAt]);

  const fill = useAnimatedStyle(() => ({ width: `${left.value * 100}%` }));
  return (
    <View style={styles.speed} accessibilityLabel={`Bono por rapidez: ${bonus} puntos`}>
      <View style={styles.speedTrack}><Animated.View style={[styles.speedFill, fill]} /></View>
      <Text style={styles.speedText}>{bonus > 0 ? `Rapidez +${bonus}` : 'Sin bono, piénsalo bien'}</Text>
    </View>
  );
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
  const shown = useRef(0);

  // El tiempo corre desde que se ven las cuatro imágenes; con mala señal parte igual a los 6 s
  const start = () => setStartedAt(at => at ?? Date.now());
  useEffect(() => {
    const timer = setTimeout(start, 6000);
    return () => clearTimeout(timer);
  }, []);

  if (!round) return null;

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
      <Text style={[T.question, { marginTop: 4 }, guesser.name.length + chooser.name.length > 11 && styles.longTitle]} numberOfLines={2} adjustsFontSizeToFit>{guesser.name}, ¿qué eligió {chooser.name}?</Text>
      <Text style={[T.strong, { marginBottom: 6, fontSize: fitBold(round.concept.pregunta, width - 36, 16, 11) }]} numberOfLines={1} allowFontScaling={false}>{round.concept.pregunta}</Text>
      <SpeedBar startedAt={startedAt} />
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
  speed: { height: 26, justifyContent: 'center', marginBottom: 12 },
  speedTrack: { ...StyleSheet.absoluteFillObject, borderRadius: 13, borderWidth: 2, borderColor: C.ink, backgroundColor: C.bone, overflow: 'hidden' },
  speedFill: { height: '100%', backgroundColor: C.yellow },
  speedText: { fontFamily: FONT.bold, fontSize: 13, lineHeight: 18, color: C.ink, textAlign: 'center' },
  longTitle: { fontSize: 19, lineHeight: 25 },
  actions: { gap: 8, marginTop: 10 },
});

export default GuessScreen;
