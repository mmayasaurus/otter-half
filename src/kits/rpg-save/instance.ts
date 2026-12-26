// The one kit the app uses, built the first time anything needs it.
import { currentKit, keepKit } from './current';
import { createKit } from './kit';
import type { Kit } from './kit';
import { createRealEnv } from './realEnv';

export { swapKit } from './current';

export const theKit = (): Kit => currentKit() ?? keepKit(createKit(createRealEnv()));
