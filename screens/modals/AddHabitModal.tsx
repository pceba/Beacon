import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { Check } from 'lucide-react-native';
import { HABIT_COLORS, HABIT_ICON_OPTIONS } from '../../components/habitVisuals';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { ConfirmSheet } from '../../components/ui/ConfirmSheet';
import { FormScreen } from '../../components/ui/FormScreen';
import { HeroCard } from '../../components/ui/HeroCard';
import { FormSkeleton } from '../../components/ui/Skeleton';
import { TextField } from '../../components/ui/TextField';
import { Colors } from '../../constants/colors';
import { Radius, Spacing } from '../../constants/spacing';
import { Type, tabular } from '../../constants/typography';
import { medium, selection, success, warning } from '../../lib/haptics';
import { useSubmission } from '../../lib/machine';
import { invalidateTables } from '../../lib/query';
import { toast } from '../../lib/toast';
import { getCurrentUserId } from '../../services/authService';
import { createHabit, deleteHabit, getHabitById, getHabitLogs, toggleHabit, updateHabit } from '../../services/habitService';
import { RootStackParamList } from '../../types/navigation';
import { addDays, dayOf, fromKey, keyOf } from '../../utils/dates';
import { formatNumber } from '../../utils/format';

type Route = RouteProp<RootStackParamList, 'AddHabitModal'>;

const PREVIEW_DAYS = [true, true, false, true, true, true, true];
const DAY_LETTERS = ['D', 'L', 'M', 'X', 'J', 'V', 'S'];

