// "Patterns in your own notes, nothing more" (spec 3.8, 4.13). Owner only; no scores, no grades, no progress.
import { useMemo } from 'react';
import type { ReactNode } from 'react';
import { useToday } from '@/core/services';
import { Card, Screen, Section, Skeleton, Stack, cx } from '@/core/ui';
import { Otter } from '@/kits/pet-otter-kit';
import { INSIGHT_EARLY, INSIGHT_FOOTER, INSIGHT_NONE } from '../content/insightCopy';
import { STATES, STATE_LIST } from '../content/states';
import { addDays } from '../days';
import { WINDOW_DAYS, brighterWith, buildRows, factorSentence, inWindow, isReady, ribbon, stateMix } from '../insights';
import { useMyEntries } from '../store';
import type { Who } from '../store';
import { SeaGlyph } from '../ui/SeaGlyph';
import { WeeklyText, useMyCareKinds, weeklyOf } from '../ui/Weekly';

/** The one emphasis the sentences use: **label**. */
function Marked({ text }: { text: string }): ReactNode {
  return text.split('**').map((part, i) => (i % 2 ? <strong key={i} className="font-extrabold text-ink">{part}</strong> : part));
}

export default function Insights({ who }: { who: Who }): ReactNode {
  const today = useToday();
  const { entries, loading } = useMyEntries();
  const meId = who.me.id;
  const care = useMyCareKinds(addDays(today, -(WINDOW_DAYS - 1)), today, meId);

  const view = useMemo(() => {
    const lately = inWindow(entries, today);
    if (!isReady(lately)) return null;
    return { mix: stateMix(lately), days: ribbon(entries, today), factors: brighterWith(buildRows(lately, care)), weekly: weeklyOf(entries, today, meId, care) };
  }, [entries, care, today, meId]);

  if (!view) {
    return (
      <Screen title="Insights">
        {loading ? <Skeleton className="h-40 rounded-card" /> : (
          <div className="flex flex-col items-center gap-3 pt-6 text-center">
            <Otter memberId={meId} size={168} pose="sit" animate label="Your otter, sitting" />
            <p className="max-w-72 text-balance text-lg font-semibold text-ink">{INSIGHT_EARLY}</p>
          </div>
        )}
      </Screen>
    );
  }
  const { mix, days, factors, weekly } = view;
  return (
    <Screen title="Insights" subtitle="Only you can see this">
      <Stack gap={6}>
        <Section className="mt-0" title="Your waters lately">
          <Card>
            <ul aria-label="Your last four weeks" className="mb-4 flex flex-wrap gap-1">
              {days.map((d) => <li key={d.day} className={cx('grid size-8 place-items-center rounded-control', STATES[d.state].soft, STATES[d.state].text)}><SeaGlyph state={d.state} size={18} label /></li>)}
            </ul>
            <div aria-hidden="true" className="flex h-4 gap-0.5 overflow-hidden rounded-pill">
              {STATE_LIST.filter((s) => mix.counts[s]).map((s) => <span key={s} className={STATES[s].solid} style={{ flex: mix.counts[s] }} />)}
            </div>
            <ul aria-label="Entries by water" className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1">
              {STATE_LIST.map((s) => <li key={s} className="flex items-center gap-1.5 text-sm font-semibold text-ink"><SeaGlyph state={s} size={18} className={STATES[s].text} />{STATES[s].name} {mix.counts[s]}</li>)}
            </ul>
            <p className="mt-3 text-ink">{mix.sentence}</p>
          </Card>
        </Section>
        <Section className="mt-0" title="What often comes with brighter days">
          <Card>
            {factors.length ? <ul className="grid gap-2.5">{factors.map((f) => <li key={`${f.kind}:${f.id}`} className="text-ink"><Marked text={factorSentence(f)} /></li>)}</ul> : <p className="text-ink">{INSIGHT_NONE}</p>}
            <p className="mt-3 text-sm text-ink-2">{INSIGHT_FOOTER}</p>
          </Card>
        </Section>
        {weekly && <Section className="mt-0" title="Last week, gently"><WeeklyText weekly={weekly} /></Section>}
      </Stack>
    </Screen>
  );
}
