// The slate itself: today's strip, the jobs, and the stamp coming down on them.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useNav } from '@/core/nav';
import { usePref } from '@/core/prefs';
import { haptics, sfx } from '@/core/fx';
import { day } from '@/core/services';
import { Button, Sheet, Skeleton, toast } from '@/core/ui';
import { FrayMascot } from '@/kits/rpg-art-world';
import { rollInt, rollKey } from '@/kits/rpg-engine';
import type { GrantReceipt } from '@/kits/rpg-save';
import { RewardSummary, RpgUiProvider, rpgSfx } from '@/kits/rpg-ui';
import { fileAll, fileJob, sumReceipts, swap } from './actions';
import { DoodleArt, doodleOf } from './doodles';
import { CHALK_GAP, CHALK_MS, JobRow } from './JobRow';
import type { Ghost } from './JobRow';
import { STAMP_LINES, drawerLine } from './lines';
import { ChalkPanel, usePace } from './parts';
import { useAct, useSlate } from './context';
import type { Row } from './context';
import { T, WEEKDAYS, say } from './strings';

const CONTACT = 120;
const FOLD_AT = 430;
const APART = 160;

/** Ready first, then begun, then the rest; oldest chalk first. */
const rank = (r: Row): number => (r.view.ready ? 0 : r.view.have > 0 ? 1 : 2);
export const inOrder = (rows: readonly Row[]): Row[] => [...rows].sort((a, b) => rank(a) - rank(b) || a.slot.seq - b.slot.seq);

function Doodle({ mine }: { mine: boolean }): ReactNode {
  const { board, partnerBoard, partnerId, nameOf } = useSlate();
  const nav = useNav();
  const pace = usePace();
  const doodle = (mine ? board : partnerBoard)?.doodle ?? null;
  const [lastSeen, setLastSeen] = usePref('rpg-quests.doodleSeen', 0);
  const at = !mine && doodle ? doodle.at : 0;
  // a new one of my partner's draws itself, the first time I look
  const [drawing, setDrawing] = useState(false);
  useEffect(() => {
    if (at > lastSeen) {
      setDrawing(pace === 'normal');
      setLastSeen(at);
    }
  }, [at, lastSeen, pace, setLastSeen]);
  if (mine) {
    const name = doodleOf(doodle?.id)?.name;
    return (
      <button type="button" onClick={() => nav.go('/margin')} aria-label={name ? say(T.changeDoodle, { doodle: name }) : say(T.drawDoodle)} className="grid size-12 place-items-center rounded-control">
        {doodle ? <DoodleArt id={doodle.id} /> : <span className="grid size-10 place-items-center rounded-control border-2 border-dashed border-line-strong text-xl text-ink-2" aria-hidden="true">+</span>}
      </button>
    );
  }
  if (!doodle || !partnerId) return null;
  return (
    <span role="img" aria-label={`${say(T.partnerDoodle, { partner: nameOf(partnerId) })}: ${doodleOf(doodle.id)?.name ?? ''}`} className="grid size-12 place-items-center text-together">
      <DoodleArt key={doodle.at} id={doodle.id} drawing={drawing} />
    </span>
  );
}

export function Strip(): ReactNode {
  const { today, party, partnerId, nameOf } = useSlate();
  const weekday = WEEKDAYS[(new Date(day.startOf(today) + 12 * 3_600_000).getDay() + 6) % 7]!;
  return (
    <ChalkPanel>
      <div className="flex min-h-[4.5rem] items-center gap-2 px-4 py-2">
        <div className="min-w-0 flex-1">
          <p className="font-display text-2xl leading-none font-semibold">{weekday}</p>
          {party.partnerHere && partnerId && <p className="mt-1 text-sm text-ink-2">{say(T.here, { partner: nameOf(partnerId) })}</p>}
        </div>
        <Doodle mine={false} />
        <Doodle mine />
      </div>
    </ChalkPanel>
  );
}

