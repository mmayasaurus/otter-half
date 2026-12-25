// How an otter finishes a line for its human: short noun phrases that read well in any blank, six per trait.
import type { TraitId } from '@/kits/pet-otter-kit';

export const STANDIN_FILLERS: Readonly<Record<TraitId, readonly string[]>> = {
  pluck: [
    'the scary bit, obviously',
    'the part where we kept going',
    'a jump worth doing twice',
    'the deep end, head first',
    'one more go, before anyone objects',
    'the wave with my name on it',
  ],
  wonder: [
    'a colour without a name yet',
    'whatever was glowing',
    'the question it left behind',
    'the far side of everything',
    'a very small thing, seen up close',
    'the bit nobody has mapped',
  ],
  tenderness: [
    "knowing you'd have liked it",
    'the small thing I carried home',
    'the soft part',
    'a paw to hold on the way back',
    'saving you the good half',
    'the look on your face, later',
  ],
  mischief: [
    "the thing I wasn't meant to poke",
    "snacks. It's always snacks",
    "a secret, and I'm keeping it",
    'something I can neither confirm nor put back',
    'the splash, and who got splashed',
    'a perfectly innocent explanation',
  ],
  stillness: [
    'the quiet between waves',
    'doing nothing, expertly',
    'one long slow breath',
    'floating until the thought went by',
    'the warm rock, for ages',
    'listening, mostly',
  ],
};
