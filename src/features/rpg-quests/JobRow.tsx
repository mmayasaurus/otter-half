// One job on the slate. The words carry everything; the chalk only makes it nice to look at.
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Ellipsis } from 'lucide-react';
import { go } from '@/core/nav';
import { Button, IconButton, Menu } from '@/core/ui';
import { rpgLinks, useExpedition } from '@/kits/rpg-save';
import type { GrantReceipt } from '@/kits/rpg-save';
import type { Job } from './model';
import { usePace, wait } from './parts';
import { useSlate } from './context';
import type { Row } from './context';
import { Finds, StampMark } from './Stamp';
import { T, say } from './strings';
import type { Line } from './strings';

/** A sensible place to go for a goal, if there is one in this build. */
export function linkFor(goal: Job['goal'], trail: boolean): { line: Line; path: string } | null {
  switch (goal.k) {
    case 'settle': case 'node': case 'check': case 'splice': case 'cash': case 'untie': case 'kettle': case 'insync':
      return trail ? { line: T.linkTrail, path: rpgLinks.expedition() } : null;
    case 'gift': case 'upgrade': case 'craft': return { line: T.linkGear, path: rpgLinks.gear() };
    case 'errand': return { line: T.linkLodge, path: rpgLinks.lodge() };
    case 'waymark': return trail ? { line: T.linkMap, path: rpgLinks.expedition() } : null;
    case 'fish': return { line: T.linkFishing, path: rpgLinks.fishing() };
    case 'cook': return { line: T.linkGalley, path: rpgLinks.galley() };
    default: return null;
  }
}
export function GoalLink({ job }: { job: Job }): ReactNode {
  const { has } = useSlate();
  const expedition = useExpedition();
  const to = linkFor(job.goal, expedition?.status === 'active');
  if (!to || !has(rpgLinks.parse(to.path)?.moduleId ?? '')) return null;
  return (
    <button type="button" onClick={() => go(to.path)} className="-mb-2 inline-flex min-h-11 items-center pe-3 text-sm font-semibold text-primary underline decoration-dotted underline-offset-4">
      {say(to.line)}
    </button>
  );
}

function Tick({ on, draw, delay }: { on: boolean; draw: boolean; delay: number }): ReactNode {
  return (
    <svg viewBox="0 0 28 28" width={28} height={28} fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="mt-0.5 shrink-0">
      <path d="M5 6.200c6-1 12-1 18.200-.4.6 5.600.5 11-.2 16.800-6 .7-12 .7-17.800 0C4.500 17 4.500 11.600 5 6.200z" stroke="currentColor" strokeWidth={1.800} opacity={0.75} />
      {on && <path className="slate-tick text-good" d="M8.500 14.500c1.800 1.500 3 3.200 4.200 5.200 2.800-6.500 6.300-11 11.300-15.200" stroke="currentColor" strokeWidth={3} pathLength={1} {...(draw ? { 'data-draw': '', style: wait(delay) } : {})} />}
    </svg>
  );
}

export interface Ghost { row: Row; phase: 'filing' | 'stamped'; receipt?: GrantReceipt }
export const CHALK_MS = 240;
export const CHALK_GAP = 120;

export function JobRow({ row, ghost, order, busy, onFile, onSwap, onSkip }: {
  row: Row; ghost?: Ghost; order: number; busy: boolean; onFile(): void; onSwap(): void; onSkip(): void;
}): ReactNode {
  const { online, seen, board, today, meId } = useSlate();
  const pace = usePace();
  const { slot, view } = row;
  const lively = pace === 'normal';
  // both are decided once, when the row first comes up in this visit
  const [chalk] = useState(() => lively && row.fresh && !seen.chalked.has(slot.seq));
  const [draw] = useState(() => lively && !seen.ticked.has(slot.seq));
  const delay = chalk ? order * CHALK_GAP : 0;
  useEffect(() => { seen.chalked.add(slot.seq); }, [seen, slot.seq]);
  useEffect(() => { if (view.ready) seen.ticked.add(slot.seq); }, [seen, view.ready, slot.seq]);

  const title = view.withdrawn ? say(T.withdrawn) : view.unread ? say(T.unread) : view.job!.title;
  const text = view.withdrawn ? say(T.withdrawnText) : view.unread ? say(T.unreadText) : view.job!.text;
  const stamped = ghost?.phase === 'stamped';
  const used = board?.swapDay === today;
  return (
    <div data-seq={slot.seq} data-testid="job" data-ready={view.ready || undefined} className={`flex items-start gap-3 px-3 py-3 ${stamped && lively ? 'slate-squash' : ''}`} {...(stamped ? { onClick: onSkip } : {})}>
      <Tick on={view.ready} draw={draw} delay={delay + (chalk ? CHALK_MS : 0)} />
      <div className={`min-w-0 flex-1 ${chalk ? 'slate-chalk' : ''}`} style={chalk ? wait(delay) : undefined}>
        <p className="font-display text-lg leading-tight font-semibold wrap-break-word">{title}</p>
        <p className="mt-0.5 leading-snug text-ink-2">{text}</p>
        {!stamped && (view.ready
          ? <p className="mt-1 text-sm font-semibold text-good">{say(T.ready)}</p>
          : view.n > 1 && <p className="nums mt-1 text-sm font-semibold">{say(T.ofN, { have: view.have, n: view.n })}</p>)}
        {!view.ready && view.job && <GoalLink job={view.job} />}
      </div>
      {stamped ? (
        <span className="flex shrink-0 flex-col items-end gap-1 py-1">
          <StampMark seq={slot.seq} lively={lively} />
          <Finds xp={ghost.receipt?.xp ?? 0} mats={ghost.receipt?.mats[meId] ?? {}} lively={lively} />
        </span>
      ) : view.ready ? (
        <Button data-file={slot.seq} variant="accent" loading={ghost?.phase === 'filing'} disabled={!online || (busy && !ghost)} aria-label={say(T.fileName, { job: title })} onClick={onFile} className="shrink-0">
          {say(T.fileIt)}
        </Button>
      ) : !view.unread && (
        <span className="-me-2 -mt-1.5 shrink-0">
          <Menu
            label={say(T.more, { job: title })} trigger={(p) => <IconButton {...p} label={say(T.more, { job: title })} icon={Ellipsis} />}
            items={[{ label: say(used ? T.swapUsed : T.swap), disabled: used || !online || busy, onSelect: onSwap }]}
          />
        </span>
      )}
    </div>
  );
}
