import { useEffect } from 'react';
import { speak, stopSpeaking } from '../audio/voice';
import type { Part } from '../game/narration';
import { useSettingsStore } from '../store/settingsStore';

/** El narrador dice `line` al aparecer la pantalla y se calla al salir. Al activarlo, lo dice de nuevo. */
export const useNarration = (line: Part[] | null, delay = 500) => {
  const voiceOn = useSettingsStore(s => s.voiceOn);
  useEffect(() => {
    if (!line || !voiceOn) return;
    const timer = setTimeout(() => speak(line), delay);
    return () => { clearTimeout(timer); stopSpeaking(); };
  }, [line, voiceOn]);
};
