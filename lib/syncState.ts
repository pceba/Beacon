export type ConnectionMode = 'unknown' | 'cloud' | 'local';

export type SyncSnapshot = {
  mode: ConnectionMode;
  lastCloudSuccessAt: number | null;
};

let snapshot: SyncSnapshot = {
  mode: 'unknown',
  lastCloudSuccessAt: null,
};

const listeners = new Set<() => void>();

const emit = () => {
  listeners.forEach((listener) => listener());
};

export const getSyncSnapshot = (): SyncSnapshot => snapshot;

export const subscribeSyncState = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const markCloudSuccess = (now = Date.now()) => {
  if (snapshot.mode === 'cloud' && snapshot.lastCloudSuccessAt != null && now - snapshot.lastCloudSuccessAt < 5_000) {
    return;
  }
  snapshot = { mode: 'cloud', lastCloudSuccessAt: now };
  emit();
};

export const markLocalFallback = () => {
  if (snapshot.mode === 'local') return;
  snapshot = { ...snapshot, mode: 'local' };
  emit();
};

export const resetSyncStateForTests = () => {
  snapshot = { mode: 'unknown', lastCloudSuccessAt: null };
  emit();
};

export type StorageStatusDescription = {
  tone: 'synced' | 'local' | 'pending';
  heroPill: string;
  title: string;
  detail: string;
};

export const describeStorageStatus = ({
  mode,
  hasEmail,
  pendingLocalCount,
}: {
  mode: ConnectionMode;
  hasEmail: boolean;
  pendingLocalCount: number;
}): StorageStatusDescription => {
  if (pendingLocalCount > 0) {
    const label = pendingLocalCount === 1 ? '1 cambio pendiente' : `${pendingLocalCount} cambios pendientes`;
    return {
      tone: 'pending',
      heroPill: label,
      title: `${label} en este móvil`,
      detail: 'Se subirán automáticamente al volver la conexión o si pulsas sincronizar.',
    };
  }
  if (mode === 'local') {
    return {
      tone: 'local',
      heroPill: 'Sin conexión · local',
      title: 'Trabajando en modo local',
      detail: 'Tus registros se guardan en este dispositivo y se sincronizarán cuando vuelva la red.',
    };
  }
  if (hasEmail) {
    return {
      tone: 'synced',
      heroPill: 'Sincronizado',
      title: 'Sincronizado en la nube',
      detail: 'Tus datos están respaldados y vinculados a tu email.',
    };
  }
  return {
    tone: 'synced',
    heroPill: mode === 'cloud' ? 'En la nube · sin email' : 'Guardado en este móvil',
    title: mode === 'cloud' ? 'Sesión sincronizada sin email' : 'Almacenamiento activo',
    detail: 'Vincula tu email o exporta una copia JSON para no perder tus datos si cambias de móvil.',
  };
};
