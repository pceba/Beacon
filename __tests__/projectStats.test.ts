import { appendBlock, extractChecklist, extractProjectTags, toggleChecklistLine } from '../features/projects/docBlocks';
import {
  buildMcpPrompt,
  buildWebhookSnippet,
  filterProjects,
  nextProjectStatus,
  nextTaskStatus,
  summarizeProject,
} from '../features/projects/projectStats';
import { Project, ProjectItem } from '../types/database';

const makeProject = (overrides: Partial<Project>): Project => ({
  id: 'p1',
  user_id: 'u1',
  title: 'Beacon App',
  summary: 'App personal',
  status: 'active',
  accent: '#0E121A',
  pinned: false,
  created_at: '2026-10-01T10:00:00Z',
  updated_at: '2026-10-10T10:00:00Z',
  ...overrides,
});

const makeItem = (overrides: Partial<ProjectItem>): ProjectItem => ({
  id: 'i1',
  user_id: 'u1',
  project_id: 'p1',
  kind: 'doc',
  title: 'Roadmap',
  content: 'Notas',
  url: null,
  source: 'manual',
  status: 'todo',
  tags: [],
  pinned: false,
  created_at: '2026-10-01T10:00:00Z',
  updated_at: '2026-10-10T10:00:00Z',
  ...overrides,
});

describe('projectStats', () => {
  it('summarizes docs, tasks progress, links, intakes and latest external item', () => {
    const items = [
      makeItem({ id: '1', kind: 'doc', pinned: true }),
      makeItem({ id: '2', kind: 'task', status: 'done' }),
      makeItem({ id: '3', kind: 'task', status: 'doing' }),
      makeItem({ id: '4', kind: 'link', url: 'https://github.com/test', source: 'github', updated_at: '2026-10-09T10:00:00Z' }),
      makeItem({ id: '5', kind: 'intake', source: 'claude', title: 'Resumen IA', updated_at: '2026-10-11T10:00:00Z' }),
    ];

    const stats = summarizeProject(items);
    expect(stats.docs).toBe(1);
    expect(stats.tasksTotal).toBe(2);
    expect(stats.tasksDone).toBe(1);
    expect(stats.tasksPct).toBe(50);
    expect(stats.links).toBe(1);
    expect(stats.intakes).toBe(1);
    expect(stats.pinnedCount).toBe(1);
    expect(stats.latestExternal?.id).toBe('5');
  });

  it('cycles project and task statuses predictably', () => {
    expect(nextProjectStatus('active')).toBe('paused');
    expect(nextProjectStatus('paused')).toBe('done');
    expect(nextProjectStatus('done')).toBe('active');
    expect(nextTaskStatus('todo')).toBe('doing');
    expect(nextTaskStatus('doing')).toBe('done');
    expect(nextTaskStatus('done')).toBe('todo');
  });

  it('filters projects by scope and searches across nested item titles/tags', () => {
    const p1 = makeProject({ id: 'p1', title: 'Beacon', status: 'active' });
    const p2 = makeProject({ id: 'p2', title: 'Antiguo', status: 'archived' });
    const byProj = new Map<string, ProjectItem[]>([
      ['p1', [makeItem({ project_id: 'p1', title: 'Integración MCP', tags: ['claude'] })]],
    ]);

    expect(filterProjects([p1, p2], byProj, 'active', '').map((p) => p.id)).toEqual(['p1']);
    expect(filterProjects([p1, p2], byProj, 'all', '').map((p) => p.id)).toEqual(['p1', 'p2']);
    expect(filterProjects([p1, p2], byProj, 'active', 'integracion').map((p) => p.id)).toEqual(['p1']);
    expect(filterProjects([p1, p2], byProj, 'active', 'claude').map((p) => p.id)).toEqual(['p1']);
  });

  it('builds MCP prompt and Webhook snippet with project id', () => {
    const p = makeProject({ id: 'proj-123', title: 'Inversiones' });
    expect(buildMcpPrompt(p)).toContain('proj-123');
    expect(buildMcpPrompt(p)).toContain('Inversiones');
    expect(buildWebhookSnippet(p)).toContain('lifepp-mcp?webhook=1');
    expect(buildWebhookSnippet(p)).toContain('proj-123');
  });

  it('parses, toggles and appends Notion-style checklist blocks and extracts tags', () => {
    let doc = appendBlock('', 'heading') + 'Roadmap';
    doc = appendBlock(doc, 'checklist') + 'Definir API';
    doc = appendBlock(doc, 'checklist') + 'Publicar APK';
    doc = appendBlock(doc, 'divider');

    const items = extractChecklist(doc);
    expect(items).toHaveLength(2);
    expect(items[0]).toEqual({ lineIndex: 1, checked: false, text: 'Definir API' });

    const toggled = toggleChecklistLine(doc, 1);
    expect(extractChecklist(toggled)[0].checked).toBe(true);
    expect(extractChecklist(toggled)[1].checked).toBe(false);

    expect(extractProjectTags([{ tags: ['API', 'diseño'] }, { tags: ['api', '#roadmap'] }])).toEqual(['API', 'diseño', 'roadmap']);
  });
});
