import { Platform } from 'react-native';
import {
  AudioModule,
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  type AudioRecorder,
  type RecordingOptions,
} from 'expo-audio';
import { File } from 'expo-file-system';

export type RecordedAudio = {
  base64: string;
  mimeType: string;
  durationMs: number;
};

export type StartRecordingOptions = {
  onMaxDuration?: () => void;
};

export type VoiceRecorderController = {
  start: (options?: StartRecordingOptions) => Promise<void>;
  stop: () => Promise<RecordedAudio | null>;
  cancel: () => Promise<void>;
  isRecording: () => boolean;
};

export const MIN_RECORDING_DURATION_MS = 350;
export const MAX_RECORDING_DURATION_MS = 45_000;

const VOICE_RECORDING_OPTIONS: RecordingOptions = {
  ...RecordingPresets.HIGH_QUALITY,
  numberOfChannels: 1,
  bitRate: 64000,
};

const WEB_MIME_CANDIDATES = [
  'audio/webm;codecs=opus',
  'audio/webm',
  'audio/mp4',
  'audio/ogg;codecs=opus',
];

const pickWebMimeType = (): string | undefined => {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return undefined;
  }
  return WEB_MIME_CANDIDATES.find((type) => MediaRecorder.isTypeSupported(type));
};

const normalizeMimeType = (mimeType: string | undefined, fallback: string): string => {
  const clean = (mimeType ?? '').split(';')[0].trim();
  return clean || fallback;
};

const blobToBase64 = (blob: Blob): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('No se pudo leer el audio grabado.'));
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIndex = result.indexOf(',');
      resolve(commaIndex >= 0 ? result.slice(commaIndex + 1) : result);
    };
    reader.readAsDataURL(blob);
  });

const cleanupNativeFile = (uri: string | null | undefined) => {
  if (!uri) return;
  try {
    const file = new File(uri);
    if (file.exists) {
      file.delete();
    }
  } catch {
    // Ignore temporary file cleanup errors.
  }
};

const releaseNativeRecorder = (recorder: AudioRecorder | null) => {
  if (!recorder) return;
  try {
    recorder.release();
  } catch {
    // Ignore release errors.
  }
};

const resetNativeAudioMode = async () => {
  try {
    await setAudioModeAsync({
      allowsRecording: false,
      playsInSilentMode: true,
    });
  } catch {
    // Ignore audio mode reset errors.
  }
};

const mapWebPermissionError = (error: unknown): Error => {
  if (error instanceof Error) {
    if (error.name === 'NotAllowedError' || error.name === 'PermissionDeniedError') {
      return new Error('Permiso de micrófono denegado. Permite el acceso en tu navegador.');
    }
    if (error.name === 'NotFoundError' || error.name === 'DevicesNotFoundError') {
      return new Error('No se encontró ningún micrófono disponible.');
    }
    if (error.name === 'NotReadableError' || error.name === 'TrackStartError') {
      return new Error('El micrófono está ocupado por otra aplicación.');
    }
  }
  return new Error('No se pudo iniciar la grabación de voz.');
};

