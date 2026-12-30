import React, { useCallback, useEffect } from 'react';
import { Alert, BackHandler, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useKeepAwake } from 'expo-keep-awake';
import { useGameStore } from '../store/gameStore';
import { C } from '../ui/theme';
import ChooseScreen from './Choose';
import FinalScreen from './Final';
import GuessScreen from './Guess';
import PassScreen from './Pass';
import RecapScreen from './Recap';
import RevealScreen from './Reveal';

/** Muestra una sola pantalla según la fase. La clave `step` la reinicia en cada cambio de manos. */
const GameScreen = ({ navigation }: { navigation: any }) => {
  const { phase, ready, step, leaveGame } = useGameStore();
  useKeepAwake();

  const toHome = useCallback(() => { navigation.popToTop(); leaveGame(true); }, []);
  const toLobby = useCallback(() => { navigation.goBack(); leaveGame(true); }, []);

  // La partida pudo cerrarse sola tras muchas horas fuera de la app
  useEffect(() => {
    if (phase === 'lobby' && navigation.isFocused()) navigation.popToTop();
  }, [phase]);

  const confirmExit = useCallback(() => {
    Alert.alert('Salir de la partida', 'Se perderán los puntos de esta partida.', [
      { text: 'Seguir jugando', style: 'cancel' },
      { text: 'Salir', style: 'destructive', onPress: toHome },
    ]);
  }, []);

  useFocusEffect(useCallback(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      if (useGameStore.getState().phase === 'final') toHome();
      else confirmExit();
      return true;
    });
    return () => back.remove();
  }, []));

  if (phase === 'lobby') return <View style={{ flex: 1, backgroundColor: C.yellow }} />;
  if (phase === 'final') return <FinalScreen key={step} onExit={toHome} onLobby={toLobby} />;
  if (!ready) return <PassScreen key={step} />;
  if (phase === 'choosing') return <ChooseScreen key={step} onExit={confirmExit} />;
  if (phase === 'guessing') return <GuessScreen key={step} onExit={confirmExit} />;
  if (phase === 'recap') return <RecapScreen key={step} onExit={confirmExit} />;
  return <RevealScreen key={step} onExit={confirmExit} />;
};

export default GameScreen;
