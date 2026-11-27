import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { NavigationProp, RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { useQuery } from '@tanstack/react-query';
import { Utensils } from 'lucide-react-native';
import { Card } from '../../components/ui/Card';
import { Chip } from '../../components/ui/Chip';
import { FormScreen } from '../../components/ui/FormScreen';
import { HeroCard } from '../../components/ui/HeroCard';
import { Segmented } from '../../components/ui/Segmented';
import { SwipeRow } from '../../components/ui/SwipeRow';
import { Switch } from '../../components/ui/Switch';
import { TimePill } from '../../components/ui/TimePill';
import { Colors } from '../../constants/colors';
import { Radius, Spacing } from '../../constants/spacing';
import { Type, tabular } from '../../constants/typography';
import { todayQueries } from '../../features/today/todayQueries';
import { success } from '../../lib/haptics';
import { useSubmission } from '../../lib/machine';
import { invalidateTables } from '../../lib/query';
import { toast } from '../../lib/toast';
import { getCurrentUserId } from '../../services/authService';
import {
  createMealTemplate,
  createNutritionLog,
  deleteNutritionLog,
  getMealTemplates,
  getNutritionLogById,
  updateNutritionLog,
} from '../../services/nutritionService';
import { defaultPreferences } from '../../services/preferencesService';
import { MealTemplate, NutritionLog } from '../../types/database';
import { LogStackParamList } from '../../types/navigation';
import { keyOf } from '../../utils/dates';
import { formatNumber } from '../../utils/format';
import { finishLog, useReturnToToday } from '../../utils/finishLog';

const NO_TEMPLATES: MealTemplate[] = [];
const NO_MEALS: NutritionLog[] = [];

type Route = RouteProp<LogStackParamList, 'LogMealScreen'>;
type Nav = NavigationProp<LogStackParamList>;
type MealKind = 'breakfast' | 'lunch' | 'dinner' | 'snack';

const MEAL_LABELS: Record<MealKind, string> = {
  breakfast: 'Desayuno',
  lunch: 'Comida',
  dinner: 'Cena',
  snack: 'Snack',
};

const parseNum = (raw: string) => {
  const value = Number(raw.trim().replace(',', '.'));
  return Number.isFinite(value) && value >= 0 ? value : 0;
};

const nowTime = () => {
  const date = new Date();
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
};

const defaultMeal = (): MealKind => {
  const hour = new Date().getHours();
  if (hour < 11) return 'breakfast';
  if (hour < 16) return 'lunch';
  if (hour < 19) return 'snack';
  return 'dinner';
};

export const LogMealScreen = () => {
  const route = useRoute<Route>();
  const navigation = useNavigation<Nav>();
  useReturnToToday(route.params?.fromToday);
  const [name, setName] = useState('');
  const [focused, setFocused] = useState(false);
  const [calories, setCalories] = useState('');
  const [protein, setProtein] = useState('');
  const [carbs, setCarbs] = useState('');
  const [fat, setFat] = useState('');
  const [mealType, setMealType] = useState<MealKind>(defaultMeal);
  const [time, setTime] = useState(nowTime);
  const [saveTemplate, setSaveTemplate] = useState(true);
  const [error, setError] = useState('');
  const submission = useSubmission();
  const kcalRef = useRef<TextInput>(null);
  const logId = route.params?.logId;
  const [todayKey] = useState(() => keyOf(new Date()));

  const prefsQuery = useQuery(todayQueries.preferences());
  const templatesQuery = useQuery({
    queryKey: ['meal_templates'],
    queryFn: async () => getMealTemplates(await getCurrentUserId()),
  });
  const todayMealsQuery = useQuery(todayQueries.meals(todayKey));
  const editing = useQuery({
    queryKey: ['nutrition_logs', 'id', logId ?? ''],
    queryFn: async () => getNutritionLogById(await getCurrentUserId(), logId ?? ''),
    enabled: Boolean(logId),
  });
  const templates = templatesQuery.data ?? NO_TEMPLATES;
  const todayMeals = todayMealsQuery.data ?? NO_MEALS;
  const calorieGoal = prefsQuery.data?.calories ?? defaultPreferences.calories;
  const proteinGoal = prefsQuery.data?.proteinG ?? defaultPreferences.proteinG;

  const todayTotals = useMemo(
    () =>
      todayMeals.reduce(
        (acc, row) => ({
          calories: acc.calories + (row.calories ?? 0),
          protein: acc.protein + (row.protein_g ?? 0),
          carbs: acc.carbs + (row.carbs_g ?? 0),
          fat: acc.fat + (row.fat_g ?? 0),
        }),
        { calories: 0, protein: 0, carbs: 0, fat: 0 },
      ),
    [todayMeals],
  );

  useEffect(() => {
    const failure = templatesQuery.error ?? todayMealsQuery.error ?? editing.error;
    if (failure) console.error(failure);
  }, [editing.error, templatesQuery.error, todayMealsQuery.error]);

  // Se rellena una sola vez: una recarga no debe pisar lo que ya se ha cambiado.
  const filled = useRef(false);
  useEffect(() => {
    const selected = editing.data;
    if (!selected || filled.current) return;
    filled.current = true;
    setName(selected.name);
    setCalories(String(selected.calories));
    setProtein(String(selected.protein_g));
    setCarbs(String(selected.carbs_g));
    setFat(String(selected.fat_g));
    if (selected.meal_type === 'breakfast' || selected.meal_type === 'lunch' || selected.meal_type === 'dinner' || selected.meal_type === 'snack') {
      setMealType(selected.meal_type);
    }
    setTime(new Date(selected.logged_at).toTimeString().slice(0, 5));
  }, [editing.data]);

  const applyTemplate = (template: MealTemplate) => {
    setName(template.name);
    setCalories(String(template.calories));
    setProtein(String(template.protein_g));
    setCarbs(String(template.carbs_g));
    setFat(String(template.fat_g));
    if (template.meal_type === 'breakfast' || template.meal_type === 'lunch' || template.meal_type === 'dinner' || template.meal_type === 'snack') {
      setMealType(template.meal_type);
    }
    if (error) setError('');
    requestAnimationFrame(() => kcalRef.current?.focus());
  };

  const removeMeal = async (meal: NutritionLog) => {
    try {
      const userId = await getCurrentUserId();
      await deleteNutritionLog(userId, meal.id);
      void invalidateTables('nutrition_logs');
      toast.show({
        message: 'Comida eliminada',
        action: {
          label: 'Deshacer',
          onPress: () => {
            void createNutritionLog(userId, {
              name: meal.name,
              calories: meal.calories,
              protein_g: meal.protein_g,
              carbs_g: meal.carbs_g,
              fat_g: meal.fat_g,
              meal_type: meal.meal_type,
              notes: meal.notes,
              logged_at: meal.logged_at,
            })
              .catch((undoError) => {
                console.error(undoError);
                toast.show({ message: 'No se ha podido deshacer.', kind: 'error' });
              })
              .finally(() => void invalidateTables('nutrition_logs'));
          },
        },
      });
    } catch (deleteError) {
      console.error(deleteError);
      toast.show({ message: 'No se ha podido eliminar.', kind: 'error' });
    }
  };

  const onSubmit = () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Ponle un nombre.');
      return;
    }
    void submission.run(async () => {
      try {
        const userId = await getCurrentUserId();
        const [hour, minute] = time.split(':').map((part) => Number(part));
        const logged = new Date();
        logged.setHours(hour || 0, minute || 0, 0, 0);
        const payload = {
          name: trimmed,
          calories: Math.round(parseNum(calories)),
          protein_g: Math.round(parseNum(protein)),
          carbs_g: Math.round(parseNum(carbs)),
          fat_g: Math.round(parseNum(fat)),
          meal_type: mealType,
          notes: null,
          logged_at: logged.toISOString(),
        };
        if (logId) {
          await updateNutritionLog(userId, logId, payload);
          void invalidateTables('nutrition_logs');
          success();
          finishLog(navigation, route.params?.fromToday);
          return;
        }
        const created = await createNutritionLog(userId, payload);
        if (saveTemplate) {
          await createMealTemplate(userId, {
            name: payload.name,
            calories: payload.calories,
            protein_g: payload.protein_g,
            carbs_g: payload.carbs_g,
            fat_g: payload.fat_g,
            meal_type: payload.meal_type,
          });
        }
        void invalidateTables('nutrition_logs', 'meal_templates');
        success();
        finishLog(navigation, route.params?.fromToday);
        toast.show({
          message: calories.trim() ? 'Comida guardada' : 'Comida guardada sin calorías',
          kind: 'success',
          action: {
            label: 'Deshacer',
            onPress: () => {
              void deleteNutritionLog(userId, created.id)
                .catch((undoError) => {
                  console.error(undoError);
                  toast.show({ message: 'No se ha podido deshacer.', kind: 'error' });
                })
                .finally(() => void invalidateTables('nutrition_logs'));
            },
          },
        });
      } catch (saveError) {
        console.error(saveError);
        toast.show({ message: 'No se ha podido guardar la comida. Inténtalo de nuevo.', kind: 'error' });
      }
    });
  };

  const kcal = Math.round(parseNum(calories));
  const typedProtein = Math.round(parseNum(protein));
  const projected = logId ? todayTotals.calories : todayTotals.calories + kcal;
  const projectedProtein = logId ? todayTotals.protein : todayTotals.protein + typedProtein;
  const currentPct = Math.min(100, Math.round((todayTotals.calories / Math.max(calorieGoal, 1)) * 100));
  const projectedPct = Math.min(100, Math.round((projected / Math.max(calorieGoal, 1)) * 100));
  const currentProteinPct = proteinGoal > 0 ? Math.min(100, Math.round((todayTotals.protein / proteinGoal) * 100)) : 0;
  const projectedProteinPct = proteinGoal > 0 ? Math.min(100, Math.round((projectedProtein / proteinGoal) * 100)) : 0;
  const proteinMet = proteinGoal > 0 && projectedProtein >= proteinGoal;
  const hasTodayMacros = todayTotals.protein > 0 || todayTotals.carbs > 0 || todayTotals.fat > 0;

  return (
    <FormScreen title={logId ? 'Editar comida' : 'Comida'} saveLabel="Guardar comida" onSave={onSubmit} loading={submission.submitting}>
      <HeroCard accent="#4C73FF" accentOpacity={0.26} style={styles.hero}>
        <View style={styles.heroHead}>
          <View style={styles.heroBadge}>
            <Utensils color="#93B4FF" size={12} strokeWidth={2.4} />
            <Text style={styles.heroBadgeText}>Energía de hoy</Text>
          </View>
          {hasTodayMacros ? (
            <Text style={styles.heroMacros}>
              {formatNumber(Math.round(todayTotals.protein))}P · {formatNumber(Math.round(todayTotals.carbs))}C · {formatNumber(Math.round(todayTotals.fat))}G
            </Text>
          ) : null}
        </View>
        <View style={styles.heroNumbers}>
          <Text style={styles.heroValue}>{formatNumber(projected)}</Text>
          <Text style={styles.heroGoal}>/ {formatNumber(calorieGoal)} kcal</Text>
        </View>
        <View style={styles.track}>
          {!logId && kcal > 0 ? <View style={[styles.trackPreview, { width: `${projectedPct}%` }]} /> : null}
          <View style={[styles.trackFill, { width: `${currentPct}%` }]} />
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
              {!logId && typedProtein > 0 ? <View style={[styles.proteinPreview, { width: `${projectedProteinPct}%` }]} /> : null}
              <View style={[styles.proteinFill, proteinMet ? styles.proteinFillMet : null, { width: `${currentProteinPct}%` }]} />
            </View>
          </View>
        ) : null}
      </HeroCard>

      <Card style={styles.formCard}>
        <TextInput
          value={name}
          onChangeText={(value) => {
            setName(value);
            if (error) setError('');
          }}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onSubmitEditing={() => kcalRef.current?.focus()}
          placeholder="Nombre de la comida"
          placeholderTextColor={Colors.text4}
          accessibilityLabel="Nombre de la comida"
          returnKeyType="next"
          style={[styles.name, focused ? styles.nameOn : null]}
        />
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <View style={styles.kcalRow}>
          <TextInput
            ref={kcalRef}
            value={calories}
            onChangeText={setCalories}
            keyboardType="numeric"
            placeholder="0"
            placeholderTextColor={Colors.text4}
            accessibilityLabel="Calorías"
            style={styles.display}
            maxFontSizeMultiplier={1.3}
          />
          <Text style={styles.kcal}>kcal</Text>
        </View>
        <View style={styles.macros}>
          <View style={styles.macro}>
            <Text style={styles.caption}>Proteína</Text>
            <View style={styles.macroRow}>
              <TextInput value={protein} onChangeText={setProtein} keyboardType="numeric" placeholder="0" placeholderTextColor={Colors.text4} accessibilityLabel="Proteína en gramos" style={styles.macroInput} />
              <Text style={styles.suffix}>g</Text>
            </View>
          </View>
          <View style={styles.macro}>
            <Text style={styles.caption}>Carbos</Text>
            <View style={styles.macroRow}>
              <TextInput value={carbs} onChangeText={setCarbs} keyboardType="numeric" placeholder="0" placeholderTextColor={Colors.text4} accessibilityLabel="Carbos en gramos" style={styles.macroInput} />
              <Text style={styles.suffix}>g</Text>
            </View>
          </View>
          <View style={styles.macro}>
            <Text style={styles.caption}>Grasa</Text>
            <View style={styles.macroRow}>
              <TextInput value={fat} onChangeText={setFat} keyboardType="numeric" placeholder="0" placeholderTextColor={Colors.text4} accessibilityLabel="Grasa en gramos" style={styles.macroInput} />
              <Text style={styles.suffix}>g</Text>
            </View>
          </View>
        </View>
      </Card>

      {templates.length > 0 ? (
        <View style={styles.block}>
          <Text style={styles.blockLabel}>Recientes</Text>
          <View style={styles.chips}>
            {templates.slice(0, 8).map((template) => (
              <Chip key={template.id} label={`${template.name} · ${formatNumber(template.calories)} kcal`} onPress={() => applyTemplate(template)} />
            ))}
          </View>
        </View>
      ) : null}

      <Segmented
        value={mealType}
        onChange={setMealType}
        options={[
          { value: 'breakfast', label: 'Desayuno' },
          { value: 'lunch', label: 'Comida' },
          { value: 'dinner', label: 'Cena' },
          { value: 'snack', label: 'Snack' },
        ]}
      />
      <Card inset>
        <View style={[styles.row, logId ? styles.rowLast : null]}>
          <Text style={styles.rowLabel}>Hora</Text>
          <TimePill value={time} onChange={setTime} label="Hora" />
        </View>
        {!logId ? (
          <View style={[styles.row, styles.rowLast]}>
            <Text style={styles.rowLabel}>Guardar en recientes</Text>
            <Switch value={saveTemplate} onValueChange={setSaveTemplate} label="Guardar en recientes" />
          </View>
        ) : null}
      </Card>

      {!logId && todayMeals.length > 0 ? (
        <View style={styles.todaySection}>
          <View style={styles.todayHead}>
            <Text style={styles.todayTitle}>Registrado hoy</Text>
            <Text style={styles.todayMacros}>{formatNumber(todayMeals.length)} {todayMeals.length === 1 ? 'comida' : 'comidas'}</Text>
          </View>
          <Card inset>
            {todayMeals.map((meal, index) => {
              const kind = meal.meal_type && meal.meal_type in MEAL_LABELS ? MEAL_LABELS[meal.meal_type as MealKind] : null;
              const hhmm = new Date(meal.logged_at).toTimeString().slice(0, 5);
              return (
                <SwipeRow key={meal.id} label={`Eliminar ${meal.name}`} onDelete={() => void removeMeal(meal)}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Editar ${meal.name}, ${formatNumber(meal.calories)} kilocalorías`}
                    onPress={() => navigation.navigate('LogMealScreen', { logId: meal.id, fromToday: route.params?.fromToday })}
                    style={({ pressed }) => [
                      styles.mealRow,
                      index === todayMeals.length - 1 ? styles.mealRowLast : null,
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
      ) : null}
    </FormScreen>
  );
};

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
  heroBadgeText: { ...Type.caption, fontSize: 11.5, color: Colors.heroMuted, fontFamily: 'Outfit_600SemiBold' },
  heroMacros: { ...Type.caption, ...tabular, fontSize: 12, color: Colors.heroMuted },
  heroNumbers: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  heroValue: { ...Type.headline, fontSize: 28, lineHeight: 32, ...tabular, color: Colors.heroText },
  heroGoal: { ...Type.caption, ...tabular, fontSize: 13.5, color: Colors.heroSubtle },
  track: { height: 5, borderRadius: 99, backgroundColor: 'rgba(255,255,255,0.12)', overflow: 'hidden', position: 'relative' },
  trackFill: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 99, backgroundColor: '#4C73FF' },
  trackPreview: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 99, backgroundColor: '#93B4FF', opacity: 0.45 },
  proteinGoalBlock: { gap: 5, marginTop: 4, paddingTop: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(255,255,255,0.10)' },
  proteinGoalHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  proteinGoalLabel: { ...Type.caption, fontSize: 12, color: Colors.heroSubtle, fontFamily: 'Outfit_600SemiBold' },
  proteinGoalValue: { ...Type.caption, ...tabular, fontSize: 12.5, color: Colors.heroText, fontFamily: 'Outfit_600SemiBold' },
  proteinGoalMet: { color: '#6EE7B7' },
  proteinTrack: { height: 4, borderRadius: 99, backgroundColor: 'rgba(255,255,255,0.10)', overflow: 'hidden', position: 'relative' },
  proteinFill: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 99, backgroundColor: '#60A5FA' },
  proteinFillMet: { backgroundColor: '#34D399' },
  proteinPreview: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 99, backgroundColor: '#93C5FD', opacity: 0.45 },
  formCard: { gap: Spacing.md },
  name: {
    ...Type.headline,
    fontSize: 22,
    lineHeight: 28,
    color: Colors.ink,
    borderBottomWidth: 1.5,
    borderBottomColor: Colors.line,
    minHeight: 46,
  },
  nameOn: { borderBottomColor: Colors.accent },
  error: { ...Type.caption, color: Colors.danger },
  block: { gap: 8 },
  blockLabel: { ...Type.label, color: Colors.text3, paddingLeft: 2 },
  caption: { ...Type.caption, ...tabular, color: Colors.text3 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  kcalRow: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  display: { ...Type.display, ...tabular, fontSize: 44, lineHeight: 50, color: Colors.ink, minHeight: 54, flex: 1 },
  kcal: { ...Type.headline, fontSize: 20, color: Colors.text3 },
  macros: { flexDirection: 'row', gap: 8 },
  macro: {
    flex: 1,
    backgroundColor: Colors.fill,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.hairline,
    padding: 12,
    gap: 4,
  },
  macroInput: { ...Type.section, ...tabular, color: Colors.ink, minHeight: 30, flex: 1, padding: 0 },
  macroRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  suffix: { ...Type.body, color: Colors.text3 },
  row: {
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.line,
  },
  rowLast: { borderBottomWidth: 0 },
  rowLabel: { ...Type.body, color: Colors.ink },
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
