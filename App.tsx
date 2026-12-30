import React, { useEffect } from 'react';
import { DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { initAudio } from './src/audio/sound';
import { initVoice } from './src/audio/voice';
import ErrorBoundary from './src/components/ErrorBoundary';
import GameScreen from './src/screens/Game';
import HomeScreen from './src/screens/Home';
import LobbyScreen from './src/screens/Lobby';
import RulesScreen from './src/screens/Rules';
import { useGameStore } from './src/store/gameStore';
import { useSettingsStore } from './src/store/settingsStore';
import { C } from './src/ui/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});

const Stack = createNativeStackNavigator();
const theme = { ...DefaultTheme, colors: { ...DefaultTheme.colors, background: C.yellow } };

export default function App() {
  const settingsLoaded = useSettingsStore(s => s.loaded);
  const [fontsLoaded, fontError] = useFonts({
    'LuckiestGuy-Regular': require('./assets/fonts/LuckiestGuy-Regular.ttf'),
    'Poppins-Bold': require('./assets/fonts/Poppins-Bold.ttf'),
    'Poppins-Regular': require('./assets/fonts/Poppins-Regular.ttf'),
  });
  const ready = (fontsLoaded || !!fontError) && settingsLoaded;

  useEffect(() => {
    // Los conceptos se cargan aparte: la app abre aunque no haya internet
    useSettingsStore.getState().load().then(() => {
      useGameStore.getState().load();
      initAudio();
      initVoice();
    });
  }, []);

  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);

  if (!ready) return null;

  return (
    <ErrorBoundary>
      <SafeAreaProvider>
        <NavigationContainer theme={theme}>
          <Stack.Navigator screenOptions={{ headerShown: false, animation: 'fade' }}>
            <Stack.Screen name="Home" component={HomeScreen} />
            <Stack.Screen name="Lobby" component={LobbyScreen} />
            <Stack.Screen name="Rules" component={RulesScreen} />
            <Stack.Screen name="Game" component={GameScreen} options={{ gestureEnabled: false }} />
          </Stack.Navigator>
        </NavigationContainer>
      </SafeAreaProvider>
    </ErrorBoundary>
  );
}
