import { describe, expect, it } from 'vitest';
import { NOTE_MAX, cleanNote, pileLine } from './logic';

describe('cleanNote', () => {
  it('trims and collapses whitespace', () => {
    expect(cleanNote('  flat   and \n smooth ')).toBe('flat and smooth');
  });
  it('rejects a note with nothing in it', () => {
    expect(cleanNote('')).toBeNull();
    expect(cleanNote(' \t\n ')).toBeNull();
  });
  it('caps the length without splitting an emoji', () => {
    expect(cleanNote('a'.repeat(NOTE_MAX + 5))).toBe('a'.repeat(NOTE_MAX));
    expect(cleanNote('🦦'.repeat(NOTE_MAX + 1))).toBe('🦦'.repeat(NOTE_MAX));
  });
});

describe('pileLine', () => {
  it('changes at the documented sizes', () => {
    const lines = [0, 1, 2, 9, 10].map(pileLine);
    expect(lines[2]).toBe(lines[3]);
    expect(new Set(lines).size).toBe(4);
  });
});
