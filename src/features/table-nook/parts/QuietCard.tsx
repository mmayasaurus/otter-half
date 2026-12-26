// "Still fancy this one?" (spec 4.4). Three answers of equal weight, none of them wrong.
import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { useToday } from '@/core/services';
import { now } from '@/core/sdk';
import { Button, Card, OtterAvatar, confirmDialog, toast } from '@/core/ui';
import { answerMatchDraw, offerMatchDraw, shelveMatch } from '@/kits/table-core-kit';
import { CONFIRM, COPY, QUIET, TOAST, fill, pickFor } from '../content/copy';
import { answerQuiet } from '../data/picks';
import { runOnMatch } from '../data/source';
import { useHub } from '../data/useHub';
import { quietCard } from '../logic/quiet';
import type { QuietAnswer, QuietCard as CardData } from '../logic/quiet';

const FAREWELL_MS = 900;

export function QuietCard() {
  const hub = useHub();
  const today = useToday();
  const still = useReducedMotion();
  const [busy, setBusy] = useState(false);
  /** The card stays for a moment after "Keep it going", so the otter can wave it off. */
  const [leaving, setLeaving] = useState<CardData | null>(null);

  const card = hub.picksLoading || hub.reads === 'loading'
    ? null
    : quietCard({ rows: hub.rows, me: hub.me.id, now: now(), today, enabled: hub.quietCards, mine: hub.mine, theirs: hub.partner ? hub.theirs : null });
  const shown = leaving ?? card;

  const answer = (row: CardData['row'], choice: QuietAnswer['choice']): void => {
    answerQuiet(hub.me.id, row.matchId, row.commitNo, choice, today).catch((err: unknown) => {
      console.error('[table-nook] could not keep the answer', err);
      toast(TOAST.failed);
    });
  };
  const act = async (operation: () => Promise<boolean>): Promise<{ ok: boolean; changed: boolean }> => {
    setBusy(true);
    try {
      return await runOnMatch(operation);
    } finally {
      setBusy(false);
    }
  };

  const keep = (c: CardData): void => {
    setLeaving(c);
    setTimeout(() => setLeaving(null), FAREWELL_MS);
    sfx.play('pop');
    haptics.light();
    answer(c.row, 'keep');
    toast(TOAST.kept);
  };
  const shelve = async ({ row }: CardData): Promise<void> => {
    const { ok, changed } = await act(() => shelveMatch(row.game, row.matchId));
    if (!ok) return;
    answer(row, 'shelve');
    if (!changed) return;
    sfx.play('slide');
    toast(TOAST.shelved);
  };
  const suggest = async ({ row }: CardData): Promise<void> => {
    const name = hub.partner?.name ?? '';
    if (!(await confirmDialog({ ...CONFIRM.draw, title: row.mode === 'team' ? 'Suggest calling it a day?' : CONFIRM.draw.title, body: fill(CONFIRM.draw.body, { name }) }))) return;
    const { ok, changed } = await act(() => offerMatchDraw(row.game, row.matchId));
    if (!ok) return;
    answer(row, 'draw');
    if (changed) toast(fill(TOAST.drawSent, { name }));
  };
  const agree = async ({ row }: CardData): Promise<void> => {
    const { ok, changed } = await act(() => answerMatchDraw(row.game, row.matchId, true));
    if (!ok || !changed) return;
    sfx.play('success');
    toast(TOAST.drawn);
  };
  const notYet = async (c: CardData): Promise<void> => {
    const { ok } = await act(() => answerMatchDraw(c.row.game, c.row.matchId, false));
    if (ok) keep(c);
  };
  const shelveInstead = async (c: CardData): Promise<void> => {
    const { ok } = await act(() => answerMatchDraw(c.row.game, c.row.matchId, false));
    if (ok) await shelve(c);
  };

  const words = { name: hub.partner?.name ?? 'Your partner', Game: shown ? hub.titleOf(shown.row.game) : '' };
  const off = busy || leaving !== null || !hub.online;
  const drawLabel = shown?.row.mode === 'team' ? QUIET.day : QUIET.draw;

  return (
    <AnimatePresence initial={false}>
      {shown && (
        <motion.section
          key={shown.row.matchId + shown.kind}
          className="relative pt-11"
          aria-label={shown.kind === 'ask' ? QUIET.title : QUIET.offeredTitle}
          data-quiet={shown.kind}
          initial={still ? { opacity: 0 } : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          transition={{ duration: still ? 0.15 : 0.25 }}
        >
          <motion.div
            className="absolute top-0 right-7 z-0"
            initial={still ? false : { y: 30 }}
            animate={still ? undefined : leaving ? { y: [0, -5, -5, 52] } : { y: 0 }}
            transition={leaving ? { duration: FAREWELL_MS / 1000, times: [0, 0.2, 0.6, 1] } : { type: 'spring', stiffness: 240, damping: 18, delay: 0.15 }}
            aria-hidden="true"
          >
            <OtterAvatar look={hub.me.otter} size={58} mood={leaving ? 'happy' : 'calm'} />
            {leaving && <span className="absolute -top-1 -left-4 -rotate-12 text-2xl">👍</span>}
          </motion.div>
          <Card className="z-10">
            <h2 className="font-display text-xl leading-tight font-semibold">{shown.kind === 'ask' ? QUIET.title : QUIET.offeredTitle}</h2>
            <p className="mt-1.5 text-ink-2">
              {fill(shown.kind === 'ask' ? pickFor(QUIET.bodies, `${shown.row.matchId}:${shown.row.commitNo}`) : QUIET.offeredBody, words)}
            </p>
            {shown.kind === 'ask' && shown.partnerKeeps && <p className="mt-1 font-bold">{fill(QUIET.partnerKeeps, words)}</p>}
            <div className="mt-4 flex flex-col gap-2">
              {shown.kind === 'ask' ? (
                <>
                  <Button variant="secondary" block disabled={busy || leaving !== null} onClick={() => keep(shown)}>{QUIET.keep}</Button>
                  <Button variant="secondary" block disabled={off} onClick={() => void shelve(shown)}>{QUIET.shelve}</Button>
                  <Button variant="secondary" block disabled={off} onClick={() => void suggest(shown)}>{drawLabel}</Button>
                </>
              ) : (
                <>
                  <Button variant="secondary" block disabled={off} onClick={() => void agree(shown)}>{shown.row.mode === 'team' ? QUIET.day : QUIET.agree}</Button>
                  <Button variant="secondary" block disabled={off} onClick={() => void notYet(shown)}>{QUIET.notYet}</Button>
                  <Button variant="ghost" block disabled={off} onClick={() => void shelveInstead(shown)}>{QUIET.shelveInstead}</Button>
                </>
              )}
            </div>
            {!hub.online && <p className="mt-2 text-center text-sm text-ink-2">{COPY.needsConnection}</p>}
          </Card>
        </motion.section>
      )}
    </AnimatePresence>
  );
}
