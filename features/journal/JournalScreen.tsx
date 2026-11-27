import React, { useCallback, useMemo, useState } from 'react';
import { FlatList, ListRenderItem, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BookOpenText, PenLine, Search, X } from 'lucide-react-native';
import { EmptyState } from '../../components/ui/EmptyState';
import { HeroCard } from '../../components/ui/HeroCard';
import { InlineError } from '../../components/ui/InlineError';
import { Segmented } from '../../components/ui/Segmented';
import { Colors } from '../../constants/colors';
import { Radius, Spacing, tabClearance } from '../../constants/spacing';
import { Type, tabular } from '../../constants/typography';
import { selection } from '../../lib/haptics';
import { optimistic } from '../../lib/optimistic';
import { invalidateTables } from '../../lib/query';
import { toast } from '../../lib/toast';
import { getCurrentUserId } from '../../services/authService';
import { createJournalEntry, deleteJournalEntry } from '../../services/journalService';
import { createNote, deleteNote } from '../../services/noteService';
import { JournalEntry, Note, TimelineEntry } from '../../types/database';
import { RootStackParamList } from '../../types/navigation';
import { formatNumber } from '../../utils/format';
import { JournalRowActions, JournalRowView, RowGap } from './components/JournalRows';
import { JournalRow, Segment, useJournalData } from './hooks/useJournalData';
import { extractTopTags, filterJournalRows } from './journalFilter';

const SEGMENTS: Array<{ value: Segment; label: string }> = [
  { value: 'reflections', label: 'Reflexiones' },
  { value: 'notes', label: 'Notas' },
  { value: 'feed', label: 'Todo' },
];

const keyExtractor = (row: JournalRow) => row.id;

