import { useEffect } from 'react';
import { speak, stopSpeaking } from '../audio/voice';
import { useSettingsStore } from '../store/settingsStore';

/** El narrador dice `text` al aparecer la pantalla y se calla al salir. Al activarlo, lo dice de nuevo. */
export const useNarration = (text: string | null, delay = 500) => {
  const voiceOn = useSettingsStore(s => s.voiceOn);
  useEffect(() => {
    if (!text || !voiceOn) return;
    const timer = setTimeout(() => speak(text), delay);
    return () => { clearTimeout(timer); stopSpeaking(); };
  }, [text, voiceOn]);
};
