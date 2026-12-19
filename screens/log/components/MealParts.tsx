import React, { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Camera, Utensils } from 'lucide-react-native';
import { Card } from '../../../components/ui/Card';
import { HeroCard } from '../../../components/ui/HeroCard';
import { SwipeRow } from '../../../components/ui/SwipeRow';
import { Colors } from '../../../constants/colors';
import { Radius, Spacing } from '../../../constants/spacing';
import { Type, tabular } from '../../../constants/typography';
import { NutritionLog } from '../../../types/database';
import { formatNumber } from '../../../utils/format';

export type MealKind = 'breakfast' | 'lunch' | 'dinner' | 'snack';

export const MEAL_LABELS: Record<MealKind, string> = {
  breakfast: 'Desayuno',
  lunch: 'Comida',
  dinner: 'Cena',
  snack: 'Snack',
};

type HeroProps = {
  isEditing: boolean;
  todayTotals: { calories: number; protein: number; carbs: number; fat: number };
  typedKcal: number;
  typedProtein: number;
  calorieGoal: number;
  proteinGoal: number;
  onOpenScan: () => void;
};

export const MealHeroCard = memo(({ isEditing, todayTotals, typedKcal, typedProtein, calorieGoal, proteinGoal, onOpenScan }: HeroProps) => {
  const projected = isEditing ? todayTotals.calories : todayTotals.calories + typedKcal;
  const projectedProtein = isEditing ? todayTotals.protein : todayTotals.protein + typedProtein;
  const currentPct = Math.min(100, Math.round((todayTotals.calories / Math.max(calorieGoal, 1)) * 100));
  const projectedPct = Math.min(100, Math.round((projected / Math.max(calorieGoal, 1)) * 100));
  const currentProteinPct = proteinGoal > 0 ? Math.min(100, Math.round((todayTotals.protein / proteinGoal) * 100)) : 0;
  const projectedProteinPct = proteinGoal > 0 ? Math.min(100, Math.round((projectedProtein / proteinGoal) * 100)) : 0;
  const calorieMet = calorieGoal > 0 && projected >= calorieGoal;
  const proteinMet = proteinGoal > 0 && projectedProtein >= proteinGoal;
  const hasTodayMacros = todayTotals.protein > 0 || todayTotals.carbs > 0 || todayTotals.fat > 0;

  return (
    <HeroCard accent={calorieMet ? '#10B981' : Colors.accentGlow} accentOpacity={0.26} style={styles.hero}>
      <View style={styles.heroHead}>
        <View style={styles.heroBadge}>
          <Utensils color={Colors.accentHero} size={12} strokeWidth={2.4} />
          <Text maxFontSizeMultiplier={1.2} style={styles.heroBadgeText}>Energía de hoy</Text>
        </View>
        {hasTodayMacros ? (
          <Text maxFontSizeMultiplier={1.2} style={styles.heroMacros}>
            {formatNumber(Math.round(todayTotals.protein))}P · {formatNumber(Math.round(todayTotals.carbs))}C · {formatNumber(Math.round(todayTotals.fat))}G
          </Text>
        ) : null}
      </View>
      <View style={styles.heroNumbers}>
        <Text style={styles.heroValue}>{formatNumber(projected)}</Text>
        <Text style={styles.heroGoal}>/ {formatNumber(calorieGoal)} kcal</Text>
        {!isEditing ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Escanear etiqueta nutricional"
            onPress={onOpenScan}
            style={({ pressed }) => [styles.scanBtn, pressed ? styles.scanBtnPressed : null]}
          >
            <Camera color={Colors.heroBg} size={13} strokeWidth={2.4} />
            <Text maxFontSizeMultiplier={1.2} style={styles.scanBtnText}>Etiqueta</Text>
          </Pressable>
        ) : null}
      </View>
      <View style={styles.track}>
        {!isEditing && typedKcal > 0 ? <View style={[styles.trackPreview, { width: `${projectedPct}%` }]} /> : null}
        <View style={[styles.trackFill, calorieMet ? styles.trackFillMet : null, { width: `${currentPct}%` }]} />
      </View>
      {proteinGoal > 0 ? (
        <View style={styles.proteinGoalBlock}>
          <View style={styles.proteinGoalHead}>
            <Text style={styles.proteinGoalLabel}>Proteína</Text>
            <Text style={[styles.proteinGoalValue, proteinMet ? styles.proteinGoalMet : null]}>
              {formatNumber(Math.round(projectedProtein))} / {formatNumber(proteinGoal)} g
            </Text>
          </View>
          <View style={styles.proteinTrack}>
            {!isEditing && typedProtein > 0 ? <View style={[styles.proteinPreview, { width: `${projectedProteinPct}%` }]} /> : null}
            <View style={[styles.proteinFill, proteinMet ? styles.proteinFillMet : null, { width: `${currentProteinPct}%` }]} />
          </View>
        </View>
      ) : null}
    </HeroCard>
  );
});

type ListProps = {
  meals: NutritionLog[];
  onEdit: (mealId: string) => void;
  onRemove: (meal: NutritionLog) => void;
};