export const JournalScreen = () => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [segment, setSegment] = useState<Segment>('reflections');
  const [search, setSearch] = useState('');
  const [activeTag, setActiveTag] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const { rows, entries, hasEntries, hasNotes, loaded, failed, refetchAll } = useJournalData(segment);

  const topTags = useMemo(() => extractTopTags(entries, 12), [entries]);
  const effectiveTag = segment === 'notes' ? null : activeTag;
  const filteredRows = useMemo(() => filterJournalRows(rows, search, effectiveTag), [effectiveTag, rows, search]);
  const isFiltering = Boolean(search.trim() || effectiveTag);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refetchAll();
    setRefreshing(false);
  }, [refetchAll]);

  const onTagPress = useCallback((tag: string) => {
    selection();
    setActiveTag((current) => (current && current.toLowerCase() === tag.toLowerCase() ? null : tag));
  }, []);

  const clearFilters = useCallback(() => {
    selection();
    setSearch('');
    setActiveTag(null);
  }, []);

  const onEditReflection = useCallback(
    (entry: JournalEntry) => navigation.navigate('AddReflectionModal', { entryId: entry.id }),
    [navigation],
  );

  const onEditNote = useCallback(
    (note: Note) => navigation.navigate('AddNoteModal', { noteId: note.id }),
    [navigation],
  );

  const onOpenFeed = useCallback(
    (item: TimelineEntry) => {
      if (item.type === 'journal') navigation.navigate('AddReflectionModal', { entryId: item.id });
      else if (item.type === 'note') navigation.navigate('AddNoteModal', { noteId: item.id });
    },
    [navigation],
  );

  const onDeleteReflection = useCallback(async (entry: JournalEntry) => {
    const removed = await optimistic<JournalEntry[], true>({
      key: ['journal_entries'],
      apply: (current) => current?.filter((item) => item.id !== entry.id),
      run: async () => {
        await deleteJournalEntry(await getCurrentUserId(), entry.id);
        return true;
      },
      tables: ['journal_entries'],
      error: 'No se ha podido eliminar.',
    });
    if (!removed) return;
    toast.show({
      message: 'Reflexión eliminada',
      action: {
        label: 'Deshacer',
        onPress: () => {
          void getCurrentUserId()
            .then((userId) =>
              createJournalEntry(userId, {
                title: entry.title,
                content: entry.content,
                mood_score: entry.mood_score,
                tags: entry.tags,
              }),
            )
            .catch((error) => {
              console.error(error);
              toast.show({ message: 'No se ha podido recuperar.', kind: 'error' });
            })
            .finally(() => void invalidateTables('journal_entries'));
        },
      },
    });
  }, []);

  const onDeleteNote = useCallback(async (note: Note) => {
    const removed = await optimistic<Note[], true>({
      key: ['notes'],
      apply: (current) => current?.filter((item) => item.id !== note.id),
      run: async () => {
        await deleteNote(await getCurrentUserId(), note.id);
        return true;
      },
      tables: ['notes'],
      error: 'No se ha podido eliminar.',
    });
    if (!removed) return;
    toast.show({
      message: 'Nota eliminada',
      action: {
        label: 'Deshacer',
        onPress: () => {
          void getCurrentUserId()
            .then((userId) => createNote(userId, { title: note.title, content: note.content }))
            .catch((error) => {
              console.error(error);
              toast.show({ message: 'No se ha podido recuperar.', kind: 'error' });
            })
            .finally(() => void invalidateTables('notes'));
        },
      },
    });
  }, []);

  const rowActions = useMemo<JournalRowActions>(
    () => ({
      activeTag: effectiveTag,
      onEditReflection,
      onEditNote,
      onOpenFeed,
      onTagPress,
      onDeleteReflection,
      onDeleteNote,
    }),
    [effectiveTag, onDeleteNote, onDeleteReflection, onEditNote, onEditReflection, onOpenFeed, onTagPress],
  );

  const renderItem: ListRenderItem<JournalRow> = useCallback(
    ({ item }) => <JournalRowView row={item} actions={rowActions} />,
    [rowActions],
  );

  const openComposer = useCallback(() => {
    if (segment === 'notes') navigation.navigate('AddNoteModal');
    else navigation.navigate('AddReflectionModal');
  }, [navigation, segment]);
  const openReflection = useCallback(() => navigation.navigate('AddReflectionModal'), [navigation]);

  const headerAction = useMemo(
    () =>
      segment === 'feed' || (segment === 'notes' ? !hasNotes : !hasEntries)
        ? undefined
        : { label: segment === 'notes' ? 'Nota' : 'Escribir', onPress: openComposer },
    [hasEntries, hasNotes, openComposer, segment],
  );

  const countLabel = !loaded
    ? 'Diario personal'
    : isFiltering
      ? `${formatNumber(filteredRows.length)} de ${formatNumber(rows.length)}`
      : rows.length === 0
        ? 'Tu espacio de calma'
        : rows.length === 1
          ? '1 registro'
          : `${formatNumber(rows.length)} registros`;

  const empty = useMemo(() => {
    if (!loaded) return null;
    if (isFiltering) {
      return (
        <EmptyState
          icon={Search}
          color={Colors.mood}
          soft={Colors.moodSoft}
          title="Sin resultados"
          body={effectiveTag ? `No hay registros con #${effectiveTag} que coincidan.` : 'Prueba con otra palabra clave.'}
          action={{ label: 'Limpiar filtro', onPress: clearFilters }}
        />
      );
    }
    if (segment === 'reflections') {
      return <EmptyState icon={BookOpenText} color={Colors.mood} soft={Colors.moodSoft} title="Sin reflexiones" body="Escribe lo que ha pasado hoy." action={{ label: 'Escribir', onPress: openComposer }} />;
    }
    if (segment === 'notes') {
      return <EmptyState icon={BookOpenText} color={Colors.mood} soft={Colors.moodSoft} title="Sin notas" body="Una frase basta." action={{ label: 'Nueva nota', onPress: openComposer }} />;
    }
    return (
      <EmptyState icon={BookOpenText} color={Colors.mood} soft={Colors.moodSoft} title="Nada escrito" body="Las reflexiones y las notas aparecen aquí." action={{ label: 'Escribir', onPress: openReflection }} />
    );
  }, [clearFilters, effectiveTag, isFiltering, loaded, openComposer, openReflection, segment]);

  const error = useMemo(
    () =>
      failed ? (
        <View style={styles.error}>
          <InlineError title="No se ha podido cargar el diario" body="Tira hacia abajo o inténtalo otra vez." onRetry={() => void onRefresh()} />
        </View>
      ) : null,
    [failed, onRefresh],
  );

  const listStyle = useMemo(() => [styles.list, { paddingBottom: tabClearance(insets.bottom) }], [insets.bottom]);
  const showSearch = hasEntries || hasNotes;
  const showTags = segment !== 'notes' && topTags.length > 0;

  return (
    <View style={[styles.container, { paddingTop: insets.top + Spacing.lg }]}>
      <HeroCard accent="#4C73FF" accentOpacity={0.26} style={styles.hero}>
        <View style={styles.heroTop}>
          <View style={styles.heroCopy}>
            <Text style={styles.kicker}>{countLabel}</Text>
            <Text style={styles.title}>Diario</Text>
          </View>
          {headerAction ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={headerAction.label}
              onPress={headerAction.onPress}
              style={({ pressed }) => [styles.composeBtn, pressed ? styles.pressed : null]}
            >
              <PenLine color={Colors.heroBg} size={14} strokeWidth={2.4} />
              <Text style={styles.composeText}>{headerAction.label}</Text>
            </Pressable>
          ) : null}
        </View>
        <Segmented value={segment} onChange={setSegment} options={SEGMENTS} tone="dark" />
        {showSearch ? (
          <View style={styles.searchBar}>
            <Search color={Colors.heroSubtle} size={15} strokeWidth={2.2} />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Buscar en tu diario…"
              placeholderTextColor={Colors.heroSubtle}
              accessibilityLabel="Buscar en el diario"
              returnKeyType="search"
              style={styles.searchInput}
            />
            {search.length > 0 ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Limpiar búsqueda"
                hitSlop={8}
                onPress={() => setSearch('')}
                style={({ pressed }) => [styles.clearBtn, pressed ? styles.pressed : null]}
              >
                <X color={Colors.heroMuted} size={14} strokeWidth={2.4} />
              </Pressable>
            ) : null}
          </View>
        ) : null}
      </HeroCard>
      {showTags ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tagStrip} style={styles.tagStripWrap}>
          {topTags.map(({ tag }) => {
            const selected = effectiveTag?.toLowerCase() === tag.toLowerCase();
            return (
              <Pressable
                key={tag}
                accessibilityRole="button"
                accessibilityLabel={`Filtrar por etiqueta ${tag}`}
                accessibilityState={{ selected }}
                onPress={() => onTagPress(tag)}
                style={({ pressed }) => [styles.tagChip, selected ? styles.tagChipOn : null, pressed ? styles.pressed : null]}
              >
                <Text style={[styles.tagChipText, selected ? styles.tagChipTextOn : null]}>#{tag}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}
      <FlatList
        data={filteredRows}
        keyExtractor={keyExtractor}
        renderItem={renderItem}
        ItemSeparatorComponent={RowGap}
        ListHeaderComponent={error}
        ListEmptyComponent={empty}
        contentContainerStyle={listStyle}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void onRefresh()} tintColor={Colors.ink} />}
        initialNumToRender={8}
        windowSize={7}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg, paddingHorizontal: Spacing.lg, gap: Spacing.md },
  hero: { padding: 18, gap: 12 },
  heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.md },
  heroCopy: { flex: 1, minWidth: 0, gap: 2 },
  kicker: { ...Type.label, ...tabular, fontSize: 10.5, color: Colors.heroSubtle, letterSpacing: 0.9 },
  title: { ...Type.title, fontSize: 28, lineHeight: 33, letterSpacing: -0.7, color: Colors.heroText },
  composeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: Radius.pill,
    backgroundColor: Colors.surface,
  },
  composeText: { ...Type.bodyStrong, fontSize: 13.5, color: Colors.heroBg },
  searchBar: {
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    borderRadius: Radius.md,
    backgroundColor: Colors.heroSurface,
    borderWidth: 1,
    borderColor: Colors.heroBorder,
  },
  searchInput: {
    flex: 1,
    minHeight: 40,
    ...Type.body,
    fontSize: 14.5,
    color: Colors.heroText,
    paddingVertical: 0,
  },
  clearBtn: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.10)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tagStripWrap: { flexGrow: 0, marginHorizontal: -Spacing.lg },
  tagStrip: { paddingHorizontal: Spacing.lg, gap: 8, alignItems: 'center' },
  tagChip: {
    minHeight: 34,
    paddingHorizontal: 12,
    borderRadius: Radius.pill,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.hairline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tagChipOn: {
    backgroundColor: Colors.heroBg,
    borderColor: Colors.heroBg,
  },
  tagChipText: { ...Type.caption, fontSize: 12.5, color: Colors.text2, fontFamily: 'Outfit_600SemiBold' },
  tagChipTextOn: { color: Colors.heroText },
  pressed: { opacity: 0.76, transform: [{ scale: 0.95 }] },
  list: { paddingTop: Spacing.xs },
  error: { marginBottom: Spacing.md },
});
