import React from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useGameStore } from '../store/gameStore';
import { canDownload, sizeMb, useOfflineStore } from '../store/offlineStore';
import { useSettingsStore } from '../store/settingsStore';
import Button from './Button';
import { C, FONT, OUTLINE } from './theme';

/** Botón, avance o aviso de la descarga para jugar sin internet. */
const OfflineStatus = ({ onStart }: { onStart: () => void }) => {
  const { done, total, downloading, hasSpace } = useOfflineStore();
  const wanted = useSettingsStore(s => s.offline);
  const download = useGameStore(s => s.download);
  if (!canDownload) return null;

  const start = async () => {
    onStart();
    if (!(await hasSpace())) Alert.alert('Falta espacio', `Libera unos ${sizeMb(total - done) + 100} MB en el teléfono e inténtalo de nuevo.`);
    else if (!(await download())) Alert.alert('Sin conexión', 'Para la descarga necesitas internet esta única vez. Inténtalo de nuevo cuando tengas.');
  };

  const ask = () => Alert.alert(
    'Jugar sin internet',
    `Se guardarán todas las imágenes en este teléfono${total ? ` (unos ${sizeMb(total - done)} MB)` : ''}. Hazlo con wifi y deja el juego abierto hasta que termine.`,
    [{ text: 'Ahora no', style: 'cancel' }, { text: 'Descargar', onPress: start }],
  );

  if (total > 0 && done === total) {
    return (
      <View style={styles.ready}>
        <Feather name="check-circle" size={18} color={C.ink} />
        <Text style={styles.text}>{'Listo para jugar sin internet '}</Text>
      </View>
    );
  }

  const percent = total ? Math.floor((done / total) * 100) : 0;
  if (downloading) {
    return (
      <View style={styles.box} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: percent }}>
        <View style={[styles.fill, { width: `${percent}%` }]} />
        <Text style={styles.text}>{`Descargando ${percent} % `}</Text>
      </View>
    );
  }
  return wanted
    ? <Button label={`Seguir descarga ${percent} %`} icon="download" onPress={start} color={C.bone} small />
    : <Button label="Jugar sin internet" icon="download" onPress={ask} color={C.bone} small />;
};

const styles = StyleSheet.create({
  ready: { minHeight: 28, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  box: { height: 48, borderRadius: 16, borderWidth: OUTLINE, borderColor: C.ink, backgroundColor: C.bone, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  fill: { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: '#8ED3C4' },
  text: { fontFamily: FONT.bold, fontSize: 15, lineHeight: 22, color: C.ink, textAlign: 'center' },
});

export default OfflineStatus;
