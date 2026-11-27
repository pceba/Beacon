import { NavigatorScreenParams } from '@react-navigation/native';

export type LogStackParamList = {
  LogMealScreen: { logId?: string; fromToday?: boolean } | undefined;
  LogWorkoutScreen: { fromToday?: boolean } | undefined;
  WorkoutDetailScreen: { workoutId: string; fromToday?: boolean; mode?: 'live' | 'edit' };
  RoutineEditorScreen: { templateId?: string; fromWorkoutId?: string } | undefined;
  WorkoutHistoryScreen: undefined;
  LogSleepScreen: { sleepId?: string; fromToday?: boolean } | undefined;
  LogBodyScreen: { metricId?: string } | undefined;
};

export type PlanStackParamList = {
  PlanHomeScreen: undefined;
  // Crear: date ('yyyy-MM-dd') y time ('HH:mm') rellenan el formulario.
  EventDetailScreen: { eventId?: string; date?: string; time?: string } | undefined;
};

export type MainTabParamList = {
  Today: undefined;
  Plan: NavigatorScreenParams<PlanStackParamList> | undefined;
  Journal: undefined;
  Stats: undefined;
};

export type RootStackParamList = {
  MainTabs: NavigatorScreenParams<MainTabParamList> | undefined;
  AddHabitModal: { habitId?: string } | undefined;
  AddReflectionModal: { entryId?: string } | undefined;
  AddNoteModal: { noteId?: string } | undefined;
  AddTaskModal: { taskId?: string; date?: string } | undefined;
  SettingsScreen: undefined;
  ExerciseProgressScreen: { exerciseKey: string };
} & LogStackParamList;
