import React, { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Card } from '../../../components/ui/Card';
import { MoodFace } from '../../../components/ui/MoodFace';
import { SwipeRow } from '../../../components/ui/SwipeRow';
import { TimelineItem } from '../../../components/ui/TimelineItem';
import { Colors } from '../../../constants/colors';
import { Radius, Spacing } from '../../../constants/spacing';
import { Type } from '../../../constants/typography';
import { JournalEntry, Note, TimelineEntry } from '../../../types/database';
import { longDay } from '../../../utils/labels';
import { MOODS, moodScale } from '../../../utils/mood';
import { JournalRow } from '../hooks/useJournalData';

export type JournalRowActions = {
  activeTag?: string | null;
  onEditReflection?: (entry: JournalEntry) => void;
  onEditNote?: (note: Note) => void;
  onOpenFeed?: (item: TimelineEntry) => void;
  onTagPress?: (tag: string) => void;
  onDeleteReflection?: (entry: JournalEntry) => void;
  onDeleteNote?: (note: Note) => void;
};

const ReflectionCard = memo(
  ({
    entry,
    activeTag,
    onEdit,
    onTagPress,
    onDelete,
  }: {
    entry: JournalEntry;
    activeTag?: string | null;
    onEdit?: (entry: JournalEntry) => void;
    onTagPress?: (tag: string) => void;
    onDelete?: (entry: JournalEntry) => void;
  }) => {
    const scaled = moodScale(entry.mood_score);
    const mood = scaled ? MOODS.find((item) => item.score === scaled) ?? null : null;
    const tags = (entry.tags ?? []).filter(Boolean);
    const title = entry.title || entry.content.slice(0, 48);
    const activeLower = activeTag?.toLowerCase() ?? null;

    const card = (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Editar reflexión ${title}`}
        onPress={onEdit ? () => onEdit(entry) : undefined}
        style={({ pressed }) => (pressed && onEdit ? styles.pressed : null)}
      >
        <Card style={styles.card}>
          <View style={styles.row}>
            <View style={[styles.accentBar, { backgroundColor: Colors.mood }]} />
            <View style={styles.content}>
              <View style={styles.head}>
                <View style={styles.headCopy}>
                  <Text style={styles.title}>{title}</Text>
                  <Text style={styles.meta}>{longDay(entry.created_at)}</Text>
                </View>
                {mood && scaled ? (
                  <View style={styles.moodPill}>
                    <MoodFace index={scaled - 1} color={Colors.mood} size={14} />
                    <Text style={styles.moodText}>{mood.label}</Text>
                  </View>
                ) : null}
              </View>
              <Text style={styles.body}>{entry.content}</Text>
              {tags.length > 0 ? (
                <View style={styles.tags}>
                  {tags.map((tag, index) => {
                    const selected = activeLower === tag.toLowerCase();
                    return (
                      <Pressable
                        key={`${tag}-${index}`}
                        accessibilityRole="button"
                        accessibilityLabel={`Filtrar por ${tag}`}
                        accessibilityState={{ selected }}
                        hitSlop={4}
                        onPress={(event) => {
                          event.stopPropagation?.();
                          onTagPress?.(tag);
                        }}
                        style={({ pressed }) => [
                          styles.tag,
                          selected ? styles.tagActive : null,
                          pressed ? styles.tagPressed : null,
                        ]}
                      >
                        <Text style={[styles.tagText, selected ? styles.tagTextActive : null]}>#{tag}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              ) : null}
            </View>
          </View>
        </Card>
      </Pressable>
    );

    if (!onDelete) return card;
    return (
      <SwipeRow label={`Eliminar reflexión ${title}`} onDelete={() => onDelete(entry)}>
        {card}
      </SwipeRow>
    );
  },
);

const NoteCard = memo(
  ({ note, onEdit, onDelete }: { note: Note; onEdit?: (note: Note) => void; onDelete?: (note: Note) => void }) => {
    const title = note.title || 'Nota';
    const card = (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Editar nota ${title}`}
        onPress={onEdit ? () => onEdit(note) : undefined}
        style={({ pressed }) => (pressed && onEdit ? styles.pressed : null)}
      >
        <Card style={styles.card}>
          <View style={styles.row}>
            <View style={[styles.accentBar, { backgroundColor: Colors.border }]} />
            <View style={styles.content}>
              <Text style={styles.title}>{title}</Text>
              <Text style={styles.meta}>{longDay(note.created_at)}</Text>
              <Text style={styles.body}>{note.content}</Text>
            </View>
          </View>
        </Card>
      </Pressable>
    );

    if (!onDelete) return card;
    return (
      <SwipeRow label={`Eliminar nota ${title}`} onDelete={() => onDelete(note)}>
        {card}
      </SwipeRow>
    );
  },
);

const FeedItem = memo(({ item, onOpen }: { item: TimelineEntry; onOpen?: (item: TimelineEntry) => void }) => (
  <Pressable
    accessibilityRole="button"
    accessibilityLabel={`Abrir ${item.title}`}
    onPress={onOpen ? () => onOpen(item) : undefined}
    style={({ pressed }) => (pressed && onOpen ? styles.pressed : null)}
  >
    <TimelineItem entry={item} />
  </Pressable>
));

export const JournalRowView = memo(({ row, actions }: { row: JournalRow; actions?: JournalRowActions }) => {
  if (row.kind === 'reflection') {
    return (
      <ReflectionCard
        entry={row.entry}
        activeTag={actions?.activeTag}
        onEdit={actions?.onEditReflection}
        onTagPress={actions?.onTagPress}
        onDelete={actions?.onDeleteReflection}
      />
    );
  }
  if (row.kind === 'note') {
    return <NoteCard note={row.note} onEdit={actions?.onEditNote} onDelete={actions?.onDeleteNote} />;
  }
  return <FeedItem item={row.item} onOpen={actions?.onOpenFeed} />;
});

export const RowGap = () => <View style={styles.gap} />;

const styles = StyleSheet.create({
  card: { padding: 16 },
  pressed: { opacity: 0.86, transform: [{ scale: 0.99 }] },
  row: { flexDirection: 'row', gap: 12 },
  accentBar: { width: 3, borderRadius: 2, alignSelf: 'stretch', opacity: 0.7 },
  content: { flex: 1, minWidth: 0 },
  head: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: Spacing.sm },
  headCopy: { flex: 1, minWidth: 0 },
  title: { ...Type.section, fontSize: 17, lineHeight: 23, color: Colors.ink },
  meta: { ...Type.caption, fontSize: 12, color: Colors.text3, marginTop: 2, marginBottom: Spacing.sm },
  body: { ...Type.body, fontSize: 15, lineHeight: 22, color: Colors.text2 },
  moodPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: Radius.pill,
    backgroundColor: Colors.moodSoft,
  },
  moodText: { ...Type.caption, fontSize: 11.5, color: Colors.mood, fontFamily: 'Outfit_600SemiBold' },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: Spacing.sm },
  tag: {
    backgroundColor: Colors.fill,
    borderRadius: Radius.pill,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: Colors.hairline,
  },
  tagActive: {
    backgroundColor: Colors.heroBg,
    borderColor: Colors.heroBg,
  },
  tagPressed: { opacity: 0.72 },
  tagText: { ...Type.caption, fontSize: 11.5, color: Colors.text2 },
  tagTextActive: { color: Colors.heroText, fontFamily: 'Outfit_600SemiBold' },
  gap: { height: Spacing.md },
});
