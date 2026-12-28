import React, { useRef, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { Feather } from '@expo/vector-icons';
import Animated, { FadeOut, LinearTransition, ZoomIn } from 'react-native-reanimated';
import { playEffect, vibrate } from '../audio/sound';
import { DECKS, MAX_NAME, MAX_PLAYERS, MIN_PLAYERS, playerTags, roundsPerPlayer } from '../game/logic';
import { useGameStore } from '../store/gameStore';
import { useSettingsStore } from '../store/settingsStore';
import Avatar from '../ui/Avatar';
import Button from '../ui/Button';
import Screen from '../ui/Screen';
import Table from '../ui/Table';
import TopBar from '../ui/TopBar';
import { C, FONT, OUTLINE } from '../ui/theme';

const LobbyScreen = ({ navigation }: { navigation: any }) => {
  const { players, concepts, starting, addPlayer, removePlayer, movePlayer, cycleColor, startGame, playable } = useGameStore();
  const { decks, update } = useSettingsStore();
  const [name, setName] = useState('');
  const typed = useRef(''); // Lo que muestra el campo, tal cual
  const leftover = useRef(''); // Nombre recién agregado que el campo quizás aún no borra
  const { height } = useWindowDimensions();

  // El campo se vacía con un pequeño retraso: si ya se escribe el siguiente nombre, llega pegado al anterior
  const handleType = (text: string) => {
    typed.current = text;
    if (text.length <= leftover.current.length || !text.startsWith(leftover.current)) leftover.current = '';
    setName(text.slice(leftover.current.length).slice(0, MAX_NAME));
  };

  // Usa el texto del propio campo: el estado puede ir un paso atrás si se escribe rápido
  const handleAdd = (text: string) => {
    const clean = (text.startsWith(leftover.current) ? text.slice(leftover.current.length) : text).trim().slice(0, MAX_NAME);
    if (!clean) return;
    if (useGameStore.getState().players.some(p => p.name.toLowerCase() === clean.toLowerCase())) {
      Alert.alert('Ese nombre ya está', 'Agrégale el apellido o un apodo para distinguirlos.');
      return;
    }
    addPlayer(clean);
    leftover.current = text;
    setName('');
    playEffect('select');
    vibrate(30);
  };

  const handleStart = async () => {
    if (await startGame()) {
      navigation.navigate('Game');
    } else {
      Alert.alert('Sin conexión', 'Para jugar sin internet, primero conéctate y toca «Jugar sin internet» en el inicio.');
    }
  };

  const toggleDeck = (id: string) => {
    playEffect('tap');
    const next = decks.includes(id) ? decks.filter(d => d !== id) : [...decks, id];
    update({ decks: next.length === DECKS.length ? [] : next });
  };

  const turns = players.length * roundsPerPlayer(players.length);
  const available = playable().length;
  const willRepeat = concepts.length > 0 && players.length >= MIN_PLAYERS && available < turns;
  const tags = playerTags(players);
  const full = players.length >= MAX_PLAYERS;

  return (
    <Screen color={C.yellow} darkText>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <TopBar left={{ icon: 'arrow-left', label: 'Volver', onPress: () => navigation.goBack() }} title={`${players.length} en la mesa`} darkText />

        <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <View style={{ alignItems: 'center' }}><Table players={players} size={Math.min(250, height * 0.3)} /></View>
          <Text style={styles.hint}>
            {players.length < MIN_PLAYERS
              ? 'Agrega al menos 2 jugadores, en el orden en que están sentados.'
              : 'El teléfono pasa de uno en uno hacia la izquierda. Que este orden sea el de la mesa.'}
          </Text>

          <View style={styles.inputRow}>
            <TextInput
              style={styles.input}
              placeholder={full ? `Máximo ${MAX_PLAYERS} jugadores` : 'Nombre'}
              placeholderTextColor="#5E7276"
              value={name}
              onChangeText={handleType}
              onSubmitEditing={e => handleAdd(e.nativeEvent.text)}
              submitBehavior="submit"
              editable={!full}
              autoCorrect={false}
              accessibilityLabel="Nombre del jugador"
            />
            <Button label="Agregar" onPress={() => handleAdd(typed.current)} disabled={full || !name.trim()} color={C.blue} textColor={C.white} small sound="select" style={{ width: 118 }} />
          </View>

          {players.map((player, i) => (
            <Animated.View key={player.id} style={styles.player} entering={ZoomIn.duration(200)} exiting={FadeOut.duration(120)} layout={LinearTransition.springify().damping(16)}>
              <Pressable onPress={() => { cycleColor(player.id); playEffect('select'); }} hitSlop={6} accessibilityRole="button" accessibilityLabel={`Cambiar color de ${player.name}`}>
                <Avatar tag={tags[player.id]} color={player.color} />
              </Pressable>
              <Text style={[styles.playerName, player.name.length > 11 && styles.longName]} numberOfLines={2}>{player.name}</Text>
              <RowButton icon="chevron-up" label={`Subir a ${player.name}`} disabled={i === 0} onPress={() => movePlayer(i, -1)} />
              <RowButton icon="chevron-down" label={`Bajar a ${player.name}`} disabled={i === players.length - 1} onPress={() => movePlayer(i, 1)} />
              <RowButton icon="x" label={`Quitar a ${player.name}`} onPress={() => removePlayer(player.id)} />
            </Animated.View>
          ))}

          <Text style={styles.section}>¿Con qué preguntas?</Text>
          <View style={styles.decks}>
            <Chip label="Todas" chosen={decks.length === 0} onPress={() => { playEffect('tap'); update({ decks: [] }); }} />
            {DECKS.map(deck => <Chip key={deck.id} label={deck.label} chosen={decks.includes(deck.id)} onPress={() => toggleDeck(deck.id)} />)}
          </View>
          {willRepeat && <Text style={styles.warning}>Hay {available} preguntas para {turns} turnos: algunas se repetirán. Suma otro tema.</Text>}
        </ScrollView>

        <Button
          label={starting ? 'Repartiendo cartas…' : 'Empezar'}
          onPress={handleStart}
          disabled={players.length < MIN_PLAYERS || starting}
          color={C.red}
          textColor={C.white}
          sound="shuffle"
          style={{ marginTop: 8 }}
        />
      </KeyboardAvoidingView>
    </Screen>
  );
};

const RowButton = ({ icon, label, onPress, disabled }: { icon: keyof typeof Feather.glyphMap; label: string; onPress: () => void; disabled?: boolean }) => (
  <Pressable onPress={() => { playEffect('tap'); onPress(); }} disabled={disabled} style={[styles.rowButton, disabled && { opacity: 0.25 }]} accessibilityRole="button" accessibilityLabel={label}>
    <Feather name={icon} size={24} color={C.ink} />
  </Pressable>
);

const Chip = ({ label, chosen, onPress }: { label: string; chosen: boolean; onPress: () => void }) => (
  <Pressable onPress={onPress} style={[styles.chip, chosen && styles.chipChosen]} accessibilityRole="checkbox" accessibilityState={{ checked: chosen }}>
    <Text style={[styles.chipText, chosen && { color: C.white }]}>{`\u00A0${label}\u00A0`}</Text>
  </Pressable>
);

const styles = StyleSheet.create({
  scroll: { paddingTop: 4, paddingBottom: 16 },
  hint: { fontFamily: FONT.body, fontSize: 15, lineHeight: 21, color: C.ink, textAlign: 'center', marginVertical: 10, paddingHorizontal: 8 },
  inputRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginBottom: 10 },
  input: { flex: 1, minWidth: 0, height: 52, borderRadius: 16, borderWidth: OUTLINE, borderColor: C.ink, backgroundColor: C.white, paddingHorizontal: 16, fontFamily: FONT.bold, fontSize: 17, color: C.ink },
  player: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.bone, borderRadius: 18, borderWidth: OUTLINE, borderColor: C.ink, paddingLeft: 10, paddingVertical: 5, marginBottom: 8 },
  playerName: { flex: 1, fontFamily: FONT.bold, fontSize: 17, color: C.ink, marginLeft: 12 },
  longName: { fontSize: 15, lineHeight: 19 },
  rowButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  section: { fontFamily: FONT.display, textTransform: 'uppercase', fontSize: 20, lineHeight: 26, paddingTop: 4, color: C.ink, marginTop: 12, marginBottom: 8 },
  decks: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 10, borderRadius: 22, borderWidth: OUTLINE, borderColor: C.ink, backgroundColor: C.bone },
  chipChosen: { backgroundColor: C.ink },
  chipText: { fontFamily: FONT.bold, fontSize: 14, color: C.ink },
  warning: { fontFamily: FONT.bold, fontSize: 14, lineHeight: 20, color: '#A3160F', marginTop: 10 },
});

export default LobbyScreen;
