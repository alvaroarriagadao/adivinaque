import React, { useEffect, useRef, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { interpolate, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { Feather } from '@expo/vector-icons';
import { Option } from '../game/logic';
import { playEffect } from '../audio/sound';
import { localUri } from '../store/offlineStore';
import Logo from './Logo';
import { C, FONT, OUTLINE, fitBold } from './theme';

export const LABEL_HEIGHT = 28;
const MAX_RETRIES = 3;

interface Props {
  option: Option;
  size: number;
  index: number;
  state?: 'idle' | 'selected' | 'dimmed' | 'lit' | 'winner';
  onPress?: () => void;
  onShown?: () => void; // La imagen ya se ve (o no se pudo cargar)
  children?: React.ReactNode;
}

/** Carta que parte boca abajo y se voltea sola cuando su imagen terminó de cargar. */
const OptionCard: React.FC<Props> = ({ option, size, index, state = 'idle', onPress, onShown, children }) => {
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);
  const shown = useRef(false);
  const retry = useRef<ReturnType<typeof setTimeout>>(undefined);
  const turn = useSharedValue(0); // 0 boca abajo, 1 boca arriba
  const scale = useSharedValue(1);
  const fade = useSharedValue(1);

  useEffect(() => () => clearTimeout(retry.current), []);

  const reveal = () => {
    if (shown.current) return;
    shown.current = true;
    turn.value = withDelay(index * 110, withTiming(1, { duration: 380 }));
    setTimeout(() => playEffect('flip'), index * 110 + 120);
    onShown?.();
  };

  const handleError = () => {
    if (attempt < MAX_RETRIES) {
      retry.current = setTimeout(() => setAttempt(n => n + 1), 700 * (attempt + 1));
    } else {
      setFailed(true);
      reveal();
    }
  };

  useEffect(() => {
    fade.value = withTiming(state === 'dimmed' ? 0.4 : 1, { duration: 180 });
    if (state === 'selected') scale.value = withSequence(withTiming(1.07, { duration: 90 }), withSpring(1.03, { damping: 7, stiffness: 260 }));
    else if (state === 'lit') scale.value = withTiming(1.05, { duration: 70 });
    else if (state === 'winner') scale.value = withSequence(withTiming(1.18, { duration: 130 }), withSpring(1.05, { damping: 6, stiffness: 190 }));
    else scale.value = withTiming(state === 'dimmed' ? 0.95 : 1, { duration: 140 });
  }, [state]);

  const outer = useAnimatedStyle(() => ({ opacity: fade.value, transform: [{ scale: scale.value }] }));
  const front = useAnimatedStyle(() => ({
    opacity: turn.value > 0.5 ? 1 : 0,
    transform: [{ perspective: 900 }, { rotateY: `${interpolate(turn.value, [0, 1], [180, 360])}deg` }],
  }));
  const back = useAnimatedStyle(() => ({
    opacity: turn.value > 0.5 ? 0 : 1,
    transform: [{ perspective: 900 }, { rotateY: `${interpolate(turn.value, [0, 1], [0, 180])}deg` }],
  }));

  const highlighted = state === 'selected' || state === 'lit' || state === 'winner';
  const height = size + (option.nombre ? LABEL_HEIGHT : 0);

  return (
    <Animated.View style={[{ width: size, height, zIndex: state === 'winner' ? 10 : 1 }, outer]}>
      <Pressable
        onPress={onPress}
        disabled={!onPress}
        style={StyleSheet.absoluteFill}
        accessibilityRole={onPress ? 'button' : 'image'}
        accessibilityLabel={option.nombre || `Imagen ${index + 1}`}
        accessibilityState={{ selected: state === 'selected' }}
      >
        <Animated.View style={[styles.card, styles.back, back]}><Logo size={Math.round(size * 0.66)} border={3} /></Animated.View>
        <Animated.View style={[styles.card, highlighted && styles.highlighted, front]}>
          {failed ? (
            <View style={styles.missing}>
              <Feather name="wifi-off" size={30} color={C.ink} />
              <Text style={styles.missingText}>No se pudo cargar</Text>
            </View>
          ) : (
            <Image key={attempt} source={{ uri: attempt === 0 ? localUri(option.uri) : option.uri }} style={styles.image} onLoad={reveal} onError={handleError} fadeDuration={0} />
          )}
          {!!option.nombre && (
            <Text style={[styles.name, { fontSize: fitBold(option.nombre, size - 14, 13, 6) }]} numberOfLines={1} allowFontScaling={false}>{option.nombre}</Text>
          )}
        </Animated.View>
        {state === 'selected' && <View style={styles.check}><Feather name="check" size={24} color={C.ink} /></View>}
      </Pressable>
      {children}
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  card: { ...StyleSheet.absoluteFillObject, borderRadius: 20, borderWidth: OUTLINE, borderColor: C.ink, backgroundColor: C.white, overflow: 'hidden', backfaceVisibility: 'hidden' },
  back: { backgroundColor: C.yellow, alignItems: 'center', justifyContent: 'center' },
  highlighted: { borderColor: C.yellow, borderWidth: 5 },
  image: { flex: 1, resizeMode: 'cover' },
  name: { height: LABEL_HEIGHT - 4, lineHeight: LABEL_HEIGHT - 5, fontFamily: FONT.bold, fontSize: 13, color: C.ink, textAlign: 'center', paddingHorizontal: 2 },
  missing: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 6 },
  missingText: { fontFamily: FONT.body, fontSize: 12, color: C.ink },
  check: { position: 'absolute', top: -8, right: -8, width: 40, height: 40, borderRadius: 20, backgroundColor: C.yellow, borderWidth: OUTLINE, borderColor: C.ink, alignItems: 'center', justifyContent: 'center' },
});

export default OptionCard;
