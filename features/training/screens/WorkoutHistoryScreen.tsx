import React, { useCallback, useEffect, useMemo } from 'react';
import { ActivityIndicator, FlatList, ListRenderItem, StyleSheet, Text, View } from 'react-native';
import { NavigationProp, useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useInfiniteQuery } from '@tanstack/react-query';
import { Dumbbell } from 'lucide-react-native';
import { EmptyState } from '../../../components/ui/EmptyState';
import { HeroCard } from '../../../components/ui/HeroCard';
import { SkeletonBlock } from '../../../components/ui/Skeleton';
import { Colors } from '../../../constants/colors';
import { cardShadow, Radius, Spacing } from '../../../constants/spacing';
import { Type, tabular } from '../../../constants/typography';
import { toast } from '../../../lib/toast';
import { HistoryItem } from '../../../services/workoutService';
import { LogStackParamList } from '../../../types/navigation';
import { formatNumber } from '../../../utils/format';
import { HISTORY_ROW_HEIGHT, HistoryRow } from '../components/HistoryRow';
import { ScreenBar } from '../components/ScreenBar';
import { weekdayDayMonth } from '../labels';
import { trainingQueries } from '../trainingQueries';

const NO_ITEMS: HistoryItem[] = [];
const keyOf = (item: HistoryItem) => item.id;
const layout = (_data: ArrayLike<HistoryItem> | null | undefined, index: number) => ({ length: HISTORY_ROW_HEIGHT, offset: HISTORY_ROW_HEIGHT * index, index });

const HistorySkeleton = () => (
  <View style={styles.skeletonList}>
    {[0, 1, 2, 3, 4].map((index) => (
      <View key={index} style={[styles.skeletonRow, index === 4 ? styles.skeletonLast : null]}>
        <View style={styles.skeletonCopy}>
          <SkeletonBlock width="56%" height={16} />
          <SkeletonBlock width="38%" height={12} />
        </View>
        <SkeletonBlock width={64} height={18} />
      </View>
    ))}
  </View>
);

// Historial de entrenos (DESIGN.md §7.5): 30 por página, el volumen se calcula por página.
export const WorkoutHistoryScreen = () => {
  const navigation = useNavigation<NavigationProp<LogStackParamList>>();
  const insets = useSafeAreaInsets();
  const query = useInfiniteQuery(trainingQueries.history());
  const items = useMemo(() => query.data?.pages.flatMap((page) => page.items) ?? NO_ITEMS, [query.data]);

  useEffect(() => {
    if (query.isError) toast.show({ message: 'No se ha podido cargar el historial.', kind: 'error' });
  }, [query.isError]);

  const onOpen = useCallback((workoutId: string) => navigation.navigate('WorkoutDetailScreen', { workoutId, mode: 'edit' }), [navigation]);
  const renderItem: ListRenderItem<HistoryItem> = useCallback(({ item }) => <HistoryRow item={item} onOpen={onOpen} />, [onOpen]);
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = query;
  const onEndReached = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) void fetchNextPage();
  }, [fetchNextPage, hasNextPage, isFetchingNextPage]);

  const empty = query.isSuccess ? (
    <EmptyState
      icon={Dumbbell}
      color={Colors.workout}
      soft={Colors.workoutSoft}
      title="Aún no hay entrenos"
      body="Cuando termines uno, aparecerá aquí."
    />
  ) : query.isPending ? (
    <HistorySkeleton />
  ) : null;

  const latest = items[0] ?? null;

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <ScreenBar title="Historial" leftLabel="Atrás" onLeft={navigation.goBack} />
      {latest ? (
        <HeroCard accent="#4C73FF" accentOpacity={0.24} style={styles.hero}>
          <Text style={styles.heroKicker}>REGISTRO DE FUERZA</Text>
          <View style={styles.heroRow}>
            <Text style={styles.heroValue}>
              {formatNumber(items.length)}
              {hasNextPage ? '+' : ''}
            </Text>
            <Text style={styles.heroLabel}>{items.length === 1 ? 'sesión completada' : 'sesiones completadas'}</Text>
          </View>
          <Text numberOfLines={1} style={styles.heroMeta}>
            Última: {latest.name} · {weekdayDayMonth(latest.started_at)}
          </Text>
        </HeroCard>
      ) : null}
      <View style={[styles.card, { marginBottom: insets.bottom + Spacing.md }]}>
        <FlatList
          data={items}
          keyExtractor={keyOf}
          renderItem={renderItem}
          getItemLayout={layout}
          onEndReached={onEndReached}
          onEndReachedThreshold={0.5}
          ListEmptyComponent={empty}
          ListFooterComponent={isFetchingNextPage ? <ActivityIndicator color={Colors.text3} style={styles.more} /> : null}
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.bg },
  hero: { marginHorizontal: Spacing.lg, marginBottom: Spacing.md, padding: 16, gap: 4 },
  heroKicker: { ...Type.label, fontSize: 10, color: Colors.heroSubtle, letterSpacing: 1 },
  heroRow: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  heroValue: { ...Type.headline, ...tabular, fontSize: 28, lineHeight: 32, color: Colors.heroText },
  heroLabel: { ...Type.caption, fontSize: 13.5, color: Colors.heroMuted },
  heroMeta: { ...Type.caption, fontSize: 12.5, color: Colors.heroSubtle, marginTop: 2 },
  card: {
    flex: 1,
    marginHorizontal: Spacing.lg,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.hairline,
    overflow: 'hidden',
    backgroundColor: Colors.surface,
    ...cardShadow,
  },
  skeletonList: { paddingHorizontal: 18, paddingVertical: 6 },
  skeletonRow: {
    height: HISTORY_ROW_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.line,
  },
  skeletonLast: { borderBottomWidth: 0 },
  skeletonCopy: { flex: 1, gap: 8 },
  more: { marginVertical: Spacing.lg },
});
