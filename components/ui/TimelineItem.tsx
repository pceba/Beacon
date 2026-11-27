import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { BookOpen, CheckSquare, Dumbbell, Moon, PenLine, Sparkles, Utensils } from 'lucide-react-native';
import { Colors } from '../../constants/colors';
import { cardShadow, Radius, Spacing } from '../../constants/spacing';
import { Type, tabular } from '../../constants/typography';
import { TimelineEntry } from '../../types/database';
import { entryLabel } from '../../utils/labels';

type Props = {
  entry: TimelineEntry;
  onEdit?: () => void;
  onDelete?: () => void;
};

const typeMeta: Record<
  TimelineEntry['type'],
  { icon: typeof BookOpen; color: string; soft: string }
> = {
  sleep: { icon: Moon, color: Colors.sleep, soft: Colors.sleepSoft },
  workout: { icon: Dumbbell, color: Colors.workout, soft: Colors.workoutSoft },
  nutrition: { icon: Utensils, color: Colors.food, soft: Colors.foodSoft },
  habit: { icon: Sparkles, color: Colors.accent, soft: Colors.accentSoft },
  journal: { icon: BookOpen, color: Colors.mood, soft: Colors.moodSoft },
  task: { icon: CheckSquare, color: Colors.ink, soft: Colors.track },
  note: { icon: PenLine, color: Colors.text2, soft: Colors.fill },
};

export const TimelineItem = ({ entry, onEdit, onDelete }: Props) => {
  const { icon: Icon, color, soft } = typeMeta[entry.type];

  return (
    <View style={styles.card}>
      <View style={[styles.icon, { backgroundColor: soft }]}>
        <Icon size={16} color={color} strokeWidth={2.2} />
      </View>
      <View style={styles.body}>
        <View style={styles.top}>
          <Text numberOfLines={1} style={styles.title}>
            {entry.title}
          </Text>
          {entry.timestamp ? <Text style={styles.time}>{entry.timestamp}</Text> : null}
        </View>
        <Text numberOfLines={2} style={styles.subtitle}>
          {entry.subtitle || entryLabel(entry.type)}
        </Text>
        {onEdit || onDelete ? (
          <View style={styles.actions}>
            {onEdit ? (
              <Pressable accessibilityRole="button" accessibilityLabel={`Editar ${entry.title}`} hitSlop={8} onPress={onEdit}>
                <Text style={styles.action}>Editar</Text>
              </Pressable>
            ) : null}
            {onDelete ? (
              <Pressable accessibilityRole="button" accessibilityLabel={`Eliminar ${entry.title}`} hitSlop={8} onPress={onDelete}>
                <Text style={[styles.action, styles.danger]}>Eliminar</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.md,
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.hairline,
    padding: 16,
    ...cardShadow,
  },
  icon: {
    width: 38,
    height: 38,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: Colors.hairline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { flex: 1, minWidth: 0, gap: 3 },
  top: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  time: { ...Type.caption, ...tabular, fontSize: 12, color: Colors.text3 },
  title: { flex: 1, minWidth: 0, ...Type.bodyStrong, fontSize: 15.5, color: Colors.ink },
  subtitle: { ...Type.caption, fontSize: 13.5, lineHeight: 19, color: Colors.text2 },
  actions: { marginTop: Spacing.xs, flexDirection: 'row', gap: Spacing.lg },
  action: { ...Type.bodyStrong, fontSize: 14, color: Colors.accent },
  danger: { color: Colors.danger },
});
