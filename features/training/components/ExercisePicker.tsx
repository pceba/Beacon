import React, { memo, useCallback, useMemo, useState } from 'react';
import { FlatList, ListRenderItem, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, TextStyle, View } from 'react-native';
import { Plus, Search, X } from 'lucide-react-native';
import { useQuery } from '@tanstack/react-query';
import { Button } from '../../../components/ui/Button';
import { Colors } from '../../../constants/colors';
import { Radius, Spacing } from '../../../constants/spacing';
import { Type, tabular } from '../../../constants/typography';
import { selection } from '../../../lib/haptics';
import { EXERCISE_CATALOG } from '../catalog';
import { buildPickerRows, PickerRow, recentExerciseNames, selectionIndex, toggleSelection } from '../exerciseSearch';
import { trainingQueries } from '../trainingQueries';

type Props = {
  // «multi»: marcar varios y «Añadir». «single» (Reemplazar): tocar uno elige y cierra.
  mode: 'multi' | 'single';
  onConfirm: (names: string[]) => void;
};

const NO_NAMES: string[] = [];
const webInputNoOutline: TextStyle | null = Platform.OS === 'web' ? ({ outlineWidth: 0 } as TextStyle) : null;

type RowProps = { row: PickerRow; order: number; multi: boolean; onPress: (name: string) => void };

const Row = memo(({ row, order, multi, onPress }: RowProps) => {
  if (row.kind === 'header') return <Text style={styles.header}>{row.title}</Text>;
  const create = row.kind === 'create';
  const selected = order > 0;
  return (
    <Pressable
      accessibilityRole={multi ? 'checkbox' : 'button'}
      accessibilityState={multi ? { checked: selected } : undefined}
      accessibilityLabel={create ? `Crear ${row.name}` : row.name}
      onPress={() => onPress(row.name)}
      style={({ pressed }) => [styles.row, pressed ? styles.rowPressed : null]}
    >
      {create ? (
        <View style={styles.createIcon}>
          <Plus color={Colors.accent} size={15} strokeWidth={2.5} />
        </View>
      ) : null}
      <Text numberOfLines={1} style={[styles.name, selected ? styles.nameSelected : null, create ? styles.create : null]}>
        {create ? `Crear «${row.name}»` : row.name}
      </Text>
      {multi && !create ? (
        <View style={[styles.mark, selected ? styles.markOn : null]}>
          {selected ? <Text style={styles.markText}>{order}</Text> : null}
        </View>
      ) : null}
    </Pressable>
  );
});

