import React from 'react';
import { Modal, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { TRACKS, playEffect } from '../audio/sound';
import { hasVoice, stopSpeaking } from '../audio/voice';
import { versionLabel } from '../hooks/useAutoUpdate';
import { useSettingsStore } from '../store/settingsStore';
import Button from './Button';
import { C, FONT, OUTLINE } from './theme';

const SettingsModal = ({ visible, onClose }: { visible: boolean; onClose: () => void }) => {
  const { musicOn, effectsOn, voiceOn, track, update } = useSettingsStore();
  const switchColors = { trackColor: { false: '#B9C4C4', true: C.green }, thumbColor: C.white, ios_backgroundColor: '#B9C4C4' };
  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Cerrar" />
        <View style={styles.sheet}>
          <Text style={styles.title}>Sonido</Text>
          <View style={styles.row}>
            <Text style={styles.label}>Efectos</Text>
            <Switch value={effectsOn} onValueChange={on => { update({ effectsOn: on }); playEffect('select'); }} accessibilityLabel="Efectos" {...switchColors} />
          </View>
          {hasVoice && (
            <View style={styles.row}>
              <Text style={styles.label}>Voz que lee la pregunta</Text>
              <Switch value={voiceOn} onValueChange={on => { update({ voiceOn: on }); if (!on) stopSpeaking(); }} accessibilityLabel="Voz que lee la pregunta" {...switchColors} />
            </View>
          )}
          <View style={styles.row}>
            <Text style={styles.label}>Música</Text>
            <Switch value={musicOn} onValueChange={on => update({ musicOn: on })} accessibilityLabel="Música" {...switchColors} />
          </View>
          {TRACKS.map(({ id, name }) => {
            const chosen = musicOn && id === track;
            return (
              <Pressable
                key={id}
                style={[styles.track, chosen && styles.trackChosen]}
                onPress={() => update({ track: id, musicOn: true })}
                accessibilityRole="radio"
                accessibilityState={{ checked: chosen }}
              >
                <Feather name={chosen ? 'volume-2' : 'music'} size={20} color={C.ink} />
                <Text style={styles.trackName}>{name}</Text>
                {chosen && <Feather name="check" size={22} color={C.ink} />}
              </Pressable>
            );
          })}
          <Button label="Listo" onPress={onClose} color={C.red} textColor={C.white} style={{ marginTop: 14 }} />
          <Text style={styles.version}>{versionLabel()}</Text>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(15,42,48,0.7)', justifyContent: 'center', padding: 22 },
  sheet: { backgroundColor: C.bone, borderRadius: 28, borderWidth: OUTLINE, borderColor: C.ink, padding: 20 },
  title: { fontFamily: FONT.display, textTransform: 'uppercase', fontSize: 28, lineHeight: 36, paddingTop: 4, color: C.ink, marginBottom: 6 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 48 },
  label: { fontFamily: FONT.bold, fontSize: 17, color: C.ink },
  track: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 50, paddingHorizontal: 14, borderRadius: 16, borderWidth: 2, borderColor: 'transparent', marginTop: 4 },
  trackChosen: { backgroundColor: C.yellow, borderColor: C.ink },
  version: { fontFamily: FONT.body, fontSize: 13, lineHeight: 18, color: '#33494E', textAlign: 'center', marginTop: 10, marginBottom: -6 },
  trackName: { flex: 1, fontFamily: FONT.bold, fontSize: 16, color: C.ink },
});

export default SettingsModal;
