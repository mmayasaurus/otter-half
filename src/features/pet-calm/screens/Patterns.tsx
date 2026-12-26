// All five breathing patterns, with honest words about each.
import type { ReactNode } from 'react';
import { useNav } from '@/core/nav';
import { Badge, Card, Screen, Section } from '@/core/ui';
import { BASIS_LEGEND, BasisChip, DEFAULT_PATTERN_ID, PATTERNS, effectivePhases, lengthsFor, patternsFor, useBreathPrefs } from '@/kits/pet-calm-kit';
import type { BreathIntent, BreathPattern } from '@/kits/pet-calm-kit';
import { useQuery } from '../bridge';
import { getEntry, variantOf } from '../logic/menu';
import { OPENED_HERE, carry, pickSeconds, withQuery } from '../logic/params';
import { useRecents } from '../store';

const INTENT_WORDS: Record<BreathIntent, string> = { settle: 'settling', focus: 'focus', sleep: 'sleep', lift: 'a lift' };
const isIntent = (v: string | undefined): v is BreathIntent => v !== undefined && Object.hasOwn(INTENT_WORDS, v);

const PHASE: Record<BreathPattern['phases'][number]['kind'], string> = { in: 'in', 'top-up': 'sip', hold: 'hold', out: 'out', rest: 'rest' };
const secondsText = (s: number) => String(Math.round(s * 10) / 10);

export function Patterns() {
  const nav = useNav();
  const query = useQuery();
  const recents = useRecents();
  const [prefs] = useBreathPrefs();
  const pace = { gentler: prefs.gentler, skipHolds: prefs.skipHolds };

  const card = (p: BreathPattern): ReactNode => {
    const lengths = lengthsFor(p, pace);
    const open = () => {
      const seconds = pickSeconds(undefined, lengths.map((l) => l.seconds), variantOf(recents, p.id).seconds);
      nav.go(withQuery('/breath/go', { pattern: p.id, seconds, ...carry(query), ...OPENED_HERE }));
    };
    return (
      <li key={p.id} data-pattern={p.id}>
        {/* Named by all it says: the label about the research is the point of this screen, for every reader. */}
        <Card onClick={open} className="w-full text-left">
          <div className="flex flex-col items-start gap-2">
            <div className="flex w-full flex-wrap items-center justify-between gap-x-3 gap-y-1">
              <h3 className="font-display text-xl leading-tight text-ink">{p.name}</h3>
              {p.id === DEFAULT_PATTERN_ID && <Badge tone="cove">Start here</Badge>}
            </div>
            <p className="text-base leading-snug text-ink-2">{p.blurb}</p>
            <p className="nums text-sm font-bold text-ink">
              {effectivePhases(p, pace).map((ph) => `${PHASE[ph.kind]} ${secondsText(ph.seconds)}`).join(' · ')}
            </p>
            <BasisChip pattern={p} expanded />
            <p className="text-sm font-bold text-ink-2">{getEntry(p.id)?.lengthLabel}</p>
          </div>
        </Card>
      </li>
    );
  };

  const intent = isIntent(query.intent) ? query.intent : undefined;
  const first = intent ? patternsFor(intent) : PATTERNS;
  const rest = PATTERNS.filter((p) => !first.includes(p));
  return (
    <Screen title="Breathing">
      <div className="flex flex-col gap-5 pb-4">
        <p className="text-sm leading-relaxed text-ink-2">{BASIS_LEGEND}</p>
        {intent ? (
          <>
            <Section title={`For ${INTENT_WORDS[intent]}`}><ul className="flex flex-col gap-3">{first.map(card)}</ul></Section>
            {rest.length > 0 && <Section title="Also here"><ul className="flex flex-col gap-3">{rest.map(card)}</ul></Section>}
          </>
        ) : (
          <ul className="flex flex-col gap-3">{PATTERNS.map(card)}</ul>
        )}
      </div>
    </Screen>
  );
}
