import React, { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import * as Clipboard from 'expo-clipboard';
import { Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { ChevronRight, Sparkles, TriangleAlert } from 'lucide-react-native';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EmailCodeFlow } from '../../components/auth/EmailCodeFlow';
import { ConfirmSheet } from '../../components/ui/ConfirmSheet';
import { BeaconMark } from '../../components/ui/BeaconMark';
import { HeroCard } from '../../components/ui/HeroCard';
import { ListRow } from '../../components/ui/ListRow';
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
import {
  BackupSnapshot,
  copyBackupToClipboard,
  exportBackup,
  parseBackupSnapshot,
  pickWebJsonFile,
  restoreBackupSnapshot,
} from '../../services/exportService';
import { seedDemoData } from '../../services/demoSeedService';
import { flushLocalData } from '../../services/localSync';
import { getPreferences, Preferences, savePreferences } from '../../services/preferencesService';
import { applyReminders, getReminders, ReminderSettings } from '../../services/reminders';
import { formatNumber } from '../../utils/format';
import app from '../../app.json';
import { ClaudeSection, DataBackupSection, GoalsSection, RemindersSection } from './components/SettingsSections';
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
  const [restoring, setRestoring] = useState(false);
  const [pendingRestore, setPendingRestore] = useState<{ snapshot: BackupSnapshot; tableCount: number } | null>(null);
  const [seeding, setSeeding] = useState(false);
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

  const refreshUser = useCallback(async () => {
    const { data } = await rawSupabase.auth.getUser();
    setEmail(data.user?.email ?? null);
  }, []);

  const refreshConnector = useCallback(async () => {
    try {
      const status = await getConnectorStatus();
      sendConnector({ type: 'LOADED', status });
    } catch (error) {
      console.error(error);
      sendConnector({ type: 'LOAD_FAILED' });
    }
  }, [sendConnector]);

  useEffect(() => {
    getPreferences().then(setPrefs).catch((error) => console.error(error));
    refreshUser().catch((error) => console.error(error));
    void refreshConnector();
    void refreshLocalPending();
    getReminders().then(setReminders).catch((error) => console.error(error));
  }, [refreshConnector, refreshLocalPending, refreshUser]);

  const updatePrefs = useCallback((patch: Partial<Preferences>) => {
    setPrefs((current) => {
      if (!current) return current;
      const next = { ...current, ...patch };
      void savePreferences(next);
      return next;
    });
  }, []);

  const commitReminders = useCallback((next: ReminderSettings) => {
    void (async () => {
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
    })();
  }, []);

  const onCreateLink = useCallback(async () => {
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
  }, [connectorRef, refreshConnector, sendConnector]);

  const onRevokeConnector = useCallback(async () => {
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
  }, [connectorRef, refreshConnector, sendConnector]);

  const onRequestNewLink = useCallback(() => {
    if (connectorRef.current.phase === 'connected') setSheet('confirmNewLink');
    else void onCreateLink();
  }, [connectorRef, onCreateLink]);

  const onRequestDisconnect = useCallback(() => setSheet('confirmDisconnect'), []);

  const onExportBackup = useCallback(() => {
    if (exporting) return;
    setExporting(true);
    void (async () => {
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
    })();
  }, [exporting]);

  const onCopyBackup = useCallback(() => {
    if (exporting) return;
    setExporting(true);
    void (async () => {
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
    })();
  }, [exporting]);

  const onRequestRestore = useCallback(() => {
    if (restoring) return;
    void (async () => {
      try {
        const raw = Platform.OS === 'web' ? await pickWebJsonFile() : await Clipboard.getStringAsync();
        if (raw == null) return;
        const parsed = parseBackupSnapshot(raw);
        if (!parsed.ok) {
          toast.show({ message: parsed.error, kind: 'error' });
          return;
        }
        setPendingRestore({ snapshot: parsed.snapshot, tableCount: parsed.tableCount });
        setSheet('confirmRestore');
      } catch (error) {
        console.error(error);
        toast.show({ message: 'No se ha podido leer la copia JSON.', kind: 'error' });
      }
    })();
  }, [restoring]);

  const onConfirmRestore = useCallback(() => {
    if (!pendingRestore || restoring) return;
    const { snapshot } = pendingRestore;
    setRestoring(true);
    setPendingRestore(null);
    void (async () => {
      try {
        const result = await restoreBackupSnapshot(snapshot);
        const [nextPrefs, nextReminders] = await Promise.all([getPreferences(), getReminders()]);
        setPrefs(nextPrefs);
        setReminders(nextReminders);
        await refreshLocalPending();
        const countText = result.restoredRecords === 1 ? '1 registro' : `${formatNumber(result.restoredRecords)} registros`;
        if (result.failedTables.length > 0) {
          toast.show({ message: `Restaurados ${countText} (falló: ${result.failedTables.join(', ')}).`, kind: 'error' });
        } else {
          toast.show({
            message: result.mode === 'local' ? `Copia restaurada en local · ${countText}` : `Copia restaurada · ${countText}`,
            kind: 'success',
          });
        }
      } catch (error) {
        console.error(error);
        toast.show({ message: 'No se ha podido restaurar la copia.', kind: 'error' });
      } finally {
        setRestoring(false);
      }
    })();
  }, [pendingRestore, refreshLocalPending, restoring]);

  const onRequestSeedDemo = useCallback(() => {
    if (seeding) return;
    setSheet('confirmSeedDemo');
  }, [seeding]);

  const onSeedDemo = useCallback(() => {
    if (seeding) return;
    setSeeding(true);
    void (async () => {
      try {
        await seedDemoData();
        toast.show({ message: 'Datos de prueba cargados.', kind: 'success' });
      } catch (error) {
        console.error(error);
        toast.show({ message: 'No se han podido cargar los datos de prueba.', kind: 'error' });
      } finally {
        setSeeding(false);
      }
    })();
  }, [seeding]);

  const onSyncNow = useCallback(() => {
    if (syncing) return;
    setSyncing(true);
    void (async () => {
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
    })();
  }, [refreshLocalPending, syncing]);

  const storageStatus = useMemo(
    () => describeStorageStatus({ mode: syncState.mode, hasEmail: Boolean(email), pendingLocalCount }),
    [email, pendingLocalCount, syncState.mode],
  );
  const contentStyle = useMemo(() => [styles.content, { paddingBottom: insets.bottom + 36 }], [insets.bottom]);

  const connectorActive = connector.phase === 'connected';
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
      <ScrollView contentContainerStyle={contentStyle}>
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
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Vincular email"
            onPress={() => setSheet('emailLink')}
            style={({ pressed }) => [styles.banner, pressed ? styles.pressed : null]}
          >
            <View style={styles.bannerIcon}>
              <TriangleAlert color={Colors.warning} size={16} />
            </View>
            <View style={styles.bannerCopy}>
              <Text style={styles.bannerTitle}>Vincula tu email</Text>
              <Text style={styles.bannerText}>Guarda tu cuenta con un código por email para no perder tus datos al cambiar de dispositivo.</Text>
            </View>
            <ChevronRight color={Colors.warning} size={18} strokeWidth={2.2} style={styles.bannerChevron} />
          </Pressable>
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

        {prefs ? <GoalsSection prefs={prefs} onUpdate={updatePrefs} /> : null}
        <RemindersSection reminders={reminders} onCommit={commitReminders} />
        <ClaudeSection connector={connector} onRequestNewLink={onRequestNewLink} onRequestDisconnect={onRequestDisconnect} />
        <DataBackupSection
          storageStatus={storageStatus}
          pendingLocalCount={pendingLocalCount}
          syncing={syncing}
          exporting={exporting}
          restoring={restoring}
          seeding={seeding}
          onSyncNow={onSyncNow}
          onExportBackup={onExportBackup}
          onCopyBackup={onCopyBackup}
          onRestoreBackup={onRequestRestore}
          onSeedDemo={onRequestSeedDemo}
        />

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
      <ConfirmSheet
        visible={sheet === 'confirmRestore' && pendingRestore != null}
        title="¿Restaurar copia de seguridad?"
        body={
          pendingRestore
            ? `Se importarán ${formatNumber(pendingRestore.snapshot.summary.totalRecords)} registros en ${pendingRestore.tableCount} tablas (copia v${pendingRestore.snapshot.appVersion}). Los registros con el mismo ID se actualizarán.`
            : ''
        }
        confirmLabel="Restaurar"
        onClose={() => {
          setPendingRestore(null);
          setSheet('none');
        }}
        onConfirm={() => {
          warning();
          setSheet('none');
          onConfirmRestore();
        }}
      />
      <ConfirmSheet
        visible={sheet === 'confirmSeedDemo'}
        title="¿Cargar datos de prueba?"
        body="Se añadirán registros de ejemplo (hábitos, agua, sueño, comidas, entreno y proyectos) a tu cuenta actual. No borra lo que ya tienes."
        confirmLabel="Cargar demo"
        onClose={() => setSheet('none')}
        onConfirm={() => {
          warning();
          setSheet('none');
          onSeedDemo();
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
  heroPillText: { ...Type.caption, fontSize: 11.5, color: Colors.heroMuted, fontFamily: 'Inter_600SemiBold' },
  heroPillConnectedText: { ...Type.caption, fontSize: 11.5, color: '#A7F3D0', fontFamily: 'Inter_600SemiBold' },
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
  bannerChevron: { alignSelf: 'center' },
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
  goal: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.line,
  },
  goalLabel: { ...Type.body, color: Colors.ink, flex: 1 },
  nameInput: { ...Type.body, color: Colors.text2, textAlign: 'right', minHeight: 44, minWidth: 140, flex: 1 },
  brand: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 20 },
  version: { ...Type.caption, color: Colors.text4, textAlign: 'center' },
});
