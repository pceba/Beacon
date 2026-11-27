import {
  describeStorageStatus,
  getSyncSnapshot,
  markCloudSuccess,
  markLocalFallback,
  resetSyncStateForTests,
  subscribeSyncState,
} from '../lib/syncState';

describe('syncState', () => {
  beforeEach(() => {
    resetSyncStateForTests();
  });

  it('tracks transitions between unknown, cloud, and local modes and notifies subscribers', () => {
    const events: string[] = [];
    const unsubscribe = subscribeSyncState(() => {
      events.push(getSyncSnapshot().mode);
    });

    expect(getSyncSnapshot().mode).toBe('unknown');
    markCloudSuccess(1000);
    expect(getSyncSnapshot()).toEqual({ mode: 'cloud', lastCloudSuccessAt: 1000 });
    // Throttles redundant cloud updates within 5 seconds
    markCloudSuccess(2000);
    expect(events).toEqual(['cloud']);

    markLocalFallback();
    expect(getSyncSnapshot().mode).toBe('local');
    expect(events).toEqual(['cloud', 'local']);

    unsubscribe();
  });

  it('describes storage status accurately for pending, local, cloud-linked, and anonymous states', () => {
    const pending = describeStorageStatus({ mode: 'cloud', hasEmail: true, pendingLocalCount: 3 });
    expect(pending.tone).toBe('pending');
    expect(pending.heroPill).toBe('3 cambios pendientes');

    const local = describeStorageStatus({ mode: 'local', hasEmail: false, pendingLocalCount: 0 });
    expect(local.tone).toBe('local');
    expect(local.heroPill).toBe('Sin conexión · local');

    const linked = describeStorageStatus({ mode: 'cloud', hasEmail: true, pendingLocalCount: 0 });
    expect(linked.tone).toBe('synced');
    expect(linked.heroPill).toBe('Sincronizado');

    const anonymousCloud = describeStorageStatus({ mode: 'cloud', hasEmail: false, pendingLocalCount: 0 });
    expect(anonymousCloud.tone).toBe('synced');
    expect(anonymousCloud.heroPill).toBe('En la nube · sin email');
  });
});
