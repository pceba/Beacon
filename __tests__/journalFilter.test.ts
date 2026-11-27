import { extractTopTags, filterJournalRows } from '../features/journal/journalFilter';
import { JournalRow } from '../features/journal/hooks/useJournalData';
import { JournalEntry, Note } from '../types/database';

const makeEntry = (overrides: Partial<JournalEntry>): JournalEntry => ({
  id: 'e1',
  user_id: 'u1',
  title: null,
  content: 'Contenido',
  mood_score: 4,
  tags: [],
  created_at: '2026-05-10T10:00:00Z',
  ...overrides,
});

const makeNote = (overrides: Partial<Note>): Note => ({
  id: 'n1',
  user_id: 'u1',
  title: null,
  content: 'Nota',
  created_at: '2026-05-10T11:00:00Z',
  ...overrides,
});

describe('journalFilter', () => {
  it('extracts unique top tags ordered by frequency and deduplicates per entry ignoring accents/case', () => {
    const entries = [
      makeEntry({ id: '1', tags: ['Calma', 'calma', 'entreno'] }),
      makeEntry({ id: '2', tags: ['entreno', 'lectura'] }),
      makeEntry({ id: '3', tags: ['Entreno', 'sueño'] }),
    ];

    const top = extractTopTags(entries);
    expect(top).toEqual([
      { tag: 'entreno', count: 3 },
      { tag: 'Calma', count: 1 },
      { tag: 'lectura', count: 1 },
      { tag: 'sueño', count: 1 },
    ]);
  });

  it('filters reflections and notes ignoring Spanish diacritics and case', () => {
    const rows: JournalRow[] = [
      {
        kind: 'reflection',
        id: 'reflection-1',
        entry: makeEntry({ id: '1', title: 'Mañana tranquila', content: 'Dormí genial después de correr', tags: ['sueño', 'entreno'] }),
      },
      {
        kind: 'reflection',
        id: 'reflection-2',
        entry: makeEntry({ id: '2', title: 'Trabajo', content: 'Día largo en la oficina', tags: ['foco'] }),
      },
      {
        kind: 'note',
        id: 'note-1',
        note: makeNote({ id: 'n1', title: 'Libros', content: 'Comprar edición de bolsillo #lectura' }),
      },
    ];

    expect(filterJournalRows(rows, 'sueno', null).map((r) => r.id)).toEqual(['reflection-1']);
    expect(filterJournalRows(rows, 'edicion', null).map((r) => r.id)).toEqual(['note-1']);
    expect(filterJournalRows(rows, '', 'FOCO').map((r) => r.id)).toEqual(['reflection-2']);
    expect(filterJournalRows(rows, '', 'lectura').map((r) => r.id)).toEqual(['note-1']);
  });

  it('combines search query and activeTag across feed rows', () => {
    const rows: JournalRow[] = [
      {
        kind: 'feed',
        id: 'journal-1',
        tags: ['entreno', 'calma'],
        item: { id: '1', type: 'journal', title: 'Pierna fuerte', subtitle: 'Sentadilla PR', timestamp: '10 may' },
      },
      {
        kind: 'feed',
        id: 'journal-2',
        tags: ['entreno'],
        item: { id: '2', type: 'journal', title: 'Carrera suave', subtitle: '5 km ritmo tranquilo', timestamp: '9 may' },
      },
    ];

    expect(filterJournalRows(rows, 'sentadilla', 'entreno').map((r) => r.id)).toEqual(['journal-1']);
    expect(filterJournalRows(rows, 'sentadilla', 'lectura')).toEqual([]);
  });
});
