// Advice for feature authors: what the hub would like to know about a manifest. It never keeps a feature out.
import { minutesOk } from './derive';
import { MODELS, SHELF_ORDER, SHELVES, isPillar } from './shelves';
import type { ManifestIssue, Pillar, ShelfId, TwoPlayerModel } from './types';

const ID = /^(pet|us|word|arcade|table|party|rpg|meta)-[a-z0-9]+(-[a-z0-9]+)*$/;
const TAG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const PILLAR_OF: Readonly<Record<string, Pillar>> = {
  pet: 'cove', us: 'together', word: 'play', arcade: 'play', table: 'play', party: 'play', rpg: 'adventure',
};

/** Well-known commercial names. Say what kind of thing it is instead: "falling blocks", "five letter guess". */
const DENY: readonly string[] = [
  'wordle', 'tetris', 'scrabble', 'boggle', 'monopoly', 'uno', 'yahtzee', 'battleship', 'connect four', 'connect 4',
  'jenga', 'pictionary', 'codenames', 'candy crush', 'bejeweled', 'pac man', 'pacman', 'minecraft', 'pokemon',
  'mario', 'among us', 'flappy bird', 'angry birds', 'words with friends', 'trivial pursuit', 'cards against humanity',
  'risk', 'clue', 'cluedo', 'catan', 'stratego', 'mastermind', 'rummikub', 'finch', 'duolingo', 'headspace', 'tamagotchi',
];

const isText = (v: unknown): v is string => typeof v === 'string';
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

function namesTrademark(term: string): boolean {
  const words = ` ${term.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()} `;
  return DENY.some((name) => words.includes(` ${name} `));
}

/** Every issue, not just the first. Pure. `ctx.folder` is the folder the manifest was found in. */
export function validateManifest(input: unknown, ctx: { folder?: string } = {}): ManifestIssue[] {
  const m = (typeof input === 'object' && input !== null ? input : {}) as Record<string, unknown>;
  const id = isText(m.id) ? m.id : '';
  const issues: ManifestIssue[] = [];
  const say = (bad: boolean, field: string, rule: string, message: string): void => {
    if (bad) issues.push({ id: id || (ctx.folder ?? '?'), field, rule, message });
  };

  say(!ID.test(id), 'id', 'id.format', 'use kebab-case with a domain prefix, such as "us-lists"');
  say(ctx.folder !== undefined && ctx.folder !== id, 'id', 'id.folder', `the folder is "${ctx.folder}"`);

  const title = isText(m.title) ? m.title.trim() : '';
  say(title.length < 2 || title.length > 28, 'title', 'title.length', 'a title has 2 to 28 characters');
  const tagline = isText(m.tagline) ? m.tagline.trim() : '';
  const first = tagline.charAt(0);
  say(
    tagline.length < 8 || tagline.length > 60 || tagline.endsWith('.') || first !== first.toUpperCase(),
    'tagline', 'tagline.length', 'a tagline has 8 to 60 characters, starts upper case and has no final full stop',
  );
  say(!isText(m.icon) || m.icon.trim() === '' || m.icon.length > 8, 'icon', 'icon.present', 'the icon is one emoji');

  const pillar = isPillar(m.category) ? m.category : PILLAR_OF[id.split('-')[0]];
  if (m.shelf !== undefined) {
    const shelf = m.shelf as ShelfId;
    const ok = SHELF_ORDER.includes(shelf) && (!pillar || SHELVES[shelf].pillars.includes(pillar));
    say(!ok, 'shelf', 'shelf.pillar', `"${String(m.shelf)}" is not a shelf of ${pillar ?? 'any pillar'}`);
  }
  if (m.models !== undefined) {
    const models = list(m.models);
    const ok =
      models.length >= 1 && models.length <= 4 && new Set(models).size === models.length &&
      models.every((x) => MODELS.includes(x as TwoPlayerModel));
    say(!ok, 'models', 'models.set', '1 to 4 known two-player models, no repeats');
  }
  say(m.minutes !== undefined && !minutesOk(m.minutes), 'minutes', 'minutes.range', 'two whole numbers, 1 <= shortest <= longest <= 120');
  say(!['full', 'stand-in', 'prepare'].includes(m.soloPlay as string), 'soloPlay', 'solo.stated', 'say how it stays fun alone');
  say(typeof m.offlineSolo !== 'boolean', 'offlineSolo', 'offline.stated', 'say whether the solo part works without signal');

  const tags = list(m.tags);
  say(tags.length > 8 || tags.some((t) => !isText(t) || !TAG.test(t) || t.length < 2 || t.length > 20), 'tags', 'tags.shape', 'at most 8 lowercase kebab-case tags of 2 to 20 characters');
  const terms = list(m.keywords);
  say(terms.length > 12 || terms.some((t) => !isText(t) || t.length < 2 || t.length > 24), 'keywords', 'terms.shape', 'at most 12 keywords of 2 to 24 characters');
  const named = terms.filter(isText).filter(namesTrademark);
  say(named.length > 0, 'keywords', 'terms.generic', `describe the genre instead of naming a product: ${named.join(', ')}`);

  const actions = list(m.quickActions) as { id?: unknown; label?: unknown; link?: unknown }[];
  if (m.contentTier === 'spicy') {
    const loud = [m.todayItem && 'todayItem', m.widget && 'widget', actions.length > 0 && 'quickActions', m.featurable === true && 'featurable'];
    const names = loud.filter(isText);
    say(names.length > 0, names[0] ?? 'contentTier', 'spicy.quiet', `a spicy feature stays quiet: drop ${names.join(', ')}`);
  }
  say(isText(m.description) && m.description.length > 280, 'description', 'description.length', 'at most 280 characters');
  say(
    actions.length > 3 || new Set(actions.map((a) => a.id)).size !== actions.length ||
      actions.some((a) => !isText(a.label) || a.label.length < 2 || a.label.length > 24 || !isText(a.link) || !a.link.startsWith('/')),
    'quickActions', 'quick.shape', 'at most 3, unique ids, labels of 2 to 24 characters, links that start with "/"',
  );
  return issues;
}
