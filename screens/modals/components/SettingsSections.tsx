import React, { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { Cloud, CloudOff, Copy, Download, RefreshCw, Sparkles, Upload } from 'lucide-react-native';
import { Button } from '../../../components/ui/Button';
import { ListRow } from '../../../components/ui/ListRow';
import { Stepper } from '../../../components/ui/Stepper';
import { Switch } from '../../../components/ui/Switch';
import { TimePill } from '../../../components/ui/TimePill';
import { Colors } from '../../../constants/colors';
import { cardShadow, Radius } from '../../../constants/spacing';
import { Type } from '../../../constants/typography';
import { describeStorageStatus } from '../../../lib/syncState';
import { toast } from '../../../lib/toast';
import { Preferences, stepProteinGoal } from '../../../services/preferencesService';
import { getCachedReminderProgress, ReminderSettings } from '../../../services/reminders';
import { planReminderSlot } from '../../../services/reminderPlanner';
import { formatHours, formatNumber, formatRelative, formatWater } from '../../../utils/format';
import { ConnectorState } from '../settingsMachine';

type GoalsProps = {
  prefs: Preferences;
  onUpdate: (patch: Partial<Preferences>) => void;
};

export const GoalsSection = memo(({ prefs, onUpdate }: GoalsProps) => (
  <>
    <Text style={styles.group}>Objetivos</Text>
    <View style={styles.groupCard}>
      <View style={styles.goal}>
        <Text style={styles.goalLabel}>Agua</Text>
        <Stepper
          value={formatWater(prefs.waterMl)}
          decrementLabel="Menos agua"
          incrementLabel="Más agua"
          onDecrement={() => onUpdate({ waterMl: Math.max(250, prefs.waterMl - 250) })}
          onIncrement={() => onUpdate({ waterMl: prefs.waterMl + 250 })}
        />
      </View>
      <View style={styles.goal}>
        <Text style={styles.goalLabel}>Calorías</Text>
        <Stepper
          value={formatNumber(prefs.calories)}
          decrementLabel="Menos calorías"
          incrementLabel="Más calorías"
          onDecrement={() => onUpdate({ calories: Math.max(50, prefs.calories - 50) })}
          onIncrement={() => onUpdate({ calories: prefs.calories + 50 })}
        />
      </View>
      <View style={styles.goal}>
        <Text style={styles.goalLabel}>Proteína</Text>
        <Stepper
          value={prefs.proteinG > 0 ? `${formatNumber(prefs.proteinG)} g` : 'Sin meta'}
          decrementLabel="Menos proteína"
          incrementLabel="Más proteína"
          onDecrement={() => onUpdate({ proteinG: stepProteinGoal(prefs.proteinG, -1) })}
          onIncrement={() => onUpdate({ proteinG: stepProteinGoal(prefs.proteinG, 1) })}
        />
      </View>
      <View style={[styles.goal, styles.last]}>
        <Text style={styles.goalLabel}>Sueño</Text>
        <Stepper
          value={formatHours(prefs.sleepHours)}
          decrementLabel="Menos sueño"
          incrementLabel="Más sueño"
          onDecrement={() => onUpdate({ sleepHours: Math.max(0.5, Math.round((prefs.sleepHours - 0.5) * 2) / 2) })}
          onIncrement={() => onUpdate({ sleepHours: Math.round((prefs.sleepHours + 0.5) * 2) / 2 })}
        />
      </View>
    </View>
  </>
));

const REMINDER_KEYS = ['water', 'habits', 'tasks', 'weekly'] as const;
const REMINDER_LABELS: Record<(typeof REMINDER_KEYS)[number], string> = {
  water: 'Agua',
  habits: 'Hábitos',
  tasks: 'Tareas',
  weekly: 'Resumen del domingo',
};

type RemindersProps = {
  reminders: ReminderSettings | null;
  onCommit: (next: ReminderSettings) => void;
};

export const RemindersSection = memo(({ reminders, onCommit }: RemindersProps) => (
  <>
    <Text style={styles.group}>Recordatorios</Text>
    <View style={styles.groupCard}>
      {reminders
        ? REMINDER_KEYS.map((key) => {
            const label = REMINDER_LABELS[key];
            const skipped =
              reminders[key].enabled &&
              planReminderSlot({
                key,
                baseId: key,
                enabled: true,
                time: reminders[key].time,
                progress: getCachedReminderProgress(),
              }).skippedToday;
            return (
              <View key={key} style={styles.goal}>
                <View style={styles.reminderCopy}>
                  <Text style={styles.reminderTitle}>{label}</Text>
                  {skipped ? <Text style={styles.reminderSkipped}>Cumplido hoy · avisará mañana</Text> : null}
                </View>
                <TimePill
                  label={label}
                  value={reminders[key].time}
                  onChange={(time) => onCommit({ ...reminders, [key]: { ...reminders[key], time } })}
                />
                <Switch
                  label={label}
                  value={reminders[key].enabled}
                  onValueChange={(enabled) => onCommit({ ...reminders, [key]: { ...reminders[key], enabled } })}
                />
              </View>
            );
          })
        : null}
      <Text style={styles.note}>Solo te avisamos si aún no has cumplido ese objetivo. El resumen llega los domingos.</Text>
    </View>
  </>
));

type ClaudeProps = {
  connector: ConnectorState;
  onRequestNewLink: () => void;
  onRequestDisconnect: () => void;
};

export const ClaudeSection = memo(({ connector, onRequestNewLink, onRequestDisconnect }: ClaudeProps) => {
  const active = connector.phase === 'connected';
  const busy = connector.phase === 'loading' || connector.working !== 'idle';
  const creating = connector.phase !== 'loading' && connector.working === 'creating';
  const revoking = connector.phase === 'connected' && connector.working === 'revoking';
  const link = connector.phase === 'connected' ? connector.link : null;
  const summary =
    connector.phase === 'loading'
      ? 'Comprobando conexión…'
      : connector.phase === 'connected'
        ? `Conectado · último uso ${connector.lastUsedAt ? formatRelative(connector.lastUsedAt) : 'todavía no'}`
        : 'Sin conectar · Crea un enlace y pégalo en Claude';

  return (
    <>
      <Text style={styles.group}>Claude</Text>
      <View style={[styles.groupCard, styles.claudeCard]}>
        <View style={styles.claude}>
          <View style={[styles.dot, { backgroundColor: active ? Colors.success : Colors.text4 }]} />
          <Text style={styles.goalLabel}>{summary}</Text>
        </View>
        {link ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Copiar enlace"
            onPress={() => void Clipboard.setStringAsync(link).then(() => toast.show({ message: 'Enlace copiado.', kind: 'info' }))}
            style={styles.linkBox}
          >
            <Text style={styles.link}>Toca para copiar el enlace. Solo se muestra ahora.</Text>
          </Pressable>
        ) : null}
        <Button
          title="Crear enlace nuevo"
          variant="secondary"
          size="md"
          loading={creating}
          disabled={busy && !creating}
          onPress={onRequestNewLink}
        />
        {active ? (
          <Button
            title="Desconectar"
            variant="danger"
            size="md"
            loading={revoking}
            disabled={busy && !revoking}
            onPress={onRequestDisconnect}
          />
        ) : null}
      </View>
    </>
  );
});

