import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { getStored, setStored } from '../lib/storage';
import { openToday } from '../navigation/navigationRef';
import { keyOf } from '../utils/dates';
import { parseReminderTime, planReminderSlot, ReminderKey, ReminderProgress } from './reminderPlanner';

export type { ReminderKey, ReminderProgress };

const KEY = 'lifepp_reminders';
const CHANNEL = 'lifepp';

export type ReminderSlot = { enabled: boolean; time: string };

export type ReminderSettings = {
  water: ReminderSlot;
  habits: ReminderSlot;
  tasks: ReminderSlot;
  weekly: ReminderSlot;
};

const COPY = {
  water: { id: 'lifepp-water', title: 'Bebe agua' },
  habits: { id: 'lifepp-habits', title: 'Te quedan hábitos por marcar' },
  tasks: { id: 'lifepp-tasks', title: 'Mira tus tareas de hoy' },
  weekly: { id: 'lifepp-weekly', title: 'Tu semana en Beacon', body: 'Ya tienes el resumen de la semana.' },
} as const;

const defaultReminders: ReminderSettings = {
  water: { enabled: false, time: '17:00' },
  habits: { enabled: false, time: '21:30' },
  tasks: { enabled: false, time: '09:00' },
  weekly: { enabled: false, time: '19:00' },
};

const keys: readonly ReminderKey[] = ['water', 'habits', 'tasks', 'weekly'];

let lastProgress: { dayKey: string; progress: ReminderProgress } | null = null;
let lastReconciledSignature: string | null = null;
let queue: Promise<void> = Promise.resolve();

const enqueue = (task: () => Promise<void>) => {
  queue = queue.then(task, task);
  return queue;
};

if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
}

const normalize = (raw: Partial<ReminderSettings> | null): ReminderSettings => {
  const next = { ...defaultReminders };
  for (const key of keys) {
    const slot = raw?.[key];
    if (!slot) continue;
    const time = parseReminderTime(slot.time ?? '')?.label ?? defaultReminders[key].time;
    next[key] = { enabled: slot.enabled === true, time };
  }
  return next;
};

export const getReminders = async (): Promise<ReminderSettings> => {
  const raw = await getStored(KEY);
  if (!raw) return defaultReminders;
  try {
    return normalize(JSON.parse(raw) as Partial<ReminderSettings>);
  } catch {
    return defaultReminders;
  }
};

export const getCachedReminderProgress = (): ReminderProgress | null => {
  if (!lastProgress) return null;
  return lastProgress.dayKey === keyOf(new Date()) ? lastProgress.progress : null;
};

const ensureChannel = async () => {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(CHANNEL, {
    name: 'Recordatorios',
    importance: Notifications.AndroidImportance.DEFAULT,
  });
};

const ensurePermission = async () => {
  if (Platform.OS === 'web') return false;
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  const asked = await Notifications.requestPermissionsAsync();
  return asked.granted;
};

const scheduleAll = async (settings: ReminderSettings, progress?: ReminderProgress | null) => {
  if (Platform.OS === 'web') return;
  await ensureChannel();
  const now = new Date();
  for (const key of keys) {
    const spec = COPY[key];
    const slot = settings[key];
    const plan = planReminderSlot({
      key,
      baseId: spec.id,
      enabled: slot.enabled,
      time: slot.time,
      progress,
      now,
    });
    for (const id of plan.cancelIds) {
      await Notifications.cancelScheduledNotificationAsync(id).catch(() => undefined);
    }
    for (const item of plan.schedule) {
      const content = { title: spec.title, body: 'body' in spec ? spec.body : undefined, data: { screen: 'Today' } };
      if (item.kind === 'weekly') {
        await Notifications.scheduleNotificationAsync({
          identifier: item.id,
          content,
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
            weekday: item.weekday,
            hour: item.hour,
            minute: item.minute,
            channelId: CHANNEL,
          },
        });
      } else if (item.kind === 'daily') {
        await Notifications.scheduleNotificationAsync({
          identifier: item.id,
          content,
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DAILY,
            hour: item.hour,
            minute: item.minute,
            channelId: CHANNEL,
          },
        });
      } else {
        await Notifications.scheduleNotificationAsync({
          identifier: item.id,
          content,
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date: item.date,
            channelId: CHANNEL,
          },
        });
      }
    }
  }
};

export const applyReminders = async (settings: ReminderSettings) => {
  const normalized = normalize(settings);
  if (Object.values(normalized).some((slot) => slot.enabled)) {
    const granted = await ensurePermission();
    if (!granted) return null;
  }
  await setStored(KEY, JSON.stringify(normalized));
  lastReconciledSignature = null;
  const progress = getCachedReminderProgress();
  await enqueue(() => scheduleAll(normalized, progress));
  return normalized;
};

export const syncReminders = async () => {
  const settings = await getReminders();
  if (Platform.OS === 'web') return;
  if (!Object.values(settings).some((slot) => slot.enabled)) return;
  const current = await Notifications.getPermissionsAsync();
  if (!current.granted) return;
  await enqueue(() => scheduleAll(settings, getCachedReminderProgress()));
};

// Reconcilia los avisos con el progreso real de hoy: si ya cumpliste agua, hábitos o tareas
// antes de la hora del recordatorio, se omite hoy y se mantiene para los días siguientes.
export const reconcileReminders = (dayKey: string, progress: ReminderProgress) => {
  lastProgress = { dayKey, progress };
  if (Platform.OS === 'web') return;
  const signature = `${dayKey}|${progress.waterDone ? 1 : 0}|${progress.habitsDone ? 1 : 0}|${progress.tasksDone ? 1 : 0}`;
  if (signature === lastReconciledSignature) return;
  lastReconciledSignature = signature;

  void enqueue(async () => {
    try {
      const settings = await getReminders();
      if (!settings.water.enabled && !settings.habits.enabled && !settings.tasks.enabled) return;
      const current = await Notifications.getPermissionsAsync();
      if (!current.granted) return;
      await scheduleAll(settings, progress);
    } catch (error) {
      lastReconciledSignature = null;
      console.error(error);
    }
  });
};

const goToToday = () => {
  if (openToday()) return;
  const timer = setInterval(() => {
    if (openToday()) clearInterval(timer);
  }, 150);
  setTimeout(() => clearInterval(timer), 3000);
};

const openedFromReminder = (response: Notifications.NotificationResponse | null) =>
  response?.notification.request.content.data?.screen === 'Today';

export const bindReminderOpen = () => {
  if (Platform.OS === 'web') return () => undefined;
  const sub = Notifications.addNotificationResponseReceivedListener((response) => {
    if (openedFromReminder(response)) goToToday();
  });
  Notifications.getLastNotificationResponseAsync()
    .then((response) => {
      if (!openedFromReminder(response) || !response) return;
      if (Date.now() - response.notification.date > 15_000) return;
      goToToday();
    })
    .catch((error) => console.error(error));
  return () => sub.remove();
};
