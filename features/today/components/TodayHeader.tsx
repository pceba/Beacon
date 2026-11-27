import React, { memo, useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { BeaconMark } from '../../../components/ui/BeaconMark';
import { BeaconRing } from '../../../components/ui/BeaconRing';
import { HeroCard } from '../../../components/ui/HeroCard';
import { Colors } from '../../../constants/colors';
import { Radius, Spacing } from '../../../constants/spacing';
import { Type, tabular } from '../../../constants/typography';
import { success } from '../../../lib/haptics';
import { getStored, setStored } from '../../../lib/storage';
import { fromKey } from '../../../utils/dates';
import { formatNumber } from '../../../utils/format';
import { monthDay, weekdayName } from '../../../utils/labels';
import { Entrance } from '../hooks/useEntrance';

type Props = {
  todayKey: string;
  initial: string;
  displayName?: string;
  brief: string;
  doneCount: number;
  checkCount: number;
  reduce: boolean;
  enter: Entrance['enter'];
  onOpenSettings: () => void;
};

const dayPart = () => {
  const hour = new Date().getHours();
  if (hour < 13) return 'Buenos días';
  if (hour < 20) return 'Buenas tardes';
  return 'Buenas noches';
};

export const TodayHeader = memo(({ todayKey, initial, displayName, brief, doneCount, checkCount, reduce, enter, onOpenSettings }: Props) => {
  const today = fromKey(todayKey);
  const complete = checkCount > 0 && doneCount >= checkCount;
  const pulse = useSharedValue(1);
  const pulseStyle = useAnimatedStyle(() => ({ transform: [{ scale: pulse.value }] }));
  const firstName = displayName?.trim().split(/\s+/)[0] ?? '';
  const kicker = firstName ? `${weekdayName(today)} · ${dayPart()}, ${firstName}` : `${weekdayName(today)} · ${dayPart()}`;

  useEffect(() => {
    if (!complete) return;
    let alive = true;
    void (async () => {
      const flag = await getStored('lifepp_goal_pulse');
      if (!alive || flag === todayKey) return;
      await setStored('lifepp_goal_pulse', todayKey);
      success();
      if (!reduce) pulse.value = withSequence(withTiming(1.03, { duration: 180 }), withTiming(1, { duration: 240 }));
    })();
    return () => {
      alive = false;
    };
  }, [complete, pulse, reduce, todayKey]);

  return (
    <Animated.View entering={enter(0)} style={pulseStyle}>
      <HeroCard accent={complete ? '#10B981' : '#4C73FF'} accentOpacity={0.28} style={styles.hero}>
        <View style={styles.topRow}>
          <View style={styles.headerCopy}>
            <Text numberOfLines={1} style={styles.overline}>
              {kicker}
            </Text>
            <Text style={styles.title}>{monthDay(today)}</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Ajustes y cuenta"
            onPress={onOpenSettings}
            style={({ pressed }) => [styles.avatar, pressed ? styles.avatarPressed : null]}
          >
            {initial ? <Text style={styles.avatarText}>{initial}</Text> : <BeaconMark size={24} />}
          </Pressable>
        </View>

        <View style={styles.bodyRow}>
          <View style={styles.briefCol}>
            <BriefLine text={brief} />
            <View style={[styles.statusPill, complete ? styles.statusPillDone : null]}>
              <View style={[styles.statusDot, complete ? styles.statusDotDone : null]} />
              <Text style={[styles.statusText, complete ? styles.statusTextDone : null]}>
                {complete ? 'Día completo' : `${formatNumber(doneCount)} de ${formatNumber(checkCount)} hoy`}
              </Text>
            </View>
          </View>
          <BeaconRing done={doneCount} total={checkCount} size={78} />
        </View>

        <View style={styles.segmentRow}>
          {Array.from({ length: checkCount }, (_, index) => (
            <ProgressSegment key={index} on={index < doneCount} complete={complete} reduce={reduce} />
          ))}
        </View>
      </HeroCard>
    </Animated.View>
  );
});

const BRIEF_PARTS = /(«[^»]+»|\d{1,3}(?:\.\d{3})*(?:,\d+)?(?:\s(?:ml|L|h|kcal|min)\b(?![A-Za-zÁÉÍÓÚÜÑáéíóúüñ]))?)/;

const BriefLine = memo(({ text }: { text: string }) => {
  const parts = text.split(BRIEF_PARTS).filter((part) => part.length > 0);
  return (
    <Text style={styles.brief}>
      {parts.map((part, index) =>
        /^(\d|«)/.test(part) ? (
          <Text key={index} style={styles.briefStrong}>
            {part}
          </Text>
        ) : (
          <Text key={index}>{part}</Text>
        ),
      )}
    </Text>
  );
});

const SEG_TIMING = { duration: 240, easing: Easing.out(Easing.cubic) };

const ProgressSegment = memo(({ on, complete, reduce }: { on: boolean; complete: boolean; reduce: boolean }) => {
  const fill = useSharedValue(on ? 1 : 0);

  useEffect(() => {
    fill.value = reduce ? (on ? 1 : 0) : withTiming(on ? 1 : 0, SEG_TIMING);
  }, [fill, on, reduce]);

  const fillStyle = useAnimatedStyle(() => ({
    opacity: fill.value,
    transform: [{ scaleX: 0.35 + fill.value * 0.65 }],
  }));

  return (
    <View style={styles.segment}>
      <Animated.View style={[styles.segmentFill, complete ? styles.segmentFillDone : null, fillStyle]} />
    </View>
  );
});

const styles = StyleSheet.create({
  hero: { gap: 16 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  headerCopy: { flex: 1, gap: 3 },
  overline: { ...Type.label, fontSize: 10.5, color: Colors.heroSubtle, letterSpacing: 0.9 },
  title: { ...Type.title, fontSize: 29, lineHeight: 34, letterSpacing: -0.7, color: Colors.heroText },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.heroSurface,
    borderWidth: 1,
    borderColor: Colors.heroBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarPressed: { opacity: 0.72, transform: [{ scale: 0.94 }] },
  avatarText: { ...Type.bodyStrong, color: Colors.heroText },
  bodyRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16 },
  briefCol: { flex: 1, minWidth: 0, gap: 12 },
  brief: { ...Type.body, color: Colors.heroMuted, fontSize: 15, lineHeight: 22 },
  briefStrong: { ...Type.bodyStrong, color: Colors.heroText, fontSize: 15, lineHeight: 22 },
  statusPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.pill,
    backgroundColor: Colors.heroSurface,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.10)',
  },
  statusPillDone: {
    backgroundColor: 'rgba(16, 185, 129, 0.16)',
    borderColor: 'rgba(110, 231, 183, 0.28)',
  },
  statusDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#93B4FF' },
  statusDotDone: { backgroundColor: '#6EE7B7' },
  statusText: { ...Type.caption, ...tabular, fontSize: 12, color: Colors.heroMuted, fontFamily: 'Outfit_600SemiBold' },
  statusTextDone: { color: '#A7F3D0' },
  segmentRow: { flexDirection: 'row', gap: 5, marginTop: Spacing.xs },
  segment: { flex: 1, height: 5, borderRadius: 99, backgroundColor: 'rgba(255,255,255,0.12)', overflow: 'hidden' },
  segmentFill: { ...StyleSheet.absoluteFillObject, borderRadius: 99, backgroundColor: '#FFFFFF' },
  segmentFillDone: { backgroundColor: '#34D399' },
});
