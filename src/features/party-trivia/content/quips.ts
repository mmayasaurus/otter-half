// Barnacle's one-liners for the Spar, in four moods. He is a gracious old show-off and never unkind.
export type QuipKind = 'bothKnew' | 'heKnew' | 'youKnew' | 'neither';

export const SOLO_QUIPS: Record<QuipKind, [string, string, string, string]> = {
  bothKnew: [
    'Snap. Two great minds and one of them is damp.',
    'Same shell, same pearl. Well fished.',
    'We both had it. I am telling the gulls it was me first.',
    'Look at us. Practically a library.',
  ],
  heKnew: [
    'Knew it. Read it on a crisp packet.',
    'I have been saving that one since the last spring tide.',
    'A cormorant told me. They know everything and never shut up.',
    'One for the old otter. Do not tell me you let me have it.',
  ],
  youKnew: [
    'I had it, then it got away in my whiskers.',
    'You knew that? Remind me to sit nearer to you.',
    'Beautiful. I was going to say something about soup.',
    'That one is yours, and I shall sulk for exactly one wave.',
  ],
  neither: [
    'Neither of us. Let us never speak of it.',
    'Two guesses, no pearls. The tide has seen worse.',
    'Well, now we both know something new.',
    'We were confident, though. That counts for something out here.',
  ],
};
