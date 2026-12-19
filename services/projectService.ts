import { supabase } from '../lib/supabase';
import { Project, ProjectItem, ProjectItemKind, ProjectItemSource, ProjectItemStatus, ProjectStatus } from '../types/database';

export const getProjects = async (userId: string): Promise<Project[]> => {
  const { data, error } = await supabase
    .from('projects')
    .select('*')
    .eq('user_id', userId)
    .order('updated_at', { ascending: false });
  if (error) throw error;
  return ((data ?? []) as Project[]).sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updated_at.localeCompare(a.updated_at));
};

export const getProjectById = async (userId: string, projectId: string): Promise<Project | null> => {
  const { data, error } = await supabase
    .from('projects')
    .select('*')
    .eq('user_id', userId)
    .eq('id', projectId)
    .maybeSingle();
  if (error) throw error;
  return (data as Project | null) ?? null;
};

export const createProject = async (
  userId: string,
  input: { title: string; summary?: string | null; status?: ProjectStatus; accent?: string },
): Promise<Project> => {
  const now = new Date().toISOString();
  const { data, error } = await supabase
    .from('projects')
    .insert({
      user_id: userId,
      title: input.title.trim(),
      summary: input.summary?.trim() || null,
      status: input.status ?? 'active',
      accent: input.accent ?? '#0E121A',
      pinned: false,
      created_at: now,
      updated_at: now,
    })
    .select()
    .single();
  if (error) throw error;
  return data as Project;
};

export const updateProject = async (
  userId: string,
  projectId: string,
  patch: Partial<Pick<Project, 'title' | 'summary' | 'status' | 'accent' | 'pinned'>>,
): Promise<Project> => {
  const { data, error } = await supabase
    .from('projects')
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq('user_id', userId)
    .eq('id', projectId)
    .select()
    .single();
  if (error) throw error;
  return data as Project;
};

export const deleteProject = async (userId: string, projectId: string): Promise<void> => {
  const { error } = await supabase.from('projects').delete().eq('user_id', userId).eq('id', projectId);
  if (error) throw error;
};

export const getProjectItems = async (userId: string, projectId?: string | null): Promise<ProjectItem[]> => {
  let query = supabase
    .from('project_items')
    .select('*')
    .eq('user_id', userId)
    .order('updated_at', { ascending: false });

  if (projectId === null) {
    query = query.is('project_id', null);
  } else if (typeof projectId === 'string') {
    query = query.eq('project_id', projectId);
  }

  const { data, error } = await query;
  if (error) throw error;
  return ((data ?? []) as ProjectItem[]).sort(
    (a, b) => Number(b.pinned) - Number(a.pinned) || b.updated_at.localeCompare(a.updated_at),
  );
};

export const getProjectItemById = async (userId: string, itemId: string): Promise<ProjectItem | null> => {
  const { data, error } = await supabase
    .from('project_items')
    .select('*')
    .eq('user_id', userId)
    .eq('id', itemId)
    .maybeSingle();
  if (error) throw error;
  return (data as ProjectItem | null) ?? null;
};

export const createProjectItem = async (
  userId: string,
  input: {
    project_id: string | null;
    kind: ProjectItemKind;
    title: string;
    content?: string | null;
    url?: string | null;
    source?: ProjectItemSource;
    status?: ProjectItemStatus;
    tags?: string[];
    pinned?: boolean;
  },
): Promise<ProjectItem> => {
  const now = new Date().toISOString();
  const { data, error } = await supabase
    .from('project_items')
    .insert({
      user_id: userId,
      project_id: input.project_id,
      kind: input.kind,
      title: input.title.trim(),
      content: input.content?.trim() || null,
      url: input.url?.trim() || null,
      source: input.source ?? 'manual',
      status: input.status ?? 'todo',
      tags: input.tags ?? [],
      pinned: input.pinned ?? false,
      created_at: now,
      updated_at: now,
    })
    .select()
    .single();
  if (error) throw error;
  if (input.project_id) {
    void supabase.from('projects').update({ updated_at: now }).eq('user_id', userId).eq('id', input.project_id);
  }
  return data as ProjectItem;
};

export const updateProjectItem = async (
  userId: string,
  itemId: string,
  patch: Partial<Pick<ProjectItem, 'project_id' | 'kind' | 'title' | 'content' | 'url' | 'source' | 'status' | 'tags' | 'pinned'>>,
): Promise<ProjectItem> => {
  const now = new Date().toISOString();
  const { data, error } = await supabase
    .from('project_items')
    .update({ ...patch, updated_at: now })
    .eq('user_id', userId)
    .eq('id', itemId)
    .select()
    .single();
  if (error) throw error;
  return data as ProjectItem;
};

export const deleteProjectItem = async (userId: string, itemId: string): Promise<void> => {
  const { error } = await supabase.from('project_items').delete().eq('user_id', userId).eq('id', itemId);
  if (error) throw error;
};