type DataBackupProps = {
  storageStatus: ReturnType<typeof describeStorageStatus>;
  pendingLocalCount: number;
  syncing: boolean;
  exporting: boolean;
  restoring: boolean;
  seeding: boolean;
  onSyncNow: () => void;
  onExportBackup: () => void;
  onCopyBackup: () => void;
  onRestoreBackup: () => void;
  onSeedDemo: () => void;
};

export const DataBackupSection = memo(
  ({
    storageStatus,
    pendingLocalCount,
    syncing,
    exporting,
    restoring,
    seeding,
    onSyncNow,
    onExportBackup,
    onCopyBackup,
    onRestoreBackup,
    onSeedDemo,
  }: DataBackupProps) => (
    <>
      <Text style={styles.group}>Tus datos</Text>
      <View style={styles.groupCard}>
        <View style={styles.syncRow}>
          <View
            style={[
              styles.syncIcon,
              storageStatus.tone === 'local'
                ? styles.syncIconLocal
                : storageStatus.tone === 'pending'
                  ? styles.syncIconPending
                  : styles.syncIconOk,
            ]}
          >
            {storageStatus.tone === 'local' ? (
              <CloudOff color={Colors.warning} size={16} strokeWidth={2.2} />
            ) : (
              <Cloud color={storageStatus.tone === 'pending' ? Colors.accent : Colors.success} size={16} strokeWidth={2.2} />
            )}
          </View>
          <View style={styles.syncCopy}>
            <Text style={styles.syncTitle}>{storageStatus.title}</Text>
            <Text style={styles.syncDetail}>{storageStatus.detail}</Text>
          </View>
        </View>
        {pendingLocalCount > 0 ? (
          <ListRow
            title="Sincronizar ahora"
            value={syncing ? 'Subiendo…' : undefined}
            icon={RefreshCw}
            iconColor={Colors.accent}
            iconSoft={Colors.accentSoft}
            chevron
            onPress={onSyncNow}
          />
        ) : null}
        <ListRow
          title="Exportar copia de seguridad"
          value={exporting ? 'Preparando…' : 'JSON'}
          icon={Download}
          iconColor={Colors.accent}
          iconSoft={Colors.accentSoft}
          chevron
          onPress={onExportBackup}
        />
        <ListRow
          title="Copiar datos en JSON"
          icon={Copy}
          iconColor={Colors.text2}
          iconSoft={Colors.fill}
          chevron
          onPress={onCopyBackup}
        />
        <ListRow
          title="Restaurar copia de seguridad"
          value={restoring ? 'Restaurando…' : 'JSON'}
          icon={Upload}
          iconColor={Colors.accent}
          iconSoft={Colors.accentSoft}
          chevron
          onPress={onRestoreBackup}
        />
        <ListRow
          title="Cargar datos de prueba"
          value={seeding ? 'Cargando…' : 'Demo'}
          icon={Sparkles}
          iconColor={Colors.ink}
          iconSoft={Colors.fill}
          chevron
          last
          onPress={onSeedDemo}
        />
      </View>
    </>
  ),
);

