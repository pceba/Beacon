import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { useQuery } from '@tanstack/react-query';
import { Check, Moon } from 'lucide-react-native';
import { Card } from '../../components/ui/Card';
import { FormScreen } from '../../components/ui/FormScreen';
import { HeroCard } from '../../components/ui/HeroCard';
import { Segmented } from '../../components/ui/Segmented';
import { TextField } from '../../components/ui/TextField';
import { TimePill } from '../../components/ui/TimePill';
import { Colors } from '../../constants/colors';
import { Motion } from '../../constants/motion';
import { Radius, Spacing } from '../../constants/spacing';
import { Type, tabular } from '../../constants/typography';
import { useReduceMotion } from '../../hooks/useReduceMotion';
import { todayQueries } from '../../features/today/todayQueries';
import { success } from '../../lib/haptics';
import { useSubmission } from '../../lib/machine';
import { invalidateTables } from '../../lib/query';
import { toast } from '../../lib/toast';
import { getCurrentUserId } from '../../services/authService';
import { defaultPreferences } from '../../services/preferencesService';
import { createSleepLog, getSleepLogById, updateSleepLog } from '../../services/sleepService';
import { LogStackParamList } from '../../types/navigation';
import { formatDuration, formatHours } from '../../utils/format';
import { finishLog, useReturnToToday } from '../../utils/finishLog';

type Route = RouteProp<LogStackParamList, 'LogSleepScreen'>;
type Quality = '1' | '2' | '3' | '4' | '5';

