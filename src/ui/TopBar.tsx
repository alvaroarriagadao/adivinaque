import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { playEffect } from '../audio/sound';
import { hasVoice } from '../audio/voice';
import { useSettingsStore } from '../store/settingsStore';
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

/** Activa o quita el narrador sin salir de la partida. */
export const NarratorButton = () => {
  const { voiceOn, update } = useSettingsStore();
  if (!hasVoice) return null;
  return <IconButton icon={voiceOn ? 'volume-2' : 'volume-x'} label={voiceOn ? 'Quitar narrador' : 'Activar narrador'} onPress={() => update({ voiceOn: !voiceOn })} />;
};

interface Props {
  left: IconButtonProps;
  title?: string;
  darkText?: boolean;
  narrator?: boolean;
}

const TopBar: React.FC<Props> = ({ left, title, darkText, narrator }) => (
  <View style={styles.bar}>
    <IconButton {...left} />
    <View style={styles.middle}>
      {!!title && <Text style={[styles.title, darkText && { color: C.ink }]} numberOfLines={1}>{title}</Text>}
    </View>
    <View style={styles.right}>
      {narrator && <NarratorButton />}
      <SoundButton />
    </View>
  </View>
);

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 8 },
  right: { flexDirection: 'row', gap: 10 },
  middle: { flex: 1, alignItems: 'center', gap: 5 },
  title: { alignSelf: 'stretch', textAlign: 'center', fontFamily: FONT.bold, fontSize: 15, color: C.white },
  icon: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.bone, borderWidth: OUTLINE, borderColor: C.ink, alignItems: 'center', justifyContent: 'center' },
  pressed: { transform: [{ scale: 0.92 }] },
});

export default TopBar;
