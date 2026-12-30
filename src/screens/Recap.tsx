import React, { useEffect, useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import Animated, { FadeIn, FadeInDown, ZoomIn } from 'react-native-reanimated';
import { playEffect } from '../audio/sound';
import { playerTags, rankPlayers } from '../game/logic';
import { recapLine } from '../game/narration';
import { useNarration } from '../hooks/useNarration';
import { useGameStore } from '../store/gameStore';
import Avatar from '../ui/Avatar';
import Button from '../ui/Button';
import Screen from '../ui/Screen';
import { C, FONT, OUTLINE, T, titleShadow } from '../ui/theme';
import GameBar from './GameBar';

/** Cómo van los puntos cuando ya todos eligieron una vez más. */
const RecapScreen = ({ onExit }: { onExit: () => void }) => {
  const { players, chooserIndex, turn, totalTurns, step, nextTurn } = useGameStore();
  const ranked = useMemo(() => rankPlayers(players), []);
  const tags = useMemo(() => playerTags(players), []);
  const round = turn / players.length;
  const left = totalTurns / players.length - round;
  const [first, second] = ranked;
  const next = players[(chooserIndex + 1) % players.length];
  const headline = first.score === second.score ? '¡Empate en la punta!' : `¡Va ganando ${first.name}!`;

  useEffect(() => { playEffect('reveal'); }, []);
  useNarration(useMemo(() => recapLine(ranked, round, left), []), 900);

  return (
    <Screen color={C.ink}>
      <GameBar onExit={onExit} />
      <Text style={T.strong}>Fin de la ronda {round}. {left === 1 ? 'Queda 1' : `Quedan ${left}`}.</Text>
      <Animated.View entering={ZoomIn.springify().damping(10)}>
        <Text style={[styles.headline, headline.length > 20 && styles.longHeadline]} numberOfLines={2} adjustsFontSizeToFit>{headline}</Text>
      </Animated.View>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.list} showsVerticalScrollIndicator={false}>
        {ranked.map((player, i) => (
          <Animated.View
            key={player.id}
            entering={FadeInDown.delay(300 + (ranked.length - 1 - i) * 140).duration(260)}
            style={[styles.row, players.length > 6 && styles.compact, i === 0 && styles.leader]}
          >
            <Text style={styles.place}>{i + 1}</Text>
            <Avatar tag={tags[player.id]} color={player.color} size={34} />
            <Text style={[styles.name, player.name.length > 11 && styles.longName]} numberOfLines={2}>{player.name}</Text>
            <View style={styles.hits} accessibilityLabel={`${player.hits} aciertos de ${player.guesses}`}>
              <Feather name="check" size={14} color="#33494E" />
              <Text style={styles.hitsText}>{player.hits} de {player.guesses}</Text>
            </View>
            <Text style={styles.score}>{player.score}</Text>
          </Animated.View>
        ))}
      </ScrollView>
      <Animated.View entering={FadeIn.delay(700)}>
        <Button label={`Ahora elige ${next.name}`} onPress={() => nextTurn(step)} sound="confirm" style={{ marginTop: 8 }} />
      </Animated.View>
    </Screen>
  );
};

const styles = StyleSheet.create({
  headline: { fontFamily: FONT.display, textTransform: 'uppercase', fontSize: 32, lineHeight: 40, paddingTop: 5, color: C.yellow, textAlign: 'center', marginBottom: 10, ...titleShadow },
  longHeadline: { fontSize: 25, lineHeight: 31 },
  list: { flexGrow: 1, justifyContent: 'center', paddingBottom: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.bone, borderRadius: 16, borderWidth: OUTLINE, borderColor: C.ink, paddingHorizontal: 10, paddingVertical: 7, marginBottom: 6 },
  compact: { paddingVertical: 2, marginBottom: 4 },
  leader: { backgroundColor: C.yellow },
  place: { fontFamily: FONT.display, textTransform: 'uppercase', fontSize: 18, lineHeight: 24, paddingTop: 4, color: C.ink, width: 24, textAlign: 'center' },
  name: { flex: 1, fontFamily: FONT.bold, fontSize: 16, lineHeight: 21, color: C.ink },
  longName: { fontSize: 13, lineHeight: 16 },
  hits: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  hitsText: { fontFamily: FONT.body, fontSize: 13, lineHeight: 18, color: '#33494E' },
  score: { fontFamily: FONT.display, textTransform: 'uppercase', fontSize: 20, lineHeight: 26, paddingTop: 4, color: C.ink, minWidth: 52, textAlign: 'right' },
});

export default RecapScreen;
