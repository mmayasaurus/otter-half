// What Dabble says over the recap, and the lines of two of its cards (spec 6.3).
// Nothing here may mention time: a reader who was gone for a month reads the same words as one who was not.
import type { Variant } from './bank';

const set = (prefix: string, lines: readonly string[]): readonly Variant[] => lines.map((text, i) => ({ id: `${prefix}${i + 1}`, text }));

export const OPENERS = {
  first: set('of', [
    'This is the Yarn. It is all true, apart from the numbers, the spelling and one of the fish.',
    'Welcome to the Yarn. I am Dabble. I write things down, and then I find out what I wrote.',
    'This is a book about two Tenders. I am in it as well, mostly at the edges, with ink.',
    'I was told to keep a record. I asked how big, and was given this one. It has a ribbon.',
    'Page one. I have drawn a small boat in the corner, in case the story needs one.',
    'Everything the Tenders do goes in here. Some soup has gone in here too. Turn that page gently.',
  ]),
  new: set('on', [
    'New ink. Mind your sleeves.',
    'I have written it all down in order. The order may be a little wrong.',
    'There is more story. I sharpened the pencil for it, and then I used the pen.',
    'I did my best handwriting for this bit. It is the same as my other handwriting.',
    'Good news: a full page. I only had to turn the book round once.',
    'This part has rope in it. So do the others, but this part has it on purpose.',
    'I read this page to the lamp, and the lamp was moved.',
    'Here is what I have. I checked the facts with a gull, who also has some facts.',
    'It went well, I think. I had my wings over my eyes for the exciting parts.',
    'Three things happened, or two, or the one with the bucket. See for yourself.',
    'I underlined the best bit. Then I underlined the rest, so it would not feel left out.',
    'Fresh page. There is a thumbprint on it. I do not have thumbs, so that is a story too.',
  ]),
  quiet: set('oq', [
    'Here is a good page. I like the part with the rope.',
    'I have read this page to everybody at the Ropewalk. Marigold asked me to read it to the sea.',
    'This is the page the book falls open at. I may have sat on it at this page.',
    'The ink is dry on this one. I tested it with my foot, and then I tested my foot.',
    'I keep a feather in this page. It is one of mine, so I always know where I am.',
    'One more look does no harm. I have had nine, and I keep finding commas.',
    'I would not change a word of this page. I would like to, but it is in pen.',
    'A page for sitting down with. I have drawn a chair at the bottom.',
  ]),
} as const;
export type OpenerSet = keyof typeof OPENERS;

export const CARD_LINES = {
  setback: set('cs', [
    'A tactical retreat, conducted with great dignity and one shoe.',
    'It went sideways, in a way I would pay to see again.',
    'Nobody fell in. I want to be clear that the splash was me, being surprised.',
    'The plan was good. The plan is now a different plan, and it is also good.',
    "I have this down as 'nearly'. It is my favorite kind of drawing to do.",
    'The rope won that one, on points. I shook its end and said well played.',
    'It did not work, but it did not work beautifully.',
    'There was a noise, then a pause, then somebody laughed. I put the laugh in capitals.',
  ]),
  fray: set('cf', [
    'Fray held your end throughout and has asked for a certificate.',
    'Fray did exactly what your orders said. Fray asked to hear the orders read aloud first, for the tone.',
    'Fray had your end. It is a little chewed, but it is all there.',
    'Your end of the line was held by Fray, with both paws and most of the teeth.',
    'Fray stood where you stand and did what you do, only fluffier.',
    'Fray followed your orders, then followed a butterfly, then came straight back to your orders.',
    'Your place was kept. Fray has kept a bit of the place as a souvenir.',
    'Fray read your orders twice and ate the corner. The corner was blank.',
  ]),
} as const;
