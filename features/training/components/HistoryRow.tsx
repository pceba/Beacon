import React, { memo, useCallback } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ChevronRight, Dumbbell } from 'lucide-react-native';
import { PressableScale } from '../../../components/PressableScale';
import { Colors } from '../../../constants/colors';
import { Radius, Spacing } from '../../../constants/spacing';
import { Type, tabular } from '../../../constants/typography';
import { HistoryItem } from '../../../services/workoutService';
import { historyMeta, weekdayDayMonth } from '../labels';

type Props = { item: HistoryItem; onOpen: (id: string) => void };

export const HISTORY_ROW_HEIGHT = 70;

// «jue 16 oct · Pierna» a la izquierda y pastilla «52 min · 4.250 kg» a la derecha.
export const HistoryRow = memo(({ item, onOpen }: Props) => {
  const open = useCallback(() => onOpen(item.id), [item.id, onOpen]);
  const meta = historyMeta(item.duration_minutes, item.volumeKg);
  const date = weekdayDayMonth(item.started_at);
  return (
    <PressableScale accessibilityLabel={`${item.name}, ${date}, ${meta}`} onPress={open} style={styles.row}>
      <View style={styles.badge}>
        <Dumbbell color={Colors.workout} size={16} strokeWidth={2.3} />
      </View>
      <View style={styles.copy}>
        <Text numberOfLines={1} style={styles.name}>
          {item.name}
        </Text>
        <Text style={styles.date}>{date}</Text>
      </View>
      {meta ? (
        <View style={styles.metaPill}>
          <Text style={styles.meta}>{meta}</Text>
        </View>
      ) : null}
      <ChevronRight color={Colors.text4} size={16} />
    </PressableScale>
  );
});

const styles = StyleSheet.create({
  row: {
    height: HISTORY_ROW_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: Spacing.s16,
    backgroundColor: Colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.line,
  },
  badge: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: Colors.workoutSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copy: { flex: 1, minWidth: 0, gap: 2 },
  date: { ...Type.caption, fontSize: 12, color: Colors.text3 },
  name: { ...Type.bodyStrong, fontSize: 15, color: Colors.ink },
  metaPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: Radius.pill,
    backgroundColor: Colors.fill,
  },
  meta: { ...Type.caption, fontSize: 12, ...tabular, color: Colors.text2, fontFamily: 'Outfit_600SemiBold' },
});
