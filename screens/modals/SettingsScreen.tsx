import React, { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { Cloud, CloudOff, Copy, Download, RefreshCw, Sparkles, TriangleAlert } from 'lucide-react-native';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EmailCodeFlow } from '../../components/auth/EmailCodeFlow';
import { ConfirmSheet } from '../../components/ui/ConfirmSheet';
import { BeaconMark } from '../../components/ui/BeaconMark';
import { HeroCard } from '../../components/ui/HeroCard';
import { ListRow } from '../../components/ui/ListRow';
import { Stepper } from '../../components/ui/Stepper';
import { Switch } from '../../components/ui/Switch';
import { TimePill } from '../../components/ui/TimePill';
import { Button } from '../../components/ui/Button';
import { Colors } from '../../constants/colors';
import { cardShadow, Radius, Spacing } from '../../constants/spacing';
import { Type } from '../../constants/typography';
import { warning } from '../../lib/haptics';
import { localRowCount } from '../../lib/localStore';
import { useMachine } from '../../lib/machine';
import { rawSupabase } from '../../lib/supabase';
import { describeStorageStatus, getSyncSnapshot, subscribeSyncState } from '../../lib/syncState';
import { toast } from '../../lib/toast';
import { getIdentity } from '../../services/authService';
import { confirmEmailLink, requestEmailLink } from '../../services/emailAuth';
import { createConnectorUrl, getConnectorStatus, revokeConnector } from '../../services/claudeConnector';
import { copyBackupToClipboard, exportBackup } from '../../services/exportService';
import { flushLocalData } from '../../services/localSync';
import { getPreferences, Preferences, savePreferences, stepProteinGoal } from '../../services/preferencesService';
import { applyReminders, getCachedReminderProgress, getReminders, ReminderSettings } from '../../services/reminders';
import { planReminderSlot } from '../../services/reminderPlanner';
import { formatHours, formatNumber, formatRelative, formatWater } from '../../utils/format';
import app from '../../app.json';
import { connectorMachine, SettingsSheet } from './settingsMachine';

