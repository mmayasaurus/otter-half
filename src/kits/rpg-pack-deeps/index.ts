/** The Deeps, chapters 7 to 9. Loaded only through `rpg-content`'s registry, as one lazy chunk. See README.md. */
import type { ChapterPack } from '@/kits/rpg-engine';
import { ch7 } from './ch7';
import { ch8 } from './ch8';
import { ch9 } from './ch9';

const packs: ChapterPack[] = [ch7, ch8, ch9]; // chapter order; a chapter joins once the whole suite passes for it
export default packs; // the only runtime export
