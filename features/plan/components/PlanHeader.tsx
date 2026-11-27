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
  onView: (view: PlanView) => void;
  onToday: () => void;
  onAdd: () => void;
};

// Cabecera arquitectónica de Plan: título del periodo, controles y selector dentro de HeroCard.
export const PlanHeader = memo(({ title, view, onView, onToday, onAdd }: Props) => (
  <View style={styles.wrap}>
    <HeroCard accent="#4C73FF" accentOpacity={0.24} style={styles.hero}>
      <View style={styles.row}>
        <View style={styles.copy}>
          <Text style={styles.kicker}>{VIEW_KICKER[view]}</Text>
          <Text style={styles.title} accessibilityRole="header" numberOfLines={1}>
            {title}
          </Text>
        </View>
        <View style={styles.actions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Ir a hoy"
            onPress={onToday}
            style={({ pressed }) => [styles.today, pressed ? styles.pressed : null]}
          >
            <Text style={styles.todayText}>Hoy</Text>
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
  todayText: { ...Type.bodyStrong, fontSize: 13.5, color: Colors.heroText },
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
