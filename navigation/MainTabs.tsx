import React, { memo } from 'react';
import { Platform, Pressable, StyleSheet, Text, View, ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { BottomTabBarProps, createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BarChart2, CalendarDays, FolderKanban, Plus, Sun } from 'lucide-react-native';
import { MainTabParamList, PlanStackParamList, ProjectsStackParamList } from '../types/navigation';
import { Colors } from '../constants/colors';
import { Motion } from '../constants/motion';
import { dockShadow, heroShadow, Radius } from '../constants/spacing';
import { Type } from '../constants/typography';
import { selection, soft } from '../lib/haptics';
import { useReduceMotion } from '../hooks/useReduceMotion';
import { TodayScreen } from '../features/today/TodayScreen';
import { ProjectsScreen } from '../features/projects/ProjectsScreen';
import { ProjectDetailScreen } from '../features/projects/ProjectDetailScreen';
import { ProjectDocScreen } from '../features/projects/ProjectDocScreen';
import { PlanScreen } from '../features/plan/PlanScreen';
import { EventDetailScreen } from '../features/plan/EventDetailScreen';
import { DatosScreen } from '../features/insights/DatosScreen';
import { openAddSheet } from '../components/add/AddSheet';

const Tab = createBottomTabNavigator<MainTabParamList>();
const PlanStack = createNativeStackNavigator<PlanStackParamList>();
const ProjectsStack = createNativeStackNavigator<ProjectsStackParamList>();

const stackOptions = {
  headerBackButtonDisplayMode: 'minimal' as const,
  headerStyle: { backgroundColor: Colors.bg },
  headerShadowVisible: false,
  headerTintColor: Colors.ink,
  headerTitleStyle: {
    fontFamily: Type.section.fontFamily,
    fontSize: 16,
    color: Colors.ink,
  },
  contentStyle: { backgroundColor: Colors.bg },
};

const PlanNavigator = () => (
  <PlanStack.Navigator screenOptions={stackOptions}>
    <PlanStack.Screen name="PlanHomeScreen" component={PlanScreen} options={{ headerShown: false }} />
    <PlanStack.Screen name="EventDetailScreen" component={EventDetailScreen} options={{ headerShown: false }} />
  </PlanStack.Navigator>
);

const ProjectsNavigator = () => (
  <ProjectsStack.Navigator screenOptions={stackOptions}>
    <ProjectsStack.Screen name="ProjectsHomeScreen" component={ProjectsScreen} options={{ headerShown: false }} />
    <ProjectsStack.Screen name="ProjectDetailScreen" component={ProjectDetailScreen} options={{ headerShown: false }} />
    <ProjectsStack.Screen name="ProjectDocScreen" component={ProjectDocScreen} options={{ headerShown: false }} />
  </ProjectsStack.Navigator>
);

const slots = [
  { name: 'Today' as const, label: 'Hoy', icon: Sun },
  { name: 'Plan' as const, label: 'Plan', icon: CalendarDays },
  { name: 'Projects' as const, label: 'Proyectos', icon: FolderKanban },
  { name: 'Stats' as const, label: 'Datos', icon: BarChart2 },
];

const webGlass = (
  Platform.OS === 'web'
    ? { backdropFilter: 'blur(20px)', WebkitBackdropFilter: 'blur(20px)', backgroundColor: 'rgba(255, 255, 255, 0.88)' }
    : { backgroundColor: Colors.surface }
) as ViewStyle;

type TabButtonProps = {
  item: (typeof slots)[number];
  focused: boolean;
  reduce: boolean;
  onPress: () => void;
};

const TabButton = memo(({ item, focused, reduce, onPress }: TabButtonProps) => {
  const Icon = item.icon;
  const scale = useSharedValue(1);
  const animStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityLabel={item.label}
      accessibilityState={{ selected: focused }}
      onPressIn={() => {
        if (!reduce) scale.value = withSpring(0.92, Motion.springSnappy);
      }}
      onPressOut={() => {
        if (!reduce) scale.value = withSpring(1, Motion.spring);
      }}
      onPress={onPress}
      style={[styles.tab, focused ? styles.tabOn : null]}
    >
      <Animated.View style={[styles.tabInner, animStyle]}>
        <Icon color={focused ? Colors.ink : Colors.text3} size={20} strokeWidth={focused ? 2.3 : 1.9} />
        <Text style={[styles.label, focused ? styles.labelOn : null]}>{item.label}</Text>
        <View style={[styles.dot, focused ? styles.dotOn : null]} />
      </Animated.View>
    </Pressable>
  );
});

