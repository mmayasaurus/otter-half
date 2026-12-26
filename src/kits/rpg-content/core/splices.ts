import type { CallingId, Effect, SpliceHalfDef } from '@/kits/rpg-engine';
import { fx } from '../define';

const { hit, steady, cover, mark, cash, cleanse, untie, decoy } = fx;

const half = (calling: CallingId, which: 'open' | 'finish', nameFragment: string, effects: Effect[], target?: 'foe' | 'allFoes'): SpliceHalfDef => ({
  id: `sp-${calling}-${which}`, calling, half: which, nameFragment, effects, target: target ?? (which === 'open' ? 'allFoes' : 'foe'),
});

export const spliceHalves: SpliceHalfDef[] = [
  half('breakwater', 'open', 'Seawall', [cover(80, 2, 'party'), mark('soaked')]),
  half('breakwater', 'finish', 'Swell', [cash('dizzy'), cash('warmed'), hit(170)], 'allFoes'),
  half('whipcord', 'open', 'Snapline', [hit(60), mark('dizzy')]),
  half('whipcord', 'finish', 'Whipping', [cash('soaked'), cash('lit'), hit(80, 3)]),
  half('weatherhand', 'open', 'Fairwind', [mark('soaked'), mark('warmed'), cleanse('weather')]),
  half('weatherhand', 'finish', 'Drizzle', [cash('dizzy'), cash('snagged'), hit(160), untie(1)], 'allFoes'),
  half('kelpwright', 'open', 'Steeped', [steady(80, 'party'), mark('snagged')]),
  half('kelpwright', 'finish', 'Tonic', [cash('listening'), cash('lit'), hit(220), steady(60, 'party')]),
  half('lightkeeper', 'open', 'Daybreak', [mark('lit'), untie(1)]),
  half('lightkeeper', 'finish', 'Chorus', [cash('soaked'), cash('snagged'), hit(150), steady(50, 'party')], 'allFoes'),
  half('rigger', 'open', 'Jury-Rig', [decoy(), mark('snagged'), mark('lit')]),
  half('rigger', 'finish', 'Contraption', [cash('listening'), cash('warmed'), hit(260)]),
];
