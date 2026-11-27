import React, { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { CalendarDays, ChevronRight } from 'lucide-react-native';
import { Card } from '../../../components/ui/Card';
import { Colors } from '../../../constants/colors';
import { Radius } from '../../../constants/spacing';
import { Type, tabular } from '../../../constants/typography';
import { Event } from '../../../types/database';

type RowProps = { event: Event; last: boolean; onPress: (id: string) => void };

const AgendaRow = memo(({ event, last, onPress }: RowProps) => {
  const time = event.event_time?.slice(0, 5);
  const end = time ? event.end_time?.slice(0, 5) : undefined;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={time ? `${event.title}, ${time}` : event.title}
      onPress={() => onPress(event.id)}
      style={({ pressed }) => [styles.row, last ? styles.rowLast : null, pressed ? styles.rowPressed : null]}
    >
      <View style={styles.timePill}>
        <Text style={styles.time}>{time || 'Todo'}</Text>
      </View>
      <View style={styles.bar} />
      <View style={styles.copy}>
        <Text numberOfLines={1} style={styles.title}>
          {event.title}
        </Text>
        {end || event.location ? (
          <Text numberOfLines={1} style={styles.meta}>
            {[end ? `Hasta ${end}` : null, event.location].filter(Boolean).join(' · ')}
          </Text>
        ) : null}
      </View>
      <ChevronRight color={Colors.text4} size={16} />
    </Pressable>
  );
});

type Props = { events: Event[]; onEvent: (id: string) => void };

// Agenda del día de Lista: hora en pastilla, barra de color y título.
export const AgendaCard = memo(({ events, onEvent }: Props) => (
  <Card inset>
    {events.length === 0 ? (
      <View style={styles.emptyRow}>
        <View style={styles.emptyIcon}>
          <CalendarDays color={Colors.text3} size={15} strokeWidth={2.1} />
        </View>
        <Text style={styles.empty}>Día despejado en la agenda.</Text>
      </View>
    ) : null}
    {events.map((event, index) => (
      <AgendaRow key={event.id} event={event} last={index === events.length - 1} onPress={onEvent} />
    ))}
  </Card>
));

const styles = StyleSheet.create({
  row: {
    minHeight: 60,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.line,
  },
  rowLast: { borderBottomWidth: 0 },
  rowPressed: { opacity: 0.72 },
  timePill: {
    minWidth: 54,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: Radius.sm,
    backgroundColor: Colors.fill,
    borderWidth: 1,
    borderColor: Colors.hairline,
    alignItems: 'center',
  },
  time: { ...Type.caption, ...tabular, fontSize: 12, fontFamily: Type.bodyStrong.fontFamily, color: Colors.text2 },
  bar: { width: 3, height: 28, borderRadius: 2, backgroundColor: Colors.accent },
  copy: { flex: 1, minWidth: 0, gap: 2 },
  title: { ...Type.bodyStrong, fontSize: 15, color: Colors.ink },
  meta: { ...Type.caption, fontSize: 12.5, color: Colors.text3 },
  emptyRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 14 },
  emptyIcon: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: Colors.fill,
    borderWidth: 1,
    borderColor: Colors.hairline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  empty: { ...Type.caption, fontSize: 14, color: Colors.text3 },
});
