import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Check, Clock, Dumbbell, Layers, Trophy } from 'lucide-react-native';
import { Button } from '../../../components/ui/Button';
import { HeroCard } from '../../../components/ui/HeroCard';
import { Colors } from '../../../constants/colors';
import { Radius, Spacing } from '../../../constants/spacing';
import { Type, tabular } from '../../../constants/typography';
import { formatNumber } from '../../../utils/format';
import { formatPr, SessionSummary } from '../sessionMath';

export type UntickedChoice = 'mark' | 'drop' | 'keep';

// «Tienes 3 series sin marcar»
export const UntickedContent = ({ count, onChoose }: { count: number; onChoose: (choice: UntickedChoice) => void }) => (
  <View style={styles.wrap}>
    <View style={styles.copy}>
      <Text style={styles.title}>{count === 1 ? 'Tienes 1 serie sin marcar' : `Tienes ${formatNumber(count)} series sin marcar`}</Text>
      <Text style={styles.body}>Tienen valores pero no las has marcado como hechas.</Text>
    </View>
    <View style={styles.buttons}>
      <Button title="Marcarlas como hechas" onPress={() => onChoose('mark')} />
      <Button title="Descartarlas" variant="outline" onPress={() => onChoose('drop')} />
      <Button title="Seguir entrenando" variant="ghost" onPress={() => onChoose('keep')} />
    </View>
  </View>
);

const Stat = ({
  icon: Icon,
  label,
  value,
  highlight,
}: {
  icon: typeof Clock;
  label: string;
  value: string;
  highlight?: boolean;
}) => (
  <View style={[styles.stat, highlight ? styles.statHighlight : null]}>
    <View style={styles.statHead}>
      <Icon color={highlight ? '#FF9B6A' : Colors.heroSubtle} size={12} strokeWidth={2.4} />
      <Text style={styles.statLabel}>{label}</Text>
    </View>
    <Text maxFontSizeMultiplier={1.3} style={[styles.statValue, highlight ? styles.statValueHighlight : null]}>
      {value}
    </Text>
  </View>
);

type SummaryProps = { summary: SessionSummary; onSaveRoutine: () => void; onDone: () => void };

export const SummaryContent = ({ summary, onSaveRoutine, onDone }: SummaryProps) => {
  const hasPrs = summary.prs.length > 0;
  return (
    <View style={styles.wrap}>
      <HeroCard accent={hasPrs ? '#4C73FF' : '#10B981'} accentOpacity={0.3} style={styles.hero}>
        <View style={styles.celebratePill}>
          <Check color="#6EE7B7" size={13} strokeWidth={2.8} />
          <Text style={styles.celebrateText}>Entreno completado</Text>
        </View>
        <Text style={styles.heroTitle}>{hasPrs ? 'Buen trabajo · Nuevo récord' : 'Buen trabajo'}</Text>
        <View style={styles.grid}>
          <Stat icon={Clock} label="Duración" value={`${formatNumber(summary.durationMinutes)} min`} />
          <Stat icon={Dumbbell} label="Volumen" value={summary.volumeKg > 0 ? `${formatNumber(Math.round(summary.volumeKg))} kg` : '—'} />
          <Stat icon={Layers} label="Series" value={formatNumber(summary.setsDone)} />
          <Stat icon={Trophy} label="PRs" value={formatNumber(summary.prs.length)} highlight={hasPrs} />
        </View>
        {hasPrs ? (
          <View style={styles.prs}>
            {summary.prs.map((pr) => (
              <View key={pr.exerciseId} style={styles.prRow}>
                <Trophy color="#FF9B6A" size={13} strokeWidth={2.4} />
                <Text style={styles.pr}>{formatPr(pr)}</Text>
              </View>
            ))}
          </View>
        ) : null}
      </HeroCard>
      <View style={styles.buttons}>
        <Button title="Guardar como rutina" variant="secondary" onPress={onSaveRoutine} />
        <Button title="Listo" onPress={onDone} />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: { gap: Spacing.md },
  copy: { gap: Spacing.xs },
  title: { ...Type.headline, color: Colors.ink },
  body: { ...Type.body, color: Colors.text2 },
  hero: { padding: 18, gap: 14 },
  celebratePill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.pill,
    backgroundColor: 'rgba(16, 185, 129, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(110, 231, 183, 0.30)',
  },
  celebrateText: { ...Type.caption, fontSize: 12, color: '#A7F3D0', fontFamily: 'Outfit_600SemiBold' },
  heroTitle: { ...Type.headline, fontSize: 23, lineHeight: 28, letterSpacing: -0.5, color: Colors.heroText },
  buttons: { gap: Spacing.sm, marginTop: Spacing.xs },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  stat: {
    flexBasis: '47%',
    flexGrow: 1,
    backgroundColor: Colors.heroSurface,
    borderWidth: 1,
    borderColor: Colors.heroBorder,
    borderRadius: Radius.md,
    padding: 12,
    gap: 4,
  },
  statHighlight: {
    backgroundColor: 'rgba(217, 83, 30, 0.18)',
    borderColor: 'rgba(255, 155, 106, 0.34)',
  },
  statHead: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  statLabel: { ...Type.label, fontSize: 10, color: Colors.heroSubtle },
  statValue: { ...Type.headline, fontSize: 21, lineHeight: 25, ...tabular, color: Colors.heroText },
  statValueHighlight: { color: '#FFD4C2' },
  prs: { gap: 6, paddingTop: 2 },
  prRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  pr: { ...Type.caption, fontSize: 13, ...tabular, color: '#FFD4C2', fontFamily: 'Outfit_600SemiBold', flex: 1 },
});
