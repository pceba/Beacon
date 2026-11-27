import React, { memo, useCallback } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MoreHorizontal, Play } from 'lucide-react-native';
import { Colors } from '../../../constants/colors';
import { Spacing } from '../../../constants/spacing';
import { Type } from '../../../constants/typography';
import { RoutineSummary } from '../../../services/routineService';
import { routineMeta } from '../labels';

type Props = {
  routine: RoutineSummary;
  locked: boolean;
  last: boolean;
  onStart: (id: string) => void;
  onMenu: (id: string) => void;
};

// Fila 68: tocar empieza el entreno con la rutina; ⋯ abre Editar, Duplicar, Eliminar.
export const RoutineRow = memo(({ routine, locked, last, onStart, onMenu }: Props) => {
  const start = useCallback(() => onStart(routine.id), [onStart, routine.id]);
  const menu = useCallback(() => onMenu(routine.id), [onMenu, routine.id]);
  return (
    <View style={[styles.row, last ? null : styles.divider]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Empezar ${routine.name}`}
        disabled={locked}
        onPress={start}
        style={({ pressed }) => [styles.main, pressed ? styles.pressed : null]}
      >
        <View style={[styles.playBadge, locked ? styles.playBadgeOff : null]}>
          <Play color={locked ? Colors.text4 : Colors.workout} size={13} fill={locked ? 'none' : Colors.workout} strokeWidth={2.2} />
        </View>
        <View style={styles.copy}>
          <Text numberOfLines={1} style={[styles.name, locked ? styles.off : null]}>
            {routine.name}
          </Text>
          <Text numberOfLines={1} style={[styles.meta, locked ? styles.off : null]}>
            {routineMeta(routine.exerciseCount, routine.lastDoneAt)}
          </Text>
        </View>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Opciones de ${routine.name}`}
        onPress={menu}
        style={({ pressed }) => [styles.more, pressed ? styles.pressed : null]}
      >
        <MoreHorizontal color={Colors.text3} size={20} />
      </Pressable>
    </View>
  );
});

const styles = StyleSheet.create({
  row: { minHeight: 68, flexDirection: 'row', alignItems: 'center' },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: Colors.line },
  main: { flex: 1, minHeight: 68, flexDirection: 'row', alignItems: 'center', gap: 12 },
  playBadge: {
    width: 34,
    height: 34,
    borderRadius: 12,
    backgroundColor: Colors.workoutSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playBadgeOff: { backgroundColor: Colors.track },
  copy: { flex: 1, minWidth: 0, gap: 2 },
  name: { ...Type.bodyStrong, fontSize: 15.5, color: Colors.ink },
  meta: { ...Type.caption, fontSize: 12.5, color: Colors.text3 },
  off: { color: Colors.text4 },
  more: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginRight: -Spacing.md },
  pressed: { opacity: 0.7 },
});
