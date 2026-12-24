import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { playEffect } from '../audio/sound';
import SettingsModal from './SettingsModal';
import { C, FONT, OUTLINE } from './theme';

interface IconButtonProps { icon: keyof typeof Feather.glyphMap; label: string; onPress: () => void }

export const IconButton = ({ icon, label, onPress }: IconButtonProps) => (
  <Pressable
    style={({ pressed }) => [styles.icon, pressed && styles.pressed]}
    onPress={() => { playEffect('tap'); onPress(); }}
    hitSlop={8}
    accessibilityRole="button"
    accessibilityLabel={label}
  >
    <Feather name={icon} size={21} color={C.ink} />
  </Pressable>
);

export const SoundButton = () => {
  const [open, setOpen] = useState(false);
  return (
    <>
      <IconButton icon="music" label="Sonido y música" onPress={() => setOpen(true)} />
      <SettingsModal visible={open} onClose={() => setOpen(false)} />
    </>
  );
};

interface Props {
  left: IconButtonProps;
  title?: string;
  progress?: { value: number; total: number };
  darkText?: boolean;
}

const TopBar: React.FC<Props> = ({ left, title, progress, darkText }) => (
  <View style={styles.bar}>
    <IconButton {...left} />
    <View style={styles.middle}>
      {!!title && <Text style={[styles.title, darkText && { color: C.ink }]} numberOfLines={1}>{title}</Text>}
      {progress && (
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${(progress.value / progress.total) * 100}%` }]} />
        </View>
      )}
    </View>
    <SoundButton />
  </View>
);

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 8 },
  middle: { flex: 1, alignItems: 'center', gap: 5 },
  title: { alignSelf: 'stretch', textAlign: 'center', fontFamily: FONT.bold, fontSize: 15, color: C.white },
  track: { width: '100%', maxWidth: 210, height: 12, borderRadius: 6, borderWidth: 2, borderColor: C.ink, backgroundColor: 'rgba(15,42,48,0.35)', overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: C.yellow },
  icon: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.bone, borderWidth: OUTLINE, borderColor: C.ink, alignItems: 'center', justifyContent: 'center' },
  pressed: { transform: [{ scale: 0.92 }] },
});

export default TopBar;
