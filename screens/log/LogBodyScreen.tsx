import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { NavigationProp, RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { useQuery } from '@tanstack/react-query';
import { Scale } from 'lucide-react-native';
import { Card } from '../../components/ui/Card';
import { FormScreen } from '../../components/ui/FormScreen';
import { HeroCard } from '../../components/ui/HeroCard';
import { SwipeRow } from '../../components/ui/SwipeRow';
import { TextField } from '../../components/ui/TextField';
import { Colors } from '../../constants/colors';
import { Radius, Spacing } from '../../constants/spacing';
import { Type, tabular } from '../../constants/typography';
import { DateField } from '../../features/plan/components/PickerFields';
import { success } from '../../lib/haptics';
import { useSubmission } from '../../lib/machine';
import { invalidateTables } from '../../lib/query';
import { toast } from '../../lib/toast';
import { getCurrentUserId } from '../../services/authService';
import { createBodyMetric, deleteBodyMetric, getBodyMetrics, updateBodyMetric } from '../../services/bodyMetricsService';
import { BodyMetric } from '../../types/database';
import { LogStackParamList } from '../../types/navigation';
import { keyOf } from '../../utils/dates';
import { formatFlexible } from '../../utils/format';
import { shortDay } from '../../utils/labels';

type Route = RouteProp<LogStackParamList, 'LogBodyScreen'>;
type Nav = NavigationProp<LogStackParamList>;

const parseDecimal = (raw: string): number | null => {
  const normalized = raw.trim().replace(',', '.');
  if (!normalized) return null;
  const value = Number(normalized);
  return Number.isFinite(value) ? value : null;
};

export const LogBodyScreen = () => {
  const route = useRoute<Route>();
  const navigation = useNavigation<Nav>();
  const metricId = route.params?.metricId;
  const [date, setDate] = useState(() => keyOf(new Date()));
  const [weight, setWeight] = useState('');
  const [bodyFat, setBodyFat] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const submission = useSubmission();

  // Tabla pequeña: se lee entera para el historial y la fila que se edita.
  const metrics = useQuery({
    queryKey: ['body_metrics'],
    queryFn: async () => getBodyMetrics(await getCurrentUserId()),
  });
  const history = useMemo(() => (metrics.data ?? []).slice(0, 8), [metrics.data]);
  const latest = history[0] ?? null;

  useEffect(() => {
    if (metrics.error) console.error(metrics.error);
  }, [metrics.error]);

  // Se rellena una sola vez: una recarga no debe pisar lo que ya se ha cambiado.
  const filled = useRef(false);
  useEffect(() => {
    if (!metricId || filled.current) return;
    const item = metrics.data?.find((row) => row.id === metricId);
    if (!item) return;
    filled.current = true;
    setDate(item.date);
    setWeight(item.weight_kg != null ? formatFlexible(item.weight_kg, 1) : '');
    setBodyFat(item.body_fat_pct != null ? formatFlexible(item.body_fat_pct, 1) : '');
    setNotes(item.notes ?? '');
  }, [metricId, metrics.data]);

  const removeMetric = async (item: BodyMetric) => {
    try {
      const userId = await getCurrentUserId();
      await deleteBodyMetric(userId, item.id);
      void invalidateTables('body_metrics');
      toast.show({
        message: 'Registro eliminado',
        action: {
          label: 'Deshacer',
          onPress: () => {
            void createBodyMetric(userId, {
              date: item.date,
              weight_kg: item.weight_kg,
              body_fat_pct: item.body_fat_pct,
              notes: item.notes,
            })
              .catch((undoError) => {
                console.error(undoError);
                toast.show({ message: 'No se ha podido deshacer.', kind: 'error' });
              })
              .finally(() => void invalidateTables('body_metrics'));
          },
        },
      });
    } catch (deleteError) {
      console.error(deleteError);
      toast.show({ message: 'No se ha podido eliminar.', kind: 'error' });
    }
  };

  const onSubmit = () => {
    const parsedWeight = parseDecimal(weight);
    if (parsedWeight == null || parsedWeight <= 0 || parsedWeight > 500) {
      setError('Escribe tu peso en kg.');
      return;
    }
    const parsedFat = parseDecimal(bodyFat);
    if (parsedFat != null && (parsedFat <= 0 || parsedFat > 80)) {
      setError('El porcentaje de grasa debe estar entre 1 y 80.');
      return;
    }
    setError('');
    void submission.run(async () => {
      try {
        const userId = await getCurrentUserId();
        const payload = {
          date,
          weight_kg: Math.round(parsedWeight * 10) / 10,
          body_fat_pct: parsedFat != null ? Math.round(parsedFat * 10) / 10 : null,
          notes: notes.trim() || null,
        };
        if (metricId) await updateBodyMetric(userId, metricId, payload);
        else await createBodyMetric(userId, payload);
        void invalidateTables('body_metrics');
        success();
        navigation.goBack();
      } catch (saveError) {
        console.error(saveError);
        toast.show({ message: 'No se ha guardado', kind: 'error' });
      }
    });
  };

  const typedWeight = parseDecimal(weight);
  const liveDiff =
    !metricId && typedWeight != null && latest?.weight_kg != null ? typedWeight - latest.weight_kg : null;

  return (
    <FormScreen title={metricId ? 'Editar peso' : 'Peso'} saveLabel="Guardar peso" onSave={onSubmit} loading={submission.submitting}>
      {latest?.weight_kg != null && !metricId ? (
        <HeroCard accent={Colors.accentGlow} accentOpacity={0.22} style={styles.hero}>
          <View style={styles.heroRow}>
            <View style={styles.heroBadge}>
              <Scale color={Colors.accentHero} size={13} strokeWidth={2.3} />
              <Text maxFontSizeMultiplier={1.25} style={styles.heroBadgeText}>Último · {shortDay(latest.date)}</Text>
            </View>
            {liveDiff != null && Math.abs(liveDiff) >= 0.05 ? (
              <Text maxFontSizeMultiplier={1.25} style={styles.heroDiff}>
                {liveDiff > 0 ? '+' : '−'}
                {formatFlexible(Math.abs(liveDiff), 1)} kg
              </Text>
            ) : null}
          </View>
          <Text style={styles.heroWeight}>{formatFlexible(latest.weight_kg, 1)} kg</Text>
        </HeroCard>
      ) : null}

      <Card style={styles.inputCard}>
        <View style={styles.weightRow}>
          <TextInput
            value={weight}
            onChangeText={(value) => {
              setWeight(value);
              if (error) setError('');
            }}
            keyboardType="decimal-pad"
            placeholder={latest?.weight_kg != null ? formatFlexible(latest.weight_kg, 1) : '72,5'}
            placeholderTextColor={Colors.text4}
            accessibilityLabel="Peso en kilogramos"
            style={styles.display}
            maxFontSizeMultiplier={1.3}
            autoFocus={!metricId}
          />
          <Text style={styles.unit}>kg</Text>
        </View>
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <View style={styles.dateRow}>
          <Text style={styles.rowLabel}>Fecha</Text>
          <DateField label="Fecha" value={date} onChange={setDate} />
        </View>
      </Card>

      <TextField
        label="Grasa (%)"
        value={bodyFat}
        onChangeText={(value) => {
          setBodyFat(value);
          if (error) setError('');
        }}
        placeholder="Opcional"
        keyboardType="decimal-pad"
      />
      <TextField label="Notas" value={notes} onChangeText={setNotes} placeholder="Opcional" multiline numberOfLines={3} />
      {!metricId && history.length > 0 ? (
        <View style={styles.historyBlock}>
          <Text style={styles.header}>Últimos registros</Text>
          <Card inset>
            {history.map((item, index) => {
              const prev = history[index + 1];
              const diff = item.weight_kg != null && prev?.weight_kg != null ? item.weight_kg - prev.weight_kg : null;
              const diffLabel =
                diff != null && Math.abs(diff) >= 0.05
                  ? `${diff > 0 ? '+' : '−'}${formatFlexible(Math.abs(diff), 1)} kg`
                  : null;
              return (
                <SwipeRow key={item.id} label={`Eliminar registro del ${shortDay(item.date)}`} onDelete={() => void removeMetric(item)}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Editar peso del ${shortDay(item.date)}`}
                    onPress={() => navigation.navigate('LogBodyScreen', { metricId: item.id })}
                    style={({ pressed }) => [
                      styles.itemRow,
                      index === history.length - 1 ? styles.itemRowLast : null,
                      pressed ? styles.itemPressed : null,
                    ]}
                  >
                    <View style={styles.itemCopy}>
                      <Text style={styles.itemDate}>{shortDay(item.date)}</Text>
                      {item.body_fat_pct != null ? (
                        <Text style={styles.itemSub}>{formatFlexible(item.body_fat_pct, 1)} % grasa</Text>
                      ) : null}
                    </View>
                    <View style={styles.itemRight}>
                      <Text style={styles.itemWeight}>{item.weight_kg != null ? `${formatFlexible(item.weight_kg, 1)} kg` : '—'}</Text>
                      {diffLabel ? <Text style={styles.itemDiff}>{diffLabel}</Text> : null}
                    </View>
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
  hero: { padding: 16, gap: 8 },
  heroRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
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
  heroDiff: { ...Type.caption, ...tabular, fontSize: 12.5, color: Colors.accentHero, fontFamily: 'Inter_600SemiBold' },
  heroWeight: { ...Type.headline, fontSize: 28, lineHeight: 32, ...tabular, color: Colors.heroText },
  inputCard: { gap: Spacing.md },
  weightRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.fill,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.hairline,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
  },
  display: {
    ...Type.display,
    ...tabular,
    fontSize: 42,
    lineHeight: 48,
    color: Colors.ink,
    minHeight: 54,
    minWidth: 0,
    flex: 1,
    textAlign: 'center',
    paddingHorizontal: 4,
  },
  unit: { ...Type.headline, color: Colors.text3, flexShrink: 0 },
  error: { ...Type.caption, color: Colors.danger },
  dateRow: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.line,
    paddingTop: 6,
  },
  rowLabel: { ...Type.body, color: Colors.ink },
  historyBlock: { gap: Spacing.sm, marginTop: Spacing.xs },
  header: { ...Type.section, color: Colors.ink, paddingLeft: 2 },
  itemRow: {
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.line,
  },
  itemRowLast: { borderBottomWidth: 0 },
  itemPressed: { opacity: 0.72 },
  itemCopy: { gap: 2 },
  itemDate: { ...Type.bodyStrong, fontSize: 15, color: Colors.ink },
  itemSub: { ...Type.caption, ...tabular, color: Colors.text3 },
  itemRight: { alignItems: 'flex-end', gap: 2 },
  itemWeight: { ...Type.bodyStrong, ...tabular, color: Colors.ink },
  itemDiff: { ...Type.caption, ...tabular, color: Colors.text3 },
});