export const ExercisePicker = ({ mode, onConfirm }: Props) => {
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<string[]>(NO_NAMES);
  const strength = useQuery(trainingQueries.strength());
  const recents = useMemo(() => recentExerciseNames(strength.data ?? []), [strength.data]);
  const rows = useMemo(() => buildPickerRows({ query, recents, catalog: EXERCISE_CATALOG, selected }), [query, recents, selected]);
  const multi = mode === 'multi';

  const onPress = useCallback(
    (name: string) => {
      if (!multi) {
        selection();
        onConfirm([name]);
        return;
      }
      selection();
      setSelected((current) => toggleSelection(current, name));
      setQuery((current) => (current ? '' : current));
    },
    [multi, onConfirm],
  );

  const renderItem: ListRenderItem<PickerRow> = useCallback(
    ({ item }) => <Row row={item} order={item.kind === 'item' ? selectionIndex(selected, item.name) + 1 : 0} multi={multi} onPress={onPress} />,
    [multi, onPress, selected],
  );

  const count = selected.length;

  return (
    <View style={styles.wrap}>
      <View style={styles.search}>
        <Search color={Colors.text3} size={17} strokeWidth={2.2} />
        <TextInput
          accessibilityLabel="Buscar o crear ejercicio"
          autoFocus
          value={query}
          onChangeText={setQuery}
          placeholder="Buscar o crear ejercicio"
          placeholderTextColor={Colors.text4}
          returnKeyType="done"
          autoCorrect={false}
          maxLength={60}
          style={[styles.input, webInputNoOutline]}
        />
        {query.length > 0 ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Limpiar búsqueda"
            hitSlop={8}
            onPress={() => setQuery('')}
            style={({ pressed }) => [styles.clearBtn, pressed ? styles.pressed : null]}
          >
            <X color={Colors.text2} size={14} strokeWidth={2.4} />
          </Pressable>
        ) : null}
      </View>
      {multi && count > 0 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pickedStrip} style={styles.pickedWrap}>
          {selected.map((name, index) => (
            <Pressable
              key={name}
              accessibilityRole="button"
              accessibilityLabel={`Quitar ${name}`}
              onPress={() => onPress(name)}
              style={({ pressed }) => [styles.pickedChip, pressed ? styles.pressed : null]}
            >
              <Text style={styles.pickedIndex}>{index + 1}</Text>
              <Text numberOfLines={1} style={styles.pickedText}>
                {name}
              </Text>
              <X color={Colors.heroSubtle} size={12} strokeWidth={2.4} />
            </Pressable>
          ))}
        </ScrollView>
      ) : null}
      <FlatList
        data={rows}
        keyExtractor={keyOf}
        renderItem={renderItem}
        extraData={selected}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        initialNumToRender={16}
        style={styles.list}
      />
      {multi ? (
        <View style={styles.footer}>
          <Button
            title={count === 1 ? 'Añadir 1 ejercicio' : count > 1 ? `Añadir ${count} ejercicios` : 'Añadir ejercicios'}
            disabled={count === 0}
            onPress={() => onConfirm(selected)}
          />
        </View>
      ) : null}
    </View>
  );
};

const keyOf = (row: PickerRow) => row.key;

const styles = StyleSheet.create({
  wrap: { flex: 1 },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.fill,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.hairline,
    paddingHorizontal: Spacing.md,
    minHeight: 48,
  },
  input: { ...Type.body, color: Colors.ink, flex: 1, minHeight: 46, paddingVertical: 0 },
  clearBtn: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: Colors.track,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickedWrap: { flexGrow: 0, marginTop: Spacing.sm },
  pickedStrip: { gap: 6, paddingVertical: 2 },
  pickedChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingLeft: 7,
    paddingRight: 9,
    height: 32,
    borderRadius: Radius.pill,
    backgroundColor: Colors.heroBg,
    maxWidth: 190,
  },
  pickedIndex: {
    ...Type.caption,
    ...tabular,
    fontSize: 11,
    color: Colors.heroBg,
    backgroundColor: Colors.surface,
    width: 18,
    height: 18,
    borderRadius: 9,
    textAlign: 'center',
    lineHeight: 18,
    fontFamily: 'Outfit_600SemiBold',
    overflow: 'hidden',
  },
  pickedText: { ...Type.caption, fontSize: 12.5, color: Colors.heroText, fontFamily: 'Outfit_600SemiBold', flexShrink: 1 },
  list: { flex: 1, marginTop: Spacing.xs },
  header: { ...Type.label, color: Colors.text3, paddingTop: Spacing.lg, paddingBottom: Spacing.sm },
  row: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.line,
  },
  rowPressed: { opacity: 0.65 },
  createIcon: {
    width: 28,
    height: 28,
    borderRadius: 9,
    backgroundColor: Colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: { ...Type.body, color: Colors.ink, flex: 1 },
  nameSelected: { fontFamily: 'Outfit_600SemiBold' },
  create: { color: Colors.accent, fontFamily: 'Outfit_600SemiBold' },
  mark: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  markOn: { backgroundColor: Colors.heroBg, borderColor: Colors.heroBg },
  markText: { ...Type.caption, ...tabular, fontSize: 12.5, color: Colors.heroText, fontFamily: 'Outfit_600SemiBold' },
  footer: { paddingTop: Spacing.sm },
  pressed: { opacity: 0.72, transform: [{ scale: 0.95 }] },
});
