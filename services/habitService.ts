import { supabase } from '../lib/supabase';
import { Habit, HabitLog } from '../types/database';
import { keyOf } from '../utils/dates';
import { Range } from './range';

export const getHabits = async (userId: string): Promise<Habit[]> => {
  const { data, error } = await supabase.from('habits').select('*').eq('user_id', userId).order('created_at', { ascending: true });
  if (error) throw error;
  return (data ?? []) as Habit[];
};

export const getHabitById = async (userId: string, id: string): Promise<Habit | null> => {
  const { data, error } = await supabase.from('habits').select('*').eq('user_id', userId).eq('id', id).maybeSingle();
  if (error) throw error;
  return (data as Habit | null) ?? null;
};

export const createHabit = async (
  userId: string,
  payload: Omit<Habit, 'id' | 'user_id' | 'created_at'>,
): Promise<Habit> => {
  const { data, error } = await supabase.from('habits').insert({ user_id: userId, ...payload }).select('*').single();
  if (error) throw error;
  return data as Habit;
};

export const updateHabit = async (
  userId: string,
  id: string,
  payload: Partial<Omit<Habit, 'id' | 'user_id' | 'created_at'>>,
): Promise<Habit> => {
  const { data, error } = await supabase.from('habits').update(payload).eq('user_id', userId).eq('id', id).select('*').single();
  if (error) throw error;
  return data as Habit;
};

export const deleteHabit = async (userId: string, id: string): Promise<void> => {
  const { error } = await supabase.from('habits').delete().eq('user_id', userId).eq('id', id);
  if (error) throw error;
};

// range acota log_date ('yyyy-MM-dd').
export const getHabitLogs = async (userId: string, range?: Range): Promise<HabitLog[]> => {
  let query = supabase.from('habit_logs').select('*').eq('user_id', userId);
  if (range?.from) query = query.gte('log_date', range.from);
  if (range?.to) query = query.lte('log_date', range.to);
  const { data, error } = await query.order('log_date', { ascending: false });
  if (error) throw error;
  return (data ?? []) as HabitLog[];
};

const logHabit = async (
  userId: string,
  payload: Omit<HabitLog, 'id' | 'user_id'>,
): Promise<HabitLog> => {
  const { data, error } = await supabase
    .from('habit_logs')
    .upsert({ user_id: userId, ...payload }, { onConflict: 'habit_id,log_date' })
    .select('*')
    .single();
  if (error) throw error;
  return data as HabitLog;
};

export const setHabitCompleted = async (
  userId: string,
  habitId: string,
  date: Date,
  completed = true,
): Promise<HabitLog> => {
  const logDate = keyOf(date);
  const { data: existing, error: existingError } = await supabase
    .from('habit_logs')
    .select('*')
    .eq('user_id', userId)
    .eq('habit_id', habitId)
    .eq('log_date', logDate)
    .maybeSingle();
  if (existingError) throw existingError;
  return logHabit(userId, {
    habit_id: habitId,
    log_date: logDate,
    completed,
    notes: existing?.notes ?? null,
  });
};

export const toggleHabit = async (userId: string, habitId: string, date: Date): Promise<HabitLog> => {
  const logDate = keyOf(date);
  const { data: existing, error: existingError } = await supabase
    .from('habit_logs')
    .select('*')
    .eq('user_id', userId)
    .eq('habit_id', habitId)
    .eq('log_date', logDate)
    .maybeSingle();
  if (existingError) throw existingError;
  return logHabit(userId, {
    habit_id: habitId,
    log_date: logDate,
    completed: !existing?.completed,
    notes: existing?.notes ?? null,
  });
};
