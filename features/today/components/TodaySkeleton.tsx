import React from 'react';
import { StyleSheet, View } from 'react-native';
import { DelayedSkeleton, SkeletonBlock } from '../../../components/ui/Skeleton';
import { Colors } from '../../../constants/colors';
import { Radius, Spacing } from '../../../constants/spacing';

export const TodaySkeleton = ({ top }: { top: number }) => (
  <View style={[styles.screen, { paddingTop: top + Spacing.lg }]}>
    <DelayedSkeleton
      loading
      fallback={
        <View style={styles.skeleton}>
          <View style={styles.hero}>
            <SkeletonBlock width="42%" height={12} style={styles.darkBlock} />
            <SkeletonBlock width="58%" height={28} style={styles.darkBlock} />
            <SkeletonBlock width="84%" height={18} style={styles.darkBlock} />
            <SkeletonBlock width="100%" height={6} style={styles.darkBlock} />
          </View>
          <SkeletonBlock width="100%" height={256} style={styles.cardBlock} />
          <SkeletonBlock width="100%" height={164} style={styles.cardBlock} />
        </View>
      }
    >
      {null}
    </DelayedSkeleton>
  </View>
);

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.bg, paddingHorizontal: Spacing.lg },
  skeleton: { gap: Spacing.lg },
  hero: {
    backgroundColor: Colors.heroBg,
    borderRadius: 26,
    padding: 20,
    gap: 14,
    minHeight: 206,
    justifyContent: 'space-between',
  },
  darkBlock: { backgroundColor: Colors.heroSurface },
  cardBlock: { borderRadius: Radius.lg },
});
