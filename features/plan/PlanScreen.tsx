import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { NavigationProp, useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { InlineError } from '../../components/ui/InlineError';
import { Colors } from '../../constants/colors';
import { Spacing } from '../../constants/spacing';
import { useDayKey } from '../../hooks/useDayKey';
import { selection } from '../../lib/haptics';
import { useMachine } from '../../lib/machine';
import { getStored, setStored } from '../../lib/storage';
import { Task } from '../../types/database';
import { PlanStackParamList, RootStackParamList } from '../../types/navigation';
import { fromKey, keyOf, timeOf } from '../../utils/dates';
import { monthDay } from '../../utils/labels';
import { AddChoiceSheet } from './components/AddChoiceSheet';
import { DayView } from './components/DayView';
import { ListView } from './components/ListView';
import { MonthView } from './components/MonthView';
import { PlanHeader } from './components/PlanHeader';
import { WeekView } from './components/WeekView';
import { usePlanData } from './hooks/usePlanData';
import { useTaskActions } from './hooks/useTaskActions';
import { planNavigationMachine } from './planNavigationMachine';
import { creationDay, isAnchorAtToday, isPlanView, monthAt, periodRange, periodTitle, PlanView, weekAt } from './planPeriods';

const VIEW_KEY = 'lifepp_plan_view';

type Nav = NavigationProp<PlanStackParamList & Pick<RootStackParamList, 'AddTaskModal'>>;

// Plan como calendario (DESIGN.md §8): Mes · Semana · Día · Lista.
export const PlanScreen = () => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<Nav>();
  const today = useDayKey();
  // Ancla fija de los pagers: sus páginas se cuentan desde el día en que se abrió Plan.
  const [origin] = useState(() => fromKey(keyOf(new Date())));
  const { state, send } = useMachine(planNavigationMachine, { origin, today });
  const actions = useTaskActions();

  useEffect(() => {
    let active = true;
    getStored(VIEW_KEY)
      .then((stored) => {
        if (active) send({ type: 'HYDRATED', view: isPlanView(stored) ? stored : 'month' });
      })
      .catch((error) => {
        console.error(error);
        if (active) send({ type: 'HYDRATED', view: 'month' });
      });
    return () => {
      active = false;
    };
  }, [send]);

  const { phase, view, selected, monthIndex, weekIndex, addSheetOpen } = state;
  const anchor = useMemo(() => {
    if (view === 'month') return monthAt(monthIndex, origin);
    if (view === 'week') return weekAt(weekIndex, origin);
    return fromKey(selected);
  }, [monthIndex, origin, selected, view, weekIndex]);
  const range = useMemo(() => periodRange(view, anchor), [anchor, view]);
  const title = useMemo(() => periodTitle(view, anchor), [anchor, view]);
  const atToday = useMemo(() => isAnchorAtToday(view, anchor, today), [anchor, today, view]);
  const data = usePlanData(range, view === 'day' || view === 'list');

  const persistView = useCallback((next: PlanView) => {
    void setStored(VIEW_KEY, next).catch((error) => console.error(error));
  }, []);

  const changeView = useCallback(
    (next: PlanView) => {
      send({ type: 'CHANGE_VIEW', view: next });
      persistView(next);
    },
    [persistView, send],
  );

  const goToday = useCallback(() => {
    selection();
    send({ type: 'SELECT_DAY', key: today });
  }, [send, today]);

  const onMonthIndex = useCallback(
    (index: number) => {
      selection();
      send({ type: 'SET_MONTH_INDEX', index });
    },
    [send],
  );

  const onWeekIndex = useCallback(
    (index: number) => {
      selection();
      send({ type: 'SET_WEEK_INDEX', index });
    },
    [send],
  );

  const openDay = useCallback(
    (key: string) => {
      selection();
      send({ type: 'OPEN_DAY', key });
      persistView('day');
    },
    [persistView, send],
  );

  const pickDay = useCallback(
    (key: string) => {
      selection();
      send({ type: 'SELECT_DAY', key });
    },
    [send],
  );

  const shiftDay = useCallback(
    (direction: -1 | 1) => {
      selection();
      send({ type: 'SHIFT_DAYS', days: direction });
    },
    [send],
  );

  const shiftWeek = useCallback(
    (direction: -1 | 1) => {
      selection();
      send({ type: 'SHIFT_DAYS', days: direction * 7 });
    },
    [send],
  );

  const openEvent = useCallback((eventId: string) => navigation.navigate('EventDetailScreen', { eventId }), [navigation]);
  const openEditTask = useCallback((task: Task) => navigation.navigate('AddTaskModal', { taskId: task.id }), [navigation]);
  const createAt = useCallback(
    (date: string, minutes: number) => navigation.navigate('EventDetailScreen', { date, time: timeOf(minutes) }),
    [navigation],
  );

  const newDay = creationDay(view, anchor, selected);
  const openAdd = useCallback(() => send({ type: 'OPEN_ADD' }), [send]);
  const closeAdd = useCallback(() => send({ type: 'CLOSE_ADD' }), [send]);
  const addEvent = useCallback(() => {
    send({ type: 'CLOSE_ADD' });
    navigation.navigate('EventDetailScreen', { date: newDay });
  }, [navigation, newDay, send]);
  const addTask = useCallback(() => {
    send({ type: 'CLOSE_ADD' });
    navigation.navigate('AddTaskModal', { date: newDay });
  }, [navigation, newDay, send]);

  return (
    <View style={[styles.screen, { paddingTop: insets.top + Spacing.lg }]}>
      <PlanHeader title={title} view={view} isAtToday={atToday} onView={changeView} onToday={goToday} onAdd={openAdd} />
      {data.failed ? (
        <View style={styles.error}>
          <InlineError title="No se ha podido cargar el plan" body="Revisa la conexión y vuelve a intentarlo." onRetry={() => void data.refetch()} />
        </View>
      ) : null}
      <View style={styles.body}>
        {phase === 'ready' && view === 'month' ? (
          <MonthView
            index={monthIndex}
            todayDate={origin}
            buckets={data.buckets}
            today={today}
            selected={selected}
            onIndexChange={onMonthIndex}
            onDay={openDay}
          />
        ) : null}
        {phase === 'ready' && view === 'week' ? (
          <WeekView
            index={weekIndex}
            todayDate={origin}
            buckets={data.buckets}
            onIndexChange={onWeekIndex}
            onSlot={createAt}
            onEvent={openEvent}
            onDay={openDay}
            onRefresh={data.refetch}
          />
        ) : null}
        {phase === 'ready' && view === 'day' ? (
          <DayView
            selected={selected}
            buckets={data.buckets}
            openTasks={data.openTasks}
            actions={actions}
            onShiftDay={shiftDay}
            onSlot={createAt}
            onEvent={openEvent}
            onEditTask={openEditTask}
            onRefresh={data.refetch}
          />
        ) : null}
        {phase === 'ready' && view === 'list' ? (
          <ListView
            selected={selected}
            today={today}
            buckets={data.buckets}
            openTasks={data.openTasks}
            actions={actions}
            onSelect={pickDay}
            onShiftWeek={shiftWeek}
            onEvent={openEvent}
            onEditTask={openEditTask}
            onRefresh={data.refetch}
          />
        ) : null}
      </View>
      <AddChoiceSheet
        visible={addSheetOpen}
        dayLabel={monthDay(fromKey(newDay))}
        onEvent={addEvent}
        onTask={addTask}
        onClose={closeAdd}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.bg },
  body: { flex: 1 },
  error: { paddingHorizontal: Spacing.lg },
});
