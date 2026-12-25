// The words on an envelope, for the card, the sheet and screen readers. Pure.
import { ENVELOPE_COPY, fill } from './copy';
import { dayGap, dayLabel, describeRule, localDayOf } from './envelope-logic';
import type { Envelope, EnvelopeLook, LocalDay, RevealRule } from './types';

export interface EnvelopeWords {
  /** "from Sam" for the reader, "Sealed for Sam" / "Delivered" / … for the author */
  who: string;
  /** the rule line, or when it was opened */
  rule: string;
  /** one label for the whole card */
  spoken: string;
}

export function envelopeWords(e: Envelope<unknown>, look: EnvelopeLook, c: { partner: string; me: string; now: number; today: LocalDay }): EnvelopeWords {
  const rule = e.state === 'opened' && e.openedAt !== undefined
    ? fill(ENVELOPE_COPY.opened, { day: openedDay(e.openedAt, c.today) })
    : describeRule(e.rule, {
        now: c.now, today: c.today, side: e.mine ? 'author' : 'reader', openable: e.state === 'openable' || e.state === 'opened',
        authorName: e.mine ? c.me : c.partner, readerName: e.mine ? c.partner : c.me,
      });
  const name = ENVELOPE_COPY.lookName[look];
  if (!e.mine) {
    return { who: fill(ENVELOPE_COPY.from, { name: c.partner }), rule, spoken: sentence(`${name} from ${c.partner}: ${e.label}`, rule) };
  }
  const status = e.state === 'openable' ? ENVELOPE_COPY.delivered : fill(ENVELOPE_COPY.sealedFor, { name: c.partner });
  return {
    who: status, rule: rule === status ? '' : rule,
    spoken: sentence(`${name} for ${c.partner}: ${e.label}`, status, rule === status ? '' : rule),
  };
}

export function openedDay(at: number, today: LocalDay): string {
  const day = localDayOf(at);
  const gap = dayGap(day, today);
  return gap <= 0 ? 'today' : gap === 1 ? 'yesterday' : dayLabel(day, today);
}

/** Whole days shown on the capsule dial; undefined for rules without a date. */
export function daysUntil(rule: RevealRule, today: LocalDay): number | undefined {
  if (rule.type === 'at') return Math.max(0, dayGap(today, localDayOf(rule.when)));
  if (rule.type === 'on-day') return Math.max(0, dayGap(today, rule.day));
  return undefined;
}

const sentence = (...parts: string[]): string => parts.filter(Boolean).map((p) => (/[.!?…]$/.test(p) ? p : `${p}.`)).join(' ');
