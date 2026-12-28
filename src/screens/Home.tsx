import React, { useCallback, useEffect, useState } from 'react';
import { Alert, BackHandler, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import Animated, { BounceInDown, Easing, ZoomIn, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { useAutoUpdate } from '../hooks/useAutoUpdate';
import Button from '../ui/Button';
import Logo from '../ui/Logo';
import OfflineStatus from '../ui/OfflineStatus';
import Screen from '../ui/Screen';
import { SoundButton } from '../ui/TopBar';
import { C, FONT } from '../ui/theme';

const TEXTS = 192; // Título, subtítulo y sus separaciones

const HomeScreen = ({ navigation }: { navigation: any }) => {
  const { width, height } = useWindowDimensions();
  const [stage, setStage] = useState(height * 0.6); // Alto libre sobre los botones
  const logo = Math.round(Math.max(110, Math.min(width * 0.86, height * 0.42, stage - TEXTS)));
  const reduced = useReducedMotion();
  const sway = useSharedValue(-1);
  const [untouched, setUntouched] = useState(true); // Recién abierta: se puede reiniciar sin molestar
  const update = useAutoUpdate(untouched);
  const open = (screen: string) => { setUntouched(false); navigation.navigate(screen); };

  useEffect(() => {
    if (!reduced) sway.value = withRepeat(withTiming(1, { duration: 2600, easing: Easing.inOut(Easing.sin) }), -1, true);
  }, [reduced]);
  const swaying = useAnimatedStyle(() => ({ transform: [{ rotate: `${reduced ? 0 : sway.value * 4}deg` }] }));

  useFocusEffect(useCallback(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      Alert.alert('Salir', '¿Quieres cerrar Adivina qué?', [
        { text: 'Seguir jugando', style: 'cancel' },
        { text: 'Salir', style: 'destructive', onPress: () => BackHandler.exitApp() },
      ]);
      return true;
    });
    return () => back.remove();
  }, []));

  return (
    <Screen color={C.yellow} darkText>
      <View style={styles.top}><SoundButton /></View>
      <View style={styles.stage} onLayout={e => setStage(e.nativeEvent.layout.height)}>
        <Animated.View entering={BounceInDown.duration(700)} style={{ alignSelf: 'stretch' }}>
          <Text style={styles.title} accessibilityRole="header">¡Adivina{'\n'}qué!</Text>
        </Animated.View>
        <Animated.View entering={ZoomIn.springify().damping(11)}>
          <Animated.View style={swaying}><Logo size={logo} border={6} /></Animated.View>
        </Animated.View>
        <Text style={styles.subtitle}>¿Conoces bien a tus amigos?</Text>
      </View>
      <View style={styles.buttons}>
        <Button label="Jugar" icon="play" onPress={() => open('Lobby')} color={C.red} textColor={C.white} />
        <Button label="Cómo se juega" onPress={() => open('Rules')} color={C.bone} small />
        <OfflineStatus onStart={() => setUntouched(false)} />
        {update.pending && <Button label="Actualizar el juego" icon="download" onPress={update.apply} color={C.green} textColor={C.white} small />}
      </View>
    </Screen>
  );
};

const styles = StyleSheet.create({
  top: { alignItems: 'flex-end', paddingVertical: 8 },
  stage: { flex: 1, alignItems: 'center', justifyContent: 'space-evenly' },
  title: {
    alignSelf: 'stretch', fontFamily: FONT.display, textTransform: 'uppercase', fontSize: 60, lineHeight: 62, paddingTop: 8, color: C.white, textAlign: 'center',
    textShadowColor: C.ink, textShadowOffset: { width: 0, height: 6 }, textShadowRadius: 1,
  },
  subtitle: { alignSelf: 'stretch', fontFamily: FONT.bold, fontSize: 18, color: C.ink, textAlign: 'center' },
  buttons: { gap: 12, width: '100%', maxWidth: 420, alignSelf: 'center' },
});

export default HomeScreen;
