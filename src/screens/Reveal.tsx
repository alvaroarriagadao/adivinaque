import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, ZoomIn } from 'react-native-reanimated';
import { duckMusic, playEffect, stopEffect, vibrate } from '../audio/sound';
import { playerTags, rankPlayers } from '../game/logic';
import { useGameStore } from '../store/gameStore';
import Avatar from '../ui/Avatar';
import Burst from '../ui/Burst';
import Button from '../ui/Button';
import CardGrid from '../ui/CardGrid';
import OptionCard from '../ui/OptionCard';
import Screen from '../ui/Screen';
import { C, FONT, OUTLINE, T } from '../ui/theme';
import GameBar from './GameBar';

type Stage = 'votes' | 'suspense' | 'shown' | 'scores';

const HOPS = 13;

const RevealScreen = ({ onExit }: { onExit: () => void }) => {
  const { players, chooserIndex, round, choice, guesses, results, step, turn, totalTurns, nextTurn } = useGameStore();
  const [stage, setStage] = useState<Stage>('votes');
  const [votes, setVotes] = useState(0);
  const [lit, setLit] = useState(-1);
  const [ready, setReady] = useState(false); // Las cuatro cartas ya están boca arriba
  const shown = useRef(0);

  const chooser = players[chooserIndex];
  const next = players[(chooserIndex + 1) % players.length];
  const ranked = useMemo(() => rankPlayers(players), [players]);
  const tags = useMemo(() => playerTags(players), [players]);
  const hits = results.filter(r => r.correct).length;

  // Con mala señal no espera más de 5 s
  useEffect(() => {
    const timer = setTimeout(() => setReady(true), 5000);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!ready || !round || !choice) return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const at = (ms: number, action: () => void) => timers.push(setTimeout(action, ms));
    const answer = round.options.findIndex(o => o.uri === choice.uri);

    // 1. Caen los votos sobre las cartas
    duckMusic(true);
    const gap = Math.min(330, 2200 / guesses.length);
    guesses.forEach((_, i) => at(900 + i * gap, () => { setVotes(i + 1); playEffect('select'); }));

    // 2. La luz salta entre las cartas y frena en la elegida
    let time = 900 + guesses.length * gap + 500;
    at(time, () => { setStage('suspense'); playEffect('drumroll'); });
    let previous = -1;
    for (let i = 0; i < HOPS; i++) {
      const others = [0, 1, 2, 3].filter(n => n !== previous && (i < HOPS - 2 || n !== answer));
      const card = i === HOPS - 1 ? answer : others[Math.floor(Math.random() * others.length)];
      previous = card;
      at(time, () => setLit(card));
      time += 95 + 230 * Math.pow(i / HOPS, 2.5);
    }

    // 3. Explosión, y después los puntos
    time += 250;
    at(time, () => { setStage('shown'); stopEffect('drumroll'); playEffect('reveal'); vibrate([0, 90, 60, 180]); });
    at(time + 1300, () => { setStage('scores'); playEffect(hits ? 'correct' : 'wrong'); });
    ranked.forEach((p, i) => {
      if (results.find(r => r.playerId === p.id)?.points) at(time + 1700 + i * 130, () => playEffect('coin'));
    });
    at(time + 2300, () => duckMusic(false));

    return () => {
      timers.forEach(clearTimeout);
      stopEffect('drumroll');
      duckMusic(false);
    };
  }, [ready]);

  if (!round || !choice) return null;

  const revealed = stage === 'shown' || stage === 'scores';
  const title = !revealed
    ? `¿Qué eligió ${chooser.name}?`
    : hits === 0 ? `¡Nadie conoce a ${chooser.name}!`
    : hits === guesses.length && hits > 1 ? `¡Todos conocen a ${chooser.name}!`
    : choice.nombre ? `¡${choice.nombre}!` : '¡Esta era!';

  return (
    <Screen color={chooser.color}>
      <GameBar onExit={onExit} />
      <Animated.Text key={revealed ? 'b' : 'a'} entering={ZoomIn.springify().damping(10)} style={[T.title, styles.title, title.length > 22 && styles.longTitle]} numberOfLines={2} adjustsFontSizeToFit>{title}</Animated.Text>
      <View style={stage === 'scores' ? styles.gridSmall : styles.grid}>
        <CardGrid
          options={round.options}
          renderCard={(option, size, i) => (
            <OptionCard
              option={option}
              size={size}
              index={i}
              onShown={() => { shown.current += 1; if (shown.current === round.options.length) setReady(true); }}
              state={revealed ? (option.uri === choice.uri ? 'winner' : 'dimmed') : stage === 'suspense' && lit === i ? 'lit' : 'idle'}
            >
              {revealed && option.uri === choice.uri && <Burst />}
              <View style={styles.voters} pointerEvents="none">
                {guesses.slice(0, votes).filter(g => g.uri === option.uri).map(g => {
                  const voter = players.find(p => p.id === g.playerId)!;
                  return (
                    <Animated.View key={g.playerId} entering={ZoomIn.springify().damping(8)}>
                      <Avatar tag={tags[voter.id]} color={voter.color} size={Math.max(20, Math.min(34, Math.floor(size * 0.27)))} />
                    </Animated.View>
                  );
                })}
              </View>
            </OptionCard>
          )}
        />
      </View>

      {stage === 'scores' ? (
        <>
          <ScrollView style={styles.scores} contentContainerStyle={{ paddingBottom: 6 }} showsVerticalScrollIndicator={false}>
            {ranked.map((player, i) => {
              const result = results.find(r => r.playerId === player.id)!;
              return (
                <Animated.View key={player.id} entering={FadeInDown.delay(i * 130).duration(260)} style={[styles.row, result.correct && styles.rowHit]}>
                  <Avatar tag={tags[player.id]} color={player.color} size={34} />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.name, player.name.length > 11 && styles.longName]} numberOfLines={2}>{player.name}</Text>
                    <Text style={styles.detail} numberOfLines={3}>
                      {result.parts.length
                        ? result.parts.map(p => `${p.label} ${p.points > 0 ? '+' : '−'}${Math.abs(p.points)}`).join(', ')
                        : result.isChooser ? 'Nadie le achuntó a su elección' : result.double ? 'Perdió su doble' : 'No era esa'}
                    </Text>
                  </View>
                  <View style={styles.points}>
                    {result.points !== 0 && (
                      <Text style={[styles.gain, result.points < 0 && { color: C.red }]}>{result.points > 0 ? '+' : '−'}{Math.abs(result.points)}</Text>
                    )}
                    <Text style={styles.total}>{player.score}</Text>
                  </View>
                </Animated.View>
              );
            })}
          </ScrollView>
          <Animated.View entering={FadeIn.delay(700)}>
            <Button
              label={turn >= totalTurns ? '¿Quién ganó?' : turn % players.length === 0 ? 'Ver cómo van' : `Ahora elige ${next.name}`}
              icon={turn >= totalTurns ? 'award' : undefined}
              onPress={() => nextTurn(step)}
              sound="confirm"
              style={{ marginTop: 8 }}
            />
          </Animated.View>
        </>
      ) : (
        <Text style={[T.strong, styles.waiting]}>{round.concept.pregunta}</Text>
      )}
    </Screen>
  );
};