export function Jobs({ onLine }: { onLine(line: string): void }): ReactNode {
  const slate = useSlate();
  const { rows, board, drawn, online, desk, party, draw, seen, total, campaign, names, view, meId, saved } = slate;
  const pace = usePace();
  const { busy, act } = useAct();
  const [ghosts, setGhosts] = useState<ReadonlyMap<number, Ghost>>(new Map());
  const [told, setTold] = useState('');
  const [sum, setSum] = useState<GrantReceipt | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const refocus = useRef(false);
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  useEffect(() => { const all = timers.current; return () => all.forEach(clearTimeout); }, []);
  const later = useCallback((ms: number, run: () => void): void => {
    const timer = setTimeout(() => { timers.current.delete(timer); run(); }, ms);
    timers.current.add(timer);
  }, []);

  const shown = useMemo(() => inOrder([...rows.filter((r) => !ghosts.has(r.slot.seq)), ...[...ghosts.values()].map((g) => g.row)]), [rows, ghosts]);
  const left = rows.filter((r) => ghosts.get(r.slot.seq)?.phase !== 'stamped').length;
  const ready = shown.filter((r) => r.view.ready && !ghosts.has(r.slot.seq));

  // ---- the hint of the first two visits, counted once per visit
  const hint = board?.hint;
  if (seen.hint === undefined && hint !== undefined) seen.hint = hint < 2;
  const noted = useRef(false);
  useEffect(() => {
    if (!seen.hint || hint === undefined || !saved || noted.current) return;
    noted.current = true;
    // this visit counts once, also when I come back to the slate from an errand
    if (!hinted.has(seen)) { hinted.add(seen); void desk.docs.merge('rpg-quests.board', meId, { hint: Math.min(2, hint + 1) }).catch(() => undefined); }
  }, [seen, hint, saved, desk, meId]);

  // ---- "it noticed": a job that was already done when it was written
  const fresh = shown.filter((r) => r.fresh);
  const noticed = fresh.some((r) => r.view.ready);
  const freshCount = fresh.length;
  useEffect(() => {
    if (!noticed || seen.chimed || pace !== 'normal') return;
    seen.chimed = true;
    later(freshCount * CHALK_GAP + CHALK_MS + 180, () => rpgSfx.mark());
  }, [noticed, freshCount, seen, pace, later]);

  // ---- filing
  const drop = useCallback((seq: number): void => {
    setGhosts((g) => {
      if (!g.has(seq)) return g;
      const next = new Map(g);
      next.delete(seq);
      return next;
    });
  }, []);
  const put = useCallback((seq: number, ghost: Ghost): void => setGhosts((g) => new Map(g).set(seq, ghost)), []);
  const comeDown = useCallback((row: Row, receipt: GrantReceipt, after = 0): void => {
    const { seq } = row.slot;
    later(after, () => {
      put(seq, { row, phase: 'stamped', receipt });
      if (pace !== 'quick') later(pace === 'normal' ? CONTACT : 0, () => { sfx.play('place'); haptics.medium(); });
      later(pace === 'normal' ? FOLD_AT : pace === 'calm' ? 900 : 0, () => drop(seq));
    });
  }, [later, put, drop, pace]);
  const lineFor = useCallback((seq: number, before: number, k: number): string => {
    for (let i = before + 1; i <= before + k; i++) { const nth = drawerLine(i); if (nth) return nth; }
    return STAMP_LINES[rollInt(campaign.seed, rollKey('slate', 'stamp', seq, meId, 'pick'), STAMP_LINES.length)]!;
  }, [campaign.seed, meId]);

  const file = (row: Row): void => {
    const { seq } = row.slot;
    if (busy || ghosts.has(seq)) return;
    put(seq, { row, phase: 'filing' });
    refocus.current = true;
    const before = total;
    void act('file', async () => {
      const receipt = await fileJob(desk, seq, party.level);
      comeDown(row, receipt);
      onLine(lineFor(seq, before, 1));
      const finds = Object.entries(receipt.mats[meId] ?? {}).map(([id, n]) => `${n} ${(names?.material?.(id) ?? id).toLowerCase()}`).join(', ');
      setTold(finds ? say(T.filedLive, { xp: receipt.xp, finds }) : say(T.filedLiveXp, { xp: receipt.xp }));
    }).then((ok) => { if (!ok) drop(seq); });
  };
  const stampAll = (): void => {
    if (busy) return;
    const bySeq = new Map(ready.map((r) => [r.slot.seq, r]));
    ready.forEach((r) => put(r.slot.seq, { row: r, phase: 'filing' }));
    const before = total;
    let next = 0;
    void act('all', async () => {
      const { receipts, error } = await fileAll(desk, [...bySeq.keys()], () => party.level, (seq, receipt) => {
        const at = performance.now();
        next = Math.max(at, next + APART);
        comeDown(bySeq.get(seq)!, receipt, pace === 'normal' ? next - at : 0);
        bySeq.delete(seq);
      });
      bySeq.forEach((_, seq) => drop(seq));
      const paid = sumReceipts(receipts);
      if (paid) {
        onLine(lineFor(ready[0]!.slot.seq, before, receipts.length));
        setTold(say(T.filedAll, { n: receipts.length }));
        later(pace === 'normal' ? next - performance.now() + 700 : 0, () => setSum(paid));
      }
      if (error) throw error as Error;
    });
  };
  const change = (seq: number): void => {
    if (!draw) return;
    void act('swap', async () => { if (!await swap(desk, seq, draw)) toast(say(T.swapNone), { key: 'rpg-quests.swap' }); });
  };

  // after a stamp the next form is under the thumb, or the title when there is none
  const count = ghosts.size;
  useEffect(() => {
    if (count > 0 || !refocus.current) return;
    refocus.current = false;
    const next = list.current?.querySelector<HTMLElement>('button[data-file]:not(:disabled)');
    (next ?? heading.current)?.focus({ preventScroll: true });
  }, [count]);

  const allFiled = board !== undefined && board.seq > 1;
  const chalkingIn = shown.some((r) => r.fresh && !seen.chalked.has(r.slot.seq));
  const mood = shown.length === 0 ? 'asleep' : chalkingIn ? 'holding' : ready.length ? 'proud' : 'bouncy';
  return (
    <section aria-labelledby="slate-jobs">
      <div className="flex items-end gap-2 px-1">
        <div className="min-w-0 flex-1 pb-1.5">
          <h2 id="slate-jobs" ref={heading} tabIndex={-1} className="font-display text-xl leading-tight font-semibold outline-none">{say(T.jobsTitle)}</h2>
          {(left > 0 || seen.hint) && (
            <p className="text-sm text-ink-2">{[left > 0 && say(T.onSlate, { n: left }), seen.hint && say(T.hint)].filter(Boolean).join('. ').replace(/\.\. /, '. ')}</p>
          )}
        </div>
        <Ledge mood={mood} />
      </div>
      <ChalkPanel>
        {ready.length > 1 && (
          <div className="p-3">
            <Button block variant="accent" loading={busy === 'all'} disabled={!online || busy !== null} onClick={stampAll}>{say(T.stampAll, { n: ready.length })}</Button>
          </div>
        )}
        {shown.length > 0 ? (
          <ul ref={list} aria-label={say(T.jobsTitle)}>
            <AnimatePresence initial={false}>
              {shown.map((row, i) => {
                const ghost = ghosts.get(row.slot.seq);
                return (
                  <motion.li
                    key={row.slot.seq} exit={pace === 'normal' ? { height: 0, opacity: 0 } : { opacity: 0 }} transition={{ duration: pace === 'normal' ? 0.22 : 0.1 }}
                    className={`overflow-hidden ${i > 0 || ready.length > 1 ? 'slate-rule' : ''}`}
                  >
                    <JobRow
                      row={row} order={Math.max(0, fresh.indexOf(row))} busy={busy !== null} {...(ghost ? { ghost } : {})}
                      onFile={() => file(row)} onSwap={() => change(row.slot.seq)} onSkip={() => drop(row.slot.seq)}
                    />
                  </motion.li>
                );
              })}
            </AnimatePresence>
          </ul>
        ) : (
          <div className="px-5 py-7 text-center">
            {drawn
              ? <p className="font-display text-lg leading-snug">{say(allFiled ? T.allFiled : T.nothing)}</p>
              : <div role="status" aria-label={say(T.chalking)} className="flex flex-col gap-3"><Skeleton height={44} /><Skeleton height={44} /><Skeleton height={44} /></div>}
          </div>
        )}
      </ChalkPanel>
      <p role="status" className="sr-only">{told}</p>
      <Sheet open={sum !== null} onClose={() => setSum(null)} label={say(T.filedAll, { n: 2 })} tone="adventure">
        {sum && (
          // odd jobs pay their finds to whoever filed, so only that column is shown
          <RpgUiProvider party={{ ...view, heroes: view.heroes.filter((h) => h.memberId === meId) }} names={names}>
            <RewardSummary bundle={sum} forBoth={false} doneLabel={say(T.lovely)} onDone={() => setSum(null)} />
          </RpgUiProvider>
        )}
      </Sheet>
    </section>
  );
}
/** Visits whose hint has been counted; a visit is one opening of the feature. */
const hinted = new WeakSet<object>();

/** Fray sits on the top edge of the slate. */
function Ledge({ mood }: { mood: 'asleep' | 'holding' | 'proud' | 'bouncy' }): ReactNode {
  return <span className="-mb-2 shrink-0" aria-hidden="true"><FrayMascot mood={mood} size={48} /></span>;
}
