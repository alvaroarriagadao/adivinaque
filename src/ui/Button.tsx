import React, { useRef, useState } from 'react';
import { PixelRatio, Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { Feather } from '@expo/vector-icons';
import { EffectName, playEffect } from '../audio/sound';
import { C, FONT, OUTLINE } from './theme';

const DEPTH = 7;

// Ancho de cada letra respecto del tamaño de la fuente (LuckiestGuy en mayúsculas)
const WIDE = 'MWÑ';
const NARROW = "IÍ1.,:;!¡' ()";
const textWidth = (text: string) => [...text].reduce((sum, c) => sum + (WIDE.includes(c) ? 0.9 : NARROW.includes(c) ? 0.36 : 0.66), 0.5);

interface Props {
  label: string;
  onPress: () => void;
  color?: string;
  textColor?: string;
  icon?: keyof typeof Feather.glyphMap;
  small?: boolean;
  disabled?: boolean;
  sound?: EffectName;
  style?: StyleProp<ViewStyle>;
}

/** Botón con volumen: se hunde al tocarlo e ignora los toques dobles. */
const Button: React.FC<Props> = ({ label, onPress, color = C.yellow, textColor = C.ink, icon, small, disabled, sound = 'tap', style }) => {
  const down = useSharedValue(0);
  const lastPress = useRef(0);
  const [width, setWidth] = useState(0);
  // Algunos Android dibujan el texto más ancho de lo que lo miden y se comen la última palabra.
  // Por eso el ancho y el tamaño del texto se calculan aquí, dejando holgura.
  const text = label.toLocaleUpperCase('es');
  const ems = textWidth(text);
  const wanted = (small ? 17 : 22) * Math.min(PixelRatio.getFontScale(), 1.2);
  const space = width - 2 * (OUTLINE + (small ? 6 : 18)) - (icon ? (small ? 17 + 6 : 22 + 10) : 0);
  const fontSize = width ? Math.max(9, Math.min(wanted, space / ems)) : small ? 12 : 15;
  const lineHeight = Math.ceil(fontSize * 1.35);
  const face = useAnimatedStyle(() => ({ transform: [{ translateY: down.value * DEPTH }] }));

  const handlePress = () => {
    const now = Date.now();
    if (now - lastPress.current < 500) return;
    lastPress.current = now;
    playEffect(sound);
    onPress();
  };

  return (
    <Pressable
      onPressIn={() => { down.value = withTiming(1, { duration: 60 }); }}
      onPressOut={() => { down.value = withSpring(0, { damping: 9, stiffness: 320 }); }}
      onPress={handlePress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      style={[disabled && styles.disabled, style]}
    >
      <View onLayout={e => setWidth(e.nativeEvent.layout.width)} style={[styles.base, small && styles.baseSmall]}>
        <Animated.View style={[styles.face, small && styles.faceSmall, { backgroundColor: color }, face]}>
          <View style={styles.shine} />
          {icon && <Feather name={icon} size={small ? 17 : 22} color={textColor} />}
          <Text style={[styles.label, { color: textColor, fontSize, lineHeight, paddingTop: fontSize * 0.22, width: Math.ceil(ems * fontSize) }]} numberOfLines={1} allowFontScaling={false}>
            {text}
          </Text>
        </Animated.View>
      </View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  disabled: { opacity: 0.45 },
  base: { backgroundColor: C.ink, borderRadius: 22, paddingBottom: DEPTH },
  baseSmall: { borderRadius: 16 },
  face: {
    minHeight: 60, borderRadius: 22, borderWidth: OUTLINE, borderColor: C.ink, paddingHorizontal: 18,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, overflow: 'hidden',
  },
  faceSmall: { minHeight: 48, borderRadius: 16, paddingHorizontal: 6, gap: 6 },
  shine: { position: 'absolute', top: 4, left: 10, right: 10, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.35)' },
  label: { fontFamily: FONT.display, textAlign: 'center' },
});

export default Button;
