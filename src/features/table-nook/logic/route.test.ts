import { describe, expect, it } from 'vitest';
import { aliasPath, placeOf } from './route';

const known = (id: string): boolean => id === 'table-go';

describe('addresses', () => {
  it('opens tabs and sheets', () => {
    expect(placeOf('/', known)).toEqual({ tab: 'shelf' });
    expect(placeOf('/matches', known)).toEqual({ tab: 'matches' });
    expect(placeOf('/records/table-go', known)).toEqual({ tab: 'records', game: 'table-go' });
    expect(placeOf('/passport/table-go', known)).toEqual({ tab: 'passport', game: 'table-go' });
  });

  it('knows what it does not have', () => {
    for (const path of ['/night', '/records/table-gone', '/records/trophy/board', '/matches/table-go', '/nonsense', '/toString']) expect(placeOf(path, known)).toBeNull();
  });

  it('translates the tab alias', () => {
    expect([null, 'shelf', 'matches', 'records', 'passport', 'night', 'constructor'].map(aliasPath)).toEqual(
      [null, '/', '/matches', '/records', '/passport', '/', '/'],
    );
  });
});
