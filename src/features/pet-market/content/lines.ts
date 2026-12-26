// What Quill and Marigold say (spec 6.1, 6.2). Quill: a fashion-mad decorator crab, theatrical and generous.
// Marigold: a house-proud garibaldi, fussy about corners and warm underneath.
import type { Reaction } from '../logic/lines';
import type { KeeperId } from '../logic/types';

export interface DailyLine { id: string; keeper: KeeperId; text: string }

const say = (keeper: KeeperId, texts: string[]): DailyLine[] => texts.map((text, i) => ({ id: `${keeper}-${i + 1}`, keeper, text }));

export const DAILY_LINES: Record<KeeperId, DailyLine[]> = {
  quill: say('quill', [
    'I found this on a rock this morning and it has changed my whole silhouette.',
    'Everything on this table has been personally worn by me. Briefly. For quality.',
    "A scarf is a hug you can tie. I don't make the rules, I only accessorise them.",
    "Try it on, twirl, take it off. Nobody's counting. I have ten legs and still lose count.",
    'Nothing here is going anywhere. I glue things to my back for a living; I understand commitment.',
    'I asked a sea star for its honest opinion. It took a while and it was mostly arms.',
    'Clashing is only matching with more confidence. I am six colours at once and I feel marvellous.',
    'This one brings out your whiskers. They were lovely already. It just points at them.',
    'I once wore a whole sponge to a party. The sponge had a better time than I did.',
    'Some pieces whisper. This one hums a little tune and does a small bow.',
    'Please admire my left side. The right side is a work in progress and two barnacles.',
    'If two of you wear it, it is a theme. If one of you wears it, it is a statement. I adore both.',
    'I sorted everything by mood. That pile is brave, and that one would like a nap.',
    'An anemone told me less is more. I nodded politely and added a feather.',
    'Hold it up to the light. Now hold yourself up to the light. See? Splendid, the pair of you.',
  ]),
  marigold: say('marigold', [
    "I rearranged the table three times before you got here. Don't touch the lantern. All right, touch the lantern.",
    'A den is finished when it feels like an exhale. Until then, there are cushions.',
    "If it doesn't suit the Holt today, it'll be round again. Good things circle, like me round my garden.",
    'I am very orange and I have opinions about rugs. Both of these are gifts.',
    'Take as long as you like. The tide wanders in, the tide wanders out, and I dust.',
    'Every corner wants one soft thing and one odd thing. I am happy to be the odd thing.',
    'I swept the sand off the sand. You may laugh, but look how level it is.',
    'Put the lamp low and the good blanket within reach. That is the whole secret. I tell everybody.',
    'That shelf leans a little. So do I, in a current. We get along.',
    'A limpet has lived on my doorstep for years. Excellent neighbour. Terrible conversation.',
    'Two mugs, one shelf, no plan at all. Some of my favourite rooms began that way.',
    'I moved that stone a whisker to the left and the entire reef breathed out.',
    "Leave a gap somewhere. A room needs a place for whatever you two haven't thought of yet.",
    'The urchins keep offering to help me decorate. Bless them. It is always more urchins.',
    'I polish the shells until I can see myself in them. Then we both look very orange and pleased.',
  ]),
};

/** Names can be plural (mittens, cuffs), so no line says that an {item} "is" or "has" something. */
export const REACTIONS: Reaction[] = [
  { keeper: 'quill', when: 'fresh', text: "A fresh table! I've been itching to show you these. The others can stay; I'm not a monster." },
  { keeper: 'quill', when: 'fresh', text: 'Behold! I had these under my shell the entire time. It was getting very glamorous in there.' },
  { keeper: 'quill', when: 'bought', text: "Oh, that is so you. The {item}, I mean. I knew it the moment you walked up." },
  { keeper: 'quill', when: 'bought', text: 'A home for the {item} at last. I am not crying, I live in salt water.' },
  { keeper: 'quill', when: 'wrapped', text: 'Wrapped and ribboned. I only kept one tiny bit of ribbon, for my shell.' },
  { keeper: 'marigold', when: 'fresh', text: 'Fresh table. Same care, new things, slightly straighter this time.' },
  { keeper: 'marigold', when: 'fresh', text: 'There, a second look at the good cupboard. Mind the cloth, I ironed it with a warm rock.' },
  { keeper: 'marigold', when: 'bought', text: 'The {item} will be happy with you. I can always tell.' },
  { keeper: 'marigold', when: 'bought', text: 'Give the {item} a spot with a bit of glow. Everything settles in quicker near a lamp.' },
  { keeper: 'marigold', when: 'wrapped', text: 'Off it goes to {partnerName}. I tucked the corners in twice.' },
];