const clock = (date: Date) =>
  `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;

const minutesOf = (value: string) => {
  const [hour, minute] = value.split(':').map((part) => Number(part));
  return (Number.isFinite(hour) ? hour : 0) * 60 + (Number.isFinite(minute) ? minute : 0);
};

const atClock = (base: Date, value: string) => {
  const next = new Date(base);
  const total = minutesOf(value);
  next.setHours(Math.floor(total / 60), total % 60, 0, 0);
  return next;
};

export const LogSleepScreen = () => {
  const route = useRoute<Route>();
  const navigation = useNavigation();
  useReturnToToday(route.params?.fromToday);
  const [bed, setBed] = useState('23:30');
  const [wake, setWake] = useState('07:15');
  const [quality, setQuality] = useState<Quality>('3');
  const [notes, setNotes] = useState('');
  const [noteOpen, setNoteOpen] = useState(false);
  const submission = useSubmission();

  const sleepId = route.params?.sleepId;
  const prefsQuery = useQuery(todayQueries.preferences());
  const sleepGoal = prefsQuery.data?.sleepHours ?? defaultPreferences.sleepHours;
  const editing = useQuery({
    queryKey: ['sleep_logs', 'id', sleepId ?? ''],
    queryFn: async () => getSleepLogById(await getCurrentUserId(), sleepId ?? ''),
    enabled: Boolean(sleepId),
  });

  // Se rellena una sola vez: una recarga no debe pisar lo que ya se ha cambiado.
  const filled = useRef(false);
  useEffect(() => {
    const selected = editing.data;
    if (!selected || filled.current) return;
    filled.current = true;
    setBed(clock(new Date(selected.bed_time)));
    setWake(clock(new Date(selected.wake_time)));
    const score = selected.quality_rating;
    if (score && score >= 1 && score <= 5) setQuality(String(score) as Quality);
    setNotes(selected.notes ?? '');
    if (selected.notes) setNoteOpen(true);
  }, [editing.data]);

  useEffect(() => {
    if (editing.error) console.error(editing.error);
  }, [editing.error]);

  const hours = useMemo(() => {
    const start = minutesOf(bed);
    let end = minutesOf(wake);
    if (end <= start) end += 24 * 60;
    return (end - start) / 60;
  }, [bed, wake]);

  const reduce = useReduceMotion();
  const metGoal = hours >= sleepGoal;
  const pct = Math.min(100, Math.round((hours / Math.max(sleepGoal, 0.5)) * 100));
  const barProgress = useSharedValue(pct);

  useEffect(() => {
    barProgress.value = reduce ? pct : withSpring(pct, Motion.springBar);
  }, [barProgress, pct, reduce]);

  const fillStyle = useAnimatedStyle(() => ({ width: `${barProgress.value}%` }));

  const onSubmit = () =>
    submission.run(async () => {
      try {
        const userId = await getCurrentUserId();
        const bedDate = atClock(new Date(), bed);
        const wakeDate = atClock(bedDate, wake);
        if (minutesOf(wake) <= minutesOf(bed)) wakeDate.setDate(wakeDate.getDate() + 1);
        const payload = {
          bed_time: bedDate.toISOString(),
          wake_time: wakeDate.toISOString(),
          quality_rating: Number(quality),
          notes: notes.trim() || null,
        };
        if (sleepId) await updateSleepLog(userId, sleepId, payload);
        else await createSleepLog(userId, payload);
        void invalidateTables('sleep_logs');
        success();
        finishLog(navigation, route.params?.fromToday);
      } catch (error) {
        console.error(error);
        toast.show({ message: 'No se ha guardado', kind: 'error' });
      }
    });

  return (
    <FormScreen title="Sueño" saveLabel="Guardar sueño" onSave={() => void onSubmit()} loading={submission.submitting}>
      <HeroCard accent={metGoal ? '#10B981' : Colors.accentGlow} accentOpacity={0.28} style={styles.hero}>
        <View style={styles.heroTop}>
          <View style={styles.windowPill}>
            <Moon color={Colors.accentHero} size={12} strokeWidth={2.4} />
            <Text maxFontSizeMultiplier={1.25} style={styles.windowText}>
              {bed} → {wake}
            </Text>
          </View>
          {metGoal ? (
            <View style={styles.metPill}>
              <Check color="#6EE7B7" size={12} strokeWidth={2.8} />
              <Text maxFontSizeMultiplier={1.25} style={styles.metText}>Cumplido</Text>
            </View>
          ) : null}
        </View>
        <Text style={styles.duration}>{formatDuration(hours)}</Text>
        <View style={styles.goalBlock}>
          <Text maxFontSizeMultiplier={1.25} style={styles.goalText}>Objetivo: {formatHours(sleepGoal)}</Text>
          <View style={styles.track}>
            <Animated.View style={[styles.fill, { backgroundColor: metGoal ? '#34D399' : Colors.accentGlow }, fillStyle]} />
          </View>
        </View>
      </HeroCard>

      <Card inset>
        <View style={styles.row}>
          <View>
            <Text style={styles.rowLabel}>Me acosté</Text>
            <Text style={styles.hint}>Anoche</Text>
          </View>
          <TimePill label="Hora de acostarse" value={bed} onChange={setBed} />
        </View>
        <View style={[styles.row, styles.rowLast]}>
          <View>
            <Text style={styles.rowLabel}>Me levanté</Text>
            <Text style={styles.hint}>Hoy</Text>
          </View>
          <TimePill label="Hora de levantarse" value={wake} onChange={setWake} />
        </View>
      </Card>

      <Text style={styles.caption}>¿Qué tal has dormido?</Text>
      <Segmented
        value={quality}
        onChange={setQuality}
        options={[
          { value: '1', label: 'Fatal' },
          { value: '2', label: 'Mal' },
          { value: '3', label: 'Normal' },
          { value: '4', label: 'Bien' },
          { value: '5', label: 'Genial' },
        ]}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={noteOpen ? 'Ocultar nota' : 'Añadir una nota'}
        onPress={() => setNoteOpen((open) => !open)}
        style={({ pressed }) => [styles.noteBtn, pressed ? styles.notePressed : null]}
      >
        <Text style={styles.noteLink}>{noteOpen ? 'Ocultar nota' : 'Añadir una nota'}</Text>
      </Pressable>
      {noteOpen ? <TextField label="Nota" value={notes} onChangeText={setNotes} placeholder="Opcional" multiline /> : null}
    </FormScreen>
  );
};

const styles = StyleSheet.create({
  hero: { padding: 18, gap: 12 },
  heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.sm },
  windowPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.pill,
    backgroundColor: Colors.heroSurface,
    borderWidth: 1,
    borderColor: Colors.heroBorder,
  },
  windowText: { ...Type.caption, ...tabular, fontSize: 12, color: Colors.heroMuted, fontFamily: 'Inter_600SemiBold' },
  metPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.pill,
    backgroundColor: 'rgba(16, 185, 129, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(110, 231, 183, 0.30)',
  },
  metText: { ...Type.caption, fontSize: 12, color: '#A7F3D0', fontFamily: 'Inter_600SemiBold' },
  duration: { ...Type.display, ...tabular, fontSize: 38, lineHeight: 44, letterSpacing: -1, color: Colors.heroText },
  goalBlock: { gap: 7 },
  goalText: { ...Type.caption, ...tabular, fontSize: 12.5, color: Colors.heroMuted },
  track: { height: 5, borderRadius: 99, backgroundColor: 'rgba(255,255,255,0.12)', overflow: 'hidden' },
  fill: { height: 5, borderRadius: 99 },
  hint: { ...Type.caption, color: Colors.text3 },
  caption: { ...Type.label, color: Colors.text3, paddingLeft: 2 },
  row: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.line,
  },
  rowLast: { borderBottomWidth: 0 },
  rowLabel: { ...Type.bodyStrong, fontSize: 15.5, color: Colors.ink },
  noteBtn: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center', paddingHorizontal: 2 },
  notePressed: { opacity: 0.65 },
  noteLink: { ...Type.bodyStrong, fontSize: 14, color: Colors.accent },
});