export const createVoiceRecorder = (): VoiceRecorderController => {
  let state: 'idle' | 'starting' | 'recording' | 'stopping' = 'idle';
  let abortedWhileStarting = false;
  let startedAt = 0;
  let maxTimer: ReturnType<typeof setTimeout> | null = null;

  // Native state
  let nativeRecorder: AudioRecorder | null = null;

  // Web state
  let webRecorder: MediaRecorder | null = null;
  let webStream: MediaStream | null = null;
  let webChunks: Blob[] = [];
  let webMimeType = 'audio/webm';

  const clearMaxTimer = () => {
    if (maxTimer !== null) {
      clearTimeout(maxTimer);
      maxTimer = null;
    }
  };

  const stopWebTracks = () => {
    if (webStream) {
      webStream.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {
          // Ignore track stop errors.
        }
      });
      webStream = null;
    }
  };

  const resetState = () => {
    clearMaxTimer();
    state = 'idle';
    abortedWhileStarting = false;
    startedAt = 0;
    webChunks = [];
  };

  const armMaxTimer = (onMaxDuration?: () => void) => {
    clearMaxTimer();
    maxTimer = setTimeout(() => {
      maxTimer = null;
      if (state === 'recording') {
        onMaxDuration?.();
      }
    }, MAX_RECORDING_DURATION_MS);
  };

  const startWeb = async (options?: StartRecordingOptions) => {
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      throw new Error('Tu navegador no soporta grabación de audio.');
    }

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (error) {
      throw mapWebPermissionError(error);
    }

    if (abortedWhileStarting) {
      stream.getTracks().forEach((track) => track.stop());
      resetState();
      return;
    }

    const chosenMime = pickWebMimeType();
    let recorder: MediaRecorder;
    try {
      recorder = chosenMime
        ? new MediaRecorder(stream, { mimeType: chosenMime })
        : new MediaRecorder(stream);
    } catch {
      stream.getTracks().forEach((track) => track.stop());
      throw new Error('No se pudo inicializar el grabador de audio.');
    }

    webStream = stream;
    webRecorder = recorder;
    webChunks = [];
    webMimeType = normalizeMimeType(recorder.mimeType || chosenMime, 'audio/webm');

    recorder.ondataavailable = (event: BlobEvent) => {
      if (event.data && event.data.size > 0) {
        webChunks.push(event.data);
      }
    };

    recorder.start(100);
    startedAt = Date.now();
    state = 'recording';
    armMaxTimer(options?.onMaxDuration);
  };

  const startNative = async (options?: StartRecordingOptions) => {
    const permission = await requestRecordingPermissionsAsync();
    if (!permission.granted) {
      throw new Error('Permiso de micrófono denegado. Actívalo en los ajustes del dispositivo.');
    }

    if (abortedWhileStarting) {
      resetState();
      return;
    }

    await setAudioModeAsync({
      allowsRecording: true,
      playsInSilentMode: true,
    });

    if (abortedWhileStarting) {
      await resetNativeAudioMode();
      resetState();
      return;
    }

    const recorder = new AudioModule.AudioRecorder({});
    try {
      await recorder.prepareToRecordAsync(VOICE_RECORDING_OPTIONS);
    } catch (error) {
      releaseNativeRecorder(recorder);
      await resetNativeAudioMode();
      throw error instanceof Error
        ? error
        : new Error('No se pudo preparar la grabación de voz.');
    }

    if (abortedWhileStarting) {
      releaseNativeRecorder(recorder);
      await resetNativeAudioMode();
      resetState();
      return;
    }

    nativeRecorder = recorder;
    recorder.record();
    startedAt = Date.now();
    state = 'recording';
    armMaxTimer(options?.onMaxDuration);
  };

  const start = async (options?: StartRecordingOptions): Promise<void> => {
    if (state !== 'idle') return;
    state = 'starting';
    abortedWhileStarting = false;

    try {
      if (Platform.OS === 'web') {
        await startWeb(options);
      } else {
        await startNative(options);
      }
    } catch (error) {
      stopWebTracks();
      webRecorder = null;
      releaseNativeRecorder(nativeRecorder);
      nativeRecorder = null;
      resetState();
      throw error;
    }
  };

  const stopWeb = async (discard: boolean): Promise<RecordedAudio | null> => {
    const recorder = webRecorder;
    webRecorder = null;
    const durationMs = startedAt > 0 ? Date.now() - startedAt : 0;

    if (!recorder) {
      stopWebTracks();
      resetState();
      return null;
    }

    const blob = await new Promise<Blob | null>((resolve) => {
      const finalize = () => {
        const mime = normalizeMimeType(recorder.mimeType || webMimeType, 'audio/webm');
        const result = webChunks.length > 0 ? new Blob(webChunks, { type: mime }) : null;
        resolve(result);
      };

      if (recorder.state === 'inactive') {
        finalize();
        return;
      }

      recorder.onstop = finalize;
      recorder.onerror = () => resolve(null);
      try {
        recorder.stop();
      } catch {
        resolve(null);
      }
    });

    const mimeType = normalizeMimeType(blob?.type || webMimeType, 'audio/webm');
    stopWebTracks();
    resetState();

    if (discard || !blob || blob.size === 0 || durationMs < MIN_RECORDING_DURATION_MS) {
      return null;
    }

    const base64 = await blobToBase64(blob);
    if (!base64) return null;

    return {
      base64,
      mimeType,
      durationMs,
    };
  };

  const stopNative = async (discard: boolean): Promise<RecordedAudio | null> => {
    const recorder = nativeRecorder;
    nativeRecorder = null;
    const durationMs = startedAt > 0 ? Date.now() - startedAt : 0;

    if (!recorder) {
      await resetNativeAudioMode();
      resetState();
      return null;
    }

    let uri: string | null = null;
    try {
      await recorder.stop();
      uri = recorder.uri ?? recorder.getStatus().url;
    } finally {
      releaseNativeRecorder(recorder);
      await resetNativeAudioMode();
      resetState();
    }

    if (discard || !uri || durationMs < MIN_RECORDING_DURATION_MS) {
      cleanupNativeFile(uri);
      return null;
    }

    try {
      const file = new File(uri);
      const base64 = await file.base64();
      if (!base64) return null;
      return {
        base64,
        mimeType: 'audio/mp4',
        durationMs,
      };
    } finally {
      cleanupNativeFile(uri);
    }
  };

  const stop = async (): Promise<RecordedAudio | null> => {
    clearMaxTimer();
    if (state === 'starting') {
      abortedWhileStarting = true;
      return null;
    }
    if (state !== 'recording') {
      return null;
    }
    state = 'stopping';

    if (Platform.OS === 'web') {
      return stopWeb(false);
    }
    return stopNative(false);
  };

  const cancel = async (): Promise<void> => {
    clearMaxTimer();
    if (state === 'starting') {
      abortedWhileStarting = true;
      return;
    }
    if (state !== 'recording') {
      return;
    }
    state = 'stopping';

    if (Platform.OS === 'web') {
      await stopWeb(true);
    } else {
      await stopNative(true);
    }
  };

  const isRecording = () => state === 'recording';

  return {
    start,
    stop,
    cancel,
    isRecording,
  };
};

const defaultRecorder = createVoiceRecorder();

export const startVoiceRecording = (options?: StartRecordingOptions): Promise<void> =>
  defaultRecorder.start(options);

export const stopVoiceRecording = (): Promise<RecordedAudio | null> =>
  defaultRecorder.stop();

export const cancelVoiceRecording = (): Promise<void> =>
  defaultRecorder.cancel();
