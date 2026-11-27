import React, { memo, useCallback, useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { BackHandler, LayoutChangeEvent, Pressable, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { runOnJS, SharedValue, useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { Colors } from '../../../constants/colors';
import { Motion } from '../../../constants/motion';
import { dockShadow, Radius, Spacing } from '../../../constants/spacing';
import { useReduceMotion } from '../../../hooks/useReduceMotion';
import { initialSheetLifecycle, SheetLifecycleEvent, SheetLifecycleState, stepSheetLifecycle } from './sheetLifecycleMachine';
import { sheetStore } from './sheetStore';

// Mientras no se ha medido, la hoja espera muy por debajo de la pantalla.
const PARKED = 4000;
const DISMISS_DISTANCE = 90;
const DISMISS_VELOCITY = 800;

const Content = memo(({ node }: { node: React.ReactNode }) => <>{node}</>);

type Props = { id: number; lift: SharedValue<number> };

export const SheetLayer = memo(({ id, lift }: Props) => {
  const entry = useSyncExternalStore(
    useCallback((listener) => sheetStore.subscribeEntry(id, listener), [id]),
    () => sheetStore.get(id),
  );
  const insets = useSafeAreaInsets();
  const reduce = useReduceMotion();
  const rawGlowId = useId();
  const glowId = `sheet-glow-${rawGlowId.replace(/[^a-zA-Z0-9]/g, '')}`;
  const visible = entry?.visible ?? false;
  const keepMounted = entry?.keepMounted ?? false;
  const fullHeight = entry?.fullHeight ?? false;
  const dark = entry?.tone === 'dark';

  const height = useSharedValue(0);
  const translateY = useSharedValue(PARKED);
  const opacity = useSharedValue(1);
  const scrim = useSharedValue(0);

  const [lifecycle, setLifecycle] = useState<SheetLifecycleState>(() => initialSheetLifecycle(keepMounted));
  const lifecycleRef = useRef(lifecycle);
  const keepMountedRef = useRef(keepMounted);
  keepMountedRef.current = keepMounted;

  const requestClose = useCallback(() => sheetStore.get(id)?.onClose(), [id]);

  const animateOpen = useCallback(() => {
    if (reduce) {
      translateY.value = withTiming(0, { ...Motion.reducedFade, duration: 0 });
      opacity.value = withSequence(
        Motion.reducedFade.reduceMotion,
        withTiming(0, { ...Motion.reducedFade, duration: 0 }),
        withTiming(1, Motion.reducedFade),
      );
      scrim.value = withTiming(1, Motion.reducedFade);
      return;
    }
    opacity.value = 1;
    translateY.value = withTiming(0, Motion.sheetOpen);
    scrim.value = withTiming(1, Motion.scrimIn);
  }, [opacity, reduce, scrim, translateY]);

  const sendRef = useRef<(event: SheetLifecycleEvent) => void>(() => undefined);

  const onCloseFinished = useCallback(() => {
    sendRef.current({ type: 'CLOSE_FINISHED', keepMounted: keepMountedRef.current });
  }, []);

  const animateClose = useCallback(() => {
    const travel = height.value > 0 ? height.value : PARKED;
    if (reduce) {
      scrim.value = withTiming(0, Motion.reducedFade);
      opacity.value = withTiming(0, Motion.reducedFade, (done) => {
        if (!done) return;
        translateY.value = travel;
        runOnJS(onCloseFinished)();
      });
      return;
    }
    scrim.value = withTiming(0, Motion.scrimOut);
    translateY.value = withTiming(travel, Motion.sheetClose, (done) => {
      if (done) runOnJS(onCloseFinished)();
    });
  }, [height, onCloseFinished, opacity, reduce, scrim, translateY]);

  const send = useCallback(
    (event: SheetLifecycleEvent) => {
      const prev = lifecycleRef.current;
      const { state: next, effect } = stepSheetLifecycle(prev, event);
      lifecycleRef.current = next;
      if (next.phase !== prev.phase || next.measured !== prev.measured) {
        setLifecycle(next);
      }
      if (effect === 'animateOpen') {
        animateOpen();
      } else if (effect === 'parkAndOpen' && event.type === 'MEASURED') {
        translateY.value = event.height;
        animateOpen();
      } else if (effect === 'parkAtMeasured' && event.type === 'MEASURED') {
        translateY.value = event.height;
      } else if (effect === 'animateClose') {
        animateClose();
      } else if (effect === 'resetHeight') {
        height.value = 0;
        translateY.value = PARKED;
      }
    },
    [animateClose, animateOpen, height, translateY],
  );
  sendRef.current = send;

  // Se registra al abrir para quedar por delante del navegador y de las hojas de debajo.
  useEffect(() => {
    if (!visible) return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      requestClose();
      return true;
    });
    return () => back.remove();
  }, [requestClose, visible]);

  useEffect(() => {
    send(visible ? { type: 'SHOW', keepMounted } : { type: 'HIDE', keepMounted });
  }, [keepMounted, send, visible]);

  const onLayout = useCallback(
    (event: LayoutChangeEvent) => {
      const measured = event.nativeEvent.layout.height;
      if (measured <= 0) return;
      height.value = measured;
      send({ type: 'MEASURED', height: measured });
    },
    [height, send],
  );

  const pan = useMemo(
    () =>
      Gesture.Pan()
        .activeOffsetY(10)
        .failOffsetX([-24, 24])
        .onUpdate((event) => {
          const y = event.translationY;
          if (y < 0) {
            translateY.value = Math.max(-22, y * 0.14);
            scrim.value = 1;
            return;
          }
          translateY.value = y;
          const span = Math.max(height.value, 240);
          scrim.value = Math.max(0.12, 1 - y / span);
        })
        .onEnd((event) => {
          if (event.translationY > DISMISS_DISTANCE || event.velocityY > DISMISS_VELOCITY) {
            runOnJS(requestClose)();
            return;
          }
          translateY.value = withTiming(0, Motion.sheetOpen);
          scrim.value = withTiming(1, Motion.scrimIn);
        }),
    [height, requestClose, scrim, translateY],
  );

  const scrimStyle = useAnimatedStyle(() => ({ opacity: scrim.value }));
  const sheetStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value - lift.value }],
  }));

  const mounted = lifecycle.phase !== 'unmounted' || visible || keepMounted;
  // Sin contenido no se pinta ni el marco: una medida vacía haría arrancar la hoja a medias.
  if (!entry || !mounted) return null;
  const hidden = !visible;
  const handle = (
    <View style={styles.handleWrap}>
      <View style={[styles.handle, dark ? styles.handleDark : null]} />
    </View>
  );
  const darkGlow = dark ? (
    <View pointerEvents="none" style={styles.darkGlow}>
      <Svg width="100%" height="100%" viewBox="0 0 360 220" preserveAspectRatio="none">
        <Defs>
          <RadialGradient id={glowId} cx="86%" cy="8%" r="68%">
            <Stop offset="0%" stopColor="#4C73FF" stopOpacity={0.2} />
            <Stop offset="55%" stopColor="#4C73FF" stopOpacity={0.05} />
            <Stop offset="100%" stopColor={Colors.heroBg} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width="360" height="220" fill={`url(#${glowId})`} />
      </Svg>
    </View>
  ) : null;
  const body = (
    <View style={[styles.body, fullHeight ? styles.bodyFull : null]}>
      <Content node={entry.node} />
    </View>
  );

  return (
    <View
      pointerEvents={hidden ? 'none' : 'box-none'}
      style={[StyleSheet.absoluteFill, { zIndex: sheetStore.depth(id) }]}
      accessibilityElementsHidden={hidden}
      importantForAccessibility={hidden ? 'no-hide-descendants' : 'auto'}
      accessibilityViewIsModal={!hidden}
      aria-hidden={hidden}
    >
      <Animated.View style={[styles.scrim, scrimStyle]} />
      <Pressable accessibilityRole="button" accessibilityLabel="Cerrar" style={StyleSheet.absoluteFill} onPress={requestClose} />
      {fullHeight ? (
        <Animated.View
          accessibilityLabel={entry.label}
          onLayout={onLayout}
          style={[styles.sheet, dark ? styles.sheetDark : null, styles.full, { top: insets.top + 8, paddingBottom: Math.max(insets.bottom, 12) }, sheetStyle]}
        >
          {darkGlow}
          {/* Solo el asa arrastra: la lista de dentro necesita el gesto vertical. */}
          <GestureDetector gesture={pan}>{handle}</GestureDetector>
          {body}
        </Animated.View>
      ) : (
        <GestureDetector gesture={pan}>
          <Animated.View
            accessibilityLabel={entry.label}
            onLayout={onLayout}
            style={[styles.sheet, dark ? styles.sheetDark : null, { paddingBottom: Math.max(insets.bottom, 12) }, sheetStyle]}
          >
            {darkGlow}
            {handle}
            {body}
          </Animated.View>
        </GestureDetector>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  scrim: { ...StyleSheet.absoluteFillObject, backgroundColor: Colors.scrim },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: Colors.surface,
    borderTopLeftRadius: Radius.sheet,
    borderTopRightRadius: Radius.sheet,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.hairline,
    overflow: 'hidden',
    ...dockShadow,
  },
  sheetDark: {
    backgroundColor: Colors.heroBg,
    borderTopWidth: 1,
    borderColor: Colors.heroBorder,
  },
  darkGlow: { position: 'absolute', top: 0, left: 0, right: 0, height: 220 },
  full: { flexDirection: 'column' },
  handleWrap: { alignItems: 'center', paddingTop: 10, paddingBottom: 6 },
  handle: { width: 36, height: 5, borderRadius: 3, backgroundColor: Colors.track },
  handleDark: { backgroundColor: 'rgba(255, 255, 255, 0.22)' },
  body: { paddingHorizontal: Spacing.lg, paddingBottom: Spacing.lg },
  bodyFull: { flex: 1, paddingBottom: 0 },
});
