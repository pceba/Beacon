import React, { memo, useCallback, useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { Flame } from 'lucide-react-native';
import { Card } from '../../../components/ui/Card';
import { CheckCircle } from '../../../components/ui/CheckCircle';
import { SwipeRow } from '../../../components/ui/SwipeRow';
import { Colors } from '../../../constants/colors';
import { Radius } from '../../../constants/spacing';
import { Type, tabular } from '../../../constants/typography';
import { Habit } from '../../../types/database';
import { formatNumber } from '../../../utils/format';
import { Entrance } from '../hooks/useEntrance';
import { HabitItem } from '../hooks/useTodayData';
import { sectionStyles } from './sectionStyles';

type Props = {
  items: HabitItem[];
  doneCount: number;
  motion: Entrance;
  onAdd: () => void;
  onEdit: (habit: Habit) => void;
  onToggle: (habit: Habit) => void;
  onDelete: (habit: Habit) => void;
};

export const HabitsSection = memo(({ items, doneCount, motion, onAdd, onEdit, onToggle, onDelete }: Props) => {
  const entering = useMemo(() => motion.enter(5), [motion]);
  return (
    <>
      <Animated.View entering={motion.enter(4)} style={sectionStyles.head}>
        <Text style={sectionStyles.title}>
          Hábitos{' '}
          <Text style={sectionStyles.meta}>
            {formatNumber(doneCount)} de {formatNumber(items.length)}
          </Text>
        </Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Añadir hábito" hitSlop={8} onPress={onAdd} style={sectionStyles.linkHit}>
          <Text style={sectionStyles.link}>Añadir</Text>
        </Pressable>
      </Animated.View>
      <Card inset>
        {items.length === 0 ? <Text style={sectionStyles.empty}>Aún no hay hábitos. Añade el primero.</Text> : null}
        {items.map((item, index) => (
          <HabitRow
            key={item.habit.id}
            habit={item.habit}
            done={item.done}
            streak={item.streak}
            marks={item.marks}
            last={index === items.length - 1}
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

type RowProps = Omit<HabitItem, 'habit'> & {
  habit: Habit;
  last: boolean;
  entering: ReturnType<Entrance['enter']>;
  exiting: Entrance['exit'];
  layout: Entrance['layout'];
  onEdit: (habit: Habit) => void;
  onToggle: (habit: Habit) => void;
  onDelete: (habit: Habit) => void;
};

const HabitRow = memo(({ habit, done, streak, marks, last, entering, exiting, layout, onEdit, onToggle, onDelete }: RowProps) => {
  const toggle = useCallback(() => onToggle(habit), [habit, onToggle]);
  const edit = useCallback(() => onEdit(habit), [habit, onEdit]);
  const remove = useCallback(() => void onDelete(habit), [habit, onDelete]);
  const color = habit.color || Colors.accent;
  return (
    <Animated.View entering={entering} exiting={exiting} layout={layout}>
      <SwipeRow label={`Eliminar ${habit.name}`} onDelete={remove}>
        <View style={[styles.habit, last ? styles.habitLast : null]}>
          <CheckCircle done={done} color={color} label={habit.name} onPress={toggle} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Editar hábito ${habit.name}`}
            onPress={edit}
            style={({ pressed }) => [styles.habitMain, pressed ? styles.pressed : null]}
          >
            <View style={styles.habitCopy}>
              <View style={styles.nameLine}>
                <Text numberOfLines={1} style={styles.habitName}>
                  {habit.name}
                </Text>
                {streak >= 2 ? (
                  <View style={styles.streakPill}>
                    <Flame color={Colors.workout} size={11} strokeWidth={2.4} />
                    <Text style={styles.streakText}>{formatNumber(streak)} d</Text>
                  </View>
                ) : null}
              </View>
              <Text style={styles.habitMeta}>{done ? 'Hecho hoy' : 'Hoy pendiente'}</Text>
            </View>
            <View style={styles.week}>
              {marks.split('').map((on, index) => (
                <View
                  key={index}
                  style={[
                    styles.dot,
                    on === '1' ? { backgroundColor: color } : styles.dotOff,
                    index === 6 ? styles.dotToday : null,
                  ]}
                />
              ))}
            </View>
          </Pressable>
        </View>
      </SwipeRow>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  habit: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: Colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.line,
  },
  habitLast: { borderBottomWidth: 0 },
  habitMain: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 },
  pressed: { opacity: 0.7 },
  habitCopy: { flex: 1, minWidth: 0, minHeight: 44, justifyContent: 'center', gap: 2 },
  nameLine: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  habitName: { ...Type.bodyStrong, fontSize: 15, color: Colors.ink, flexShrink: 1 },
  streakPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: Radius.pill,
    backgroundColor: Colors.workoutSoft,
  },
  streakText: { ...tabular, fontFamily: 'Outfit_600SemiBold', fontSize: 11, lineHeight: 14, color: Colors.workout },
  habitMeta: { ...Type.caption, fontSize: 12, color: Colors.text3 },
  week: { flexDirection: 'row', gap: 4 },
  dot: { width: 9, height: 9, borderRadius: 3.5 },
  dotOff: { backgroundColor: Colors.line },
  dotToday: { borderWidth: 1.5, borderColor: Colors.ink },
});
