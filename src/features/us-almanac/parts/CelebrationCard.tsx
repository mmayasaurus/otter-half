// One milestone at a time, at the top of the page, for the week after it happened (spec 4.5, 4.6).
import { NotebookPen, ScrollText, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useState, type ReactElement } from 'react';
import { celebrate, haptics, sfx, useReducedMotion } from '@/core/fx';
import { link } from '@/core/nav';
import { now, useChannel } from '@/core/sdk';
import { Button, Card, IconButton, toast } from '@/core/ui';
import { canHandoff, handoff, hasMoment, keep, milestones, moment, ReactionRow, useUs, type LocalDay, type Milestone } from '@/kits/us-common-kit';
import { celebrationLine } from '../content/celebrations';
import { COPY } from '../content/copy';
import { addDays } from '../days';
import { tell, useSeenMilestones, useSinceNote } from '../hooks';
import { dueCard, dueList, keepsakeSource, milestoneRef, planMoment, whenLine } from '../milestoneView';
import { FEATURE, SETTINGS, useInstalled, useLoaded } from '../platform';
import { useBothHere } from './Header';

const LIVE = 'us-almanac.live';
interface Cheer {
  t: 'cheer';
  id: string;
}

const burst = (m: Pick<Milestone, 'kind'> | undefined): void => {
  celebrate(m?.kind === 'days' || m?.kind === 'years' ? 'pearls' : 'confetti');
};

/** Cheers already played on this phone since the app was opened. */
const played = new Set<string>();

/** Plays my partner's celebration here too, once per milestone. My own card is not touched. */
export function useCheers(onCheer: () => void): void {
  const { partner, profile, today } = useUs();
  useChannel<Cheer>(LIVE, (msg, from) => {
    if (msg?.t !== 'cheer' || typeof msg.id !== 'string' || from !== partner?.id || played.has(msg.id)) return;
    played.add(msg.id);
    // Their calendar may be a day ahead of mine, so look a little past today.
    const since = profile.togetherSince;
    const m = since ? milestones(since, since, addDays(today, 2)).find((x) => x.id === msg.id) : undefined;
    burst(m);
    sfx.play('pop');
    haptics.success();
    onCheer();
    toast(COPY.card.cheer(partner.name, m?.label ?? 'a milestone'), { icon: '🎉', key: `us-almanac.cheer.${msg.id}` });
  });
}

/** Milestones whose reward and keepsake this phone has seen to since the app was opened. */
const noticed = new Set<string>();

/** Repeats the kit's own daily check for the card on show, whose effects happen once per Raft whoever asks. */
function useNotice(card: Milestone | null, due: readonly Milestone[], since: LocalDay): void {
  const [note] = useSinceNote();
  const loaded = useLoaded(SETTINGS);
  // Until the note speaks about this very date, nobody can tell whether it was just moved.
  const known = loaded && note?.to === since;
  useEffect(() => {
    if (!card || !known || noticed.has(card.id)) return;
    const plan = planMoment(card, due, note, now());
    if (!plan) return;
    noticed.add(card.id);
    const source = keepsakeSource(card);
    keep({ kind: 'milestone', day: card.day, title: card.label, by: 'both', source }, { auto: true }).catch((error: unknown) => {
      noticed.delete(card.id);
      console.error('us-almanac: could not keep a milestone', error);
    });
    if (plan.moment && !hasMoment(plan.moment, card.id)) moment(plan.moment, { key: card.id, text: card.label, about: milestoneRef(card) });
  }, [card, due, known, note]);
}

const LINGER_MS = 1100;

