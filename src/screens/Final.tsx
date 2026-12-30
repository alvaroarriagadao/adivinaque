import React, { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import Animated, { FadeInDown, FadeInUp, useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import { playEffect, vibrate } from '../audio/sound';
import { Player, getAwards, playerTags, rankPlayers, tieBreakReason } from '../game/logic';
import { winnerLine } from '../game/narration';
import { useNarration } from '../hooks/useNarration';
import { useGameStore } from '../store/gameStore';
import Avatar from '../ui/Avatar';
import Burst from '../ui/Burst';
import Button from '../ui/Button';
import ConfettiRain from '../ui/ConfettiRain';
import Screen from '../ui/Screen';
import { NarratorButton, SoundButton } from '../ui/TopBar';
import { C, FONT, OUTLINE, T, titleShadow } from '../ui/theme';

const WINNER_AT = 1900;
const HEIGHTS = [150, 108, 76];

const Pillar = ({ player, tag, place }: { player: Player; tag: string; place: number }) => {
  const rise = useSharedValue(0);
  useEffect(() => { rise.value = withDelay([WINNER_AT - 150, 1000, 300][place], withSpring(1, { damping: 11, stiffness: 110 })); }, []);
  const style = useAnimatedStyle(() => ({ height: Math.max(0, HEIGHTS[place] * rise.value) }));
  const head = useAnimatedStyle(() => ({ opacity: Math.min(1, rise.value * 3), transform: [{ scale: Math.min(1.1, rise.value) }] }));
  return (
    <View style={styles.column}>
      <Animated.View style={[{ alignItems: 'center', alignSelf: 'stretch' }, head]}>
        {place === 0 && <Text style={styles.crown}>👑</Text>}
        <Avatar tag={tag} color={player.color} size={place === 0 ? 72 : 54} />
        <Text style={[styles.pillarName, player.name.length > 12 && styles.longPillarName]} numberOfLines={2}>{player.name}</Text>
      </Animated.View>
      <Animated.View style={[styles.pillar, { backgroundColor: [C.yellow, C.bone, C.peach][place] }, style]}>
        <Text style={styles.place}>{place + 1}</Text>
        <Text style={styles.pillarScore}>{player.score}</Text>
      </Animated.View>
    </View>
  );
};

const FinalScreen = ({ onExit, onLobby }: { onExit: () => void; onLobby: () => void }) => {
  const { players, startGame, starting } = useGameStore();
  const [celebrating, setCelebrating] = useState(false);
  const ranked = useMemo(() => rankPlayers(players), []);
  const awards = useMemo(() => getAwards(players), []);
  const tags = useMemo(() => playerTags(players), []);
  const tie = tieBreakReason(ranked);
  const [first, second] = ranked;
  const line = useMemo(() => winnerLine(ranked, tie === 'shared'), []);
  useNarration(celebrating ? line : null, 1100); // Después de la fanfarria

  useEffect(() => {
    playEffect('drumroll');
    const timer = setTimeout(() => { setCelebrating(true); playEffect('win'); vibrate([0, 120, 80, 120, 80, 300]); }, WINNER_AT);
    return () => clearTimeout(timer);
  }, []);

  const reason = {
    hits: `Empató con ${second?.name}, pero acertó más veces`,
    speed: `Empató con ${second?.name}, pero respondió más rápido`,
    shared: `Empate perfecto con ${second?.name}`,
  };
  const headline = tie === 'shared' ? `¡${first.name} y ${second.name}!` : `¡Ganó ${first.name}!`;
  const podium = ranked.length > 2 ? [1, 0, 2] : [1, 0];

  return (
    <Screen color={C.ink}>
      {celebrating && <ConfettiRain />}
      <View style={styles.top}><NarratorButton /><SoundButton /></View>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          {celebrating ? (
            <Animated.View entering={FadeInUp.duration(300)}>
              <Text style={[styles.winner, headline.length > 14 && styles.longWinner]} numberOfLines={2} adjustsFontSizeToFit>{headline}</Text>
              <Text style={T.strong}>{tie ? reason[tie] : 'Es quien mejor conoce a sus amigos'}</Text>
            </Animated.View>
          ) : (
            <Text style={styles.winner}>Y ganó…</Text>
          )}
        </View>

        <View style={styles.podium}>
          {podium.map(i => <Pillar key={ranked[i].id} player={ranked[i]} tag={tags[ranked[i].id]} place={i} />)}
          {celebrating && <Burst count={44} radius={280} />}
        </View>

        {ranked.slice(3).map((player, i) => (
          <Animated.View key={player.id} entering={FadeInDown.delay(WINNER_AT + 400 + i * 90)} style={styles.row}>
            <Text style={styles.rowPlace}>{i + 4}</Text>
            <Avatar tag={tags[player.id]} color={player.color} size={34} />
            <Text style={[styles.rowName, player.name.length > 14 && styles.longRowName]} numberOfLines={2}>{player.name}</Text>
            <Text style={styles.rowScore}>{player.score}</Text>
          </Animated.View>
        ))}

        {awards.map((award, i) => (
          <Animated.View key={award.title} entering={FadeInDown.delay(WINNER_AT + 700 + i * 140)} style={styles.award}>
            <Feather name={award.icon} size={24} color={C.yellow} />
            <View style={{ flex: 1 }}>
              <Text style={styles.awardTitle}>{award.title}</Text>
              <Text style={styles.awardDetail}>{award.detail}</Text>
            </View>
          </Animated.View>
        ))}
      </ScrollView>
      <View style={styles.buttons}>
        <Button label="Revancha" icon="repeat" onPress={startGame} disabled={!celebrating || starting} sound="shuffle" />
        <View style={styles.pair}>
          <Button label="Cambiar jugadores" onPress={onLobby} disabled={!celebrating} color={C.bone} small style={{ flex: 1.5 }} />
          <Button label="Inicio" onPress={onExit} disabled={!celebrating} color={C.bone} small style={{ flex: 1 }} />
        </View>
      </View>
    </Screen>
  );
};

const styles = StyleSheet.create({
  top: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, paddingVertical: 8 },
  scroll: { paddingBottom: 12 },
  header: { minHeight: 86, justifyContent: 'center' },
  winner: { fontFamily: FONT.display, textTransform: 'uppercase', fontSize: 42, lineHeight: 52, paddingTop: 6, color: C.yellow, textAlign: 'center', ...titleShadow },
  longWinner: { fontSize: 30, lineHeight: 37 },
  podium: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: 8, height: 312, marginBottom: 14 },
  column: { flex: 1, maxWidth: 120, alignItems: 'center' },
  crown: { fontSize: 32, lineHeight: 40 },
  pillarName: { fontFamily: FONT.bold, fontSize: 15, lineHeight: 24, color: C.white, alignSelf: 'stretch', textAlign: 'center' },
  longPillarName: { fontSize: 13, lineHeight: 17 },
  pillar: { width: '100%', borderTopLeftRadius: 16, borderTopRightRadius: 16, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  place: { alignSelf: 'stretch', textAlign: 'center', fontFamily: FONT.display, textTransform: 'uppercase', fontSize: 30, lineHeight: 38, paddingTop: 6, color: C.ink },
  pillarScore: { alignSelf: 'stretch', textAlign: 'center', fontFamily: FONT.bold, fontSize: 16, lineHeight: 22, color: C.ink },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.bone, borderRadius: 16, borderWidth: OUTLINE, borderColor: C.ink, paddingHorizontal: 12, paddingVertical: 6, marginBottom: 6 },
  rowPlace: { fontFamily: FONT.display, textTransform: 'uppercase', fontSize: 18, lineHeight: 24, paddingTop: 4, color: C.ink, width: 24, textAlign: 'center' },
  rowName: { flex: 1, fontFamily: FONT.bold, fontSize: 16, color: C.ink },
  longRowName: { fontSize: 13, lineHeight: 16 },
  rowScore: { fontFamily: FONT.display, textTransform: 'uppercase', fontSize: 20, lineHeight: 26, paddingTop: 4, color: C.ink, minWidth: 60, textAlign: 'right' },
  award: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 8, paddingHorizontal: 12 },
  awardTitle: { fontFamily: FONT.display, textTransform: 'uppercase', fontSize: 18, lineHeight: 24, paddingTop: 3, color: C.yellow },
  awardDetail: { fontFamily: FONT.body, fontSize: 14, lineHeight: 20, color: C.white },
  buttons: { gap: 8, paddingTop: 8 },
  pair: { flexDirection: 'row', gap: 10 },
});

export default FinalScreen;
