import React from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import Rays from './Rays';

const sectors = (color: string) => Array.from({ length: 24 }, (_, i) => (i % 2 ? 'transparent' : color));
const LIGHT = sectors('rgba(255,255,255,0.09)');
const DARK = sectors('rgba(15,42,48,0.07)');

interface Props {
  color: string;
  darkText?: boolean;
  children: React.ReactNode;
}

/** Fondo de color con rayos que giran lento. */
const Screen: React.FC<Props> = ({ color, darkText, children }) => {
  const { width, height } = useWindowDimensions();
  // Con SafeAreaView el margen superior a veces se perdía al montar una pantalla nueva
  const insets = useSafeAreaInsets();
  const size = Math.ceil(Math.hypot(width, height)) + 40;
  return (
    <View style={[styles.fill, { backgroundColor: color }]}>
      <View pointerEvents="none" style={{ position: 'absolute', left: (width - size) / 2, top: (height - size) / 2 }}>
        <Rays size={size} colors={darkText ? DARK : LIGHT} secondsPerTurn={90} />
      </View>
      <View style={[styles.content, { paddingTop: insets.top, paddingBottom: insets.bottom + 12 }]}>{children}</View>
      <StatusBar style={darkText ? 'dark' : 'light'} />
    </View>
  );
};

const styles = StyleSheet.create({
  fill: { flex: 1, overflow: 'hidden' },
  content: { flex: 1, paddingHorizontal: 18 },
});

export default Screen;
