// The Deck: all four depths in one lazily imported file.
import { DIVE } from './dive';
import { SPLASH } from './splash';
import { SWIM } from './swim';
import { WADE } from './wade';

export const CORE = [...SPLASH, ...WADE, ...SWIM, ...DIVE];
export { DIVE, SPLASH, SWIM, WADE };