const BeaconTabBar = ({ state, navigation, onAdd }: BottomTabBarProps & { onAdd: () => void }) => {
  const insets = useSafeAreaInsets();
  const reduce = useReduceMotion();
  const scale = useSharedValue(1);
  const rotate = useSharedValue(0);
  const opacity = useSharedValue(1);
  const fabMotion = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ scale: scale.value }, { rotate: `${rotate.value}deg` }],
  }));
  const left = slots.slice(0, 2);
  const right = slots.slice(2);
  const bottom = Math.max(insets.bottom, 12);

  const renderTab = (item: (typeof slots)[number]) => {
    const route = state.routes.find((entry) => entry.name === item.name);
    const focused = state.routes[state.index]?.name === item.name;
    return (
      <TabButton
        key={item.name}
        item={item}
        focused={focused}
        reduce={reduce}
        onPress={() => {
          if (!route) return;
          const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
          if (!focused && !event.defaultPrevented) {
            selection();
            navigation.navigate(route.name);
          }
        }}
      />
    );
  };

  return (
    <View pointerEvents="box-none" style={[styles.dockHost, { bottom }]}>
      <View style={[styles.dock, webGlass]}>
        {left.map(renderTab)}
        <View style={styles.fabSlot}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Añadir"
            hitSlop={8}
            onPress={() => {
              soft();
              onAdd();
            }}
            onPressIn={() => {
              if (reduce) {
                opacity.value = withTiming(0.72, { duration: 120 });
                return;
              }
              scale.value = withSpring(0.9, Motion.springSnappy);
              rotate.value = withSpring(22, Motion.springSnappy);
            }}
            onPressOut={() => {
              if (reduce) {
                opacity.value = withTiming(1, { duration: 120 });
                return;
              }
              scale.value = withSpring(1, Motion.spring);
              rotate.value = withSpring(0, Motion.spring);
            }}
            style={styles.fabHit}
          >
            <Animated.View style={[styles.fab, fabMotion]}>
              <Plus color={Colors.surface} size={24} strokeWidth={2.4} />
            </Animated.View>
          </Pressable>
        </View>
        {right.map(renderTab)}
      </View>
    </View>
  );
};

const renderTabBar = (props: BottomTabBarProps) => <BeaconTabBar {...props} onAdd={openAddSheet} />;
const tabScreenOptions = { headerShown: false };

export const MainTabs = () => {
  return (
    <Tab.Navigator screenOptions={tabScreenOptions} tabBar={renderTabBar}>
      <Tab.Screen name="Today" component={TodayScreen} />
      <Tab.Screen name="Plan" component={PlanNavigator} />
      <Tab.Screen name="Projects" component={ProjectsNavigator} />
      <Tab.Screen name="Stats" component={DatosScreen} />
    </Tab.Navigator>
  );
};

const styles = StyleSheet.create({
  dockHost: {
    position: 'absolute',
    left: 16,
    right: 16,
    alignItems: 'center',
  },
  dock: {
    width: '100%',
    height: 66,
    borderRadius: 33,
    paddingHorizontal: 8,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.hairline,
    ...dockShadow,
  },
  tab: {
    flex: 1,
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabInner: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  tabOn: { backgroundColor: Colors.fill },
  label: { fontFamily: Type.caption.fontFamily, fontSize: 10.5, lineHeight: 13, color: Colors.text3 },
  labelOn: { fontFamily: Type.bodyStrong.fontFamily, color: Colors.ink },
  dot: { width: 4, height: 4, borderRadius: 2, backgroundColor: 'transparent', marginTop: 1 },
  dotOn: { backgroundColor: Colors.ink },
  fabSlot: { width: 62, alignItems: 'center', justifyContent: 'center' },
  fabHit: { width: 52, height: 52, alignItems: 'center', justifyContent: 'center' },
  fab: {
    width: 50,
    height: 50,
    borderRadius: Radius.full,
    backgroundColor: Colors.heroBg,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
    ...heroShadow,
  },
});
