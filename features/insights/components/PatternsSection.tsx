import React, { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Droplets, Flame, Moon, Repeat, Sparkles } from 'lucide-react-native';
import { Card } from '../../../components/ui/Card';
import { Colors } from '../../../constants/colors';
import { Radius, Spacing } from '../../../constants/spacing';
import { Type, tabular } from '../../../constants/typography';
import { PatternInsight, PatternKind } from '../buildPatterns';
import { insightsStyles as shared } from './insightsStyles';

const ICONS: Record<PatternKind, typeof Moon> = {
  sleepHabits: Moon,
  workoutMood: Flame,
  water: Droplets,
  topHabit: Repeat,
};

export const PatternsSection = memo(({ patterns }: { patterns: PatternInsight[] }) => {
  if (patterns.length === 0) return null;

  return (
    <Card style={styles.card}>
      <View style={styles.head}>
        <View style={styles.titleRow}>
          <Sparkles color={Colors.accent} size={15} strokeWidth={2.3} />
          <Text style={shared.section}>Patrones</Text>
        </View>
        <Text style={styles.sub}>En tu dispositivo</Text>
      </View>
      <View style={styles.list}>
        {patterns.map((item, index) => {
          const Icon = ICONS[item.kind];
          return (
            <View key={item.id} style={[styles.item, index === patterns.length - 1 ? styles.itemLast : null]}>
              <View style={[styles.icon, { backgroundColor: item.soft }]}>
                <Icon color={item.color} size={16} strokeWidth={2.3} />
              </View>
              <View style={styles.copy}>
                <View style={styles.top}>
                  <Text numberOfLines={1} style={styles.title}>
                    {item.title}
                  </Text>
                  <View style={[styles.badge, { backgroundColor: item.soft }]}>
                    <Text style={[styles.badgeText, { color: item.color }]}>{item.badge}</Text>
                  </View>
                </View>
                <Text style={styles.body}>{item.body}</Text>
              </View>
            </View>
          );
        })}
      </View>
    </Card>
  );
});

const styles = StyleSheet.create({
  card: { gap: 12 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  sub: { ...Type.caption, fontSize: 12, color: Colors.text3 },
  list: { gap: 0 },
  item: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.md,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.line,
  },
  itemLast: { borderBottomWidth: 0, paddingBottom: 2 },
  icon: { width: 34, height: 34, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  copy: { flex: 1, minWidth: 0, gap: 4 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  title: { ...Type.bodyStrong, fontSize: 14.5, color: Colors.ink, flex: 1 },
  badge: { paddingHorizontal: 8, paddingVertical: 2.5, borderRadius: Radius.pill },
  badgeText: { ...Type.caption, fontSize: 11.5, ...tabular, fontFamily: 'Outfit_600SemiBold' },
  body: { ...Type.caption, fontSize: 13, lineHeight: 18.5, color: Colors.text2 },
});