export const AddHabitModal = () => {
  const navigation = useNavigation();
  const route = useRoute<Route>();
  const habitId = route.params?.habitId;
  const [loadingHabit, setLoadingHabit] = useState(Boolean(habitId));
  const [name, setName] = useState('');
  const [icon, setIcon] = useState<string>(HABIT_ICON_OPTIONS[0].id);
  const [color, setColor] = useState<string>(HABIT_COLORS[0]);
  const [doneDays, setDoneDays] = useState<Record<string, boolean>>({});
  const [togglingKey, setTogglingKey] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const submission = useSubmission();

  const last7Days = useMemo(() => {
    const today = fromKey(keyOf(new Date()));
    return Array.from({ length: 7 }, (_, index) => {
      const date = addDays(today, index - 6);
      return {
        date,
        key: keyOf(date),
        letter: DAY_LETTERS[date.getDay()],
        dayNumber: date.getDate(),
        isToday: index === 6,
      };
    });
  }, []);

  useEffect(() => {
    if (!habitId) return;
    let active = true;
    const load = async () => {
      try {
        const userId = await getCurrentUserId();
        const [habit, logs] = await Promise.all([
          getHabitById(userId, habitId),
          getHabitLogs(userId, { from: last7Days[0].key, to: last7Days[6].key }),
        ]);
        if (!active) return;
        if (!habit) {
          toast.show({ message: 'No hemos encontrado el hábito.', kind: 'error' });
          navigation.goBack();
          return;
        }
        setName(habit.name);
        setIcon(habit.icon || HABIT_ICON_OPTIONS[0].id);
        setColor(habit.color || HABIT_COLORS[0]);
        const map: Record<string, boolean> = {};
        logs.forEach((log) => {
          if (log.habit_id === habitId && log.completed) map[dayOf(log.log_date)] = true;
        });
        setDoneDays(map);
        setLoadingHabit(false);
      } catch (loadError) {
        if (!active) return;
        console.error(loadError);
        toast.show({ message: 'No se ha podido cargar el hábito.', kind: 'error' });
        navigation.goBack();
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [habitId, last7Days, navigation]);

  const SelectedIcon = HABIT_ICON_OPTIONS.find((item) => item.id === icon)?.Icon ?? HABIT_ICON_OPTIONS[0].Icon;

  const onToggleDay = async (dayKey: string, date: Date) => {
    if (!habitId || togglingKey) return;
    const next = !doneDays[dayKey];
    medium();
    setTogglingKey(dayKey);
    setDoneDays((current) => ({ ...current, [dayKey]: next }));
    try {
      await toggleHabit(await getCurrentUserId(), habitId, date);
      void invalidateTables('habit_logs');
    } catch (toggleError) {
      console.error(toggleError);
      setDoneDays((current) => ({ ...current, [dayKey]: !next }));
      toast.show({ message: 'No se ha podido actualizar ese día.', kind: 'error' });
    } finally {
      setTogglingKey(null);
    }
  };

  const onSave = () => {
    if (loadingHabit) return;
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Ponle un nombre.');
      return;
    }
    setError('');
    void submission.run(async () => {
      try {
        const userId = await getCurrentUserId();
        if (habitId) {
          await updateHabit(userId, habitId, { name: trimmed, icon, color });
        } else {
          await createHabit(userId, { name: trimmed, icon, color, frequency: 'daily' });
        }
        void invalidateTables('habits');
        success();
        navigation.goBack();
      } catch (saveError) {
        console.error(saveError);
        toast.show({ message: 'No se ha guardado', kind: 'error' });
      }
    });
  };

  const onDelete = async () => {
    if (!habitId || deleting) return;
    setDeleting(true);
    try {
      await deleteHabit(await getCurrentUserId(), habitId);
      warning();
      void invalidateTables('habits', 'habit_logs');
      setConfirmDelete(false);
      navigation.goBack();
      toast.show({ message: 'Hábito eliminado' });
    } catch (deleteError) {
      console.error(deleteError);
      setDeleting(false);
      setConfirmDelete(false);
      toast.show({ message: 'No se ha podido eliminar.', kind: 'error' });
    }
  };

  const completedInWeek = last7Days.filter((d) => doneDays[d.key]).length;

  return (
    <FormScreen
      title={habitId ? 'Editar hábito' : 'Hábito'}
      saveLabel={habitId ? 'Guardar cambios' : 'Guardar hábito'}
      onSave={onSave}
      loading={submission.submitting}
      footer={
        habitId && !loadingHabit ? (
          <Button
            title="Eliminar hábito"
            variant="danger"
            loading={deleting}
            disabled={submission.submitting || deleting}
            onPress={() => setConfirmDelete(true)}
          />
        ) : null
      }
    >
      {loadingHabit ? (
        <FormSkeleton />
      ) : (
        <>
          <HeroCard accent={color} accentOpacity={0.3} style={styles.preview}>
            <View style={styles.previewHead}>
              <Text style={styles.previewKicker}>{habitId ? 'ÚLTIMOS 7 DÍAS' : 'VISTA PREVIA'}</Text>
              {habitId ? (
                <Text style={styles.previewWeekMeta}>{formatNumber(completedInWeek)} de 7 días</Text>
              ) : null}
            </View>
            <View style={styles.previewRow}>
              <View style={[styles.previewIcon, { backgroundColor: color }]}>
                <SelectedIcon color="#FFFFFF" size={18} />
              </View>
              <View style={styles.previewCopy}>
                <Text numberOfLines={1} style={styles.previewName}>
                  {name.trim() || 'Tu nuevo hábito'}
                </Text>
                <Text style={styles.previewSub}>{habitId ? 'Toca un día para marcar o corregir' : 'Todos los días'}</Text>
              </View>
              {!habitId ? (
                <View style={styles.previewDots}>
                  {PREVIEW_DAYS.map((on, index) => (
                    <View
                      key={index}
                      style={[
                        styles.previewDot,
                        on ? { backgroundColor: color } : styles.previewDotOff,
                        index === 6 ? styles.previewDotToday : null,
                      ]}
                    />
                  ))}
                </View>
              ) : null}
            </View>
            {habitId ? (
              <View style={styles.backfillRow}>
                {last7Days.map((day) => {
                  const on = Boolean(doneDays[day.key]);
                  const busy = togglingKey === day.key;
                  return (
                    <Pressable
                      key={day.key}
                      accessibilityRole="checkbox"
                      accessibilityLabel={`${day.isToday ? 'Hoy' : `${day.letter} ${day.dayNumber}`}, ${on ? 'hecho' : 'pendiente'}`}
                      accessibilityState={{ checked: on, busy }}
                      onPress={() => void onToggleDay(day.key, day.date)}
                      style={({ pressed }) => [
                        styles.dayTile,
                        on ? { backgroundColor: color, borderColor: color } : null,
                        day.isToday && !on ? styles.dayTileToday : null,
                        pressed ? styles.pressed : null,
                      ]}
                    >
                      <Text maxFontSizeMultiplier={1.2} style={[styles.dayLetter, on ? styles.dayTextOn : null]}>{day.letter}</Text>
                      <View style={styles.dayNumWrap}>
                        {on ? (
                          <Check color="#FFFFFF" size={14} strokeWidth={3} />
                        ) : (
                          <Text maxFontSizeMultiplier={1.2} style={[styles.dayNum, day.isToday ? styles.dayNumToday : null]}>{formatNumber(day.dayNumber)}</Text>
                        )}
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            ) : null}
          </HeroCard>

          <TextField
            label="Nombre"
            value={name}
            onChangeText={(value) => {
              setName(value);
              if (error) setError('');
            }}
            placeholder="Leer, caminar, estirar…"
            error={error}
          />

          <Card style={styles.pickerCard}>
            <Text style={styles.label}>ICONO</Text>
            <View style={styles.iconRow}>
              {HABIT_ICON_OPTIONS.map((option) => {
                const selected = icon === option.id;
                const Icon = option.Icon;
                return (
                  <Pressable
                    key={option.id}
                    accessibilityLabel={option.id}
                    accessibilityState={{ selected }}
                    onPress={() => {
                      selection();
                      setIcon(option.id);
                    }}
                    style={({ pressed }) => [
                      styles.iconButton,
                      selected ? { borderColor: color, backgroundColor: `${color}18` } : null,
                      pressed ? styles.pressed : null,
                    ]}
                  >
                    <Icon color={selected ? color : Colors.text2} size={18} />
                  </Pressable>
                );
              })}
            </View>
            <Text style={[styles.label, styles.colorTitle]}>COLOR</Text>
            <View style={styles.colorRow}>
              {HABIT_COLORS.map((swatch) => {
                const selected = color === swatch;
                return (
                  <Pressable
                    key={swatch}
                    accessibilityLabel={`Color ${swatch}`}
                    accessibilityState={{ selected }}
                    onPress={() => {
                      selection();
                      setColor(swatch);
                    }}
                    style={({ pressed }) => [
                      styles.swatch,
                      { backgroundColor: swatch },
                      selected ? styles.swatchOn : null,
                      pressed ? styles.pressed : null,
                    ]}
                  >
                    {selected ? <Check color="#FFFFFF" size={16} strokeWidth={3} /> : null}
                  </Pressable>
                );
              })}
            </View>
          </Card>
        </>
      )}
      <ConfirmSheet
        visible={confirmDelete}
        title="¿Eliminar el hábito?"
        body="Dejará de aparecer en tu lista de Hoy."
        confirmLabel="Eliminar"
        onConfirm={() => void onDelete()}
        onClose={() => setConfirmDelete(false)}
      />
    </FormScreen>
  );
};

const styles = StyleSheet.create({
  preview: { padding: 16, gap: 12 },
  previewHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  previewKicker: { ...Type.label, fontSize: 10, color: Colors.heroSubtle, letterSpacing: 1 },
  previewWeekMeta: { ...Type.caption, ...tabular, fontSize: 11.5, color: Colors.heroMuted, fontFamily: 'Inter_600SemiBold' },
  previewRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  previewIcon: { width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  previewCopy: { flex: 1, minWidth: 0, gap: 2 },
  previewName: { ...Type.bodyStrong, fontSize: 16, color: Colors.heroText },
  previewSub: { ...Type.caption, fontSize: 12, color: Colors.heroMuted },
  previewDots: { flexDirection: 'row', gap: 4 },
  previewDot: { width: 8, height: 8, borderRadius: 3 },
  previewDotOff: { backgroundColor: 'rgba(255,255,255,0.16)' },
  previewDotToday: { borderWidth: 1.2, borderColor: '#FFFFFF' },
  backfillRow: { flexDirection: 'row', gap: 6, marginTop: 2 },
  dayTile: {
    flex: 1,
    minHeight: 50,
    borderRadius: Radius.md,
    backgroundColor: Colors.heroSurface,
    borderWidth: 1,
    borderColor: Colors.heroBorder,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingVertical: 6,
  },
  dayTileToday: { borderColor: 'rgba(255,255,255,0.45)' },
  dayLetter: { ...Type.caption, fontSize: 10.5, color: Colors.heroSubtle, fontFamily: 'Inter_600SemiBold' },
  dayNumWrap: { height: 18, alignItems: 'center', justifyContent: 'center' },
  dayNum: { ...Type.caption, ...tabular, fontSize: 12.5, color: Colors.heroMuted, fontFamily: 'Inter_600SemiBold' },
  dayNumToday: { color: Colors.heroText },
  dayTextOn: { color: '#FFFFFF' },
  pickerCard: { gap: Spacing.sm },
  label: { ...Type.label, color: Colors.text3 },
  colorTitle: { marginTop: Spacing.xs },
  iconRow: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  iconButton: {
    width: 46,
    height: 46,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: Colors.hairline,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.fill,
  },
  colorRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  swatch: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatchOn: { borderWidth: 2.5, borderColor: Colors.surface },
  pressed: { opacity: 0.74, transform: [{ scale: 0.94 }] },
});
