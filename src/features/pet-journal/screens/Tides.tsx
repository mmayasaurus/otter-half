// Three Good Tides: this week, a paw in the water, and the weeks before (spec 3.7).
import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { sfx } from '@/core/fx';
import { useNav } from '@/core/nav';
import { now } from '@/core/sdk';
import { Button, Card, ListRow, Screen, Section, Stack, toast } from '@/core/ui';
import { Otter, OtterAvatar } from '@/kits/pet-otter-kit';
import { DIP_OPENERS } from '../content/lines';
import { roundState } from '../logic/rounds';
import { monthOf } from '../logic/weeks';
import { setTideDay, useOpenRound, useTideDay } from '../store';
import type { Who } from '../store';
import type { SetRow, Weekday } from '../types';
import { SORRY } from '../ui/ReplyTray';
import { ThingCard, sideOf } from '../ui/SetCards';
import { TideCard } from '../ui/TideCard';
import { TideDayPicker } from '../ui/TideDayPicker';
import { monthName, weekRange } from '../ui/words';

const DIP_AGE_MS = 28 * 86_400_000;

function Setup({ who, canWrite }: { who: Who; canWrite: boolean }): ReactNode {
  const nav = useNav();
  const theirs = useTideDay(who.partner?.id).day;
  const [chosen, setChosen] = useState<Weekday | null | undefined>(undefined);
  const day = chosen === undefined ? theirs ?? 0 : chosen;
  const start = (write: boolean): void => {
    setTideDay(who.me.id, day).then(() => { if (write) nav.go('/tides/write'); }, () => toast(SORRY, { tone: 'warn' }));
  };
  return (
    <Card padded="lg">
      <p className="mb-4 text-ink">Once a week you set out three good things, any size, one of them about {who.partner?.name ?? 'someone who was good to you'}.{who.partner && ' When both sets are in, they open together.'}</p>
      <TideDayPicker value={day} onChange={setChosen} theirs={theirs} partnerName={who.partner?.name} />
      <div className="mt-5 grid gap-2">
        {canWrite && <Button block size="lg" onClick={() => start(true)}>Write the first ones now</Button>}
        <Button block variant={canWrite ? 'ghost' : 'primary'} onClick={() => start(false)}>Just set the day</Button>
      </div>
    </Card>
  );
}

interface Find { row: SetRow; index: 0 | 1 | 2; n: number }
function DipAPaw({ who, rows }: { who: Who; rows: readonly SetRow[] }): ReactNode {
  const old = useMemo(() => rows.flatMap((row) => (row.set && now() - row.at >= DIP_AGE_MS ? ([0, 1, 2] as const).filter((i) => row.set?.things[i].text).map((index) => ({ row, index })) : [])), [rows]);
  const [find, setFind] = useState<Find | null>(null);
  if (!old.length) return null;
  const dip = (): void => {
    const others = old.filter((o) => o.row.id !== find?.row.id || o.index !== find.index);
    const pool = others.length ? others : old;
    sfx.play('splash', { volume: 0.4 });
    setFind({ ...pool[Math.floor(Math.random() * pool.length)], n: (find?.n ?? 0) + 1 });
  };
  const shown = find && rows.find((r) => r.id === find.row.id); // gone at once when it was taken back
  return (
    <Section className="mt-0" title="Dip a paw">
      <Card>
        <div className="flex items-center gap-3">
          <div className="relative shrink-0">
            <Otter memberId={who.me.id} pose={find ? 'surface' : 'peek'} size={84} animate label="Your otter at the water’s edge" />
            {find && <svg key={find.n} viewBox="0 0 80 24" className="pointer-events-none absolute inset-x-0 bottom-0 h-6 w-full" aria-hidden="true"><ellipse className="rn-ripple" cx={40} cy={12} rx={30} ry={7} fill="none" stroke="var(--oh-cove)" strokeWidth={2} /></svg>}
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-bold text-ink">{find ? DIP_OPENERS[(find.n - 1) % DIP_OPENERS.length] : 'Something good from a while ago.'}</p>
            <Button className="mt-2" size="sm" variant="secondary" onClick={dip}>{find ? 'Dip again' : 'Dip a paw'}</Button>
          </div>
        </div>
        {find && shown?.set && (
          <div key={find.n} className="rn-rise mt-3" aria-live="polite">
            <ThingCard side={sideOf(who, shown.by, shown.set)} index={find.index} />
            <p className="mt-1.5 text-center text-sm text-ink-2">{monthName(monthOf(shown.set.day), true)}</p>
          </div>
        )}
      </Card>
    </Section>
  );
}

export default function Tides({ who }: { who: Who }): ReactNode {
  const nav = useNav();
  const { pick, sets, tide, loading } = useOpenRound(who);
  const weeks = useMemo(() => {
    const visible = (s: SetRow): boolean => s.set !== null || s.locked;
    return [...new Set([...sets.mine, ...sets.theirs].filter(visible).map((s) => s.round))].sort().reverse();
  }, [sets]);
  const first = !loading && tide.day === undefined && !sets.mine.length;
  const readable = useMemo(() => [...sets.mine, ...sets.theirs], [sets]);
  return (
    <Screen title="Three Good Tides" subtitle="A small look back, once a week">
      <Stack gap={6}>
        {(!first || (pick && sets.theirs.some((t) => t.round === pick.round))) && <TideCard who={who} hub />}
        {first && <Setup who={who} canWrite={pick !== null} />}
        <DipAPaw who={who} rows={readable} />
        <Section className="mt-0" title="Weeks">
          {weeks.length === 0
            ? <Card variant="inset"><p className="text-ink-2">Your first set will sit here. Small things count, soup included.</p></Card>
            : (
              <Card padded={false}>
                {weeks.map((round) => {
                  const mine = sets.mine.find((m) => m.round === round);
                  const theirs = sets.theirs.find((t) => t.round === round);
                  const state = roundState(mine, theirs);
                  // Says what is here to read. When only one set is, it names that one and leaves it there.
                  const line = state === 'both-open' ? 'Both sets' : state === 'own' && !theirs?.open ? 'Only on your side' : state === 'mine-sealed' || state === 'settling' ? 'Tucked in'
                    : state === 'theirs-sealed' ? 'Yours open both' : theirs?.open ? `${who.partner?.name ?? 'Your partner'}’s set${mine ? ', and yours on your side' : ''}` : 'Your set';
                  return (
                    <ListRow key={round} title={weekRange(round)} subtitle={line} chevron onClick={() => nav.go(`/tides/${round}`)}
                      leading={<span className="flex -space-x-2">{mine && <OtterAvatar memberId={who.me.id} size={32} />}{theirs && who.partner && <OtterAvatar memberId={who.partner.id} size={32} />}</span>} />
                  );
                })}
              </Card>
            )}
        </Section>
      </Stack>
    </Screen>
  );
}
