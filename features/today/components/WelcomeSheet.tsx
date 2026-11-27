import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Check } from 'lucide-react-native';
import { HABIT_ICON_OPTIONS } from '../../../components/habitVisuals';
import { BeaconMark } from '../../../components/ui/BeaconMark';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import { HeroCard } from '../../../components/ui/HeroCard';
import { Sheet } from '../../../components/ui/Sheet';
import { Stepper } from '../../../components/ui/Stepper';
import { TextField } from '../../../components/ui/TextField';
import { Colors } from '../../../constants/colors';
import { Radius, Spacing } from '../../../constants/spacing';
import { Type, tabular } from '../../../constants/typography';
import { selection, success } from '../../../lib/haptics';
import { useSubmission } from '../../../lib/machine';
import { invalidateTables } from '../../../lib/query';
import { setStored } from '../../../lib/storage';
import { toast } from '../../../lib/toast';
import { getCurrentUserId } from '../../../services/authService';
import { createHabit } from '../../../services/habitService';
import { defaultPreferences, Preferences, savePreferences } from '../../../services/preferencesService';
import { formatHours, formatNumber, formatWater } from '../../../utils/format';
import { ONBOARDED_KEY, STARTER_HABITS } from '../onboarding';

type Props = {
  visible: boolean;
  onDone: () => void;
};

type Step = 1 | 2 | 3;

const ICON_MAP = new Map(HABIT_ICON_OPTIONS.map((item) => [item.id, item.Icon]));

const STEP_COPY: Record<Step, { title: string; subtitle: string; accent: string }> = {
  1: {
    title: 'Bienvenido a Beacon',
    subtitle: 'Tu espacio tranquilo para cuidar tu ritmo cada día.',
    accent: '#4C73FF',
  },
  2: {
    title: 'Marca tus objetivos',
    subtitle: 'Puedes ajustarlos cuando quieras en Ajustes.',
    accent: '#4C73FF',
  },
  3: {
    title: 'Tus primeros hábitos',
    subtitle: 'Empieza ligero: elige 2 o 3 que quieras mantener.',
    accent: '#4C73FF',
  },
};

