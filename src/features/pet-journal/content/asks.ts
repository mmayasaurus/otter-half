// "Tell me more": questions to send back about a page or a set. Open and specific, never a "why".
import type { Ask, AskGroup } from '../logic/pick';

const group = (g: AskGroup, rows: [slug: string, text: string][]): Ask[] => rows.map(([slug, text]) => ({ id: `${g}-${slug}`, group: g, text }));

export const ASKS: Ask[] = [
  ...group('general', [
    ['best-minute', 'What was the best minute of it?'],
    ['right-after', 'What did you do right after?'],
    ['longer-version', 'Is there a longer version of this?'],
    ['left-out', 'What did you leave out?'],
    ['picture-it', 'If I’d been there, what would I have seen?'],
    ['still-thinking', 'Which bit are you still thinking about?'],
    ['title-it', 'What would you call this if it were a story?'],
    ['more-of-that', 'What would more of that look like?'],
  ]),
  ...group('lift', [
    ['how-it-began', 'How did it start?'],
    ['your-face', 'What did your face do?'],
    ['again-when', 'When could that happen again?'],
    ['who-else', 'Who else would have enjoyed it?'],
    ['small-detail', 'What’s the detail nobody else would notice?'],
    ['out-of-ten', 'How many otters out of ten?'],
  ]),
  ...group('deep', [
    ['since-when', 'How long have you been carrying that one?'],
    ['what-helps', 'What makes it a bit lighter?'],
    ['first-time', 'Do you remember the first time you thought that?'],
    ['good-company', 'Would you like company with it, or just an ear?'],
    ['next-page', 'What would the next page say?'],
    ['surprise-you', 'Did anything surprise you as you wrote it?'],
  ]),
  ...group('us', [
    ['first-notice', 'When did you first notice that?'],
    ['another-one', 'Is there another one like it?'],
    ['more-please', 'Would you like more of that from me?'],
    ['where-were-we', 'Where were we when you thought of it?'],
  ]),
  ...group('tides', [
    ['made-it-stick', 'What made that one stick?'],
    ['nearly-picked', 'What nearly made the list?'],
    ['tell-the-story', 'Can I have the whole story of the second one?'],
    ['which-first', 'Which one did you think of first?'],
  ]),
];
export const askById = (id: string | undefined): Ask | undefined => ASKS.find((a) => a.id === id);