export const SettingsScreen = () => {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const [prefs, setPrefs] = useState<Preferences | null>(null);
  const [email, setEmail] = useState<string | null>(null);
  const [sheet, setSheet] = useState<SettingsSheet>('none');
  const { state: connector, stateRef: connectorRef, send: sendConnector } = useMachine(connectorMachine);
  const [reminders, setReminders] = useState<ReminderSettings | null>(null);
  const [exporting, setExporting] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [pendingLocalCount, setPendingLocalCount] = useState(0);
  const syncState = useSyncExternalStore(subscribeSyncState, getSyncSnapshot);

  const refreshLocalPending = useCallback(async () => {
    try {
      const counts = await localRowCount();
      setPendingLocalCount(Object.values(counts).reduce((sum, n) => sum + n, 0));
    } catch {
      setPendingLocalCount(0);
    }
  }, []);

  const refreshUser = async () => {
    const { data } = await rawSupabase.auth.getUser();
    setEmail(data.user?.email ?? null);
  };

  const refreshConnector = async () => {
    try {
      const status = await getConnectorStatus();
      sendConnector({ type: 'LOADED', status });
    } catch (error) {
      console.error(error);
      sendConnector({ type: 'LOAD_FAILED' });
    }
  };

  useEffect(() => {
    getPreferences().then(setPrefs).catch((error) => console.error(error));
    refreshUser().catch((error) => console.error(error));
    void refreshConnector();
    void refreshLocalPending();
    getReminders().then(setReminders).catch((error) => console.error(error));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const updatePrefs = (patch: Partial<Preferences>) => {
    setPrefs((current) => {
      if (!current) return current;
      const next = { ...current, ...patch };
      void savePreferences(next);
      return next;
    });
  };

  const commitReminders = async (next: ReminderSettings) => {
    try {
      const saved = await applyReminders(next);
      if (!saved) {
        toast.show({
          message: Platform.OS === 'web' ? 'Los recordatorios se programan en el móvil.' : 'Activa las notificaciones de Beacon en los ajustes del sistema.',
          kind: 'error',
        });
        return;
      }
      setReminders(saved);
    } catch (error) {
      console.error(error);
      toast.show({ message: 'No se ha podido programar el aviso.', kind: 'error' });
    }
  };

  const onCreateLink = async () => {
    const current = connectorRef.current;
    if (current.phase === 'loading' || current.working !== 'idle') return;
    sendConnector({ type: 'CREATE_START' });
    try {
      const url = await createConnectorUrl();
      sendConnector({ type: 'CREATE_OK', url });
      await refreshConnector();
    } catch (error) {
      console.error(error);
      sendConnector({ type: 'CREATE_ERR' });
      toast.show({ message: 'No se ha podido crear el enlace.', kind: 'error' });
    }
  };

  const onRevokeConnector = async () => {
    const current = connectorRef.current;
    if (current.phase !== 'connected' || current.working !== 'idle') return;
    sendConnector({ type: 'REVOKE_START' });
    try {
      await revokeConnector();
      sendConnector({ type: 'REVOKE_OK' });
      await refreshConnector();
    } catch (error) {
      console.error(error);
      sendConnector({ type: 'REVOKE_ERR' });
      toast.show({ message: 'No se ha podido desconectar.', kind: 'error' });
    }
  };

  const onExportBackup = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const result = await exportBackup(app.expo.version);
      const countText = result.totalRecords === 1 ? '1 registro' : `${formatNumber(result.totalRecords)} registros`;
      toast.show({
        message: result.method === 'download' ? `Copia descargada · ${countText}` : `Copia lista · ${countText}`,
        kind: 'success',
      });
    } catch (error) {
      console.error(error);
      toast.show({ message: 'No se ha podido exportar la copia.', kind: 'error' });
    } finally {
      setExporting(false);
    }
  };

  const onCopyBackup = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const { totalRecords } = await copyBackupToClipboard(app.expo.version);
      const countText = totalRecords === 1 ? '1 registro' : `${formatNumber(totalRecords)} registros`;
      toast.show({ message: `JSON copiado · ${countText}`, kind: 'info' });
    } catch (error) {
      console.error(error);
      toast.show({ message: 'No se ha podido copiar la copia.', kind: 'error' });
    } finally {
      setExporting(false);
    }
  };

  const onSyncNow = async () => {
    if (syncing) return;
    setSyncing(true);
    try {
      const identity = await getIdentity();
      if (identity.mode !== 'account') {
        toast.show({ message: 'Sin conexión a la nube ahora mismo.', kind: 'error' });
        return;
      }
      await flushLocalData(identity.userId);
      await refreshLocalPending();
      toast.show({ message: 'Sincronización completada.', kind: 'success' });
    } catch (error) {
      console.error(error);
      toast.show({ message: 'No se ha podido sincronizar ahora.', kind: 'error' });
    } finally {
      setSyncing(false);
    }
  };

  const storageStatus = describeStorageStatus({
    mode: syncState.mode,
    hasEmail: Boolean(email),
    pendingLocalCount,
  });

  const connectorActive = connector.phase === 'connected';
  const connectorBusy = connector.phase === 'loading' || connector.working !== 'idle';
  const connectorCreating = connector.phase !== 'loading' && connector.working === 'creating';
  const connectorRevoking = connector.phase === 'connected' && connector.working === 'revoking';
  const connectorLink = connector.phase === 'connected' ? connector.link : null;
  const connectorSummary =
    connector.phase === 'loading'
      ? 'Comprobando conexión…'
      : connector.phase === 'connected'
        ? `Conectado · último uso ${connector.lastUsedAt ? formatRelative(connector.lastUsedAt) : 'todavía no'}`
        : 'Sin conectar · Crea un enlace y pégalo en Claude';

  const displayName = prefs?.displayName.trim() ?? '';
  const initial = displayName.charAt(0).toUpperCase();

  return (
    <View style={styles.screen}>
      <View style={[styles.header, { paddingTop: insets.top }]}>
        <Text style={styles.title}>Ajustes</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Listo"
          onPress={() => navigation.goBack()}
          style={({ pressed }) => [styles.done, pressed ? styles.pressed : null]}
        >
          <Text style={styles.doneText}>Listo</Text>
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 36 }]}>
        <HeroCard accent={connectorActive ? '#10B981' : '#4C73FF'} accentOpacity={0.24} style={styles.profileHero}>
          <View style={styles.profileRow}>
            <View style={styles.avatar}>
              {initial ? <Text style={styles.avatarText}>{initial}</Text> : <BeaconMark size={26} />}
            </View>
            <View style={styles.profileCopy}>
              <Text style={styles.profileKicker}>BEACON · v{app.expo.version}</Text>
              <Text numberOfLines={1} style={styles.profileName}>
                {displayName || 'Tu espacio personal'}
              </Text>
              <View style={styles.profilePills}>
                <View style={styles.heroPill}>
                  <View
                    style={[
                      styles.pillDot,
                      {
                        backgroundColor:
                          storageStatus.tone === 'synced' && email
                            ? '#6EE7B7'
                            : storageStatus.tone === 'pending'
                              ? '#93B4FF'
                              : '#FCD34D',
                      },
                    ]}
                  />
                  <Text style={styles.heroPillText}>{storageStatus.heroPill}</Text>
                </View>
                {connectorActive ? (
                  <View style={[styles.heroPill, styles.heroPillConnected]}>
                    <Sparkles color="#6EE7B7" size={11} strokeWidth={2.4} />
                    <Text style={styles.heroPillConnectedText}>Claude activo</Text>
                  </View>
                ) : null}
              </View>
            </View>
          </View>
        </HeroCard>

        {!email ? (
          <View style={styles.banner}>
            <View style={styles.bannerIcon}>
              <TriangleAlert color={Colors.warning} size={16} />
            </View>
            <View style={styles.bannerCopy}>
              <Text style={styles.bannerTitle}>Vincula tu email</Text>
              <Text style={styles.bannerText}>Así no pierdes los datos si cambias de móvil. El código no se puede enviar ahora; todo sigue guardado en este móvil.</Text>
            </View>
          </View>
        ) : null}

        <Text style={styles.group}>Cuenta</Text>
        <View style={styles.groupCard}>
          {prefs ? (
            <View style={styles.goal}>
              <Text style={styles.goalLabel}>Nombre</Text>
              <TextInput
                value={prefs.displayName}
                onChangeText={(next) => updatePrefs({ displayName: next })}
                placeholder="Tu nombre"
                placeholderTextColor={Colors.text4}
                accessibilityLabel="Nombre"
                maxLength={40}
                returnKeyType="done"
                style={styles.nameInput}
              />
            </View>
          ) : null}
          <ListRow title="Email" value={email ?? 'Vincular'} valueColor={email ? Colors.text3 : Colors.accent} chevron onPress={() => setSheet('emailLink')} last />
        </View>

        {prefs ? (
          <>
            <Text style={styles.group}>Objetivos</Text>
            <View style={styles.groupCard}>
              <View style={styles.goal}>
                <Text style={styles.goalLabel}>Agua</Text>
                <Stepper
                  value={formatWater(prefs.waterMl)}
                  decrementLabel="Menos agua"
                  incrementLabel="Más agua"
                  onDecrement={() => updatePrefs({ waterMl: Math.max(250, prefs.waterMl - 250) })}
                  onIncrement={() => updatePrefs({ waterMl: prefs.waterMl + 250 })}
                />
              </View>
              <View style={styles.goal}>
                <Text style={styles.goalLabel}>Calorías</Text>
                <Stepper
                  value={formatNumber(prefs.calories)}
                  decrementLabel="Menos calorías"
                  incrementLabel="Más calorías"
                  onDecrement={() => updatePrefs({ calories: Math.max(50, prefs.calories - 50) })}
                  onIncrement={() => updatePrefs({ calories: prefs.calories + 50 })}
                />
              </View>
              <View style={styles.goal}>
                <Text style={styles.goalLabel}>Proteína</Text>
                <Stepper
                  value={prefs.proteinG > 0 ? `${formatNumber(prefs.proteinG)} g` : 'Sin meta'}
                  decrementLabel="Menos proteína"
                  incrementLabel="Más proteína"
                  onDecrement={() => updatePrefs({ proteinG: stepProteinGoal(prefs.proteinG, -1) })}
                  onIncrement={() => updatePrefs({ proteinG: stepProteinGoal(prefs.proteinG, 1) })}
                />
              </View>
              <View style={[styles.goal, styles.last]}>
                <Text style={styles.goalLabel}>Sueño</Text>
                <Stepper
                  value={formatHours(prefs.sleepHours)}
                  decrementLabel="Menos sueño"
                  incrementLabel="Más sueño"
                  onDecrement={() => updatePrefs({ sleepHours: Math.max(0.5, Math.round((prefs.sleepHours - 0.5) * 2) / 2) })}
                  onIncrement={() => updatePrefs({ sleepHours: Math.round((prefs.sleepHours + 0.5) * 2) / 2 })}
                />
              </View>
            </View>
          </>
        ) : null}

        <Text style={styles.group}>Recordatorios</Text>
        <View style={styles.groupCard}>
          {reminders
            ? (['water', 'habits', 'tasks', 'weekly'] as const).map((key) => {
                const label = key === 'water' ? 'Agua' : key === 'habits' ? 'Hábitos' : key === 'tasks' ? 'Tareas' : 'Resumen del domingo';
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
                      onChange={(time) => void commitReminders({ ...reminders, [key]: { ...reminders[key], time } })}
                    />
                    <Switch
                      label={label}
                      value={reminders[key].enabled}
                      onValueChange={(enabled) => void commitReminders({ ...reminders, [key]: { ...reminders[key], enabled } })}
                    />
                  </View>
                );
              })
            : null}
          <Text style={styles.note}>Solo te avisamos si aún no has cumplido ese objetivo. El resumen llega los domingos.</Text>
        </View>

        <Text style={styles.group}>Claude</Text>
        <View style={[styles.groupCard, styles.claudeCard]}>
          <View style={styles.claude}>
            <View style={[styles.dot, { backgroundColor: connectorActive ? Colors.success : Colors.text4 }]} />
            <Text style={styles.goalLabel}>{connectorSummary}</Text>
          </View>
          {connectorLink ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Copiar enlace"
              onPress={() => void Clipboard.setStringAsync(connectorLink).then(() => toast.show({ message: 'Enlace copiado.', kind: 'info' }))}
              style={styles.linkBox}
            >
              <Text style={styles.link}>Toca para copiar el enlace. Solo se muestra ahora.</Text>
            </Pressable>
          ) : null}
          <Button
            title="Crear enlace nuevo"
            variant="secondary"
            size="md"
            loading={connectorCreating}
            disabled={connectorBusy && !connectorCreating}
            onPress={() => {
              if (connectorActive) setSheet('confirmNewLink');
              else void onCreateLink();
            }}
          />
          {connectorActive ? (
            <Button
              title="Desconectar"
              variant="danger"
              size="md"
              loading={connectorRevoking}
              disabled={connectorBusy && !connectorRevoking}
              onPress={() => setSheet('confirmDisconnect')}
            />
          ) : null}
        </View>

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
              onPress={() => void onSyncNow()}
            />
          ) : null}
          <ListRow
            title="Exportar copia de seguridad"
            value={exporting ? 'Preparando…' : 'JSON'}
            icon={Download}
            iconColor={Colors.accent}
            iconSoft={Colors.accentSoft}
            chevron
            onPress={() => void onExportBackup()}
          />
          <ListRow
            title="Copiar datos en JSON"
            icon={Copy}
            iconColor={Colors.text2}
            iconSoft={Colors.fill}
            chevron
            last
            onPress={() => void onCopyBackup()}
          />
        </View>

        <View style={styles.brand}>
          <BeaconMark size={18} color={Colors.text4} dimOpacity={0.4} />
          <Text style={styles.version}>Beacon {app.expo.version}</Text>
        </View>
      </ScrollView>

      <EmailCodeFlow
        visible={sheet === 'emailLink'}
        title="Vincular email"
        body="Te enviaremos un código de 6 cifras. Tu cuenta sigue siendo la misma."
        onClose={() => setSheet('none')}
        onRequest={requestEmailLink}
        onConfirm={async (address, code) => {
          await confirmEmailLink(address, code);
          await refreshUser();
          toast.show({ message: 'Email vinculado.', kind: 'success' });
        }}
      />
      <ConfirmSheet
        visible={sheet === 'confirmNewLink'}
        title="¿Crear un enlace nuevo?"
        body="El enlace anterior dejará de funcionar en Claude."
        confirmLabel="Crear enlace"
        onClose={() => setSheet('none')}
        onConfirm={() => {
          warning();
          setSheet('none');
          void onCreateLink();
        }}
      />
      <ConfirmSheet
        visible={sheet === 'confirmDisconnect'}
        title="¿Desconectar Claude?"
        body="Claude dejará de ver tus datos. Puedes volver a conectarlo cuando quieras."
        confirmLabel="Desconectar"
        onClose={() => setSheet('none')}
        onConfirm={() => {
          warning();
          setSheet('none');
          void onRevokeConnector();
        }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.bg },
  header: { minHeight: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: Spacing.lg },
  title: { ...Type.title, fontSize: 28, lineHeight: 34, color: Colors.ink },
  done: {
    minHeight: 38,
    paddingHorizontal: 14,
    borderRadius: Radius.pill,
    backgroundColor: Colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  doneText: { ...Type.bodyStrong, fontSize: 14, color: Colors.accent },
  pressed: { opacity: 0.74, transform: [{ scale: 0.96 }] },
  content: { paddingHorizontal: Spacing.lg, gap: 10 },
  profileHero: { padding: 18, marginTop: 4 },
  profileRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: Colors.heroSurface,
    borderWidth: 1,
    borderColor: Colors.heroBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { ...Type.headline, color: Colors.heroText },
  profileCopy: { flex: 1, minWidth: 0, gap: 4 },
  profileKicker: { ...Type.label, fontSize: 10, color: Colors.heroSubtle, letterSpacing: 1 },
  profileName: { ...Type.headline, fontSize: 21, lineHeight: 26, color: Colors.heroText },
  profilePills: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 2 },
  heroPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: Radius.pill,
    backgroundColor: Colors.heroSurface,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.10)',
  },
  heroPillConnected: {
    backgroundColor: 'rgba(16, 185, 129, 0.16)',
    borderColor: 'rgba(110, 231, 183, 0.28)',
  },
  pillDot: { width: 6, height: 6, borderRadius: 3 },
  heroPillText: { ...Type.caption, fontSize: 11.5, color: Colors.heroMuted, fontFamily: 'Outfit_600SemiBold' },
  heroPillConnectedText: { ...Type.caption, fontSize: 11.5, color: '#A7F3D0', fontFamily: 'Outfit_600SemiBold' },
  banner: {
    backgroundColor: Colors.warningSoft,
    borderRadius: Radius.lg,
    padding: 16,
    gap: 12,
    borderWidth: 1,
    borderColor: 'rgba(210, 155, 20, 0.18)',
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  bannerIcon: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: 'rgba(210, 155, 20, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerCopy: { flex: 1, gap: 4 },
  bannerTitle: { ...Type.bodyStrong, color: Colors.ink },
  bannerText: { ...Type.caption, fontSize: 13.5, lineHeight: 19, color: Colors.text2 },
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
  goal: { minHeight: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: Colors.line },
  last: { borderBottomWidth: 0 },
  goalLabel: { ...Type.body, color: Colors.ink, flex: 1 },
  reminderCopy: { flex: 1, gap: 2, paddingVertical: 8 },
  reminderTitle: { ...Type.body, color: Colors.ink },
  reminderSkipped: { ...Type.caption, fontSize: 11.5, color: Colors.success, fontFamily: 'Outfit_600SemiBold' },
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
  syncIconOk: { backgroundColor: Colors.foodSoft },
  syncIconLocal: { backgroundColor: Colors.warningSoft },
  syncIconPending: { backgroundColor: Colors.accentSoft },
  syncCopy: { flex: 1, gap: 3 },
  syncTitle: { ...Type.bodyStrong, fontSize: 15, color: Colors.ink },
  syncDetail: { ...Type.caption, fontSize: 12.5, lineHeight: 18, color: Colors.text3 },
  nameInput: { ...Type.body, color: Colors.text2, textAlign: 'right', minHeight: 44, minWidth: 140, flex: 1 },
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
  link: { ...Type.caption, fontFamily: 'Outfit_600SemiBold', color: Colors.accent },
  brand: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 20 },
  version: { ...Type.caption, color: Colors.text4, textAlign: 'center' },
});
