import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { POINTS } from '../game/logic';
import Button from '../ui/Button';
import Screen from '../ui/Screen';
import TopBar from '../ui/TopBar';
import { C, FONT, OUTLINE } from '../ui/theme';

const STEPS = [
  'Siéntense en círculo y anoten los nombres en ese mismo orden.',
  'Quien parte mira cuatro imágenes y elige su favorita en secreto.',
  'El teléfono da la vuelta: cada uno intenta adivinar cuál eligió.',
  'Al volver donde quien eligió, lo pone al centro y se revela la respuesta.',
  'Después elige la persona de al lado. Con 2 a 5 jugadores, cada uno elige 3 veces; con 6 o más, 2 veces.',
];

const SCORES: [keyof typeof Feather.glyphMap, string, string][] = [
  ['check', 'Acertar', `+${POINTS.hit}`],
  ['clock', 'Responder rápido', `hasta +${POINTS.speedMax}`],
  ['star', 'Ser la única persona que acierta', `+${POINTS.onlyOne}`],
  ['trending-up', 'Aciertos seguidos', `+${POINTS.streakStep} a +${POINTS.streakMax}`],
  ['heart', 'Que acierten tu elección', `+${POINTS.chooserPerHit} cada uno`],
  ['zap', 'Doble o nada, una vez por partida', `x2 o −${Math.abs(POINTS.doubleMiss)}`],
];

const RulesScreen = ({ navigation }: { navigation: any }) => (
  <Screen color={C.yellow} darkText>
    <TopBar left={{ icon: 'arrow-left', label: 'Volver', onPress: () => navigation.goBack() }} title="Cómo se juega" darkText />
    <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
      {STEPS.map((text, i) => (
        <View key={text} style={styles.step}>
          <View style={styles.number}><Text style={styles.numberText}>{i + 1}</Text></View>
          <Text style={styles.text}>{text}</Text>
        </View>
      ))}
      <Text style={styles.title}>Puntos</Text>
      <View style={styles.table}>
        {SCORES.map(([icon, label, points], i) => (
          <View key={label} style={[styles.score, i > 0 && styles.divider]}>
            <Feather name={icon} size={20} color={C.ink} />
            <Text style={styles.scoreLabel}>{label}</Text>
            <Text style={styles.points}>{points}</Text>
          </View>
        ))}
      </View>
      <Text style={[styles.text, { flex: 0, marginTop: 12 }]}>Si dos empatan, gana quien acertó más veces. Si siguen iguales, quien respondió más rápido.</Text>
    </ScrollView>
    <Button label="Entendido" onPress={() => navigation.goBack()} color={C.red} textColor={C.white} style={{ marginTop: 8 }} />
  </Screen>
);

const styles = StyleSheet.create({
  scroll: { paddingVertical: 10 },
  step: { flexDirection: 'row', gap: 14, alignItems: 'center', marginBottom: 14 },
  number: { width: 42, height: 42, borderRadius: 21, backgroundColor: C.red, borderWidth: OUTLINE, borderColor: C.ink, alignItems: 'center', justifyContent: 'center' },
  numberText: { fontFamily: FONT.display, textTransform: 'uppercase', fontSize: 20, lineHeight: 26, paddingTop: 4, color: C.white },
  text: { flex: 1, fontFamily: FONT.body, fontSize: 16, lineHeight: 23, color: C.ink },
  title: { fontFamily: FONT.display, textTransform: 'uppercase', fontSize: 24, lineHeight: 32, paddingTop: 4, color: C.ink, marginTop: 8, marginBottom: 8 },
  table: { backgroundColor: C.bone, borderRadius: 22, borderWidth: OUTLINE, borderColor: C.ink, paddingHorizontal: 14 },
  score: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52 },
  divider: { borderTopWidth: 1, borderTopColor: 'rgba(15,42,48,0.18)' },
  scoreLabel: { flex: 1, fontFamily: FONT.body, fontSize: 15, lineHeight: 20, color: C.ink },
  points: { minWidth: 96, textAlign: 'right', fontFamily: FONT.bold, fontSize: 15, color: C.ink },
});

export default RulesScreen;
