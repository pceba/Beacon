// Puente puro entre tareas de Proyectos (project_items) y tareas diarias de Hoy/Plan (tasks).

const REF_RE = /\[ref:([a-zA-Z0-9_-]+)\]/;
const PROJ_RE = /\[Proyecto:\s*([^\]]+)\]/;
const TASK_URL_PREFIX = 'task://';

export type ProjectTaskRef = {
  projectItemId: string;
  projectTitle: string | null;
};

export const buildLinkedTaskDescription = (projectTitle: string, projectItemId: string, notes?: string | null): string => {
  const cleanNotes = notes?.trim();
  const meta = `[Proyecto: ${projectTitle.trim()}] [ref:${projectItemId}]`;
  return cleanNotes ? `${cleanNotes}\n\n${meta}` : meta;
};

export const parseProjectRef = (description: string | null | undefined): ProjectTaskRef | null => {
  if (!description) return null;
  const refMatch = description.match(REF_RE);
  if (!refMatch) return null;
  const projMatch = description.match(PROJ_RE);
  return {
    projectItemId: refMatch[1],
    projectTitle: projMatch?.[1]?.trim() || null,
  };
};

export const stripProjectRef = (description: string | null | undefined): string => {
  if (!description) return '';
  return description.replace(PROJ_RE, '').replace(REF_RE, '').trim();
};

export const taskUrlOf = (taskId: string): string => `${TASK_URL_PREFIX}${taskId}`;

export const parseLinkedTaskId = (url: string | null | undefined): string | null => {
  if (!url || !url.startsWith(TASK_URL_PREFIX)) return null;
  const id = url.slice(TASK_URL_PREFIX.length).trim();
  return id || null;
};