const styles = StyleSheet.create({
  group: { ...Type.label, color: Colors.text3, marginTop: 10, marginBottom: 4, paddingHorizontal: 4 },
  groupCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    paddingHorizontal: 18,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: Colors.hairline,
    ...cardShadow,
  },
  claudeCard: { paddingBottom: 14, gap: 6 },
  goal: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.line,
  },
  last: { borderBottomWidth: 0 },
  goalLabel: { ...Type.body, color: Colors.ink, flex: 1 },
  reminderCopy: { flex: 1, gap: 2, paddingVertical: 8 },
  reminderTitle: { ...Type.body, color: Colors.ink },
  reminderSkipped: { ...Type.caption, fontSize: 11.5, color: Colors.success, fontFamily: 'Inter_600SemiBold' },
  note: { ...Type.caption, color: Colors.text3, paddingVertical: 12 },
  claude: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  linkBox: {
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: Radius.md,
    backgroundColor: Colors.accentSoft,
    justifyContent: 'center',
    marginBottom: 4,
  },
  link: { ...Type.caption, fontFamily: 'Inter_600SemiBold', color: Colors.accent },
  syncRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.line,
  },
  syncIcon: {
    width: 34,
    height: 34,
    borderRadius: Radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  syncIconOk: { backgroundColor: Colors.successSoft },
  syncIconLocal: { backgroundColor: Colors.warningSoft },
  syncIconPending: { backgroundColor: Colors.accentSoft },
  syncCopy: { flex: 1, gap: 3 },
  syncTitle: { ...Type.bodyStrong, fontSize: 15, color: Colors.ink },
  syncDetail: { ...Type.caption, fontSize: 12.5, lineHeight: 18, color: Colors.text3 },
});
