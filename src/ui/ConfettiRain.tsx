import React, { useEffect, useMemo } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withTiming } from 'react-native-reanimated';
import { C } from './theme';

const COLORS = [C.yellow, C.red, C.blue, C.green, C.peach, C.white];

const Strip = ({ index, width, height }: { index: number; width: number; height: number }) => {
  const fall = useSharedValue(0);
  const p = useMemo(() => ({
    left: Math.random() * width, size: 7 + Math.random() * 8, sway: 14 + Math.random() * 30,
    turns: 2 + Math.random() * 4, duration: 3200 + Math.random() * 2600, delay: Math.random() * 3200,
  }), []);
  useEffect(() => {
    fall.value = withDelay(p.delay, withRepeat(withTiming(1, { duration: p.duration, easing: Easing.linear }), -1, false));
  }, []);
  const style = useAnimatedStyle(() => ({
    transform: [
      { translateY: -30 + (height + 60) * fall.value },
      { translateX: Math.sin(fall.value * Math.PI * p.turns) * p.sway },
      { rotate: `${fall.value * 360 * p.turns}deg` },
    ],
  }));
  return <Animated.View style={[styles.strip, { left: p.left, width: p.size, height: p.size * 1.7, backgroundColor: COLORS[index % COLORS.length] }, style]} />;
};

const ConfettiRain = () => {
  const { width, height } = useWindowDimensions();
  if (useReducedMotion()) return null;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {Array.from({ length: 36 }, (_, i) => <Strip key={i} index={i} width={width} height={height} />)}
    </View>
  );
};

const styles = StyleSheet.create({ strip: { position: 'absolute', top: 0, borderRadius: 2 } });

export default ConfettiRain;
