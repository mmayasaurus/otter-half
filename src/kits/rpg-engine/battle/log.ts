import type { BattleEvent, BattleState, ContentIndex, Id, SpliceHalfDef } from '../types';
import { heroes, statusDef, unitOf } from './state';

const OWN_USES: Record<Id, string> = { basic: 'the basic move', rally: 'Rally', guard: 'Guard' };
const NOTES: Record<string, string> = {
  slipped: '{dst} was there. Is now slightly to the left.',
  decoyed: "{src} goes for {dst}'s decoy. The decoy does not mind.",
  'no-grip': '{dst} has seen that one before. It only half works: {n}.',
  misted: 'Mist takes half of it: {dst} by {n}.',
};
const ENDINGS: Record<string, string> = {
  settled: 'All settled. The quiet afterwards is lovely.',
  regroup: 'Both of you sit down. Time to regroup.',
  withdrew: 'You step back out. The tangle stays where it is.',
};

const fill = (text: string, data: Record<string, string | number>): string =>
  text.replace(/\{(\w+)\}/g, (_, k: string) => String(data[k] ?? 'something'));
/** Templates are written in small letters where a name may come first in a sentence. */
const line = (text: string, data: Record<string, string | number> = {}): string => {
  const out = fill(text, data);
  return out.charAt(0).toUpperCase() + out.slice(1);
};

/**
 * One event as a sentence: the text channel of the playback. `names` maps unit uids to what the players call them;
 * Loose Ends that are not in it use their own name.
 */
