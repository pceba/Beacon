import React, { useCallback, useEffect, useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors } from '../../constants/colors';
import { heroShadow, Radius, Spacing } from '../../constants/spacing';
import { Type } from '../../constants/typography';
import { useMachine } from '../../lib/machine';
import { registerRouteToast, registerToast } from '../../lib/toast';
import { TOAST_ACTION_DURATION_MS, TOAST_DURATION_MS, toastMachine } from './toastMachine';

const TABS = new Set(['Today', 'Journal', 'Stats', 'PlanHomeScreen']);
const FORMS = new Set([
  'LogMealScreen',
  'LogWorkoutScreen',
  'WorkoutDetailScreen',
  'RoutineEditorScreen',
  'LogSleepScreen',
  'LogBodyScreen',
  'AddHabitModal',
  'AddReflectionModal',
  'AddNoteModal',
  'AddTaskModal',
  'EventDetailScreen',
]);

const offsetFor = (route: string, inset: number) => {
  const tab = Math.max(inset, 12) + 66 + 14;
  const dock = Math.max(inset, 12) + 56 + 8 + 12;
  if (TABS.has(route)) return tab;
  if (route === 'EventDetailScreen') return tab + dock;
  if (FORMS.has(route)) return dock;
  return inset + 16;
};

const dotColor = (kind?: 'success' | 'error' | 'info') =>
  kind === 'error' ? '#FCA5A5' : kind === 'success' ? '#6EE7B7' : '#93B4FF';

export const ToastProvider = ({ children }: { children: React.ReactNode }) => {
  const insets = useSafeAreaInsets();
  const { state, send } = useMachine(toastMachine, 'Today');
  const translateY = useSharedValue(0);

  useEffect(() => {
    registerToast((payload) => {
      translateY.value = 0;
      send({ type: 'SHOW', payload });
    });
    registerRouteToast((route) => {
      send({ type: 'ROUTE_CHANGED', route });
    });
    return () => {
      registerToast(null);
      registerRouteToast(null);
    };
  }, [send, translateY]);

  const activeItem = state.phase === 'hidden' ? null : state.item;
  const activeId = activeItem?.id ?? null;
  const hasAction = Boolean(activeItem?.action);

  useEffect(() => {
    if (state.phase !== 'visible' || activeId == null) return;
    const timer = setTimeout(
      () => send({ type: 'TIMEOUT', id: activeId }),
      hasAction ? TOAST_ACTION_DURATION_MS : TOAST_DURATION_MS,
    );
    return () => clearTimeout(timer);
  }, [activeId, hasAction, send, state.phase]);

  const startDismiss = useCallback(
    (id: number) => {
      send({ type: 'SWIPE_DISMISS', id });
    },
    [send],
  );

  const finishDismiss = useCallback(
    (id: number) => {
      send({ type: 'DISMISS_DONE', id });
    },
    [send],
  );

  const pan = useMemo(
    () =>
      Gesture.Pan()
        .onUpdate((event) => {
          if (event.translationY > 0) translateY.value = event.translationY;
        })
        .onEnd((event) => {
          if (event.translationY > 28 && activeId != null) {
            const id = activeId;
            runOnJS(startDismiss)(id);
            translateY.value = withTiming(80, { duration: 120 }, (done) => {
              if (done) runOnJS(finishDismiss)(id);
            });
            return;
          }
          translateY.value = withTiming(0, { duration: 120 });
        }),
    [activeId, finishDismiss, startDismiss, translateY],
  );
  const motion = useAnimatedStyle(() => ({ transform: [{ translateY: translateY.value }] }));

  return (
    <View pointerEvents="box-none" style={styles.host}>
      {children}
      {activeItem ? (
        <GestureDetector gesture={pan}>
          <Animated.View accessibilityLiveRegion="polite" style={[styles.toast, motion, { bottom: offsetFor(state.route, insets.bottom) }]}>
            <View style={[styles.dot, { backgroundColor: dotColor(activeItem.kind) }]} />
            <Text numberOfLines={2} style={styles.message}>
              {activeItem.message}
            </Text>
            {activeItem.action ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={activeItem.action.label}
                hitSlop={8}
                disabled={state.phase !== 'visible'}
                onPress={() => {
                  const action = activeItem.action;
                  send({ type: 'ACTION_PRESSED', id: activeItem.id });
                  action?.onPress();
                }}
                style={({ pressed }) => [styles.action, pressed ? styles.actionPressed : null]}
              >
                <Text style={styles.actionText}>{activeItem.action.label}</Text>
              </Pressable>
            ) : null}
          </Animated.View>
        </GestureDetector>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  host: { flex: 1 },
  toast: {
    position: 'absolute',
    left: Spacing.lg,
    right: Spacing.lg,
    minHeight: 54,
    borderRadius: 17,
    backgroundColor: Colors.heroBg,
    borderWidth: 1,
    borderColor: Colors.heroBorder,
    paddingLeft: Spacing.s16,
    paddingRight: 10,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    ...heroShadow,
  },
  dot: { width: 7, height: 7, borderRadius: 3.5, flexShrink: 0 },
  message: { ...Type.body, fontSize: 14.5, lineHeight: 20, color: Colors.heroText, flex: 1 },
  action: {
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: Radius.pill,
    backgroundColor: Colors.heroSurface,
    borderWidth: 1,
    borderColor: Colors.heroBorder,
    justifyContent: 'center',
  },
  actionPressed: { opacity: 0.72 },
  actionText: { ...Type.caption, fontSize: 13, fontFamily: 'Outfit_600SemiBold', color: Colors.heroText },
});
