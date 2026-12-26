// Three decks (spec 4.2). Openers and twists are dealt; dice are only ever looked up.
import { defineDeck } from '@/kits/party-deck-kit';
import type { Card, CustomCard, PackDef } from '@/kits/party-deck-kit';
import { DECK } from './config';
import type { DiePayload, OpenerPayload, TwistPayload } from './content/row';
import type { Genre } from './logic/types';

export const GENRES: readonly { id: Genre; title: string; blurb: string; count: number }[] = [
  { id: 'cozy-mystery', title: 'Cozy Mystery', blurb: 'Small stakes, nosy neighbours, missing jam.', count: 17 },
  { id: 'seaside-caper', title: 'Seaside Caper', blurb: 'Plans that are already going sideways.', count: 17 },
  { id: 'tall-tale', title: 'Tall Tale', blurb: 'Impossible, and told with a straight face.', count: 17 },
  { id: 'gentle-spooky', title: 'Gentle Spooky', blurb: 'Polite ghosts and fog with opinions.', count: 17 },
  { id: 'rom-com', title: 'Romance-Comedy', blurb: 'Awkward first meetings and one last croissant.', count: 16 },
  { id: 'science-fantasy', title: 'Science Fantasy', blurb: 'Bureaucratic moons and sentient kettles.', count: 16 },
];
export const genreTitle = (g: Genre | 'bottle' | 'blank'): string => (
  g === 'bottle' ? 'From a bottle' : g === 'blank' ? 'Blank page' : GENRES.find((x) => x.id === g)?.title ?? 'Story');

const LOAD: Record<Genre, () => Promise<{ default: Card<OpenerPayload>[] }>> = {
  'cozy-mystery': () => import('./content/openers.cozy-mystery'),
  'seaside-caper': () => import('./content/openers.seaside-caper'),
  'tall-tale': () => import('./content/openers.tall-tale'),
  'gentle-spooky': () => import('./content/openers.gentle-spooky'),
  'rom-com': () => import('./content/openers.rom-com'),
  'science-fantasy': () => import('./content/openers.science-fantasy'),
};

/** A bottle needs some genre to fit the card shape; the stored opener says 'bottle' and who wrote it. */
export const fromCustom = (c: CustomCard): Card<OpenerPayload> => ({
  id: c.id, depth: 1, heat: 0, text: c.text, genre: 'tall-tale', category: 'bottle', ...(c.tags?.topics ? { topics: c.tags.topics } : {}),
});

export const openerDeck = defineDeck<OpenerPayload>({
  id: DECK.openers,
  title: 'Story openers',
  packs: GENRES.map((g): PackDef<OpenerPayload> => ({
    id: g.id, title: g.title, blurb: g.blurb, kind: 'core', maxHeat: g.id === 'rom-com' ? 1 : 0, count: g.count,
    load: () => LOAD[g.id]().then((m) => m.default),
  })),
  custom: { maxLen: 140, fromCustom },
});

export const twistDeck = defineDeck<TwistPayload>({
  id: DECK.twists,
  title: 'Twists',
  packs: [{ id: 'twists', title: 'Twists', blurb: 'One surprise around the middle.', kind: 'core', maxHeat: 0, count: 40, load: () => import('./content/twists').then((m) => m.default) }],
  ceremony: false,
});

export const DIE_COUNT = 60;
export const diceDeck = defineDeck<DiePayload>({
  id: DECK.dice,
  title: 'Story dice',
  packs: [{ id: 'dice', title: 'Story dice', blurb: 'Two on every turn.', kind: 'core', maxHeat: 0, count: DIE_COUNT, load: () => import('./content/dice').then((m) => m.default) }],
  ceremony: false,
});
