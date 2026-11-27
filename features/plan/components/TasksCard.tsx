import React, { memo, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { Plus } from 'lucide-react-native';
import { Card } from '../../../components/ui/Card';
import { Colors } from '../../../constants/colors';
import { Radius } from '../../../constants/spacing';
import { Type } from '../../../constants/typography';
import { useReduceMotion } from '../../../hooks/useReduceMotion';
import { Task } from '../../../types/database';
import { formatNumber } from '../../../utils/format';
import { TaskActions } from '../hooks/useTaskActions';
import { TaskRow } from './TaskRow';

type Props = {
  day: string;
  today: string;
  tasks: Task[];
  actions: TaskActions;
  onEdit?: (task: Task) => void;
};

// Tareas del día (Plan): añadir rápido con pastilla táctil, marcar, editar y borrar con Deshacer.
export const TasksCard = memo(({ day, today, tasks, actions, onEdit }: Props) => {
  const [draft, setDraft] = useState('');
  const reduce = useReduceMotion();
  const done = tasks.filter((task) => task.completed).length;

  const submit = async () => {
    const title = draft.trim();
    if (!title) return;
    setDraft('');
    const saved = await actions.add(title, day);
    if (!saved) setDraft(title);
  };

  return (
    <>
      <View style={styles.head}>
        <Text style={styles.section}>Tareas</Text>
        <Text style={styles.meta}>
          {formatNumber(done)} de {formatNumber(tasks.length)} hechas
        </Text>
      </View>
      <Card style={styles.card}>
        <View style={styles.draft}>
          <View style={styles.plusBadge}>
            <Plus color={Colors.text2} size={13} strokeWidth={2.5} />
          </View>
          <TextInput
            value={draft}
            onChangeText={setDraft}
            onSubmitEditing={() => void submit()}
            placeholder="Añadir tarea"
            placeholderTextColor={Colors.text4}
            accessibilityLabel="Añadir tarea"
            returnKeyType="done"
            style={styles.input}
          />
        </View>
        {tasks.length === 0 ? <Text style={styles.empty}>Sin tareas este día.</Text> : null}
        {tasks.map((task) => (
          <TaskRow key={task.id} task={task} today={today} reduce={reduce} onEdit={onEdit} onToggle={actions.toggle} onRemove={actions.remove} />
        ))}
      </Card>
    </>
  );
});

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  section: { ...Type.section, color: Colors.ink },
  meta: { ...Type.caption, color: Colors.text3 },
  card: { padding: 14, gap: 4 },
  draft: {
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
  input: { flex: 1, minHeight: 42, ...Type.body, fontSize: 15, color: Colors.ink },
  empty: { ...Type.caption, color: Colors.text3, paddingVertical: 10, paddingHorizontal: 4 },
});
