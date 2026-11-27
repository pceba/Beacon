import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { CalendarDays, CheckSquare } from 'lucide-react-native';
import { Sheet } from '../../../components/ui/Sheet';
import { Colors } from '../../../constants/colors';
import { Radius, Spacing } from '../../../constants/spacing';
import { Type } from '../../../constants/typography';
import { light } from '../../../lib/haptics';

type Props = {
  visible: boolean;
  // Ya resuelto en la pantalla: el contenido de la hoja vive fuera de su navegador.
  dayLabel: string;
  onEvent: () => void;
  onTask: () => void;
  onClose: () => void;
};

// Hoja del + de Plan: crear un evento o una tarea para el día elegido.
export const AddChoiceSheet = ({ visible, dayLabel, onEvent, onTask, onClose }: Props) => (
  <Sheet visible={visible} onClose={onClose} label="Añadir al plan">
    <View style={styles.head}>
      <Text style={styles.title}>Añadir al plan</Text>
      <View style={styles.dayPill}>
        <Text style={styles.dayPillText}>{dayLabel}</Text>
      </View>
    </View>
    <View style={styles.grid}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Evento"
        onPress={() => {
          light();
          onEvent();
        }}
        style={({ pressed }) => [styles.tile, pressed ? styles.pressed : null]}
      >
        <View style={[styles.icon, { backgroundColor: Colors.accentSoft }]}>
          <CalendarDays color={Colors.accent} size={22} strokeWidth={2.2} />
        </View>
        <Text style={styles.label}>Evento</Text>
        <Text style={styles.sub}>Hora y lugar</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Tarea"
        onPress={() => {
          light();
          onTask();
        }}
        style={({ pressed }) => [styles.tile, pressed ? styles.pressed : null]}
      >
        <View style={[styles.icon, { backgroundColor: Colors.track }]}>
          <CheckSquare color={Colors.ink} size={22} strokeWidth={2.2} />
        </View>
        <Text style={styles.label}>Tarea</Text>
        <Text style={styles.sub}>Fecha y prioridad</Text>
      </Pressable>
    </View>
  </Sheet>
);

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: Spacing.lg, gap: Spacing.sm },
  title: { ...Type.headline, fontSize: 22, color: Colors.ink },
  dayPill: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: Radius.pill,
    backgroundColor: Colors.heroBg,
  },
  dayPillText: { ...Type.caption, fontSize: 12, color: Colors.heroText, fontFamily: 'Outfit_600SemiBold' },
  grid: { flexDirection: 'row', gap: Spacing.md, marginBottom: Spacing.sm },
  tile: {
    flex: 1,
    minHeight: 114,
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderRadius: Radius.lg,
    backgroundColor: Colors.fill,
    borderWidth: 1,
    borderColor: Colors.hairline,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  icon: { width: 44, height: 44, borderRadius: 15, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  label: { ...Type.bodyStrong, fontSize: 15, color: Colors.ink },
  sub: { ...Type.caption, fontSize: 12, color: Colors.text3 },
  pressed: { opacity: 0.74, transform: [{ scale: 0.96 }] },
});
