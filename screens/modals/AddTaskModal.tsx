import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { CalendarDays, SquareCheck } from 'lucide-react-native';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { ConfirmSheet } from '../../components/ui/ConfirmSheet';
import { FormScreen } from '../../components/ui/FormScreen';
import { HeroCard } from '../../components/ui/HeroCard';
import { Segmented } from '../../components/ui/Segmented';
import { FormSkeleton } from '../../components/ui/Skeleton';
import { TextField } from '../../components/ui/TextField';
import { Colors } from '../../constants/colors';
import { Radius, Spacing } from '../../constants/spacing';
import { Type } from '../../constants/typography';
import { DateField } from '../../features/plan/components/PickerFields';
import { selection, success, warning } from '../../lib/haptics';
import { useSubmission } from '../../lib/machine';
import { invalidateTables } from '../../lib/query';
import { toast } from '../../lib/toast';
import { getCurrentUserId } from '../../services/authService';
import { createTask, deleteTask, getTaskById, updateTask } from '../../services/taskService';
import { Task } from '../../types/database';
import { RootStackParamList } from '../../types/navigation';
import { addDays, dayOf, fromKey, keyOf } from '../../utils/dates';
import { monthDay } from '../../utils/labels';

type Route = RouteProp<RootStackParamList, 'AddTaskModal'>;

const PRIORITY_LABELS: Record<Task['priority'], string> = {
  low: 'Baja',
  medium: 'Media',
  high: 'Alta',
};

const PRIORITY_ACCENTS: Record<Task['priority'], string> = {
  low: '#4C73FF',
  medium: '#4C73FF',
  high: '#4C73FF',
};

