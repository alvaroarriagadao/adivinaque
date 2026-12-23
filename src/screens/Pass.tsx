import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, { FadeIn, ZoomIn, useReducedMotion } from 'react-native-reanimated';
import { playEffect, vibrate } from '../audio/sound';
import { holderIndex, useGameStore } from '../store/gameStore';
import Button from '../ui/Button';
import Screen from '../ui/Screen';
import Table from '../ui/Table';
import { C, FONT, T, titleShadow } from '../ui/theme';

/** Indica quién recibe el teléfono. Es la única forma de avanzar entre jugadores. */
const PassScreen = () => {
  const state = useGameStore();
  const { players, phase, turn, step, chooserIndex } = state;
  const { width, height } = useWindowDimensions();
  const reduced = useReducedMotion();
  const to = holderIndex(state);
  const isFirst = turn === 1 && phase === 'choosing';
  const [spot, setSpot] = useState(isFirst && !reduced ? -1 : to); // -1: todavía sorteando
  const [lit, setLit] = useState(0);
  const [armed, setArmed] = useState(false); // Evita que un toque heredado se salte el aviso

  useEffect(() => {
    const timers: ReturnType<typeof setTimeout>[] = [];
    const announce = () => {
      setSpot(to);
      playEffect(phase === 'choosing' ? 'turn' : 'pass');
      vibrate(phase === 'choosing' ? [0, 60, 70, 120] : 60);
      timers.push(setTimeout(() => setArmed(true), 350));
    };
    if (spot !== -1) {
      announce();
    } else {
      // Sorteo de quién parte: la luz da vueltas y frena en el elegido
      const hops = players.length * Math.ceil(12 / players.length) + to;
      let at = 250;
      for (let i = 0; i <= hops; i++) {
        timers.push(setTimeout(() => { setLit(i % players.length); playEffect('tick'); }, at));
        at += 60 + 260 * Math.pow(i / hops, 3);
      }
      timers.push(setTimeout(announce, at + 200));
    }
    return () => timers.forEach(clearTimeout);
  }, []);

  const drawing = spot === -1;
  const player = players[to];
  const chooser = players[chooserIndex];
  const size = Math.min(width - 36, height * 0.48, 380);

  const copy = {
    choosing: { title: isFirst ? 'Parte' : 'Pásale el teléfono a', body: 'Le toca elegir su favorita. ¡Que nadie mire!', button: `Soy ${player.name}` },
    guessing: { title: 'Pásale el teléfono a', body: `Tiene que adivinar qué eligió ${chooser.name}.`, button: `Soy ${player.name}` },
    reveal: { title: 'Vuelve donde', body: 'Pon el teléfono al centro para que todos miren.', button: '¡Revelar!' },
  }[phase as 'choosing' | 'guessing' | 'reveal'];

  return (
    <Screen color={drawing ? C.ink : player.color}>
      <View style={styles.center}>
        <Table
          players={players}
          size={size}
          active={drawing ? lit : to}
          passFrom={isFirst ? undefined : (to - 1 + players.length) % players.length}
        />
        <View style={styles.text}>
          {drawing ? (
            <Text style={T.title}>¿Quién parte?</Text>
          ) : (
            <>
              <Animated.Text entering={FadeIn.duration(250)} style={T.strong}>{copy.title}</Animated.Text>
              <Animated.Text entering={ZoomIn.springify().damping(9)} style={[styles.name, player.name.length > 8 && styles.longName, player.name.length > 14 && styles.longestName]} numberOfLines={player.name.includes(' ') ? 2 : 1} adjustsFontSizeToFit>{player.name}</Animated.Text>
              <Text style={T.body}>{copy.body}</Text>
            </>
          )}
        </View>
      </View>
      <View style={{ opacity: drawing ? 0 : 1 }}>
        <Button label={copy.button} onPress={() => { if (armed) state.beginStep(step); }} sound="tap" disabled={drawing} />
      </View>
    </Screen>
  );
};

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 22 },
  text: { alignItems: 'center', minHeight: 130, width: '100%' },
  name: { fontFamily: FONT.display, textTransform: 'uppercase', fontSize: 52, lineHeight: 62, paddingTop: 8, color: C.white, textAlign: 'center', ...titleShadow, textShadowOffset: { width: 0, height: 5 } },
  longName: { fontSize: 38, lineHeight: 46 },
  longestName: { fontSize: 30, lineHeight: 37 },
});

export default PassScreen;
