import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

interface Props {
  size: number;
  colors: string[]; // Un color por sector; 'transparent' deja un hueco
  secondsPerTurn?: number;
}

/** Rayos de fondo que giran lento. */
const Rays: React.FC<Props> = ({ size, colors, secondsPerTurn = 40 }) => {
  const reduced = useReducedMotion();
  const angle = useSharedValue(0);
  const radius = size / 2;
  // Un pelo más ancho para que no se vean uniones entre sectores
  const half = radius * Math.tan(Math.PI / colors.length) + 0.6;

  useEffect(() => {
    if (!reduced) angle.value = withRepeat(withTiming(360, { duration: secondsPerTurn * 1000, easing: Easing.linear }), -1, false);
  }, [reduced]);

  const spin = useAnimatedStyle(() => ({ transform: [{ rotate: `${angle.value}deg` }] }));

  return (
    <View pointerEvents="none" style={{ width: size, height: size }}>
      <Animated.View style={[StyleSheet.absoluteFill, spin]}>
        {colors.map((color, i) => color !== 'transparent' && (
          <View key={i} style={[StyleSheet.absoluteFill, { transform: [{ rotate: `${(i + 0.5) * (360 / colors.length)}deg` }] }]}>
            <View
              style={{
                position: 'absolute', top: 0, left: radius - half, width: 0, height: 0,
                borderLeftWidth: half, borderRightWidth: half, borderTopWidth: radius,
                borderLeftColor: 'transparent', borderRightColor: 'transparent', borderTopColor: color,
              }}
            />
          </View>
        ))}
      </Animated.View>
    </View>
  );
};

export default React.memo(Rays);
