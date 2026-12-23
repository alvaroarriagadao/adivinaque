import React, { useRef } from 'react';
import { Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { Feather } from '@expo/vector-icons';
import { EffectName, playEffect } from '../audio/sound';
import { C, FONT, OUTLINE } from './theme';

const DEPTH = 7;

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
      <View style={[styles.base, small && styles.baseSmall]}>
        <Animated.View style={[styles.face, small && styles.faceSmall, { backgroundColor: color }, face]}>
          <View style={styles.shine} />
          {icon && <Feather name={icon} size={small ? 17 : 22} color={textColor} />}
          <Text style={[styles.label, label.length > 24 && styles.labelLong, small && styles.labelSmall, { color: textColor }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
            {label}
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
  label: { fontFamily: FONT.display, textTransform: 'uppercase', fontSize: 22, lineHeight: 28, paddingTop: 5, flexShrink: 1 },
  labelLong: { fontSize: 15, lineHeight: 21 },
  labelSmall: { fontSize: 14, lineHeight: 20, paddingTop: 4 },
});

export default Button;
