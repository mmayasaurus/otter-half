// One turn that has been played: who took what, the card, how it was done, and room for a stamp.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { sfx, useReducedMotion } from '@/core/fx';
import type { Member } from '@/core/sdk';
import { Badge, Button, Card, Skeleton, cx, toast } from '@/core/ui';
import { STAMP_LABELS, useStoryQueue } from '@/kits/party-play-kit';
import { FollowUp, PartnerOtter, StampTray } from '@/kits/party-stage-kit';
import type { TurnEntry } from '../game';
import type { Extra, Row } from '../model';
import { MODULE, stampTurn } from '../store';
import type { Shown } from './cards';
import { Photo } from './Photo';

const FALLBACK_NUDGE = "Ask them: what's the story there?";

function Done({ entry, turnKey, extra, text }: { entry: TurnEntry; turnKey: string; extra?: Extra; text: string }) {
  if (entry.how === 'typed' || entry.how === 'text') {
    return (
      <blockquote data-answer="" className="whitespace-pre-line rounded-[1rem] rounded-tl-[0.25rem] border-l-4 border-primary bg-surface-2 px-4 py-3 text-[1.0625rem] font-semibold leading-snug [overflow-wrap:anywhere]">
        {entry.text}
      </blockquote>
    );
  }
  if (entry.how === 'photo' && entry.blobId) {
    return extra?.photoGone
      ? <p className="text-sm font-semibold text-ink-2">Photo removed.</p>
      : <Photo turnKey={turnKey} blobId={entry.blobId} text={text} />;
  }
  return (
    <div className="flex flex-col items-start gap-2">
      <Badge tone="good">{entry.how === 'aloud' ? 'Said it out loud' : 'Did it'}</Badge>
      {entry.text ? <p data-answer="" className="text-[1.0625rem] font-semibold leading-snug [overflow-wrap:anywhere]">{entry.text}</p> : null}
    </div>
  );
}

/** Two bobs for a bottle that found its way. */
function Bottle() {
  const still = useReducedMotion();
  return (
    <motion.span aria-hidden="true" className="inline-block text-lg" initial={false}
      animate={still ? undefined : { y: [0, -7, 0, -4, 0], rotate: [0, -10, 6, -4, 0] }} transition={{ duration: 1.3, ease: 'easeInOut' }}>
      🍾
    </motion.span>
  );
}

export interface ReviewProps {
  row: Row;
  entry: TurnEntry;
  shown: Shown;
  extra?: Extra;
  me: Member;
  partner: Member;
  /** 'tray': stamps right there · 'ask': behind a button · 'none': not here. */
  stamps?: 'tray' | 'ask' | 'none';
  nudge?: boolean;
  /** It landed while I was watching. */
  fresh?: boolean;
  title?: ReactNode;
}

export function Review({ row, entry, shown, extra, me, partner, stamps = 'none', nudge, fresh, title }: ReviewProps) {
  const still = useReducedMotion();
  const stories = useStoryQueue();
  const [asked, setAsked] = useState(false);
  const theirs = entry.seat !== row.mySeat;
  const mineCameBack = theirs && entry.bottle;
  const key = `${row.id}.${entry.n}`;
  const splashed = useRef(false);
  useEffect(() => {
    if (!fresh || !mineCameBack || splashed.current) return;
    splashed.current = true;
    sfx.play('splash');
  }, [fresh, mineCameBack]);

  const eyebrow = title ?? (mineCameBack ? `Your bottle washed up. ${partner.name} took it.`
    : `${theirs ? partner.name : 'You'} took a ${entry.kind}`);
  const stamp = (id: 'funniest' | 'sweetest' | 'unhinged') => {
    void stampTurn(row.match, key, entry.kind, partner.id, id).catch(() => toast('That stamp slipped. Give it another go.', { key: 'ds-stamp' }));
  };
  const open = shown.is === 'card';
  return (
    <motion.div data-review={entry.n} initial={fresh && !still ? { opacity: 0, y: 36, scale: 0.94 } : false} animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: 'spring', stiffness: 260, damping: 17 }} className="flex flex-col gap-3">
      <Card className="flex flex-col gap-3">
        <header className="flex items-center gap-2">
          <PartnerOtter who={theirs ? partner : me} size={32} mood={fresh ? 'delighted' : 'idle'} silent />
          <p className="min-w-0 text-sm font-bold text-ink-2 [overflow-wrap:anywhere]">{eyebrow}</p>
          {entry.bottle && open ? <Bottle /> : null}
        </header>
        {shown.is === 'loading' ? <Skeleton variant="text" width="85%" height="1.25rem" /> : null}
        {shown.is === 'error' ? <p className="text-sm text-ink-2">The deck would not open, so the card is hiding.</p> : null}
        {shown.is === 'resting' ? <p className="text-ink-2">This card is resting.</p> : null}
        {open ? (
          <>
            <p className="font-display text-[1.125rem] font-semibold leading-snug [overflow-wrap:anywhere]">{shown.card.text}</p>
            <Done entry={entry} turnKey={key} extra={extra} text={shown.card.text} />
            {entry.bottle && !theirs ? <p className="text-sm text-ink-2">From your otter, {partner.name}.</p> : null}
            {!theirs && extra?.stamp ? <p data-stamped={extra.stamp} className="text-sm font-bold text-accent">{partner.name} stamped this: {STAMP_LABELS[extra.stamp]}</p> : null}
            {theirs && stamps === 'ask' && extra?.stamp && !asked ? <p data-stamped={extra.stamp} className="text-sm font-bold text-accent">You stamped this: {STAMP_LABELS[extra.stamp]}</p> : null}
            {theirs && stamps === 'ask' && !extra?.stamp && !asked ? <Button variant="ghost" size="sm" className="self-start" onClick={() => setAsked(true)}>Give it a stamp</Button> : null}
            {theirs && (stamps === 'tray' || (stamps === 'ask' && asked)) ? (
              <div className={cx('border-t border-line pt-3')}><StampTray onStamp={stamp} given={extra?.stamp} /></div>
            ) : null}
          </>
        ) : null}
      </Card>
      {open && nudge && theirs && entry.kind === 'share' && !row.match.config.warm ? (
        <FollowUp text={shown.card.followUps?.[0] ?? FALLBACK_NUDGE}
          onTellMeLater={() => { void stories.add(shown.card.text, { moduleId: MODULE, owedBy: partner.id }).catch(() => toast('The story list is full. Tell a few first.', { key: 'ds-story' })); }} />
      ) : null}
    </motion.div>
  );
}