export function logLine(e: BattleEvent, s: BattleState, c: ContentIndex, names: Record<string, string>): string {
  const who = (uid: string): string => {
    if (Object.hasOwn(names, uid)) return names[uid]!;
    if (uid === 'field') return 'the day itself';
    if (uid === 'fray') return 'Fray';
    const u = unitOf(s, uid);
    if (!u) return 'somebody';
    if (u.side === 'hero') return 'a hero';
    return c.get<{ name: string }>(u.kind === 'snarl' ? 'snarl' : 'looseEnd', u.defId)?.name ?? 'a Loose End';
  };
  const mark = (id: Id): string => c.get<{ name: string }>('mark', id)?.name ?? 'a mark';
  const isHero = (uid: string): boolean => unitOf(s, uid)?.side === 'hero';

  switch (e.t) {
    case 'round':
      return line('Round {n}.', { n: e.n });
    case 'act': {
      const src = who(e.uid);
      if (e.use === 'guard') return line(e.was !== undefined ? '{src} guards instead.' : '{src} guards.', { src });
      if (e.use === 'rally') return line('{src} offers a paw up.', { src });
      if (e.use === 'splice') return line('{src} takes one half of it.', { src });
      const def = isHero(e.uid) ? c.get<{ name: string }>('skill', e.use) : c.get<{ name: string }>('move', e.use);
      const use = def?.name ?? OWN_USES[e.use] ?? 'something new';
      if (e.assist) return line('{src} left a paw for this: {use}.', { src, use });
      if (e.held) return line('{src} gets to it now: {use}.', { src, use });
      if (e.was !== undefined) return line('{src} changes the plan: {use}.', { src, use });
      return line('{src}: {use}.', { src, use });
    }
    case 'hit': {
      const data = { src: who(e.src), dst: who(e.dst), n: e.amount, m: e.covered ?? 0, mark: e.cashed ? mark(e.cashed) : '' };
      if (e.src === 'field') return line('it has been a long one: {dst} loosens by {n} without help.', data);
      if (e.note === 'slipped' || e.note === 'decoyed') return line(NOTES[e.note]!, data);
      if (isHero(e.dst)) {
        if (e.covered) {
          const past = e.amount - e.covered;
          return past > 0 ? line('{dst} is rattled by {n}. Cover took {m}.', { ...data, n: past }) : line('cover takes all {m} of it for {dst}.', data);
        }
        if (e.redirected) return line('{dst} steps in and is rattled by {n}.', data);
        if (e.note === 'guarded') return line('{dst} is rattled by {n}, half of what it was.', data);
        if (e.note === 'misted') return line(NOTES.misted!, data);
        return line('{src} rattles {dst} by {n}.', data);
      }
      if (e.note === 'no-grip' || e.note === 'misted') return line(NOTES[e.note]!, data);
      if (e.cashed) return line('{src} cashes in {mark}: {dst} loosens by {n}.', data);
      return line('{src} loosens {dst} by {n}.', data);
    }
    case 'steady':
      return e.src === e.dst
        ? line('{dst} steadies by {n}.', { dst: who(e.dst), n: e.amount })
        : line('{src} steadies {dst} by {n}.', { src: who(e.src), dst: who(e.dst), n: e.amount });
    case 'cover':
      return e.amount > 0
        ? line('{dst} has cover worth {n}.', { dst: who(e.dst), n: e.amount })
        : line('the cover over {dst} is used up.', { dst: who(e.dst) });
    case 'focus':
      return e.delta < 0
        ? line('{dst} spends {n} Focus.', { dst: who(e.uid), n: -e.delta })
        : line('{dst} gains {n} Focus.', { dst: who(e.uid), n: e.delta });
    case 'mark': {
      const data = { dst: who(e.dst), mark: mark(e.id) };
      if (e.op === 'add') return line('{dst} is {mark}.', data);
      return e.op === 'cash' ? line('{mark} is cashed in from {dst}.', data) : line('{dst} is no longer {mark}.', data);
    }
    case 'status': {
      if (e.dst === 'field') {
        const weather = c.get<{ name: string }>('weather', e.id)?.name ?? 'new weather';
        return line(e.op === 'end' ? 'the weather lets go of it: {weather} is over.' : 'the weather turns: {weather}.', { weather });
      }
      const data = { dst: who(e.dst), status: statusDef(c, e.id)?.name ?? 'something new' };
      if (e.op === 'add') return line('{dst} now has this going on: {status}.', data);
      return line(e.op === 'tick' ? '{status} does its bit for {dst}.' : '{status} is over for {dst}.', data);
    }
    case 'tether':
      if (e.why === 'spent') return line('{n} Tether goes into it.', { n: -e.delta });
      if (e.why === 'cash') return line('the Tether hums: +{n}. That one was set up for you.', { n: e.delta });
      if (e.why === 'untie') return line('the Tether hums: +{n} for the last Knot.', { n: e.delta });
      return e.delta < 0 ? line('the Tether slackens by {n}.', { n: -e.delta }) : line('the Tether hums: +{n}.', { n: e.delta });
    case 'knot': {
      const left = s.knots.filter((k) => !k.untied).length;
      if (e.op === 'show') return 'A Knot shows.';
      if (e.op === 'retie') return 'A Knot ties itself again.';
      return left > 0 ? `A Knot slips. ${left} to go.` : 'A Knot slips.';
    }
    case 'stagger':
      return line('the last Knot goes. {dst} is off balance.', { dst: who(e.uid) });
    case 'splice': {
      const half = (id: Id): string => c.get<SpliceHalfDef>('spliceHalf', id)?.nameFragment ?? '';
      const splice = `${half(e.openId)} ${half(e.finishId)}`.trim() || 'a Splice';
      return line('{opener} opens, {finisher} finishes: {splice}.', { opener: who(e.opener), finisher: who(e.finisher), splice });
    }
    case 'frazzle':
      return line('{dst} is Frazzled and sits down on something soft.', { dst: who(e.uid) });
    case 'rally':
      return line('{dst} is up again.', { dst: who(e.uid) });
    case 'settle':
      return line('{dst} settles.', { dst: who(e.uid) });
    case 'away':
      return line('{dst} wanders off to be shy somewhere else.', { dst: who(e.uid) });
    case 'say': {
      if (e.lineId === 'fray-long-one') return 'Fray: "Long one. They are getting tired of it too."';
      const said = c.line(e.lineId);
      // A line of content may name the pair, as {a} and {b}.
      const [a, b] = heroes(s).map((h) => who(h.uid));
      const text = said === undefined ? undefined : line(said, { a: a ?? 'somebody', b: b ?? 'somebody' });
      return text === undefined ? line('{src} says something under its breath.', { src: who(e.uid) }) : line('{src}: "{text}"', { src: who(e.uid), text });
    }
    case 'end':
      return ENDINGS[e.outcome ?? ''] ?? 'That is that.';
    default:
      return 'Something small happens.';
  }
}
