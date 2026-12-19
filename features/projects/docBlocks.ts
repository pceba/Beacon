// Utilidades puras para bloques y checklists estilo Notion dentro de documentos de Proyectos.

export type ChecklistItem = {
  lineIndex: number;
  checked: boolean;
  text: string;
};

const CHECKLIST_RE = /^(\s*-\s*)\[([ xX])\](\s*)(.*)$/;

export const extractChecklist = (content: string): ChecklistItem[] => {
  const lines = content.split('\n');
  const items: ChecklistItem[] = [];
  lines.forEach((line, lineIndex) => {
    const match = line.match(CHECKLIST_RE);
    if (!match) return;
    items.push({
      lineIndex,
      checked: match[2].toLowerCase() === 'x',
      text: match[4].trim(),
    });
  });
  return items;
};

export const toggleChecklistLine = (content: string, lineIndex: number): string => {
  const lines = content.split('\n');
  const target = lines[lineIndex];
  if (target == null) return content;
  const match = target.match(CHECKLIST_RE);
  if (!match) return content;
  const nextMark = match[2].toLowerCase() === 'x' ? ' ' : 'x';
  lines[lineIndex] = `${match[1]}[${nextMark}]${match[3]}${match[4]}`;
  return lines.join('\n');
};

export type InsertBlockKind = 'checklist' | 'heading' | 'divider';

export const appendBlock = (content: string, kind: InsertBlockKind): string => {
  const snippet =
    kind === 'checklist' ? '- [ ] ' : kind === 'heading' ? '## ' : '---';
  if (!content.trim()) return snippet;
  const sep = content.endsWith('\n') ? '' : '\n';
  return `${content}${sep}${snippet}`;
};

export const extractProjectTags = (items: Array<{ tags?: string[] | null }>): string[] => {
  const seen = new Map<string, string>();
  items.forEach((item) => {
    (item.tags ?? []).forEach((raw) => {
      const cleaned = raw.trim().replace(/^#/, '');
      if (!cleaned) return;
      const key = cleaned.toLowerCase();
      if (!seen.has(key)) seen.set(key, cleaned);
    });
  });
  return [...seen.values()].sort((a, b) => a.localeCompare(b, 'es'));
};
