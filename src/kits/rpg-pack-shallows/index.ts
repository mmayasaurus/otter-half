/** The Shallows, chapters 0 to 3. Loaded only through `rpg-content`'s registry, as one lazy chunk. See README.md. */
import type { ChapterPack } from '@/kits/rpg-engine';
import { ch0 } from './ch0';
import { ch1 } from './ch1';
import { ch2 } from './ch2';
import { ch3 } from './ch3';

export default [ch0, ch1, ch2, ch3] satisfies ChapterPack[]; // the only runtime export; finished chapters only