export const AddTaskModal = () => {
  const navigation = useNavigation();
  const route = useRoute<Route>();
  const taskId = route.params?.taskId;
  const todayKey = useMemo(() => keyOf(new Date()), []);
  const tomorrowKey = useMemo(() => keyOf(addDays(fromKey(todayKey), 1)), [todayKey]);

  const [loadingTask, setLoadingTask] = useState(Boolean(taskId));
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [deadline, setDeadline] = useState<string | null>(route.params?.date ?? todayKey);
  const [priority, setPriority] = useState<Task['priority']>('medium');
  const [error, setError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const submission = useSubmission();

  useEffect(() => {
    if (!taskId) return;
    let active = true;
    const load = async () => {
      try {
        const task = await getTaskById(await getCurrentUserId(), taskId);
        if (!active) return;
        if (!task) {
          toast.show({ message: 'No hemos encontrado la tarea.', kind: 'error' });
          navigation.goBack();
          return;
        }
        setTitle(task.title);
        setNotes(task.description ?? '');
        setDeadline(task.deadline ? dayOf(task.deadline) : null);
        setPriority(task.priority ?? 'medium');
        setLoadingTask(false);
      } catch (loadError) {
        if (!active) return;
        console.error(loadError);
        toast.show({ message: 'No se ha podido cargar la tarea.', kind: 'error' });
        navigation.goBack();
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [navigation, taskId]);

  const onSave = () => {
    if (loadingTask) return;
    const trimmed = title.trim();
    if (!trimmed) {
      setError('Ponle un nombre.');
      return;
    }
    setError('');
    void submission.run(async () => {
      try {
        const userId = await getCurrentUserId();
        const payload = {
          title: trimmed,
          description: notes.trim() || null,
          deadline,
          priority,
        };
        if (taskId) {
          await updateTask(userId, taskId, payload);
        } else {
          await createTask(userId, { ...payload, completed: false });
        }
        void invalidateTables('tasks');
        success();
        navigation.goBack();
      } catch (saveError) {
        console.error(saveError);
        toast.show({ message: 'No se ha guardado', kind: 'error' });
      }
    });
  };

  const onDelete = async () => {
    if (!taskId || deleting) return;
    setDeleting(true);
    try {
      await deleteTask(await getCurrentUserId(), taskId);
      warning();
      void invalidateTables('tasks');
      setConfirmDelete(false);
      navigation.goBack();
      toast.show({ message: 'Tarea eliminada' });
    } catch (deleteError) {
      console.error(deleteError);
      setDeleting(false);
      setConfirmDelete(false);
      toast.show({ message: 'No se ha podido eliminar.', kind: 'error' });
    }
  };

  const scheduleSummary =
    deadline === null
      ? 'Sin fecha'
      : deadline === todayKey
        ? 'Hoy'
        : deadline === tomorrowKey
          ? 'Mañana'
          : monthDay(fromKey(deadline));

  return (
    <FormScreen
      title={taskId ? 'Editar tarea' : 'Tarea'}
      saveLabel={taskId ? 'Guardar cambios' : 'Guardar tarea'}
      onSave={onSave}
      loading={submission.submitting}
      footer={
        taskId && !loadingTask ? (
          <Button
            title="Eliminar tarea"
            variant="danger"
            loading={deleting}
            disabled={submission.submitting || deleting}
            onPress={() => setConfirmDelete(true)}
          />
        ) : null
      }
    >
      {loadingTask ? (
        <FormSkeleton />
      ) : (
        <>
          <HeroCard accent={PRIORITY_ACCENTS[priority]} accentOpacity={0.26} style={styles.hero}>
            <View style={styles.heroTop}>
              <View style={styles.heroBadge}>
                <SquareCheck color={Colors.heroMuted} size={12} strokeWidth={2.3} />
                <Text style={styles.heroBadgeText}>{scheduleSummary}</Text>
              </View>
              <Text style={styles.heroPriority}>Prioridad {PRIORITY_LABELS[priority].toLowerCase()}</Text>
            </View>
            <Text numberOfLines={2} style={styles.heroTitle}>
              {title.trim() || 'Tu próxima tarea'}
            </Text>
          </HeroCard>

          <TextField
            label="Tarea"
            value={title}
            onChangeText={(value) => {
              setTitle(value);
              if (error) setError('');
            }}
            placeholder="Llamar, comprar…"
            error={error}
          />
          <TextField label="Notas" value={notes} onChangeText={setNotes} placeholder="Opcional" multiline numberOfLines={3} />

          <Card style={styles.scheduleCard}>
            <View style={styles.scheduleHead}>
              <View style={styles.scheduleLabelRow}>
                <CalendarDays color={Colors.text3} size={14} strokeWidth={2.2} />
                <Text style={styles.sectionLabel}>FECHA</Text>
              </View>
              {deadline ? <DateField label="Fecha límite" value={deadline} onChange={setDeadline} /> : null}
            </View>
            <View style={styles.quickDates}>
              {[
                { key: 'today', label: 'Hoy', value: todayKey, active: deadline === todayKey },
                { key: 'tomorrow', label: 'Mañana', value: tomorrowKey, active: deadline === tomorrowKey },
                { key: 'none', label: 'Sin fecha', value: null, active: deadline === null },
              ].map((option) => (
                <Pressable
                  key={option.key}
                  accessibilityRole="button"
                  accessibilityLabel={option.label}
                  accessibilityState={{ selected: option.active }}
                  onPress={() => {
                    selection();
                    setDeadline(option.value);
                  }}
                  style={({ pressed }) => [
                    styles.quickChip,
                    option.active ? styles.quickChipOn : null,
                    pressed ? styles.pressed : null,
                  ]}
                >
                  <Text style={[styles.quickChipText, option.active ? styles.quickChipTextOn : null]}>{option.label}</Text>
                </Pressable>
              ))}
            </View>
            <View style={styles.divider} />
            <Text style={styles.sectionLabel}>PRIORIDAD</Text>
            <Segmented
              value={priority}
              onChange={(next) => {
                selection();
                setPriority(next);
              }}
              options={[
                { value: 'low', label: 'Baja' },
                { value: 'medium', label: 'Media' },
                { value: 'high', label: 'Alta' },
              ]}
            />
          </Card>
        </>
      )}
      <ConfirmSheet
        visible={confirmDelete}
        title="¿Eliminar la tarea?"
        body="Se borrará de tu lista y de tu plan."
        confirmLabel="Eliminar"
        onConfirm={() => void onDelete()}
        onClose={() => setConfirmDelete(false)}
      />
    </FormScreen>
  );
};

const styles = StyleSheet.create({
  loading: { marginTop: Spacing.xxl },
  hero: { padding: 16, gap: 8 },
  heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  heroBadge: {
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
  heroBadgeText: { ...Type.caption, fontSize: 11.5, color: Colors.heroMuted, fontFamily: 'Outfit_600SemiBold' },
  heroPriority: { ...Type.caption, fontSize: 11.5, color: Colors.heroSubtle },
  heroTitle: { ...Type.headline, fontSize: 19, lineHeight: 25, color: Colors.heroText },
  scheduleCard: { gap: Spacing.md },
  scheduleHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 40, gap: Spacing.sm },
  scheduleLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  sectionLabel: { ...Type.label, color: Colors.text3 },
  quickDates: { flexDirection: 'row', gap: 8 },
  quickChip: {
    flex: 1,
    minHeight: 38,
    borderRadius: Radius.pill,
    backgroundColor: Colors.fill,
    borderWidth: 1,
    borderColor: Colors.hairline,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  quickChipOn: { backgroundColor: Colors.heroBg, borderColor: Colors.heroBg },
  quickChipText: { ...Type.caption, fontSize: 13, color: Colors.text2, fontFamily: 'Outfit_600SemiBold' },
  quickChipTextOn: { color: Colors.heroText },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: Colors.line },
  pressed: { opacity: 0.74, transform: [{ scale: 0.96 }] },
});
