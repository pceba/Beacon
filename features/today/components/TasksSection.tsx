import React, { memo, useCallback, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { ArrowUp, Plus } from 'lucide-react-native';
import { Card } from '../../../components/ui/Card';
import { CheckBox } from '../../../components/ui/CheckBox';
import { SwipeRow } from '../../../components/ui/SwipeRow';
import { Colors } from '../../../constants/colors';
import { Radius } from '../../../constants/spacing';
import { Type } from '../../../constants/typography';
import { parseProjectRef } from '../../projects/projectTaskBridge';
import { Task } from '../../../types/database';
import { formatNumber } from '../../../utils/format';
import { taskTiming } from '../../../utils/taskMeta';
import { Entrance } from '../hooks/useEntrance';
import { sectionStyles } from './sectionStyles';

type Props = {
  tasks: Task[];
  todayKey: string;
  motion: Entrance;
  onOpenPlan: () => void;
  onEdit: (task: Task) => void;
  onToggle: (task: Task) => void;
  onDelete: (task: Task) => void;
  onAdd: (title: string) => Promise<boolean>;
};

export const TasksSection = memo(({ tasks, todayKey, motion, onOpenPlan, onEdit, onToggle, onDelete, onAdd }: Props) => {
  const entering = useMemo(() => motion.enter(8), [motion]);
  return (
    <>
      <Animated.View entering={motion.enter(7)} style={sectionStyles.head}>
        <Text style={sectionStyles.title}>
          Tareas <Text style={sectionStyles.meta}>{formatNumber(tasks.length)} hoy</Text>
        </Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Ver plan" hitSlop={8} onPress={onOpenPlan} style={sectionStyles.linkHit}>
          <Text style={sectionStyles.link}>Ver plan</Text>
        </Pressable>
      </Animated.View>
      <Card style={styles.card}>
        <TaskDraft onAdd={onAdd} />
        {tasks.length === 0 ? <Text style={styles.empty}>Nada pendiente hoy.</Text> : null}
        {tasks.map((task, index) => (
          <TaskRow
            key={task.id}
            task={task}
            todayKey={todayKey}
            last={index === tasks.length - 1}
            entering={entering}
            exiting={motion.exit}
            layout={motion.layout}
            onEdit={onEdit}
            onToggle={onToggle}
            onDelete={onDelete}
          />
        ))}
      </Card>
    </>
  );
});

// El borrador vive aquí para que escribir no repinte el resto de Hoy.
const TaskDraft = memo(({ onAdd }: { onAdd: (title: string) => Promise<boolean> }) => {
  const [draft, setDraft] = useState('');
  const submit = useCallback(async () => {
    const title = draft.trim();
    if (!title) return;
    setDraft('');
    if (!(await onAdd(title))) setDraft(title);
  }, [draft, onAdd]);
  const hasText = draft.trim().length > 0;
  return (
    <View style={styles.taskDraft}>
      <View style={styles.plusBadge}>
        <Plus color={Colors.text2} size={13} strokeWidth={2.5} />
      </View>
      <TextInput
        value={draft}
        onChangeText={setDraft}
        onSubmitEditing={() => void submit()}
        placeholder="Añadir tarea para hoy"
        placeholderTextColor={Colors.text4}
        accessibilityLabel="Nueva tarea"
        returnKeyType="done"
        style={styles.taskInput}
      />
      {hasText ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Guardar tarea"
          hitSlop={6}
          onPress={() => void submit()}
          style={({ pressed }) => [styles.sendBtn, pressed ? styles.pressed : null]}
        >
          <ArrowUp color={Colors.surface} size={15} strokeWidth={2.6} />
        </Pressable>
      ) : null}
    </View>
  );
});

type RowProps = {
  task: Task;
  todayKey: string;
  last: boolean;
  entering: ReturnType<Entrance['enter']>;
  exiting: Entrance['exit'];
  layout: Entrance['layout'];
  onEdit: (task: Task) => void;
  onToggle: (task: Task) => void;
  onDelete: (task: Task) => void;
};

const TaskRow = memo(({ task, todayKey, last, entering, exiting, layout, onEdit, onToggle, onDelete }: RowProps) => {
  const toggle = useCallback(() => onToggle(task), [onToggle, task]);
  const edit = useCallback(() => onEdit(task), [onEdit, task]);
  const remove = useCallback(() => void onDelete(task), [onDelete, task]);
  const timing = taskTiming(task.deadline, todayKey, task.priority);
  const projectRef = parseProjectRef(task.description);
  return (
    <Animated.View entering={entering} exiting={exiting} layout={layout}>
      <SwipeRow label={`Eliminar ${task.title}`} onDelete={remove}>
        <View style={[styles.task, last ? styles.taskLast : null]}>
          <CheckBox done={task.completed} label={task.title} onPress={toggle} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Editar tarea ${task.title}`}
            onPress={edit}
            style={({ pressed }) => [styles.taskCopy, pressed ? styles.pressed : null]}
          >
            <Text numberOfLines={2} style={[styles.taskTitle, task.completed ? styles.taskDone : null]}>
              {task.title}
            </Text>
            {timing || projectRef?.projectTitle ? (
              <View style={styles.metaRow}>
                {projectRef?.projectTitle ? (
                  <View style={styles.projectPill}>
                    <Text numberOfLines={1} style={styles.projectPillText}>{projectRef.projectTitle}</Text>
                  </View>
                ) : null}
                {timing ? <Text style={timing.overdue ? styles.overdue : styles.when}>{timing.text}</Text> : null}
              </View>
            ) : null}
          </Pressable>
        </View>
      </SwipeRow>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  card: { padding: 14, gap: 4 },
  taskDraft: {
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Colors.fill,
    borderRadius: Radius.md,
    paddingHorizontal: 12,
    marginBottom: 4,
    borderWidth: 1,
    borderColor: Colors.hairline,
  },
  plusBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  taskInput: { flex: 1, minHeight: 42, ...Type.body, fontSize: 15, color: Colors.ink },
  sendBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: Colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  empty: { ...Type.caption, color: Colors.text3, paddingVertical: 10, paddingHorizontal: 4 },
  task: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 4,
    backgroundColor: Colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.line,
  },
  taskLast: { borderBottomWidth: 0 },
  taskCopy: { flex: 1, minHeight: 44, justifyContent: 'center', gap: 2, paddingVertical: 6 },
  pressed: { opacity: 0.7 },
  taskTitle: { ...Type.body, fontSize: 15, color: Colors.ink },
  taskDone: { color: Colors.text4, textDecorationLine: 'line-through' },
  when: { ...Type.caption, fontSize: 12, color: Colors.text3 },
  overdue: { ...Type.caption, fontSize: 12, color: Colors.danger, fontFamily: 'Inter_600SemiBold' },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  projectPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: Radius.pill,
    backgroundColor: Colors.fill,
    borderWidth: 1,
    borderColor: Colors.hairline,
    maxWidth: 150,
  },
  projectPillText: { ...Type.caption, fontSize: 10.5, color: Colors.text2, fontFamily: 'Inter_600SemiBold' },
});
