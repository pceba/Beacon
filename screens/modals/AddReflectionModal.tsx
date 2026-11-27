import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { ConfirmSheet } from '../../components/ui/ConfirmSheet';
import { FormScreen } from '../../components/ui/FormScreen';
import { MoodFace } from '../../components/ui/MoodFace';
import { FormSkeleton } from '../../components/ui/Skeleton';
import { TextField } from '../../components/ui/TextField';
import { Colors } from '../../constants/colors';
import { cardShadow, Radius, Spacing } from '../../constants/spacing';
import { Type } from '../../constants/typography';
import { selection, success, warning } from '../../lib/haptics';
import { useSubmission } from '../../lib/machine';
import { invalidateTables } from '../../lib/query';
import { toast } from '../../lib/toast';
import { getCurrentUserId } from '../../services/authService';
import { createJournalEntry, deleteJournalEntry, getJournalEntryById, updateJournalEntry } from '../../services/journalService';
import { RootStackParamList } from '../../types/navigation';
import { MOODS, moodScale } from '../../utils/mood';

type Route = RouteProp<RootStackParamList, 'AddReflectionModal'>;

export const AddReflectionModal = () => {
  const navigation = useNavigation();
  const route = useRoute<Route>();
  const entryId = route.params?.entryId;
  const [loadingEntry, setLoadingEntry] = useState(Boolean(entryId));
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [mood, setMood] = useState(3);
  const [tags, setTags] = useState('');
  const [error, setError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const submission = useSubmission();

  useEffect(() => {
    if (!entryId) return;
    let active = true;
    const load = async () => {
      try {
        const entry = await getJournalEntryById(await getCurrentUserId(), entryId);
        if (!active) return;
        if (!entry) {
          toast.show({ message: 'No hemos encontrado la reflexión.', kind: 'error' });
          navigation.goBack();
          return;
        }
        setTitle(entry.title ?? '');
        setContent(entry.content ?? '');
        setMood(moodScale(entry.mood_score) ?? 3);
        setTags((entry.tags ?? []).join(', '));
        setLoadingEntry(false);
      } catch (loadError) {
        if (!active) return;
        console.error(loadError);
        toast.show({ message: 'No se ha podido cargar la reflexión.', kind: 'error' });
        navigation.goBack();
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [entryId, navigation]);

  const parsedTags = useMemo(
    () =>
      tags
        .split(',')
        .map((tag) => tag.trim())
        .filter(Boolean),
    [tags],
  );

  const onSave = () => {
    if (loadingEntry) return;
    const trimmedContent = content.trim();
    const trimmedTitle = title.trim();
    if (!trimmedContent && !trimmedTitle) {
      setError('Escribe algo antes de guardar.');
      return;
    }
    setError('');
    void submission.run(async () => {
      try {
        const userId = await getCurrentUserId();
        const payload = {
          title: trimmedTitle || null,
          content: trimmedContent || trimmedTitle,
          mood_score: mood,
          tags: parsedTags,
        };
        if (entryId) await updateJournalEntry(userId, entryId, payload);
        else await createJournalEntry(userId, payload);
        void invalidateTables('journal_entries');
        success();
        navigation.goBack();
      } catch (saveError) {
        console.error(saveError);
        toast.show({ message: 'No se ha guardado', kind: 'error' });
      }
    });
  };

  const onDelete = async () => {
    if (!entryId || deleting) return;
    setDeleting(true);
    try {
      await deleteJournalEntry(await getCurrentUserId(), entryId);
      warning();
      void invalidateTables('journal_entries');
      setConfirmDelete(false);
      navigation.goBack();
      toast.show({ message: 'Reflexión eliminada' });
    } catch (deleteError) {
      console.error(deleteError);
      setDeleting(false);
      setConfirmDelete(false);
      toast.show({ message: 'No se ha podido eliminar.', kind: 'error' });
    }
  };

  return (
    <FormScreen
      title={entryId ? 'Editar reflexión' : 'Reflexión'}
      saveLabel={entryId ? 'Guardar cambios' : 'Guardar reflexión'}
      onSave={onSave}
      loading={submission.submitting}
      footer={
        entryId && !loadingEntry ? (
          <Button
            title="Eliminar reflexión"
            variant="danger"
            loading={deleting}
            disabled={submission.submitting || deleting}
            onPress={() => setConfirmDelete(true)}
          />
        ) : null
      }
    >
      {loadingEntry ? (
        <FormSkeleton />
      ) : (
        <>
          <Card style={styles.moodCard}>
            <Text style={styles.sectionLabel}>¿CÓMO TE SIENTES?</Text>
            <View style={styles.moodRow}>
              {MOODS.map(({ score, label }, index) => {
                const selected = mood === score;
                return (
                  <Pressable
                    key={score}
                    accessibilityRole="button"
                    accessibilityLabel={label}
                    accessibilityState={{ selected }}
                    onPress={() => {
                      selection();
                      setMood(score);
                    }}
                    style={({ pressed }) => [styles.moodChip, selected ? styles.moodChipOn : null, pressed ? styles.pressed : null]}
                  >
                    <MoodFace index={index} color={selected ? Colors.surface : Colors.text2} size={22} />
                    <Text style={[styles.moodLabel, selected ? styles.moodLabelOn : null]}>{label}</Text>
                  </Pressable>
                );
              })}
            </View>
          </Card>

          <TextField
            label="Título"
            value={title}
            onChangeText={(value) => {
              setTitle(value);
              if (error) setError('');
            }}
            placeholder="Opcional"
          />
          <TextField
            label="Texto"
            value={content}
            onChangeText={(value) => {
              setContent(value);
              if (error) setError('');
            }}
            placeholder="¿Qué ha marcado tu día?"
            multiline
            numberOfLines={8}
            error={error}
          />
          <TextField label="Etiquetas" value={tags} onChangeText={setTags} placeholder="calma, entreno, lectura…" />
          {parsedTags.length > 0 ? (
            <View style={styles.tagPreview}>
              {parsedTags.map((tag, index) => (
                <View key={`${tag}-${index}`} style={styles.tagPill}>
                  <Text style={styles.tagText}>#{tag}</Text>
                </View>
              ))}
            </View>
          ) : null}
        </>
      )}
      <ConfirmSheet
        visible={confirmDelete}
        title="¿Eliminar la reflexión?"
        body="Se borrará de tu diario de forma permanente."
        confirmLabel="Eliminar"
        onConfirm={() => void onDelete()}
        onClose={() => setConfirmDelete(false)}
      />
    </FormScreen>
  );
};

const styles = StyleSheet.create({
  loading: { marginTop: Spacing.xxl },
  moodCard: { padding: 14, gap: 10 },
  sectionLabel: { ...Type.label, color: Colors.text3 },
  moodRow: { flexDirection: 'row', gap: 6 },
  moodChip: {
    flex: 1,
    minHeight: 66,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: Colors.fill,
    borderWidth: 1,
    borderColor: Colors.hairline,
    paddingHorizontal: 2,
  },
  moodChipOn: { backgroundColor: Colors.heroBg, borderColor: Colors.heroBg, ...cardShadow },
  pressed: { opacity: 0.76, transform: [{ scale: 0.95 }] },
  moodLabel: { fontFamily: 'Outfit_600SemiBold', fontSize: 11, color: Colors.text2, textAlign: 'center' },
  moodLabelOn: { color: Colors.surface },
  tagPreview: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: -4 },
  tagPill: {
    backgroundColor: Colors.moodSoft,
    borderRadius: Radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  tagText: { ...Type.caption, fontSize: 12, color: Colors.mood, fontFamily: 'Outfit_600SemiBold' },
});
