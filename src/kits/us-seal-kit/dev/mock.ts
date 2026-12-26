// Made-up people and states for the demo page.
import { now } from '@/core/sdk';
import { MEMBER_COLORS, OTTER_FURS } from '@/core/ui';
import type { People } from '../people';
import type { Envelope, PairState, RevealRule } from '../types';

export const DEMO_PEOPLE: People = {
  me: { id: 'wren', name: 'Wren', color: MEMBER_COLORS[1]!.color, otter: { ...OTTER_FURS[0]!, eyes: 'round' } },
  partner: { id: 'juniper', name: 'Juniper', color: MEMBER_COLORS[0]!.color, otter: { ...OTTER_FURS[3]!, eyes: 'round' } },
  paired: true,
};
export interface Answer { text: string }
const HOUR = 3_600_000;
const at = now();
const MINE = { text: 'The morning we missed the ferry and had soup on the wall instead.' };
const THEIRS = { text: 'You, asleep on the train with your scarf over your whole face.' };
type S = PairState<Answer>;
const base: S = { ready: true, status: 'empty' };
const mine = (o: Partial<NonNullable<S['mine']>> = {}): NonNullable<S['mine']> =>
  ({ body: MINE, sealedAt: at - HOUR, openToPartner: false, locked: false, removed: false, pending: false, ...o }) as NonNullable<S['mine']>;
const theirs = (o: Partial<NonNullable<S['theirs']>> = {}): NonNullable<S['theirs']> =>
  ({ exists: true, sealedAt: at - 2 * HOUR, removed: false, ...o }) as NonNullable<S['theirs']>;

export const STATES: { name: string; state: S }[] = [
  { name: 'Nobody has sealed', state: base },
  { name: 'Mine only, will drift over', state: { ...base, status: 'mine-only', mine: mine({ teaser: 'soup', lapsesAt: at + 40 * HOUR }) } },
  { name: 'Theirs only, with a teaser', state: { ...base, status: 'theirs-only', theirs: theirs({ teaser: 'scarf' }) } },
  { name: 'They sent theirs ahead', state: { ...base, status: 'theirs-only', theirs: theirs({ body: THEIRS, via: 'released' }) } },
  { name: 'Lapsed letter, already read', state: { ...base, status: 'theirs-only', seenAt: at - HOUR, theirs: theirs({ body: THEIRS, via: 'lapsed' }) } },
  { name: 'Both in', state: { ...base, status: 'both', mine: mine({ openToPartner: 'pair', locked: true, teaser: 'soup' }), theirs: theirs({ body: THEIRS, via: 'pair', teaser: 'scarf' }) } },
  { name: 'Both sealed for a day', state: { ...base, status: 'both', opensAt: at + 80 * HOUR, waiting: 'rule', mine: mine(), theirs: theirs() } },
  { name: 'Open', state: { ...base, status: 'revealed', seenAt: at, mine: mine({ openToPartner: 'pair', locked: true }), theirs: theirs({ body: THEIRS, via: 'pair' }) } },
  { name: 'I deleted mine, then they answered', state: { ...base, status: 'both', mine: mine({ openToPartner: 'released', locked: true, removed: true, body: undefined }), theirs: theirs({ body: THEIRS, via: 'pair' }) } },
  { name: 'Its day came, only mine is in', state: { ...base, status: 'mine-only', opensAt: at - HOUR, mine: mine({ openToPartner: 'rule', locked: true }) } },
  { name: 'They took theirs back', state: { ...base, status: 'revealed', seenAt: at, mine: mine({ openToPartner: 'pair', locked: true }), theirs: theirs({ removed: true }) } },
];
export const bothIn = (): S => STATES[5]!.state;

const env = (id: string, label: string, rule: RevealRule, over: Partial<Envelope<Answer>> = {}): Envelope<Answer> => ({
  id, from: 'juniper', to: 'wren', label, rule, strength: 'courtesy', createdAt: at - 5 * HOUR, tellSender: rule.type !== 'reader-choice', mine: false, state: 'sealed', ...over,
});
const TRIP = { module: 'us-dates' as const, kind: 'date', id: 'd1', title: 'the lighthouse walk', emoji: '🗼' };
export const LETTER = { text: "If you're reading this, you made it through the day. There is good chocolate behind the rice. I'm proud of you." };
export const ENVELOPES: { look: 'bottle' | 'letter' | 'capsule'; envelope: Envelope<Answer> }[] = [
  { look: 'bottle', envelope: env('e1', 'For a grey Tuesday', { type: 'reader-choice', label: 'the day went sideways' }, { state: 'openable' }) },
  { look: 'letter', envelope: env('e2', 'About the summer', { type: 'at', when: at + 30 * HOUR }) },
  { look: 'capsule', envelope: env('e3', 'Our first year, in one tin', { type: 'at', when: at + 41 * 24 * HOUR }) },
  { look: 'letter', envelope: env('e4', 'After our walk', { type: 'after', ref: TRIP }) },
  { look: 'bottle', envelope: env('e5', 'Good luck today', { type: 'on-day', day: '2026-01-02' }, { state: 'opened', openedAt: at - HOUR, body: LETTER, tellSender: false }) },
  { look: 'capsule', envelope: env('e6', 'Things I want to keep', { type: 'author' }, { mine: true, from: 'wren', to: 'juniper', state: 'unreleased', body: LETTER, strength: 'strict' }) },
];
export const CARDS = [
  { id: 'c1', name: 'Paddle to the sandbar', emoji: '🛶', note: 'Pack oranges. Come back with the tide.' },
  { id: 'c2', name: 'Breakfast for dinner', emoji: '🥞', note: 'Whoever flips the first one names it.' },
  { id: 'c3', name: 'Teach me your song', emoji: '🎸', note: 'Three chords is plenty.' },
  { id: 'c4', name: 'Star blanket', emoji: '🌌', note: 'Flask, two hats, no phones.' },
];
