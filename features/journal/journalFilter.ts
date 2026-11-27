import { JournalEntry } from '../../types/database';
import { JournalRow } from './hooks/useJournalData';

export type TagCount = { tag: string; count: number };

const normalize = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

export const extractTopTags = (entries: JournalEntry[], limit = 12): TagCount[] => {
  const counts = new Map<string, { label: string; count: number }>();
  entries.forEach((entry) => {
    const seen = new Set<string>();
    (entry.tags ?? []).forEach((raw) => {
      const cleaned = raw.trim();
      if (!cleaned) return;
      const key = normalize(cleaned);
      if (!key || seen.has(key)) return;
      seen.add(key);
      const existing = counts.get(key);
      if (existing) existing.count += 1;
      else counts.set(key, { label: cleaned, count: 1 });
    });
  });

  return [...counts.values()]
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'es'))
    .slice(0, limit)
    .map(({ label, count }) => ({ tag: label, count }));
};

export const matchesTag = (tags: string[] | null | undefined, activeTag: string): boolean => {
  const target = normalize(activeTag);
  if (!target) return true;
  return (tags ?? []).some((tag) => normalize(tag) === target);
};

export const filterJournalRows = (rows: JournalRow[], query: string, activeTag: string | null): JournalRow[] => {
  const q = normalize(query);
  const tag = activeTag ? normalize(activeTag) : '';
  if (!q && !tag) return rows;

  return rows.filter((row) => {
    if (row.kind === 'reflection') {
      if (tag && !matchesTag(row.entry.tags, tag)) return false;
      if (!q) return true;
      const hay = normalize([row.entry.title ?? '', row.entry.content, ...(row.entry.tags ?? [])].join(' '));
      return hay.includes(q);
    }
    if (row.kind === 'note') {
      if (tag) {
        const hay = normalize(`${row.note.title ?? ''} ${row.note.content}`);
        if (!hay.includes(`#${tag}`)) return false;
      }
      if (!q) return true;
      const hay = normalize(`${row.note.title ?? ''} ${row.note.content}`);
      return hay.includes(q);
    }
    // feed row
    if (tag) {
      if (row.tags) {
        if (!matchesTag(row.tags, tag)) return false;
      } else {
        const hay = normalize(`${row.item.title} ${row.item.subtitle ?? ''}`);
        if (!hay.includes(`#${tag}`)) return false;
      }
    }
    if (!q) return true;
    const hay = normalize([row.item.title, row.item.subtitle ?? '', ...(row.tags ?? [])].join(' '));
    return hay.includes(q);
  });
};
