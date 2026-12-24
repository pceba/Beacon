import { Platform } from 'react-native';
import * as Speech from 'expo-speech';
import { getStored, setStored } from '../../lib/storage';

export const AI_TTS_ENABLED_KEY = 'lifepp_ai_tts_enabled';

const stripMarkdownForSpeech = (text: string): string =>
  text
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1')
    .replace(/(\*\*|__|\*|_|`|~)/g, '')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^\s*[-*+]\s+/gm, '')
    .replace(/\s+/g, ' ')
    .trim();

const pickSpanishWebVoice = (synth: SpeechSynthesis): SpeechSynthesisVoice | null => {
  const voices = synth.getVoices();
  if (!voices || voices.length === 0) return null;
  return (
    voices.find((voice) => voice.lang.toLowerCase() === 'es-es') ??
    voices.find((voice) => voice.lang.toLowerCase().startsWith('es')) ??
    null
  );
};

export const getTtsEnabled = async (): Promise<boolean> => {
  try {
    const raw = await getStored(AI_TTS_ENABLED_KEY);
    if (raw === null) return true;
    return raw !== 'false' && raw !== '0';
  } catch {
    return true;
  }
};

export const setTtsEnabled = async (enabled: boolean): Promise<boolean> => {
  try {
    await setStored(AI_TTS_ENABLED_KEY, enabled ? 'true' : 'false');
  } catch {
    // Ignore storage persistence errors.
  }
  if (!enabled) {
    stopSpeaking();
  }
  return enabled;
};

export const stopSpeaking = (): void => {
  if (Platform.OS === 'web') {
    try {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    } catch {
      // Ignore web speech synthesis errors.
    }
    return;
  }

  try {
    void Speech.stop();
  } catch {
    // Ignore native speech stop errors.
  }
};

export const speakReply = (text: string): void => {
  const clean = stripMarkdownForSpeech(text);
  if (!clean) return;

  stopSpeaking();

  if (Platform.OS === 'web') {
    try {
      if (
        typeof window === 'undefined' ||
        !('speechSynthesis' in window) ||
        typeof SpeechSynthesisUtterance === 'undefined'
      ) {
        return;
      }
      const synth = window.speechSynthesis;
      const utterance = new SpeechSynthesisUtterance(clean);
      utterance.lang = 'es-ES';
      utterance.rate = 1.02;
      const spanishVoice = pickSpanishWebVoice(synth);
      if (spanishVoice) {
        utterance.voice = spanishVoice;
      }
      synth.speak(utterance);
    } catch {
      // Ignore web speech synthesis errors.
    }
    return;
  }

  try {
    Speech.speak(clean, {
      language: 'es-ES',
      rate: 1.0,
    });
  } catch {
    // Ignore native speech synthesis errors.
  }
};