export const WelcomeSheet = ({ visible, onDone }: Props) => {
  const [step, setStep] = useState<Step>(1);
  const [prefs, setPrefs] = useState<Preferences>(defaultPreferences);
  const [picked, setPicked] = useState<string[]>([]);
  const submission = useSubmission();

  const skip = () => {
    void setStored(ONBOARDED_KEY, '1').catch((error) => console.error(error));
    onDone();
  };

  const toggleHabit = (id: string) => {
    selection();
    setPicked((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  };

  const finish = () => {
    void submission.run(async () => {
      try {
        await savePreferences({
          ...prefs,
          displayName: prefs.displayName.trim(),
        });
        if (picked.length > 0) {
          const userId = await getCurrentUserId();
          const chosen = STARTER_HABITS.filter((item) => picked.includes(item.id));
          await Promise.all(
            chosen.map((habit) =>
              createHabit(userId, {
                name: habit.name,
                icon: habit.icon,
                color: habit.color,
                frequency: 'daily',
              }),
            ),
          );
          void invalidateTables('habits');
        }
        await setStored(ONBOARDED_KEY, '1');
        success();
        onDone();
      } catch (error) {
        console.error(error);
        toast.show({ message: 'No se ha podido guardar tu configuración.', kind: 'error' });
      }
    });
  };

  const copy = STEP_COPY[step];

  return (
    <Sheet visible={visible} onClose={skip} label="Bienvenida a Beacon">
      <View style={styles.wrap}>
        <HeroCard accent={copy.accent} accentOpacity={0.28} style={styles.hero}>
          <View style={styles.heroTop}>
            <View style={styles.brandBadge}>
              <BeaconMark size={16} />
              <Text style={styles.stepLabel}>PASO {step} DE 3</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Omitir bienvenida"
              hitSlop={8}
              onPress={skip}
              style={({ pressed }) => [styles.skipBtn, pressed ? styles.pressed : null]}
            >
              <Text style={styles.skipText}>Omitir</Text>
            </Pressable>
          </View>
          <Text style={styles.heroTitle}>{copy.title}</Text>
          <Text style={styles.heroSub}>{copy.subtitle}</Text>
          <View style={styles.progressRow}>
            {[1, 2, 3].map((idx) => (
              <View key={idx} style={[styles.progressSeg, idx <= step ? styles.progressSegOn : null]} />
            ))}
          </View>
        </HeroCard>

        {step === 1 ? (
          <View style={styles.body}>
            <TextField
              label="¿Cómo te llamas?"
              value={prefs.displayName}
              onChangeText={(displayName) => setPrefs((current) => ({ ...current, displayName: displayName.slice(0, 40) }))}
              placeholder="Tu nombre (opcional)"
            />
          </View>
        ) : null}

        {step === 2 ? (
          <Card inset style={styles.body}>
            <View style={styles.goalRow}>
              <Text style={styles.goalLabel}>Agua</Text>
              <Stepper
                value={formatWater(prefs.waterMl)}
                decrementLabel="Menos agua"
                incrementLabel="Más agua"
                onDecrement={() => setPrefs((c) => ({ ...c, waterMl: Math.max(500, c.waterMl - 250) }))}
                onIncrement={() => setPrefs((c) => ({ ...c, waterMl: c.waterMl + 250 }))}
              />
            </View>
            <View style={styles.goalRow}>
              <Text style={styles.goalLabel}>Calorías</Text>
              <Stepper
                value={formatNumber(prefs.calories)}
                decrementLabel="Menos calorías"
                incrementLabel="Más calorías"
                onDecrement={() => setPrefs((c) => ({ ...c, calories: Math.max(1000, c.calories - 100) }))}
                onIncrement={() => setPrefs((c) => ({ ...c, calories: c.calories + 100 }))}
              />
            </View>
            <View style={[styles.goalRow, styles.goalRowLast]}>
              <Text style={styles.goalLabel}>Sueño</Text>
              <Stepper
                value={formatHours(prefs.sleepHours)}
                decrementLabel="Menos sueño"
                incrementLabel="Más sueño"
                onDecrement={() => setPrefs((c) => ({ ...c, sleepHours: Math.max(4, Math.round((c.sleepHours - 0.5) * 2) / 2) }))}
                onIncrement={() => setPrefs((c) => ({ ...c, sleepHours: Math.min(12, Math.round((c.sleepHours + 0.5) * 2) / 2) }))}
              />
            </View>
          </Card>
        ) : null}

        {step === 3 ? (
          <View style={styles.habitGrid}>
            {STARTER_HABITS.map((habit) => {
              const selected = picked.includes(habit.id);
              const Icon = ICON_MAP.get(habit.icon) ?? HABIT_ICON_OPTIONS[0].Icon;
              return (
                <Pressable
                  key={habit.id}
                  accessibilityRole="checkbox"
                  accessibilityLabel={habit.name}
                  accessibilityState={{ checked: selected }}
                  onPress={() => toggleHabit(habit.id)}
                  style={({ pressed }) => [
                    styles.habitTile,
                    selected ? { borderColor: habit.color, backgroundColor: `${habit.color}12` } : null,
                    pressed ? styles.pressed : null,
                  ]}
                >
                  <View style={[styles.habitIcon, { backgroundColor: selected ? habit.color : Colors.surface }]}>
                    {selected ? <Check color="#FFFFFF" size={14} strokeWidth={3} /> : <Icon color={habit.color} size={15} />}
                  </View>
                  <Text numberOfLines={2} style={[styles.habitName, selected ? styles.habitNameOn : null]}>
                    {habit.name}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}

        <View style={styles.footer}>
          {step > 1 ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Atrás"
              onPress={() => {
                selection();
                setStep((current) => (current === 3 ? 2 : 1));
              }}
              style={({ pressed }) => [styles.backBtn, pressed ? styles.pressed : null]}
            >
              <Text style={styles.backText}>Atrás</Text>
            </Pressable>
          ) : null}
          <View style={styles.primaryWrap}>
            {step < 3 ? (
              <Button
                title="Continuar"
                onPress={() => {
                  selection();
                  setStep((current) => (current === 1 ? 2 : 3));
                }}
              />
            ) : (
              <Button
                title={picked.length > 0 ? `Empezar (${formatNumber(picked.length)})` : 'Empezar'}
                loading={submission.submitting}
                onPress={finish}
              />
            )}
          </View>
        </View>
      </View>
    </Sheet>
  );
};

const styles = StyleSheet.create({
  wrap: { gap: Spacing.md },
  hero: { padding: 18, gap: 8 },
  heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  brandBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.pill,
    backgroundColor: Colors.heroSurface,
    borderWidth: 1,
    borderColor: Colors.heroBorder,
  },
  stepLabel: { ...Type.label, ...tabular, fontSize: 10, color: Colors.heroMuted, letterSpacing: 0.9 },
  skipBtn: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: Radius.pill },
  skipText: { ...Type.caption, fontSize: 12.5, color: Colors.heroSubtle, fontFamily: 'Outfit_600SemiBold' },
  heroTitle: { ...Type.headline, fontSize: 23, lineHeight: 28, letterSpacing: -0.4, color: Colors.heroText, marginTop: 2 },
  heroSub: { ...Type.caption, fontSize: 13.5, lineHeight: 19, color: Colors.heroMuted },
  progressRow: { flexDirection: 'row', gap: 6, marginTop: 6 },
  progressSeg: { flex: 1, height: 4, borderRadius: 99, backgroundColor: 'rgba(255,255,255,0.14)' },
  progressSegOn: { backgroundColor: '#FFFFFF' },
  body: {},
  goalRow: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.line,
  },
  goalRowLast: { borderBottomWidth: 0 },
  goalLabel: { ...Type.bodyStrong, fontSize: 15, color: Colors.ink, flex: 1 },
  habitGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  habitTile: {
    flexBasis: '48%',
    flexGrow: 1,
    minHeight: 58,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: Radius.md,
    backgroundColor: Colors.fill,
    borderWidth: 1.5,
    borderColor: Colors.hairline,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  habitIcon: {
    width: 30,
    height: 30,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  habitName: { ...Type.caption, fontSize: 13, color: Colors.text2, fontFamily: 'Outfit_600SemiBold', flex: 1 },
  habitNameOn: { color: Colors.ink },
  footer: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, marginTop: Spacing.xs },
  backBtn: {
    minHeight: 52,
    paddingHorizontal: 16,
    borderRadius: Radius.md,
    backgroundColor: Colors.fill,
    borderWidth: 1,
    borderColor: Colors.hairline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backText: { ...Type.bodyStrong, fontSize: 15, color: Colors.text2 },
  primaryWrap: { flex: 1 },
  pressed: { opacity: 0.72, transform: [{ scale: 0.96 }] },
});
