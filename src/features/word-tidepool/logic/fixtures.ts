// Hand-made boards for unit tests. Every claim about them is checked against the solver in boards.test.ts.
import type { BoardPayload } from './types';

const base = { commonCount: 0, maxCommonScore: 0 } as const;

/** t i d e / s a n d / r o c k / p o o l */
export const FIXTURE_A: BoardPayload = { ...base, kind: 'pool', size: 4, minLength: 3, seconds: 120, name: 'Fixture A', cells: [...'tidesandrockpool'] };
/** qu i e t / s a n d / r o c k / p o o l */
export const FIXTURE_B: BoardPayload = { ...base, kind: 'pool', size: 4, minLength: 3, seconds: 120, name: 'Fixture B', cells: ['qu', ...'ietsandrockpool'] };
/** l a n t e / s o m r r / i d e n i / b r a k s / t u l p e, with "lantern" along the top. */
export const FIXTURE_C: BoardPayload = { ...base, kind: 'lagoon', size: 5, minLength: 4, seconds: 150, name: 'Fixture C', cells: [...'lantesomrridenibrakstulpe'] };

export const SAM = ['tide', 'sand', 'rock', 'road', 'soar', 'dine'];
export const ROBIN = ['tide', 'sand', 'pool', 'loop', 'poor', 'and'];
