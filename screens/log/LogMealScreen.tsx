import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { NavigationProp, RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { useQuery } from '@tanstack/react-query';
import { NutritionScanSheet } from '../../features/nutrition/NutritionScanSheet';
import { Card } from '../../components/ui/Card';
import { Chip } from '../../components/ui/Chip';
import { FormScreen } from '../../components/ui/FormScreen';
import { Segmented } from '../../components/ui/Segmented';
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
import { MealHeroCard, MealKind, TodayMealsList } from './components/MealParts';

const NO_TEMPLATES: MealTemplate[] = [];
const NO_MEALS: NutritionLog[] = [];
const MEAL_OPTIONS: Array<{ value: MealKind; label: string }> = [
  { value: 'breakfast', label: 'Desayuno' },
  { value: 'lunch', label: 'Comida' },
  { value: 'dinner', label: 'Cena' },
  { value: 'snack', label: 'Snack' },
];

type Route = RouteProp<LogStackParamList, 'LogMealScreen'>;
type Nav = NavigationProp<LogStackParamList>;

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

const isMealKind = (value: string | null | undefined): value is MealKind =>
  value === 'breakfast' || value === 'lunch' || value === 'dinner' || value === 'snack';

export const LogMealScreen = () => {
  const route = useRoute<Route>();
  const navigation = useNavigation<Nav>();
  const fromToday = route.params?.fromToday;
  const logId = route.params?.logId;
  useReturnToToday(fromToday);

  const [name, setName] = useState('');
  const [focused, setFocused] = useState(false);
  const [calories, setCalories] = useState('');
  const [protein, setProtein] = useState('');
  const [carbs, setCarbs] = useState('');
  const [fat, setFat] = useState('');
  const [mealType, setMealType] = useState<MealKind>(defaultMeal);
  const [time, setTime] = useState(nowTime);
  const [saveTemplate, setSaveTemplate] = useState(true);
  const [scanOpen, setScanOpen] = useState(false);
  const [error, setError] = useState('');
  const submission = useSubmission();
  const kcalRef = useRef<TextInput>(null);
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
    if (isMealKind(selected.meal_type)) setMealType(selected.meal_type);
    setTime(new Date(selected.logged_at).toTimeString().slice(0, 5));
  }, [editing.data]);

  const applyTemplate = (template: MealTemplate) => {
    setName(template.name);
    setCalories(String(template.calories));
    setProtein(String(template.protein_g));
    setCarbs(String(template.carbs_g));
    setFat(String(template.fat_g));
    if (isMealKind(template.meal_type)) setMealType(template.meal_type);
    if (error) setError('');
    requestAnimationFrame(() => kcalRef.current?.focus());
  };

  const openScan = useCallback(() => setScanOpen(true), []);
  const closeScan = useCallback(() => setScanOpen(false), []);
  const applyScanned = useCallback((scanned: { name: string; calories: number; protein_g: number; carbs_g: number; fat_g: number }) => {
    setName(scanned.name);
    setCalories(String(scanned.calories));
    setProtein(String(scanned.protein_g));
    setCarbs(String(scanned.carbs_g));
    setFat(String(scanned.fat_g));
    setError('');
  }, []);
  const editMeal = useCallback(
    (mealId: string) => navigation.navigate('LogMealScreen', { logId: mealId, fromToday }),
    [fromToday, navigation],
  );

  const removeMeal = useCallback((meal: NutritionLog) => {
    void (async () => {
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
    })();
  }, []);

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
          finishLog(navigation, fromToday);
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
        finishLog(navigation, fromToday);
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

  return (
    <FormScreen title={logId ? 'Editar comida' : 'Comida'} saveLabel="Guardar comida" onSave={onSubmit} loading={submission.submitting}>
      <MealHeroCard
        isEditing={Boolean(logId)}
        todayTotals={todayTotals}
        typedKcal={Math.round(parseNum(calories))}
        typedProtein={Math.round(parseNum(protein))}
        calorieGoal={calorieGoal}
        proteinGoal={proteinGoal}
        onOpenScan={openScan}
      />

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
            <Text numberOfLines={1} maxFontSizeMultiplier={1.2} style={styles.caption}>Proteína</Text>
            <View style={styles.macroRow}>
              <TextInput value={protein} onChangeText={setProtein} keyboardType="numeric" placeholder="0" placeholderTextColor={Colors.text4} accessibilityLabel="Proteína en gramos" style={styles.macroInput} />
              <Text style={styles.suffix}>g</Text>
            </View>
          </View>
          <View style={styles.macro}>
            <Text numberOfLines={1} maxFontSizeMultiplier={1.2} style={styles.caption}>Carbos</Text>
            <View style={styles.macroRow}>
              <TextInput value={carbs} onChangeText={setCarbs} keyboardType="numeric" placeholder="0" placeholderTextColor={Colors.text4} accessibilityLabel="Carbos en gramos" style={styles.macroInput} />
              <Text style={styles.suffix}>g</Text>
            </View>
          </View>
          <View style={styles.macro}>
            <Text numberOfLines={1} maxFontSizeMultiplier={1.2} style={styles.caption}>Grasa</Text>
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

      <Segmented value={mealType} onChange={setMealType} options={MEAL_OPTIONS} />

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
        <TodayMealsList meals={todayMeals} onEdit={editMeal} onRemove={removeMeal} />
      ) : null}

      <NutritionScanSheet visible={scanOpen} onClose={closeScan} onApply={applyScanned} />
    </FormScreen>
  );
};

const styles = StyleSheet.create({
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
});
