// The Midwaters: chapters 4, 5 and 6. The default export is the only runtime export of this kit; `rpg-content`'s
// registry finds it by folder name. A chapter that is not finished is left out of the array, so the hub shows its
// "being charted" card instead of a broken line.
import type { ChapterPack } from '@/kits/rpg-engine';
import { definePack, definePrompts } from '@/kits/rpg-content';
import { ch4 } from './ch4';
import { ch5 } from './ch5';
import { ch6 } from './ch6';

const packs: ChapterPack[] = [ch4, ch5, ch6].map((ch) => definePack({ ...ch, prompts: definePrompts(ch.prompts) }));
export default packs;