export function CelebrationCard({ since, onCheer }: { since: LocalDay; onCheer(): void }): ReactElement {
  const { me, partner, today } = useUs();
  const seen = useSeenMilestones(since);
  const bothHere = useBothHere();
  const reduced = useReducedMotion();
  const send = useChannel<Cheer>(LIVE, () => undefined);
  const due = useMemo(() => dueList(since, today), [since, today]);
  // The card I just celebrated stays a moment before it folds away.
  const [lingering, setLingering] = useState<Milestone | null>(null);
  const next = seen.ready ? dueCard(due, seen.has) : null;
  const card = lingering ?? next;
  useNotice(next, due, since);

  useEffect(() => {
    if (!lingering) return;
    const timer = setTimeout(() => setLingering(null), LINGER_MS);
    return () => clearTimeout(timer);
  }, [lingering]);

  const celebrateIt = (m: Milestone): void => {
    burst(m);
    sfx.play('levelup');
    haptics.success();
    onCheer();
    seen.add(m, true);
    setLingering(m);
    if (!partner) return;
    if (bothHere) send({ t: 'cheer', id: m.id });
    else tell({ kind: 'gift', title: COPY.card.cheer(me.name, m.label), link: link(FEATURE, `/milestone/${m.id}`), key: `us-almanac:cheer:${m.id}` });
  };

  return (
    <AnimatePresence initial={false} mode="wait">
      {card ? (
        <motion.div
          key={card.id}
          initial={reduced ? { opacity: 0 } : { opacity: 0, y: -28, rotate: -2 }}
          animate={reduced ? { opacity: 1 } : { opacity: 1, y: 0, rotate: [-2, 1.4, -0.7, 0] }}
          exit={reduced ? { opacity: 0 } : { opacity: 0, height: 0, overflow: 'hidden' }}
          transition={{ duration: reduced ? 0.12 : 0.45, ease: 'easeOut' }}
        >
          <CardBody m={card} today={today} done={lingering !== null} onCelebrate={() => celebrateIt(card)} onClose={() => seen.add(card, false)} />
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

function CardBody({ m, today, done, onCelebrate, onClose }: { m: Milestone; today: LocalDay; done: boolean; onCelebrate(): void; onClose(): void }): ReactElement {
  // Asked for so the buttons appear once the features they lead to are known.
  useInstalled();
  const from = milestoneRef(m);
  const bottle = canHandoff('us-bottles', 'new-note');
  const memory = canHandoff('us-memories', 'new-memory');
  return (
    <Card as="article" tone="accent" className="relative" aria-label={m.label} data-testid="celebration">
      <span className="absolute right-1.5 top-1.5">
        <IconButton label={COPY.card.close} icon={X} onClick={onClose} disabled={done} />
      </span>
      <div className="flex flex-col items-center gap-1 px-6 pt-2 text-center">
        <span aria-hidden="true" className="text-5xl leading-tight">🎉</span>
        <p className="text-sm font-bold text-ink-2">{whenLine(m.day, today)}</p>
        <h2 className="text-balance font-display text-2xl font-semibold leading-tight text-ink">{m.label}</h2>
        <p className="text-balance text-base text-ink-2">{celebrationLine(m)}</p>
      </div>
      <div className="mt-3 flex justify-center">
        <ReactionRow target={from} />
      </div>
      <div className="mt-3 flex flex-col gap-2">
        {done ? (
          <p role="status" className="grid min-h-12 place-items-center font-display text-lg font-semibold text-ink">🎉 {COPY.card.celebrated}</p>
        ) : (
          <Button block variant="accent" onClick={onCelebrate}>{COPY.card.celebrate}</Button>
        )}
        {bottle || memory ? (
          <div className="flex flex-wrap justify-center gap-2">
            {bottle ? <Button size="sm" variant="ghost" icon={ScrollText} onClick={() => handoff({ to: 'us-bottles', action: 'new-note', draft: { label: m.label, from } })}>{COPY.card.bottle}</Button> : null}
            {memory ? <Button size="sm" variant="ghost" icon={NotebookPen} onClick={() => handoff({ to: 'us-memories', action: 'new-memory', draft: { title: m.label, day: m.day, from } })}>{COPY.card.memory}</Button> : null}
          </div>
        ) : null}
      </div>
    </Card>
  );
}
