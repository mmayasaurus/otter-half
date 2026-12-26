import { useMemo, useState } from 'react';
import { useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import { useMe } from '@/core/sdk';
import { useStats } from '@/core/services';
import { Badge, Button, EmptyState, OtterAvatar, Screen, Sheet, cx } from '@/core/ui';
import { Shell } from '../art/Shells';
import { findGame } from '../hooks/useDip';
import { useShore } from '../hooks/useShore';
import { useWays } from '../hooks/useWays';
import { dayAndMonth, longDay, monthName } from '../logic/dayWords';
import { layoutShoreline, shoreCountLabel } from '../logic/shoreline';
import type { MonthStrip, ShellSpot, ShoreDay } from '../logic/shoreline';

const MONTHS_AT_A_TIME = 6;
const titleOf = (gameId: string): string => findGame(gameId)?.title ?? 'a pool from another tide';

function Month({ strip, onPick }: { strip: MonthStrip; onPick: (spot: ShellSpot) => void }) {
  return (
    <section aria-label={`${monthName(strip.month)}, ${strip.count} ${strip.count === 1 ? 'shell' : 'shells'}`}>
      <div className="flex items-center">
        <span className="h-0.5 w-4 bg-line-strong" aria-hidden="true" />
        <h2 className="rounded-control border-2 border-line-strong bg-surface-2 px-3 py-1 font-display text-ink">{monthName(strip.month)} · {strip.count}</h2>
      </div>
      <ol className="relative" style={{ height: strip.height + 12 }}>
        {strip.spots.map((s) => (
          <li key={s.raftDay} className="absolute" style={{ left: `calc(${s.x * 100}% - 22px)`, top: s.y - 6 }}>
            <button
              type="button" onClick={() => onPick(s)} className="relative flex size-11 items-center justify-center rounded-pill"
              aria-label={`${dayAndMonth(s.raftDay)}, ${titleOf(s.gameId)}, you both dipped${s.milestone ? `. Shell number ${s.milestone}` : ''}`}
            >
              <Shell shape={s.shape} tone={s.tone} rot={s.rot} size={34 * s.scale} />
              {s.milestone && (
                <span className="absolute -bottom-2.5 left-1/2 -translate-x-1/2 rounded border border-line-strong bg-surface px-1.5 text-xs font-extrabold leading-4 text-ink" aria-hidden="true">{s.milestone}</span>
              )}
            </button>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function ShorelineScreen() {
  return <Beach days={useShore()} />;
}

export function Beach({ days }: { days: ShoreDay[] }) {
  const nav = useNav();
  const { leave } = useWays();
  const me = useMe();
  const still = useReducedMotion();
  const strips = useMemo(() => layoutShoreline(days), [days]);
  const best = useStats('arcade-daily-dip').me.bestScore;
  const [months, setMonths] = useState(MONTHS_AT_A_TIME);
  const [picked, setPicked] = useState<ShellSpot>();

  return (
    <Screen title="Shoreline" subtitle={shoreCountLabel(days.length)} padded={false} bodyClassName="dip-sand">
      <div className="relative h-20 overflow-hidden" aria-hidden="true">
        <svg viewBox="-20 0 400 80" preserveAspectRatio="none" className={cx('absolute -left-5 size-full w-[calc(100%+40px)]', !still && 'dip-lap')}>
          <path d="M-20 0 H380 V56 Q350 70 320 58 T260 58 T200 58 T140 58 T80 58 T20 58 T-40 58 Z" fill="var(--oh-surface)" opacity="0.8" />
          <path d="M-20 0 H380 V48 Q350 62 320 50 T260 50 T200 50 T140 50 T80 50 T20 50 T-40 50 Z" fill="color-mix(in srgb, var(--oh-cove) 42%, var(--oh-cove-soft))" />
          <path d="M-20 0 H380 V24 Q350 36 320 26 T260 26 T200 26 T140 26 T80 26 T20 26 T-40 26 Z" fill="color-mix(in srgb, var(--oh-cove) 66%, var(--oh-cove-soft))" />
        </svg>
      </div>
      <div className="px-4 pb-8">
        {days.length === 0 ? (
          <EmptyState
            icon={<OtterAvatar look={me.otter} size={96} mood="sleepy" />} title="A clean stretch of sand"
            body="Your beach starts with the first day you both dip."
            action={<Button onClick={leave}>Back to the Dip</Button>}
          />
        ) : (
          <div className="flex flex-col gap-5">
            {best !== null && best > 0 && <p><Badge tone="cove">Best pair tide: {best}</Badge></p>}
            {strips.slice(0, months).map((strip) => <Month key={strip.month} strip={strip} onPick={setPicked} />)}
            {strips.length > months && (
              <Button variant="secondary" className="self-center" onClick={() => setMonths((n) => n + MONTHS_AT_A_TIME)}>Further up the beach</Button>
            )}
          </div>
        )}
      </div>
      <Sheet
        open={picked !== undefined} onClose={() => setPicked(undefined)} title={picked && longDay(picked.raftDay)}
        footer={picked && <Button block onClick={() => { setPicked(undefined); nav.go(`/reveal/${picked.raftDay}?from=shore`); }}>Replay the reveal</Button>}
      >
        {picked && (
          <div className="flex items-center gap-4 pb-2">
            <Shell shape={picked.shape} tone={picked.tone} size={64} />
            <div>
              <p className="font-display text-xl text-ink">{titleOf(picked.gameId)}</p>
              <p className="text-ink-2">You both dipped. Shell number {picked.index} on your beach.</p>
            </div>
          </div>
        )}
      </Sheet>
    </Screen>
  );
}