const styles = StyleSheet.create({
  title: { marginTop: 4, marginBottom: 10 },
  longTitle: { fontSize: 23, lineHeight: 29 },
  grid: { flex: 1, marginVertical: 6 },
  gridSmall: { height: '36%', marginBottom: 10 },
  voters: { position: 'absolute', left: 4, right: 2, top: 5, flexDirection: 'row', flexWrap: 'wrap', gap: 1 },
  waiting: { minHeight: 60, marginTop: 10 },
  scores: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.bone, borderRadius: 16, borderWidth: OUTLINE, borderColor: C.ink, paddingHorizontal: 10, paddingVertical: 6, marginBottom: 6 },
  rowHit: { backgroundColor: '#FFE08A' },
  name: { fontFamily: FONT.bold, fontSize: 15, lineHeight: 20, color: C.ink },
  longName: { fontSize: 13, lineHeight: 16 },
  detail: { fontFamily: FONT.body, fontSize: 12, lineHeight: 16, color: '#33494E' },
  points: { width: 66 },
  gain: { fontFamily: FONT.display, textTransform: 'uppercase', fontSize: 15, lineHeight: 20, paddingTop: 3, color: '#0B6B55', textAlign: 'right' },
  total: { fontFamily: FONT.display, textTransform: 'uppercase', fontSize: 22, lineHeight: 28, paddingTop: 4, color: C.ink, textAlign: 'right' },
});

export default RevealScreen;
