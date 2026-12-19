import React, { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Plus } from 'lucide-react-native';
import { HeroCard } from '../../../components/ui/HeroCard';
import { Segmented } from '../../../components/ui/Segmented';
import { Colors } from '../../../constants/colors';
import { Radius, Spacing } from '../../../constants/spacing';
import { Type } from '../../../constants/typography';
import { PlanView } from '../planPeriods';

const OPTIONS: Array<{ value: PlanView; label: string }> = [
  { value: 'month', label: 'Mes' },
  { value: 'week', label: 'Semana' },
  { value: 'day', label: 'Día' },
  { value: 'list', label: 'Lista' },
];

const VIEW_KICKER: Record<PlanView, string> = {
  month: 'Plan · Mensual',
  week: 'Plan · Semanal',
  day: 'Plan · Agenda del día',
  list: 'Plan · Lista',
};

type Props = {
  title: string;
  view: PlanView;
  isAtToday?: boolean;
  onView: (view: PlanView) => void;
  onToday: () => void;
  onAdd: () => void;
};

// Cabecera arquitectónica de Plan: título del periodo, controles y selector dentro de HeroCard.
export const PlanHeader = memo(({ title, view, isAtToday = true, onView, onToday, onAdd }: Props) => (
  <View style={styles.wrap}>
    <HeroCard accent={Colors.accentGlow} accentOpacity={0.24} style={styles.hero}>
      <View style={styles.row}>
        <View style={styles.copy}>
          <Text maxFontSizeMultiplier={1.25} style={styles.kicker}>{VIEW_KICKER[view]}</Text>
          <Text style={styles.title} accessibilityRole="header" numberOfLines={1}>
            {title}
          </Text>
        </View>
        <View style={styles.actions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Ir a hoy"
            onPress={onToday}
            style={({ pressed }) => [
              styles.today,
              isAtToday ? styles.todayMuted : styles.todayAway,
              pressed ? styles.pressed : null,
            ]}
          >
            {!isAtToday ? <View style={styles.todayDot} /> : null}
            <Text maxFontSizeMultiplier={1.2} style={[styles.todayText, isAtToday ? styles.todayTextMuted : null]}>
              Hoy
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Añadir al plan"
            onPress={onAdd}
            style={({ pressed }) => [styles.plus, pressed ? styles.pressed : null]}
          >
            <Plus color={Colors.heroBg} size={20} strokeWidth={2.5} />
          </Pressable>
        </View>
      </View>
      <Segmented value={view} options={OPTIONS} onChange={onView} tone="dark" />
    </HeroCard>
  </View>
));

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: Spacing.lg },
  hero: { padding: 18, gap: 14 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.sm },
  copy: { flex: 1, minWidth: 0, gap: 2 },
  kicker: { ...Type.label, fontSize: 10.5, color: Colors.heroSubtle, letterSpacing: 0.9 },
  title: { ...Type.title, fontSize: 26, lineHeight: 31, letterSpacing: -0.6, color: Colors.heroText },
  actions: { flexDirection: 'row', gap: Spacing.sm, alignItems: 'center' },
  today: {
    flexDirection: 'row',
    gap: 6,
    minHeight: 40,
    minWidth: 44,
    paddingHorizontal: 14,
    borderRadius: Radius.pill,
    backgroundColor: Colors.heroSurface,
    borderWidth: 1,
    borderColor: Colors.heroBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  todayMuted: { opacity: 0.62 },
  todayAway: { borderColor: 'rgba(147, 180, 255, 0.40)', backgroundColor: 'rgba(76, 115, 255, 0.16)' },
  todayDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: Colors.accentHero },
  todayText: { ...Type.bodyStrong, fontSize: 13.5, color: Colors.heroText },
  todayTextMuted: { color: Colors.heroMuted },
  plus: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.74, transform: [{ scale: 0.94 }] },
});
