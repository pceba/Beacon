import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { PenLine } from 'lucide-react-native';
import { Button } from '../../components/ui/Button';
import { ConfirmSheet } from '../../components/ui/ConfirmSheet';
import { FormScreen } from '../../components/ui/FormScreen';
import { HeroCard } from '../../components/ui/HeroCard';
import { FormSkeleton } from '../../components/ui/Skeleton';
import { TextField } from '../../components/ui/TextField';
import { Colors } from '../../constants/colors';
import { Radius, Spacing } from '../../constants/spacing';
import { Type, tabular } from '../../constants/typography';
import { success, warning } from '../../lib/haptics';
import { useSubmission } from '../../lib/machine';
import { invalidateTables } from '../../lib/query';
import { toast } from '../../lib/toast';
import { getCurrentUserId } from '../../services/authService';
import { createNote, deleteNote, getNoteById, updateNote } from '../../services/noteService';
import { RootStackParamList } from '../../types/navigation';
import { formatNumber } from '../../utils/format';

type Route = RouteProp<RootStackParamList, 'AddNoteModal'>;

export const AddNoteModal = () => {
  const navigation = useNavigation();
  const route = useRoute<Route>();
  const noteId = route.params?.noteId;
  const [loadingNote, setLoadingNote] = useState(Boolean(noteId));
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [error, setError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const submission = useSubmission();

  useEffect(() => {
    if (!noteId) return;
    let active = true;
    const load = async () => {
      try {
        const note = await getNoteById(await getCurrentUserId(), noteId);
        if (!active) return;
        if (!note) {
          toast.show({ message: 'No hemos encontrado la nota.', kind: 'error' });
          navigation.goBack();
          return;
        }
        setTitle(note.title ?? '');
        setContent(note.content ?? '');
        setLoadingNote(false);
      } catch (loadError) {
        if (!active) return;
        console.error(loadError);
        toast.show({ message: 'No se ha podido cargar la nota.', kind: 'error' });
        navigation.goBack();
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [navigation, noteId]);

  const wordCount = useMemo(() => {
    const trimmed = content.trim();
    return trimmed ? trimmed.split(/\s+/).length : 0;
  }, [content]);

  const onSave = () => {
    if (loadingNote) return;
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
        const payload = { title: trimmedTitle || null, content: trimmedContent || trimmedTitle };
        if (noteId) await updateNote(userId, noteId, payload);
        else await createNote(userId, payload);
        void invalidateTables('notes');
        success();
        navigation.goBack();
      } catch (saveError) {
        console.error(saveError);
        toast.show({ message: 'No se ha guardado', kind: 'error' });
      }
    });
  };

  const onDelete = async () => {
    if (!noteId || deleting) return;
    setDeleting(true);
    try {
      await deleteNote(await getCurrentUserId(), noteId);
      warning();
      void invalidateTables('notes');
      setConfirmDelete(false);
      navigation.goBack();
      toast.show({ message: 'Nota eliminada' });
    } catch (deleteError) {
      console.error(deleteError);
      setDeleting(false);
      setConfirmDelete(false);
      toast.show({ message: 'No se ha podido eliminar.', kind: 'error' });
    }
  };

  return (
    <FormScreen
      title={noteId ? 'Editar nota' : 'Nota'}
      saveLabel={noteId ? 'Guardar cambios' : 'Guardar nota'}
      onSave={onSave}
      loading={submission.submitting}
      footer={
        noteId && !loadingNote ? (
          <Button
            title="Eliminar nota"
            variant="danger"
            loading={deleting}
            disabled={submission.submitting || deleting}
            onPress={() => setConfirmDelete(true)}
          />
        ) : null
      }
    >
      {loadingNote ? (
        <FormSkeleton />
      ) : (
        <>
          <HeroCard accent={Colors.accentGlow} accentOpacity={0.24} style={styles.hero}>
            <View style={styles.heroRow}>
              <View style={styles.badge}>
                <PenLine color={Colors.accentHero} size={12} strokeWidth={2.3} />
                <Text maxFontSizeMultiplier={1.2} style={styles.badgeText}>{noteId ? 'EDITANDO NOTA' : 'NOTA RÁPIDA'}</Text>
              </View>
              <Text maxFontSizeMultiplier={1.2} style={styles.count}>
                {wordCount === 1 ? '1 palabra' : `${formatNumber(wordCount)} palabras`}
              </Text>
            </View>
            <Text numberOfLines={1} style={styles.previewTitle}>
              {title.trim() || 'Idea sin título'}
            </Text>
          </HeroCard>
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
            placeholder="Anota una idea, lista o recordatorio…"
            multiline
            numberOfLines={9}
            error={error}
          />
        </>
      )}
      <ConfirmSheet
        visible={confirmDelete}
        title="¿Eliminar la nota?"
        body="Se borrará de tu diario de forma permanente."
        confirmLabel="Eliminar"
        onConfirm={() => void onDelete()}
        onClose={() => setConfirmDelete(false)}
      />
    </FormScreen>
  );
};

const styles = StyleSheet.create({
  hero: { padding: 16, gap: 8 },
  heroRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.pill,
    backgroundColor: Colors.heroSurface,
    borderWidth: 1,
    borderColor: Colors.heroBorder,
  },
  badgeText: { ...Type.label, fontSize: 10, color: Colors.heroMuted, letterSpacing: 0.9 },
  count: { ...Type.caption, ...tabular, fontSize: 12, color: Colors.heroSubtle },
  previewTitle: { ...Type.headline, fontSize: 19, lineHeight: 24, color: Colors.heroText },
});
