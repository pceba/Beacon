import { useCallback, useRef, useState } from 'react';

// Pull-to-refresh estable: evita cierres inline en RefreshControl y dobles disparos.
export const useRefresh = (reload?: () => Promise<unknown>) => {
  const [refreshing, setRefreshing] = useState(false);
  const busy = useRef(false);
  const reloadRef = useRef(reload);
  reloadRef.current = reload;

  const onRefresh = useCallback(() => {
    const fn = reloadRef.current;
    if (!fn || busy.current) return;
    busy.current = true;
    setRefreshing(true);
    void Promise.resolve(fn()).finally(() => {
      busy.current = false;
      setRefreshing(false);
    });
  }, []);

  return { refreshing, onRefresh };
};
