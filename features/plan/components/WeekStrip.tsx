import React, { memo, useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Card } from '../../../components/ui/Card';
import { Colors } from '../../../constants/colors';
import { cardShadow, Radius } from '../../../constants/spacing';
import { Type, tabular } from '../../../constants/typography';
import { WEEKDAY_LETTERS, fromKey, keyOf } from '../../../utils/dates';
import { formatNumber } from '../../../utils/format';
import { weekdayName } from '../../../utils/labels';
import { DayBucket, weekDays } from '../calendarLayout';
import { useSwipe } from '../hooks/useSwipe';

const dotsOf = (bucket: DayBucket | undefined): string[] => {
  if (!bucket) return [];
  const colors: string[] = [];
  if (bucket.events.length) colors.push(Colors.accent);
  if (bucket.tasks.some((task) => !task.completed)) colors.push(Colors.ink);
  if (bucket.tasks.some((task) => task.completed)) colors.push(Colors.food);
  return colors;
};

type DayProps = {
  date: Date;
  dayKey: string;
  letter: string;
  on: boolean;
  isToday: boolean;
  bucket: DayBucket | undefined;
  onSelect: (dayKey: string) => void;
};

const StripDay = memo(({ date, dayKey, letter, on, isToday, bucket, onSelect }: DayProps) => (
  <Pressable
    accessibilityRole="tab"
    accessibilityLabel={`${weekdayName(date)} ${date.getDate()}${isToday ? ', hoy' : ''}`}
    accessibilityState={{ selected: on }}
    onPress={() => onSelect(dayKey)}
    style={({ pressed }) => [
      styles.day,
      isToday && !on ? styles.dayToday : null,
      on ? styles.dayOn : null,
      pressed && !on ? styles.dayPressed : null,
    ]}
  >
    <Text style={[styles.letter, isToday && !on ? styles.todayLetter : null, on ? styles.onLetter : null]}>{letter}</Text>
    <Text style={[styles.number, isToday && !on ? styles.todayNumber : null, on ? styles.onText : null]}>{formatNumber(date.getDate())}</Text>
    <View style={styles.dots}>
      {dotsOf(bucket).map((color) => (
        <View key={color} style={[styles.dot, { backgroundColor: on ? Colors.surface : color }]} />
      ))}
    </View>
  </Pressable>
));

type Props = {
  selected: string;
  today?: string;
  buckets: Map<string, DayBucket>;
  onSelect: (dayKey: string) => void;
  // Deslizar: -1 semana anterior, 1 siguiente.
  onShift: (direction: -1 | 1) => void;
};

// Tira semanal de Lista (Plan v1.2). Deslizar en horizontal cambia de semana.
export const WeekStrip = memo(({ selected, today, buckets, onSelect, onShift }: Props) => {
  const days = useMemo(() => weekDays(fromKey(selected)), [selected]);
  const swipe = useSwipe(onShift);

  return (
    <View {...swipe}>
      <Card style={styles.card}>
        <View style={styles.week}>
          {days.map((date, index) => {
            const key = keyOf(date);
            return (
              <StripDay
                key={key}
                date={date}
                dayKey={key}
                letter={WEEKDAY_LETTERS[index]}
                on={key === selected}
                isToday={key === today}
                bucket={buckets.get(key)}
                onSelect={onSelect}
              />
            );
          })}
        </View>
      </Card>
    </View>
  );
});

const styles = StyleSheet.create({
  card: { padding: 10 },
  week: { flexDirection: 'row', gap: 4 },
  day: {
    flex: 1,
    minHeight: 66,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  dayToday: {
    backgroundColor: Colors.accentSoft,
    borderColor: 'rgba(26, 75, 255, 0.22)',
  },
  dayOn: { backgroundColor: Colors.heroBg, borderColor: Colors.heroBg, ...cardShadow },
  dayPressed: { backgroundColor: Colors.fill, transform: [{ scale: 0.95 }] },
  letter: { fontFamily: Type.bodyStrong.fontFamily, fontSize: 10.5, color: Colors.text3 },
  todayLetter: { color: Colors.accent },
  onLetter: { color: Colors.heroSubtle },
  number: { ...tabular, fontFamily: Type.bodyStrong.fontFamily, fontSize: 17, color: Colors.ink },
  todayNumber: { color: Colors.accent },
  onText: { color: Colors.surface },
  dots: { flexDirection: 'row', gap: 3, height: 4 },
  dot: { width: 4, height: 4, borderRadius: 2 },
});
