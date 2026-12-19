import React, { memo, useCallback, useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors } from '../../../constants/colors';
import { cardShadow, Radius, Spacing, tabClearance } from '../../../constants/spacing';
import { Type, tabular } from '../../../constants/typography';
import { DayBucket, monthGrid } from '../calendarLayout';
import { dayMarks, Mark, MONTH_PAGES, monthAt } from '../planPeriods';
import { WEEKDAY_LETTERS, keyOf } from '../../../utils/dates';
import { monthDay } from '../../../utils/labels';
import { formatNumber } from '../../../utils/format';
import { Pager } from './Pager';

type CellProps = {
  dayKey: string;
  date: number;
  label: string;
  inMonth: boolean;
  today: boolean;
  selected: boolean;
  bucket: DayBucket | undefined;
  onPress: (dayKey: string) => void;
};

const MarkView = ({ kind }: { kind: Mark }) => <View style={kind === 'event' ? styles.dot : kind === 'task' ? styles.square : styles.squareDone} />;

const MonthCell = memo(({ dayKey, date, label, inMonth, today, selected, bucket, onPress }: CellProps) => {
  const { marks, extra } = dayMarks(bucket);
  const count = (bucket?.events.length ?? 0) + (bucket?.tasks.length ?? 0);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={count ? `${label}, ${count} en el plan` : label}
      accessibilityState={{ selected }}
      onPress={() => onPress(dayKey)}
      style={({ pressed }) => [styles.cell, pressed ? styles.cellPressed : null]}
    >
      <View style={[styles.number, today ? styles.numberToday : selected ? styles.numberSelected : null]}>
        <Text style={[styles.numberText, !inMonth ? styles.out : null, today ? styles.todayText : selected ? styles.selectedText : null]}>
          {formatNumber(date)}
        </Text>
      </View>
      <View style={styles.marks}>
        {marks.map((kind, index) => (
          <MarkView key={index} kind={kind} />
        ))}
        {extra > 0 ? <Text style={styles.more}>+{formatNumber(extra)}</Text> : null}
      </View>
    </Pressable>
  );
});

type PageProps = {
  page: number;
  todayDate: Date;
  buckets: Map<string, DayBucket>;
  today: string;
  selected: string;
  onDay: (dayKey: string) => void;
};

const MonthPage = memo(({ page, todayDate, buckets, today, selected, bottomClearance, onDay }: PageProps & { bottomClearance: number }) => {
  const month = useMemo(() => monthAt(page, todayDate), [page, todayDate]);
  const rows = useMemo(() => {
    const days = monthGrid(month);
    return Array.from({ length: 6 }, (_, row) => days.slice(row * 7, row * 7 + 7));
  }, [month]);
  return (
    <View style={[styles.page, { paddingBottom: bottomClearance }]}>
      <View style={styles.card}>
        {rows.map((row, rowIndex) => (
          <View key={keyOf(row[0])} style={[styles.row, rowIndex === 0 ? styles.rowFirst : null]}>
            {row.map((date) => {
              const key = keyOf(date);
              return (
                <MonthCell
                  key={key}
                  dayKey={key}
                  date={date.getDate()}
                  label={monthDay(date)}
                  inMonth={date.getMonth() === month.getMonth()}
                  today={key === today}
                  selected={key === selected}
                  bucket={buckets.get(key)}
                  onPress={onDay}
                />
              );
            })}
          </View>
        ))}
      </View>
    </View>
  );
});

type Props = {
  index: number;
  todayDate: Date;
  buckets: Map<string, DayBucket>;
  today: string;
  selected: string;
  onIndexChange: (index: number) => void;
  onDay: (dayKey: string) => void;
};

export const MonthView = ({ index, todayDate, buckets, today, selected, onIndexChange, onDay }: Props) => {
  const insets = useSafeAreaInsets();
  const bottomClearance = tabClearance(insets.bottom);
  const renderPage = useCallback(
    (page: number) => (
      <MonthPage page={page} todayDate={todayDate} buckets={buckets} today={today} selected={selected} bottomClearance={bottomClearance} onDay={onDay} />
    ),
    [bottomClearance, buckets, onDay, selected, today, todayDate],
  );
  return (
    <View style={styles.root}>
      <View style={styles.letters}>
        {WEEKDAY_LETTERS.map((letter, idx) => (
          <Text key={letter} style={[styles.letter, idx >= 5 ? styles.letterWeekend : null]}>
            {letter}
          </Text>
        ))}
      </View>
      <Pager count={MONTH_PAGES} index={index} onIndexChange={onIndexChange} renderPage={renderPage} />
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  letters: { flexDirection: 'row', paddingHorizontal: Spacing.lg + 4, marginTop: Spacing.md, marginBottom: 6 },
  letter: { flex: 1, textAlign: 'center', ...Type.label, color: Colors.text3 },
  letterWeekend: { color: Colors.text4 },
  page: { flex: 1, paddingHorizontal: Spacing.lg, paddingBottom: Spacing.md },
  card: {
    flex: 1,
    maxHeight: 6 * 72 + 4,
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.hairline,
    paddingHorizontal: 4,
    paddingBottom: 4,
    overflow: 'hidden',
    ...cardShadow,
  },
  row: { flex: 1, flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Colors.line },
  rowFirst: { borderTopWidth: 0 },
  cell: { flex: 1, minHeight: 44, alignItems: 'center', paddingTop: 7, gap: 6, borderRadius: 10 },
  cellPressed: { backgroundColor: Colors.fill, transform: [{ scale: 0.94 }] },
  number: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  numberToday: { backgroundColor: Colors.heroBg },
  numberSelected: { backgroundColor: Colors.accentSoft, borderWidth: 1.5, borderColor: Colors.accent },
  numberText: { fontFamily: Type.bodyStrong.fontFamily, fontSize: 14.5, lineHeight: 19, ...tabular, color: Colors.ink },
  selectedText: { color: Colors.accent },
  out: { color: Colors.text4 },
  todayText: { color: Colors.surface },
  marks: { flexDirection: 'row', alignItems: 'center', gap: 3, height: 12 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: Colors.accent },
  square: { width: 6, height: 6, borderRadius: 2, backgroundColor: Colors.text2 },
  squareDone: { width: 6, height: 6, borderRadius: 2, backgroundColor: Colors.text4 },
  more: { fontFamily: Type.bodyStrong.fontFamily, fontSize: 10, lineHeight: 12, color: Colors.text3, ...tabular },
});
