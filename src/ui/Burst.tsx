import React, { useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, SharedValue, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { C } from './theme';

const COLORS = [C.yellow, C.red, C.blue, C.green, C.peach, C.white];

interface Piece { angle: number; distance: number; size: number; color: string; spin: number; square: boolean }

const Particle = ({ piece, progress }: { piece: Piece; progress: SharedValue<number> }) => {
  const style = useAnimatedStyle(() => {
    const p = progress.value;
    const reach = 1 - Math.pow(1 - p, 3);
    return {
      opacity: p < 0.7 ? 1 : (1 - p) / 0.3,
      transform: [
        { translateX: Math.cos(piece.angle) * piece.distance * reach },
        { translateY: Math.sin(piece.angle) * piece.distance * reach + 160 * p * p },
        { rotate: `${piece.spin * p}deg` },
        { scale: 1 - p * 0.4 },
      ],
    };
  });
  return (
    <Animated.View style={[styles.piece, { width: piece.size, height: piece.square ? piece.size : piece.size * 0.5, borderRadius: piece.square ? piece.size : 2, backgroundColor: piece.color }, style]} />
  );
};

/** Explosión de una sola vez desde el centro de su contenedor. */
const Burst: React.FC<{ count?: number; radius?: number }> = ({ count = 34, radius = 230 }) => {
  const progress = useSharedValue(0);
  const pieces = useMemo<Piece[]>(() => Array.from({ length: count }, (_, i) => ({
    angle: (i / count) * Math.PI * 2 + Math.random() * 0.4,
    distance: radius * (0.45 + Math.random() * 0.55),
    size: 9 + Math.random() * 11,
    color: COLORS[i % COLORS.length],
    spin: 200 + Math.random() * 600,
    square: i % 3 === 0,
  })), []);

  useEffect(() => { progress.value = withTiming(1, { duration: 1300, easing: Easing.linear }); }, []);
  const wave = useAnimatedStyle(() => ({ opacity: Math.max(0, 0.8 - progress.value * 2.2), transform: [{ scale: 0.3 + progress.value * 5 }] }));

  return (
    <View pointerEvents="none" style={styles.center}>
      <Animated.View style={[styles.wave, wave]} />
      {pieces.map((piece, i) => <Particle key={i} piece={piece} progress={progress} />)}
    </View>
  );
};

const styles = StyleSheet.create({
  center: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center', zIndex: 20 },
  piece: { position: 'absolute' },
  wave: { position: 'absolute', width: 90, height: 90, borderRadius: 45, borderWidth: 6, borderColor: C.white },
});

export default Burst;
