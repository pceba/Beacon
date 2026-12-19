import { Project, ProjectItem, ProjectItemSource, ProjectItemStatus, ProjectStatus } from '../../types/database';
import { SUPABASE_URL } from '../../constants/supabase';

export const PROJECT_STATUS_LABELS: Record<ProjectStatus, string> = {
  active: 'Activo',
  paused: 'En pausa',
  done: 'Completado',
  archived: 'Archivado',
};

export const TASK_STATUS_LABELS: Record<ProjectItemStatus, string> = {
  todo: 'Pendiente',
  doing: 'En curso',
  done: 'Hecho',
};

export const SOURCE_LABELS: Record<ProjectItemSource, string> = {
  manual: 'Manual',
  claude: 'Claude',
  webhook: 'Webhook',
  github: 'GitHub',
  notion: 'Notion',
  web: 'Web',
};

export const PROJECT_ACCENTS = ['#0E121A', '#334155', '#136D42', '#9A3412', '#1D4ED8', '#57534E'] as const;

export const nextProjectStatus = (status: ProjectStatus): ProjectStatus => {
  if (status === 'active') return 'paused';
  if (status === 'paused') return 'done';
  return 'active';
};

export const nextTaskStatus = (status: ProjectItemStatus): ProjectItemStatus => {
  if (status === 'todo') return 'doing';
  if (status === 'doing') return 'done';
  return 'todo';
};

export type ProjectSummary = {
  docs: number;
  tasksTotal: number;
  tasksDone: number;
  tasksPct: number;
  links: number;
  intakes: number;
  pinnedCount: number;
  latestExternal: ProjectItem | null;
};

export const summarizeProject = (items: ProjectItem[]): ProjectSummary => {
  let docs = 0;
  let tasksTotal = 0;
  let tasksDone = 0;
  let links = 0;
  let intakes = 0;
  let pinnedCount = 0;
  let latestExternal: ProjectItem | null = null;

  items.forEach((item) => {
    if (item.pinned) pinnedCount += 1;
    if (item.kind === 'doc') docs += 1;
    else if (item.kind === 'task') {
      tasksTotal += 1;
      if (item.status === 'done') tasksDone += 1;
    } else if (item.kind === 'link') links += 1;
    else if (item.kind === 'intake') intakes += 1;

    if (item.source !== 'manual') {
      if (!latestExternal || item.updated_at > latestExternal.updated_at) {
        latestExternal = item;
      }
    }
  });

  const tasksPct = tasksTotal > 0 ? Math.round((tasksDone / tasksTotal) * 100) : 0;
  return { docs, tasksTotal, tasksDone, tasksPct, links, intakes, pinnedCount, latestExternal };
};

const normalize = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

export const filterProjects = (
  projects: Project[],
  itemsByProject: Map<string, ProjectItem[]>,
  scope: 'active' | 'all',
  query: string,
): Project[] => {
  const q = normalize(query);
  return projects.filter((project) => {
    if (scope === 'active' && (project.status === 'archived' || project.status === 'done')) return false;
    if (!q) return true;
    const items = itemsByProject.get(project.id) ?? [];
    const hay = normalize(
      [project.title, project.summary ?? '', ...items.map((i) => `${i.title} ${i.content ?? ''} ${(i.tags ?? []).join(' ')}`)].join(' '),
    );
    return hay.includes(q);
  });
};

export const buildMcpPrompt = (project: Project): string =>
  `En Beacon, consulta el proyecto "${project.title}" (id: ${project.id}) usando get_project y añade ahí un documento o resumen con add_project_item.`;

export const buildWebhookSnippet = (project: Project): string => {
  const endpoint = `${SUPABASE_URL}/functions/v1/lifepp-mcp?webhook=1`;
  const payload = {
    project_id: project.id,
    kind: 'intake',
    title: 'Resumen automático',
    content: 'Información traída desde servicio externo',
    source: 'webhook',
    tags: ['auto'],
  };
  return `POST ${endpoint}\nAuthorization: Bearer <TU_TOKEN_LPP>\nContent-Type: application/json\n\n${JSON.stringify(payload, null, 2)}`;
};
