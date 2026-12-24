import React, { memo, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { ArrowUp, Check, ChevronDown, Image as ImageIcon, Mic, RotateCcw, Sparkles, Square, Volume2, VolumeX, X } from 'lucide-react-native';
import { Sheet } from '../../components/ui/Sheet';
import { Colors } from '../../constants/colors';
import { Radius } from '../../constants/spacing';
import { Type } from '../../constants/typography';
import { light, selection, success } from '../../lib/haptics';
import { toast } from '../../lib/toast';
import { askBeaconAi, getSelectedAiModel, setSelectedAiModel } from '../../services/aiService';
import { extractBase64FromAsset } from '../nutrition/nutritionScan';
import { DEFAULT_GEMINI_MODEL, GEMINI_MODELS, modelShortLabel } from './aiModels';
import { executeAiActions } from './executeAiActions';
import {
  cancelVoiceRecording,
  startVoiceRecording,
  stopVoiceRecording,
  type RecordedAudio,
} from './voiceRecorder';
import { getTtsEnabled, setTtsEnabled, speakReply, stopSpeaking } from './voiceSpeech';

type SheetState = {
  open: boolean;
  projectId: string | null;
  projectTitle: string | null;
};

let store: SheetState = { open: false, projectId: null, projectTitle: null };
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const openGeminiSheet = (opts?: { projectId?: string | null; projectTitle?: string | null }) => {
  store = {
    open: true,
    projectId: opts?.projectId ?? null,
    projectTitle: opts?.projectTitle ?? null,
  };
  emit();
};

const closeGeminiSheet = () => {
  stopSpeaking();
  void cancelVoiceRecording();
  if (!store.open) return;
  store = { ...store, open: false };
  emit();
};

type Message = {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  executed?: string[];
  model?: string;
  hasImage?: boolean;
  hasVoice?: boolean;
};

const formatRecordingTime = (seconds: number): string => {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
};

const TODAY_PROMPTS = [
  '¿Cómo llevo el día y qué debería priorizar?',
  'Anota 500 ml de agua',
  'Añade una tarea para hoy: revisar semana',
] as const;

const PROJECT_PROMPTS = [
  'Resume este proyecto y propone 3 próximos pasos',
  'Crea un documento con checklist de lanzamiento',
  'Añade 2 tareas clave a este proyecto',
] as const;

const GeminiSheetBody = memo(({ projectId, projectTitle }: { projectId: string | null; projectTitle: string | null }) => {
  const [model, setModel] = useState(DEFAULT_GEMINI_MODEL);
  const [modelPickerOpen, setModelPickerOpen] = useState(false);
  const [customModel, setCustomModel] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [interactionId, setInteractionId] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [attachedImage, setAttachedImage] = useState<{ base64: string; mimeType: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [ttsEnabled, setTtsEnabledState] = useState(true);
  const [recording, setRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const scrollRef = useRef<ScrollView>(null);
  const ttsEnabledRef = useRef(true);
  const recordingActiveRef = useRef(false);
  const recordingTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const clearRecordingTimer = () => {
    if (recordingTimerRef.current !== null) {
      clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }
  };

  useEffect(() => {
    void getSelectedAiModel().then(setModel);
    void getTtsEnabled().then((enabled) => {
      ttsEnabledRef.current = enabled;
      setTtsEnabledState(enabled);
    });
    return () => {
      clearRecordingTimer();
      recordingActiveRef.current = false;
      stopSpeaking();
      void cancelVoiceRecording();
    };
  }, []);

  const onToggleTts = async () => {
    selection();
    const next = !ttsEnabled;
    ttsEnabledRef.current = next;
    setTtsEnabledState(next);
    if (!next) {
      stopSpeaking();
    }
    await setTtsEnabled(next);
  };

  const onSelectModel = async (nextId: string) => {
    selection();
    const saved = await setSelectedAiModel(nextId);
    setModel(saved);
    setModelPickerOpen(false);
    setCustomModel('');
  };

  const onResetChat = () => {
    selection();
    stopSpeaking();
    setMessages([]);
    setInteractionId(null);
    setAttachedImage(null);
  };

  const onAttachImage = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        base64: true,
        quality: 0.7,
      });
      if (result.canceled || !result.assets?.[0]) return;
      const asset = result.assets[0];
      const b64 = extractBase64FromAsset(asset);
      if (!b64) return;
      light();
      setAttachedImage({ base64: b64, mimeType: asset.mimeType ?? 'image/jpeg' });
    } catch (error) {
      console.error(error);
    }
  };

  const onSend = async (overridePrompt?: string) => {
    const prompt = (overridePrompt ?? draft).trim();
    if (!prompt || busy) return;
    setDraft('');
    const currentImage = attachedImage;
    setAttachedImage(null);

    const userMsg: Message = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: prompt,
      hasImage: Boolean(currentImage),
    };
    setMessages((prev) => [...prev, userMsg]);
    setBusy(true);
    requestAnimationFrame(() => scrollRef.current?.scrollToEnd({ animated: true }));

    try {
      const result = await askBeaconAi({
        prompt,
        model,
        previousInteractionId: interactionId,
        activeProjectId: projectId,
        imageBase64: currentImage?.base64 ?? null,
        mimeType: currentImage?.mimeType ?? null,
      });
      const executed = await executeAiActions(result.actions, projectId);
      if (executed.length > 0) success();
      else light();

      setInteractionId(result.interactionId);
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: result.reply,
          executed,
          model: result.model,
        },
      ]);
      if (ttsEnabledRef.current && result.reply) {
        speakReply(result.reply);
      }
      requestAnimationFrame(() => scrollRef.current?.scrollToEnd({ animated: true }));
    } catch (error) {
      console.error(error);
      const msg = error instanceof Error ? error.message : 'No se ha podido contactar con Gemini.';
      toast.show({ message: msg, kind: 'error' });
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          text: `No se pudo completar: ${msg}`,
        },
      ]);
    } finally {
      setBusy(false);
    }
  };

  const onSendAudio = async (audio: RecordedAudio) => {
    if (busy) return;
    const currentImage = attachedImage;
    setAttachedImage(null);

    const userMsgId = `u-${Date.now()}`;
    const userMsg: Message = {
      id: userMsgId,
      role: 'user',
      text: 'Mensaje de voz',
      hasImage: Boolean(currentImage),
      hasVoice: true,
    };
    setMessages((prev) => [...prev, userMsg]);
    setBusy(true);
    requestAnimationFrame(() => scrollRef.current?.scrollToEnd({ animated: true }));

    try {
      const result = await askBeaconAi({
        prompt: '',
        model,
        previousInteractionId: interactionId,
        activeProjectId: projectId,
        imageBase64: currentImage?.base64 ?? null,
        mimeType: currentImage?.mimeType ?? null,
        audioBase64: audio.base64,
        audioMimeType: audio.mimeType,
      });
      const executed = await executeAiActions(result.actions, projectId);
      if (executed.length > 0) success();
      else light();

      setInteractionId(result.interactionId);
      const transcript = result.transcript?.trim();
      setMessages((prev) => [
        ...prev.map((m) => (m.id === userMsgId && transcript ? { ...m, text: transcript } : m)),
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: result.reply,
          executed,
          model: result.model,
        },
      ]);
      if (ttsEnabledRef.current && result.reply) {
        speakReply(result.reply);
      }
      requestAnimationFrame(() => scrollRef.current?.scrollToEnd({ animated: true }));
    } catch (error) {
      console.error(error);
      const msg = error instanceof Error ? error.message : 'No se ha podido contactar con Gemini.';
      toast.show({ message: msg, kind: 'error' });
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          text: `No se pudo completar: ${msg}`,
        },
      ]);
    } finally {
      setBusy(false);
    }
  };

  const finishVoiceRecording = async () => {
    if (!recordingActiveRef.current) return;
    recordingActiveRef.current = false;
    clearRecordingTimer();
    setRecording(false);
    setRecordingSeconds(0);

    try {
      const audio = await stopVoiceRecording();
      if (audio) {
        await onSendAudio(audio);
      }
    } catch (error) {
      console.error(error);
      const msg = error instanceof Error ? error.message : 'No se pudo procesar la grabación de voz.';
      toast.show({ message: msg, kind: 'error' });
    }
  };

  const onStartVoice = async () => {
    if (busy || recordingActiveRef.current) return;
    stopSpeaking();
    light();
    recordingActiveRef.current = true;
    setRecording(true);
    setRecordingSeconds(0);

    try {
      await startVoiceRecording({
        onMaxDuration: () => {
          void finishVoiceRecording();
        },
      });
      if (!recordingActiveRef.current) return;
      clearRecordingTimer();
      recordingTimerRef.current = setInterval(() => {
        setRecordingSeconds((s) => s + 1);
      }, 1000);
    } catch (error) {
      recordingActiveRef.current = false;
      clearRecordingTimer();
      setRecording(false);
      setRecordingSeconds(0);
      const msg = error instanceof Error ? error.message : 'No se pudo iniciar la grabación de voz.';
      toast.show({ message: msg, kind: 'error' });
    }
  };

  const onCancelVoice = async () => {
    if (!recordingActiveRef.current) return;
    recordingActiveRef.current = false;
    clearRecordingTimer();
    setRecording(false);
    setRecordingSeconds(0);
    selection();
    await cancelVoiceRecording();
  };

  const suggestions = projectId ? PROJECT_PROMPTS : TODAY_PROMPTS;

  return (
    <View style={styles.wrap}>
      <View style={styles.head}>
        <View style={styles.headLeft}>
          <View style={styles.titleRow}>
            <Sparkles color={Colors.accentHero} size={15} strokeWidth={2.3} />
            <Text style={styles.title}>Gemini</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Elegir modelo de Gemini"
            onPress={() => {
              selection();
              setModelPickerOpen((v) => !v);
            }}
            style={({ pressed }) => [styles.modelPill, pressed ? styles.pressed : null]}
          >
            <Text numberOfLines={1} style={styles.modelPillText}>{modelShortLabel(model)}</Text>
            <ChevronDown color={Colors.heroMuted} size={13} strokeWidth={2.3} />
          </Pressable>
        </View>
        <View style={styles.headActions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={ttsEnabled ? 'Silenciar voz' : 'Activar voz'}
            onPress={() => void onToggleTts()}
            style={({ pressed }) => [styles.iconBtn, pressed ? styles.pressed : null]}
          >
            {ttsEnabled ? (
              <Volume2 color={Colors.accentHero} size={15} strokeWidth={2.2} />
            ) : (
              <VolumeX color={Colors.heroMuted} size={15} strokeWidth={2.2} />
            )}
          </Pressable>
          {messages.length > 0 ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Nueva conversación"
              onPress={onResetChat}
              style={({ pressed }) => [styles.iconBtn, pressed ? styles.pressed : null]}
            >
              <RotateCcw color={Colors.heroMuted} size={15} strokeWidth={2.2} />
            </Pressable>
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Cerrar"
            onPress={closeGeminiSheet}
            style={({ pressed }) => [styles.iconBtn, pressed ? styles.pressed : null]}
          >
            <X color={Colors.heroMuted} size={17} strokeWidth={2.2} />
          </Pressable>
        </View>
      </View>

      <Text style={styles.contextLine}>
        {projectTitle ? `Contexto activo: Proyecto «${projectTitle}»` : 'Contexto activo: tu día de Hoy y proyectos'}
      </Text>

      {modelPickerOpen ? (
        <View style={styles.modelList}>
          {GEMINI_MODELS.map((option) => {
            const active = model === option.id;
            return (
              <Pressable
                key={option.id}
                onPress={() => void onSelectModel(option.id)}
                style={[styles.modelRow, active ? styles.modelRowOn : null]}
              >
                <View style={styles.modelCopy}>
                  <View style={styles.modelTitleLine}>
                    <Text style={styles.modelName}>{option.label}</Text>
                    <Text style={styles.modelTag}>{option.tag}</Text>
                  </View>
                  <Text style={styles.modelDesc}>{option.description}</Text>
                </View>
                {active ? <Check color="#6EE7B7" size={16} strokeWidth={2.6} /> : null}
              </Pressable>
            );
          })}
          <View style={styles.customRow}>
            <TextInput
              value={customModel}
              onChangeText={setCustomModel}
              placeholder="ID de modelo personalizado (opcional)"
              placeholderTextColor={Colors.heroSubtle}
              autoCapitalize="none"
              style={styles.customInput}
            />
            {customModel.trim().length > 2 ? (
              <Pressable onPress={() => void onSelectModel(customModel)} style={styles.customApply}>
                <Text style={styles.customApplyText}>Usar</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      ) : null}

      <ScrollView ref={scrollRef} style={styles.feed} contentContainerStyle={styles.feedContent} keyboardShouldPersistTaps="handled">
        {messages.length === 0 ? (
          <View style={styles.emptyBlock}>
            <Text style={styles.emptyTitle}>Pide algo o ejecuta una acción</Text>
            <Text style={styles.emptySub}>
              Gemini lee tu estado actual y puede registrar agua, comidas, tareas o crear documentos en tus proyectos.
            </Text>
            <View style={styles.chips}>
              {suggestions.map((text) => (
                <Pressable
                  key={text}
                  onPress={() => void onSend(text)}
                  style={({ pressed }) => [styles.suggestionChip, pressed ? styles.pressed : null]}
                >
                  <Text style={styles.suggestionText}>{text}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        ) : (
          messages.map((msg) => (
            <View key={msg.id} style={[styles.bubble, msg.role === 'user' ? styles.bubbleUser : styles.bubbleAi]}>
              {msg.hasVoice ? (
                <View style={styles.voiceTagRow}>
                  <Mic color={Colors.text3} size={11} strokeWidth={2.4} />
                  <Text style={styles.imageTag}>Voz</Text>
                </View>
              ) : null}
              {msg.hasImage ? <Text style={styles.imageTag}>Imagen adjunta</Text> : null}
              <Text style={[styles.bubbleText, msg.role === 'user' ? styles.bubbleUserText : null]}>{msg.text}</Text>
              {msg.executed && msg.executed.length > 0 ? (
                <View style={styles.actionsList}>
                  {msg.executed.map((label, idx) => (
                    <View key={`${label}-${idx}`} style={styles.actionChip}>
                      <Check color="#6EE7B7" size={12} strokeWidth={2.8} />
                      <Text style={styles.actionChipText}>{label}</Text>
                    </View>
                  ))}
                </View>
              ) : null}
            </View>
          ))
        )}
        {busy ? (
          <View style={[styles.bubble, styles.bubbleAi, styles.thinkingRow]}>
            <ActivityIndicator size="small" color={Colors.accentHero} />
            <Text style={styles.thinkingText}>Pensando con {modelShortLabel(model)}…</Text>
          </View>
        ) : null}
      </ScrollView>

      {recording ? (
        <View style={styles.recordingBar}>
          <View style={styles.recordingDot} />
          <Text style={styles.recordingText}>Grabando… suelta para enviar</Text>
          <Text style={styles.recordingTime}>{formatRecordingTime(recordingSeconds)}</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Cancelar grabación"
            onPress={() => void onCancelVoice()}
            hitSlop={8}
            style={({ pressed }) => [styles.recordingCancelBtn, pressed ? styles.pressed : null]}
          >
            <X color={Colors.heroText} size={14} strokeWidth={2.4} />
          </Pressable>
        </View>
      ) : null}

      {attachedImage ? (
        <View style={styles.attachedBar}>
          <ImageIcon color={Colors.accentHero} size={14} />
          <Text style={styles.attachedText}>Imagen lista para enviar</Text>
          <Pressable onPress={() => setAttachedImage(null)} hitSlop={8}>
            <X color={Colors.heroMuted} size={14} />
          </Pressable>
        </View>
      ) : null}

      <View style={styles.inputRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Adjuntar imagen"
          onPress={() => void onAttachImage()}
          style={({ pressed }) => [styles.attachBtn, pressed ? styles.pressed : null]}
        >
          <ImageIcon color={Colors.heroMuted} size={17} strokeWidth={2.1} />
        </Pressable>
        <TextInput
          value={draft}
          onChangeText={setDraft}
          onSubmitEditing={() => void onSend()}
          placeholder="Escribe a Gemini…"
          placeholderTextColor={Colors.heroSubtle}
          returnKeyType="send"
          style={styles.input}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={recording ? 'Soltar para enviar voz' : 'Mantén pulsado para hablar'}
          disabled={busy}
          onPressIn={() => void onStartVoice()}
          onPressOut={() => void finishVoiceRecording()}
          style={({ pressed }) => [
            styles.micBtn,
            recording ? styles.micBtnRecording : null,
            busy ? styles.sendBtnOff : null,
            pressed ? styles.pressed : null,
          ]}
        >
          {recording ? (
            <Square color="#FFFFFF" size={14} strokeWidth={2.4} fill="#FFFFFF" />
          ) : (
            <Mic color={Colors.heroText} size={16} strokeWidth={2.3} />
          )}
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Enviar"
          disabled={!draft.trim() || busy}
          onPress={() => void onSend()}
          style={({ pressed }) => [
            styles.sendBtn,
            (!draft.trim() || busy) ? styles.sendBtnOff : null,
            pressed ? styles.pressed : null,
          ]}
        >
          <ArrowUp color={Colors.heroBg} size={16} strokeWidth={2.6} />
        </Pressable>
      </View>
    </View>
  );
});

export const GeminiSheet = () => {
  const state = useSyncExternalStore(subscribe, () => store);
  return (
    <Sheet visible={state.open} onClose={closeGeminiSheet} tone="dark" fullHeight label="Asistente Gemini">
      <GeminiSheetBody projectId={state.projectId} projectTitle={state.projectTitle} />
    </Sheet>
  );
};

const styles = StyleSheet.create({
  wrap: { flex: 1, gap: 10 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  headLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1, minWidth: 0 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  title: { ...Type.headline, fontSize: 21, color: Colors.heroText },
  modelPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.pill,
    backgroundColor: Colors.heroSurface,
    borderWidth: 1,
    borderColor: Colors.heroBorder,
    maxWidth: 160,
  },
  modelPillText: { ...Type.caption, fontSize: 11.5, color: Colors.heroText, fontFamily: 'Inter_600SemiBold' },
  headActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  iconBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: Colors.heroSurface,
    borderWidth: 1,
    borderColor: Colors.heroBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  contextLine: { ...Type.caption, fontSize: 11.5, color: Colors.heroSubtle },
  modelList: {
    borderRadius: Radius.lg,
    backgroundColor: Colors.heroSurface,
    borderWidth: 1,
    borderColor: Colors.heroBorder,
    padding: 8,
    gap: 6,
  },
  modelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    padding: 10,
    borderRadius: Radius.md,
  },
  modelRowOn: { backgroundColor: 'rgba(255,255,255,0.10)' },
  modelCopy: { flex: 1, gap: 2 },
  modelTitleLine: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  modelName: { ...Type.bodyStrong, fontSize: 13.5, color: Colors.heroText },
  modelTag: { ...Type.caption, fontSize: 10.5, color: Colors.accentHero, fontFamily: 'Inter_600SemiBold' },
  modelDesc: { ...Type.caption, fontSize: 11.5, color: Colors.heroSubtle },
  customRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 4 },
  customInput: {
    flex: 1,
    minHeight: 36,
    paddingHorizontal: 10,
    borderRadius: Radius.sm,
    backgroundColor: 'rgba(255,255,255,0.06)',
    color: Colors.heroText,
    ...Type.caption,
    fontSize: 12.5,
  },
  customApply: { paddingHorizontal: 12, height: 36, borderRadius: Radius.sm, backgroundColor: Colors.surface, justifyContent: 'center' },
  customApplyText: { ...Type.caption, color: Colors.heroBg, fontFamily: 'Inter_600SemiBold' },
  feed: { flex: 1 },
  feedContent: { gap: 10, paddingVertical: 6 },
  emptyBlock: { gap: 10, paddingVertical: 12 },
  emptyTitle: { ...Type.section, fontSize: 16.5, color: Colors.heroText },
  emptySub: { ...Type.caption, fontSize: 13, lineHeight: 19, color: Colors.heroMuted },
  chips: { gap: 8, marginTop: 4 },
  suggestionChip: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: Radius.md,
    backgroundColor: Colors.heroSurface,
    borderWidth: 1,
    borderColor: Colors.heroBorder,
  },
  suggestionText: { ...Type.caption, fontSize: 13, color: Colors.heroText },
  bubble: { borderRadius: Radius.lg, padding: 12, gap: 8, maxWidth: '92%' },
  bubbleUser: { alignSelf: 'flex-end', backgroundColor: Colors.surface },
  bubbleAi: {
    alignSelf: 'flex-start',
    backgroundColor: Colors.heroSurface,
    borderWidth: 1,
    borderColor: Colors.heroBorder,
  },
  bubbleText: { ...Type.body, fontSize: 14.5, lineHeight: 21, color: Colors.heroText },
  bubbleUserText: { color: Colors.heroBg },
  voiceTagRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  imageTag: { ...Type.caption, fontSize: 11, color: Colors.text3, fontFamily: 'Inter_600SemiBold' },
  actionsList: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 2 },
  actionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: Radius.pill,
    backgroundColor: 'rgba(16, 185, 129, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(110, 231, 183, 0.28)',
  },
  actionChipText: { ...Type.caption, fontSize: 11.5, color: '#A7F3D0', fontFamily: 'Inter_600SemiBold' },
  thinkingRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  thinkingText: { ...Type.caption, fontSize: 12.5, color: Colors.heroMuted },
  recordingBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radius.pill,
    backgroundColor: 'rgba(239, 68, 68, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(248, 113, 113, 0.35)',
  },
  recordingDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#EF4444',
  },
  recordingText: { ...Type.caption, fontSize: 12, color: Colors.heroText, flex: 1, fontFamily: 'Inter_600SemiBold' },
  recordingTime: { ...Type.caption, fontSize: 12, color: '#FCA5A5', fontFamily: 'Inter_600SemiBold' },
  recordingCancelBtn: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  attachedBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radius.md,
    backgroundColor: Colors.heroSurface,
  },
  attachedText: { ...Type.caption, fontSize: 12, color: Colors.heroMuted, flex: 1 },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radius.lg,
    backgroundColor: Colors.heroSurface,
    borderWidth: 1,
    borderColor: Colors.heroBorder,
  },
  attachBtn: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
  input: { flex: 1, minHeight: 38, ...Type.body, fontSize: 14.5, color: Colors.heroText, paddingVertical: 0 },
  micBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.10)',
    borderWidth: 1,
    borderColor: Colors.heroBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  micBtnRecording: {
    backgroundColor: '#EF4444',
    borderColor: '#F87171',
  },
  sendBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnOff: { opacity: 0.35 },
  pressed: { opacity: 0.72, transform: [{ scale: 0.96 }] },
});