export const TodayMealsList = memo(({ meals, onEdit, onRemove }: ListProps) => (
  <View style={styles.todaySection}>
    <View style={styles.todayHead}>
      <Text style={styles.todayTitle}>Registrado hoy</Text>
      <Text style={styles.todayMacros}>{formatNumber(meals.length)} {meals.length === 1 ? 'comida' : 'comidas'}</Text>
    </View>
    <Card inset>
      {meals.map((meal, index) => {
        const kind = meal.meal_type && meal.meal_type in MEAL_LABELS ? MEAL_LABELS[meal.meal_type as MealKind] : null;
        const hhmm = new Date(meal.logged_at).toTimeString().slice(0, 5);
        return (
          <SwipeRow key={meal.id} label={`Eliminar ${meal.name}`} onDelete={() => onRemove(meal)}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Editar ${meal.name}, ${formatNumber(meal.calories)} kilocalorías`}
              onPress={() => onEdit(meal.id)}
              style={({ pressed }) => [
                styles.mealRow,
                index === meals.length - 1 ? styles.mealRowLast : null,
                pressed ? styles.mealRowPressed : null,
              ]}
            >
              <View style={styles.mealCopy}>
                <Text numberOfLines={1} style={styles.mealName}>
                  {meal.name}
                </Text>
                <Text style={styles.mealMeta}>{kind ? `${kind} · ${hhmm}` : hhmm}</Text>
              </View>
              <Text style={styles.mealKcal}>{formatNumber(meal.calories)} kcal</Text>
            </Pressable>
          </SwipeRow>
        );
      })}
    </Card>
  </View>
));

const styles = StyleSheet.create({
  hero: { padding: 16, gap: 10 },
  heroHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  heroBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.pill,
    backgroundColor: Colors.heroSurface,
    borderWidth: 1,
    borderColor: Colors.heroBorder,
  },
  heroBadgeText: { ...Type.caption, fontSize: 11.5, color: Colors.heroMuted, fontFamily: 'Inter_600SemiBold' },
  heroMacros: { ...Type.caption, ...tabular, fontSize: 12, color: Colors.heroMuted },
  heroNumbers: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  heroValue: { ...Type.headline, fontSize: 28, lineHeight: 32, ...tabular, color: Colors.heroText },
  heroGoal: { ...Type.caption, ...tabular, fontSize: 13.5, color: Colors.heroSubtle },
  scanBtn: {
    marginLeft: 'auto',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 32,
    paddingHorizontal: 11,
    borderRadius: Radius.pill,
    backgroundColor: Colors.surface,
  },
  scanBtnPressed: { opacity: 0.76, transform: [{ scale: 0.96 }] },
  scanBtnText: { ...Type.caption, fontSize: 12, color: Colors.heroBg, fontFamily: 'Inter_600SemiBold' },
  track: { height: 5, borderRadius: 99, backgroundColor: 'rgba(255,255,255,0.12)', overflow: 'hidden', position: 'relative' },
  trackFill: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 99, backgroundColor: Colors.accentGlow },
  trackFillMet: { backgroundColor: '#34D399' },
  trackPreview: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 99, backgroundColor: Colors.accentHero, opacity: 0.45 },
  proteinGoalBlock: { gap: 5, marginTop: 4, paddingTop: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(255,255,255,0.10)' },
  proteinGoalHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  proteinGoalLabel: { ...Type.caption, fontSize: 12, color: Colors.heroSubtle, fontFamily: 'Inter_600SemiBold' },
  proteinGoalValue: { ...Type.caption, ...tabular, fontSize: 12.5, color: Colors.heroText, fontFamily: 'Inter_600SemiBold' },
  proteinGoalMet: { color: '#6EE7B7' },
  proteinTrack: { height: 4, borderRadius: 99, backgroundColor: 'rgba(255,255,255,0.10)', overflow: 'hidden', position: 'relative' },
  proteinFill: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 99, backgroundColor: Colors.accentGlow },
  proteinFillMet: { backgroundColor: '#34D399' },
  proteinPreview: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 99, backgroundColor: Colors.accentHero, opacity: 0.45 },
  todaySection: { gap: Spacing.sm, marginTop: Spacing.xs },
  todayHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: Spacing.sm, paddingHorizontal: 2 },
  todayTitle: { ...Type.section, color: Colors.ink },
  todayMacros: { ...Type.caption, ...tabular, color: Colors.text3 },
  mealRow: {
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
    backgroundColor: Colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.line,
  },
  mealRowLast: { borderBottomWidth: 0 },
  mealRowPressed: { opacity: 0.72 },
  mealCopy: { flex: 1, minWidth: 0, gap: 2 },
  mealName: { ...Type.bodyStrong, fontSize: 15, color: Colors.ink },
  mealMeta: { ...Type.caption, ...tabular, color: Colors.text3 },
  mealKcal: { ...Type.bodyStrong, ...tabular, color: Colors.ink, borderRadius: Radius.sm },
});
