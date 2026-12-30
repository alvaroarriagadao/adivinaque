import React, { useEffect } from 'react';
import { Pressable, StyleSheet, Text, TextStyle, StyleProp } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { hasVoice, speak, stopSpeaking } from '../audio/voice';
import { useSettingsStore } from '../store/settingsStore';
import { C, T } from './theme';

interface Props { text: string; spoken: string; style?: StyleProp<TextStyle> }

/** Título que se lee en voz alta al aparecer. Al tocarlo se repite. */
const SpokenTitle = ({ text, spoken, style }: Props) => {
  const voiceOn = useSettingsStore(s => s.voiceOn) && hasVoice;

  useEffect(() => {
    const timer = setTimeout(() => speak(spoken), 500); // Después del sonido de las cartas
    return () => { clearTimeout(timer); stopSpeaking(); };
  }, [spoken]);

  return (
    <Pressable
      style={styles.row}
      onPress={() => speak(spoken)}
      disabled={!voiceOn}
      accessibilityRole={voiceOn ? 'button' : 'text'}
      accessibilityLabel={text}
      accessibilityHint={voiceOn ? 'Repite la pregunta en voz alta' : undefined}
    >
      <Text style={[T.question, styles.text, style]} numberOfLines={2} adjustsFontSizeToFit>{text}</Text>
      {voiceOn && <Feather name="volume-2" size={22} color={C.white} />}
    </Pressable>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  text: { flexShrink: 1 },
});

export default SpokenTitle;
