import React, { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, FadeOut, LinearTransition } from 'react-native-reanimated';
import { MoreHorizontal } from 'lucide-react-native';
import { CheckBox } from '../../../components/ui/CheckBox';
import { SwipeRow } from '../../../components/ui/SwipeRow';
import { Colors } from '../../../constants/colors';
import { Motion } from '../../../constants/motion';
import { Type } from '../../../constants/typography';
import { Task } from '../../../types/database';
import { taskTiming } from '../../../utils/taskMeta';

type Props = {
  task: Task;
  today: string;
  reduce: boolean;
  onEdit?: (task: Task) => void;
  onToggle: (task: Task) => void;
  onRemove: (task: Task) => void;
};

const enter = FadeInDown.duration(Motion.enter);
const leave = FadeOut.duration(Motion.exit);
const layout = LinearTransition.duration(Motion.enter);
const fadeIn = FadeInDown.duration(Motion.reduced);
const fadeOut = FadeOut.duration(Motion.reduced);

// Fila de tarea del Plan: CheckBox, tocar para editar, deslizar para borrar y ⋯ como alternativa visible.
export const TaskRow = memo(({ task, today, reduce, onEdit, onToggle, onRemove }: Props) => {
  const timing = !task.completed ? taskTiming(task.deadline, today, task.priority) : null;
  return (
    <Animated.View entering={reduce ? fadeIn : enter} exiting={reduce ? fadeOut : leave} layout={reduce ? undefined : layout}>
      <SwipeRow label={`Eliminar ${task.title}`} onDelete={() => onRemove(task)}>
        <View style={styles.row}>
          <CheckBox done={task.completed} label={task.title} onPress={() => onToggle(task)} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Editar tarea ${task.title}`}
            onPress={onEdit ? () => onEdit(task) : undefined}
            style={({ pressed }) => [styles.copy, pressed && onEdit ? styles.copyPressed : null]}
          >
            <Text style={[styles.title, task.completed ? styles.done : null]}>{task.title}</Text>
            {timing ? <Text style={timing.overdue ? styles.due : styles.when}>{timing.text}</Text> : null}
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Opciones de ${task.title}`}
            hitSlop={10}
            onPress={() => onRemove(task)}
            style={({ pressed }) => [styles.more, pressed ? styles.pressed : null]}
          >
            <MoreHorizontal color={Colors.text3} size={18} />
          </Pressable>
        </View>
      </SwipeRow>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  row: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 4,
    backgroundColor: Colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.line,
  },
  copy: { flex: 1, minHeight: 44, justifyContent: 'center', gap: 2, paddingVertical: 6 },
  copyPressed: { opacity: 0.7 },
  title: { ...Type.body, fontSize: 15, color: Colors.ink },
  done: { color: Colors.text4, textDecorationLine: 'line-through' },
  due: { ...Type.caption, fontSize: 12, color: Colors.danger, fontFamily: 'Outfit_600SemiBold' },
  when: { ...Type.caption, fontSize: 12, color: Colors.text3 },
  more: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  pressed: { backgroundColor: Colors.fill },
});
