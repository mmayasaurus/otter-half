// Turns a registry entry into a HubFeature: every optional hub field gets a value, so the screens never guess.
import { link } from '@/core/nav';
import type { Feature } from '@/core/registry';
import { MODELS, PILLARS, SHELVES, isPillar } from './shelves';
import type { HubFeature, RecordKind, ShelfId, SoloPlay, TwoPlayerModel } from './types';

const BY_PREFIX: Readonly<Record<string, { shelf: ShelfId; models: TwoPlayerModel[] }>> = {
  word: { shelf: 'word', models: ['async-turns'] },
  arcade: { shelf: 'arcade', models: ['versus'] },
  table: { shelf: 'board', models: ['async-turns'] },
  party: { shelf: 'party', models: ['same-room'] },
  us: { shelf: 'plan', models: ['shared-state'] },
  pet: { shelf: 'care', models: ['shared-state'] },
  rpg: { shelf: 'adventure', models: ['coop'] },
};
/** For a feature whose manifest moves it to another pillar than its prefix suggests. */
const BY_PILLAR = { play: 'arcade', together: 'plan', cove: 'care', adventure: 'adventure' } as const;

const SOLO: readonly SoloPlay[] = ['full', 'stand-in', 'prepare'];

export function minutesOk(m: unknown): m is [number, number] {
  return (
    Array.isArray(m) && m.length === 2 && m.every((n) => Number.isInteger(n)) && m[0] >= 1 && m[0] <= m[1] && m[1] <= 120
  );
}

function recordOf(models: readonly TwoPlayerModel[]): RecordKind {
  if (models.includes('versus')) return 'versus';
  return models.includes('coop') ? { coopStat: 'done' } : 'none';
}

const cache = new WeakMap<Feature, HubFeature>();

/** Pure. Returns null for 'system' features (`meta-*`), which never enter the hub. */
export function deriveFeature(f: Feature): HubFeature | null {
  const known = cache.get(f);
  if (known) return known;
  const pillar = f.category;
  if (!isPillar(pillar)) return null;

  const derived: string[] = [];
  const or = <T>(field: string, value: T | undefined, ok: boolean, fallback: T): T => {
    if (value !== undefined && ok) return value;
    derived.push(field);
    return fallback;
  };

  const prefix = BY_PREFIX[f.id.split('-')[0]];
  const home: ShelfId = prefix && SHELVES[prefix.shelf].pillars.includes(pillar) ? prefix.shelf : BY_PILLAR[pillar];
  const shelf = or('shelf', f.shelf, f.shelf !== undefined && Boolean(SHELVES[f.shelf]?.pillars.includes(pillar)), home);
  const stated = [...new Set((f.models ?? []).filter((m) => MODELS.includes(m)))];
  const models = or('models', stated, stated.length > 0, prefix?.models ?? ['shared-state']);
  const soloPlay = or('soloPlay', f.soloPlay, SOLO.includes(f.soloPlay as SoloPlay), f.needsPartner ? 'prepare' : 'full');
  const hidden = f.status === 'hidden';

  const out: HubFeature = {
    id: f.id,
    title: f.title,
    tagline: f.tagline,
    icon: f.icon,
    pillar,
    shelf,
    models,
    minutes: or('minutes', f.minutes, minutesOk(f.minutes), SHELVES[shelf].minutes),
    soloPlay,
    offlineSolo: or('offlineSolo', f.offlineSolo, typeof f.offlineSolo === 'boolean', false),
    tags: f.tags ?? [],
    searchTerms: f.keywords.map((k) => k.toLowerCase()),
    contentTier: f.contentTier ?? 'pg13',
    description: or('description', f.description, Boolean(f.description), f.tagline),
    openLabel: PILLARS[pillar].openLabel,
    inviteLink: link(f.id),
    record: recordOf(models),
    featurable: f.featurable ?? true,
    listed: f.listed && !hidden,
    hidden,
    beta: f.status === 'beta',
    order: f.order,
    needsPartner: f.needsPartner,
    quickActions: (f.quickActions ?? []).slice(0, 3),
    derived,
    source: f,
  };
  cache.set(f, out);
  return out;
}

export function byTitle(a: HubFeature, b: HubFeature): number {
  return a.title.localeCompare(b.title) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}
