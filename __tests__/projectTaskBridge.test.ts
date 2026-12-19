import {
  buildLinkedTaskDescription,
  parseLinkedTaskId,
  parseProjectRef,
  stripProjectRef,
  taskUrlOf,
} from '../features/projects/projectTaskBridge';

describe('projectTaskBridge', () => {
  it('encodes and parses project reference in daily task descriptions', () => {
    const desc = buildLinkedTaskDescription('Beacon App', 'item-42', 'Revisar flujo de cámara');
    expect(parseProjectRef(desc)).toEqual({
      projectItemId: 'item-42',
      projectTitle: 'Beacon App',
    });
    expect(stripProjectRef(desc)).toBe('Revisar flujo de cámara');
  });

  it('handles tasks without notes or without project references', () => {
    const desc = buildLinkedTaskDescription('Inversiones', 'abc_1');
    expect(parseProjectRef(desc)).toEqual({ projectItemId: 'abc_1', projectTitle: 'Inversiones' });
    expect(stripProjectRef(desc)).toBe('');
    expect(parseProjectRef('Tarea normal sin proyecto')).toBeNull();
    expect(parseProjectRef(null)).toBeNull();
  });

  it('encodes and parses linked task URLs on project items', () => {
    expect(taskUrlOf('task-99')).toBe('task://task-99');
    expect(parseLinkedTaskId('task://task-99')).toBe('task-99');
    expect(parseLinkedTaskId('https://github.com/foo')).toBeNull();
    expect(parseLinkedTaskId(null)).toBeNull();
  });
});
