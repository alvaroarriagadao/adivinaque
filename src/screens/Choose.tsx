import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { playEffect } from '../audio/sound';
import { Option } from '../game/logic';
import { chooseLine } from '../game/narration';
import { useGameStore } from '../store/gameStore';
import Button from '../ui/Button';
import CardGrid from '../ui/CardGrid';
import OptionCard from '../ui/OptionCard';
import Screen from '../ui/Screen';
import SpokenTitle from '../ui/SpokenTitle';
import { C, T } from '../ui/theme';
import GameBar from './GameBar';

const ChooseScreen = ({ onExit }: { onExit: () => void }) => {
  const { players, chooserIndex, round, step, changeUsed, choose, changeImages, changeConcept } = useGameStore();
  const [selected, setSelected] = useState<Option | null>(null);
  const spoken = useMemo(() => (round ? chooseLine(players[chooserIndex].name, round.concept.pregunta) : ''), [round?.concept.id]);
  if (!round) return null;

  const toggle = (option: Option) => {
    playEffect('select');
    setSelected(selected?.uri === option.uri ? null : option);
  };

  const change = (action: () => void) => {
    setSelected(null);
    action();
  };

  return (
    <Screen color={players[chooserIndex].color}>
      <GameBar onExit={onExit} />
      <Animated.View key={round.concept.id} entering={FadeIn.duration(300)} style={styles.question}>
        <SpokenTitle text={round.concept.pregunta} spoken={spoken} />
      </Animated.View>
      <CardGrid
        options={round.options}
        renderCard={(option, size, i) => (
          <OptionCard
            option={option}
            size={size}
            index={i}
            state={!selected ? 'idle' : selected.uri === option.uri ? 'selected' : 'dimmed'}
            onPress={() => toggle(option)}
          />
        )}
      />
      <View style={styles.actions}>
        {selected ? (
          <Button label="Elegir esta" icon="lock" onPress={() => choose(step, selected)} sound="confirm" />
        ) : changeUsed ? (
          <Text style={T.strong}>Toca tu favorita</Text>
        ) : (
          <>
            <Text style={T.strong}>Toca tu favorita, o cambia una vez:</Text>
            <View style={styles.row}>
              <Button label="Otras imágenes" icon="image" onPress={() => change(changeImages)} color={C.bone} sound="shuffle" small style={{ flex: 1 }} />
              <Button label="Otra pregunta" icon="shuffle" onPress={() => change(changeConcept)} color={C.bone} sound="shuffle" small style={{ flex: 1 }} />
            </View>
          </>
        )}
      </View>
    </Screen>
  );
};

const styles = StyleSheet.create({
  question: { marginTop: 6, marginBottom: 14 },
  actions: { minHeight: 100, justifyContent: 'center', gap: 8, marginTop: 10 },
  row: { flexDirection: 'row', gap: 10 },
});

export default ChooseScreen;
