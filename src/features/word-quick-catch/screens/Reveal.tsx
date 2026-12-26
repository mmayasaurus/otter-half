// The reveal (spec 3.4 d): the curtain, then six categories one by one, then my verdicts.
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Check, ChevronLeft } from 'lucide-react';
import { motion } from 'motion/react';
import { celebrate, haptics, sfx, useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import type { Member } from '@/core/sdk';
import { Badge, Button, Card, IconButton, OtterAvatar, Screen, cx } from '@/core/ui';
import { SealedRevealCard } from '@/kits/word-duo-kit';
import { LetterTile, OwnerBadge } from '@/kits/word-play-kit';
import { CATS_PER_ROUND } from '../config';
import { t } from '../data/strings';
import { firstUnjudged } from '../logic/phase';
import { needsVerdict } from '../logic/score';
import type { Cell, CatView, RoundScore } from '../logic/score';
import { StarButton } from '../parts/bits';
import { BrowOtter, RelationLine, starLabel } from '../parts/judge';
import { lockVerdicts, setVerdict, starId, toggleStar, useStars } from '../store';
import type { CastView, RoundView } from '../store';

const Frame = ({ cast, view, footer, children }: { cast: CastView; view: RoundView; footer?: ReactNode; children: ReactNode }) => {
  const nav = useNav();
  return (
    <Screen
      title={t('reveal.card', { n: view.n, L: view.def.letter.toUpperCase() })} subtitle={t(`style.${cast.game.style}.with`, { p: cast.partner.name })}
      back={() => nav.go(`/g/${cast.id}`)} footer={footer}
    >
      <div className="mx-auto max-w-lg">{children}</div>
    </Screen>
  );
};

const Count = ({ n }: { n: number | undefined }) => (
  <>
    <span className="nums font-display text-4xl leading-none font-bold text-ink">{n ?? '…'}</span>
    <span className="mt-1 text-sm text-ink-2">{t('reveal.of')}</span>
  </>
);

function AnswerCard({ cast, view, cat, author, tilted, children }: { cast: CastView; view: RoundView; cat: CatView; author: Member; tilted: boolean; children?: ReactNode }) {
  const still = useReducedMotion();
  const { ids } = useStars();
  const cell = cat.cells[author.id]!;
  const L = view.def.letter.toUpperCase();
  const mine = author.id === cast.me.id;
  const kept = ids.has(starId(cast.id, view.n, cat.cat, author.id));
  const bonk = cat.same && cast.game.style === 'clash';
  const from = mine ? -1 : 1;
  return (
    <motion.div
      className="flex min-w-0"
      initial={still ? { opacity: 0 } : { x: from * 60, opacity: 0 }}
      animate={still ? { opacity: 1 } : {
        opacity: 1, rotate: tilted ? 4 : 0,
        x: !cat.same ? 0 : bonk ? [from * 60, 0, -from * 8, from * 9, -from * 3, 0] : [from * 60, 0, -from * 8, 0],
      }}
      transition={still ? { duration: 0.15 } : { duration: cat.same ? 0.75 : 0.3, delay: mine ? 0 : 0.25, ease: 'easeOut', rotate: { duration: 0.2, delay: 0 } }}
    >
      <Card padded="sm" className={cx('flex min-w-0 flex-1 flex-col', cat.same && !bonk && 'ring-2 ring-good')}>
        <div className="flex items-center gap-2">
          <OwnerBadge owner={author.id} size="sm" />
          <span className="min-w-0 flex-1 truncate text-sm font-bold text-ink-2">{author.name}</span>
          {cell.present && <StarButton on={kept} label={starLabel(kept, mine ? 'my' : `${author.name}'s`, cell.text)} onToggle={() => toggleStar(cast, view, cat.cat, author.id)} />}
        </div>
        <div className="grid min-h-24 flex-1 place-items-center py-2 text-center">
          <span className={cx('line-clamp-4 max-w-full font-display text-xl leading-tight font-bold wrap-anywhere', cell.present ? 'text-ink' : 'text-ink-3', cell.text !== '' && !cell.present && 'line-through')}>
            {cell.text || t('verdict.blank')}
          </span>
        </div>
        <div className="flex min-h-7 flex-wrap items-center justify-center gap-1.5">
          {cell.text !== '' && !cell.present && <span className="text-center text-sm text-ink-2">{t('verdict.off', { L })}</span>}
          {cell.allLetter && <Badge tone="good">{t('verdict.bonus', { L })}</Badge>}
          {children}
        </div>
      </Card>
    </motion.div>
  );
}

const relationWord = (cat: CatView): string => (!cat.relation ? '' : cat.same ? ' The same.' : ' Different.');

function Stepper({ cast, view, score }: { cast: CastView; view: RoundView; score: RoundScore }) {
  const still = useReducedMotion();
  const { me, partner, game } = cast;
  const [step, setStep] = useState(() => firstUnjudged(score, view.facts, me.id, partner.id));
  const cat = score.cats[step];
  const verdicts = view.facts.sides[me.id]!.verdicts;

  // The sounds of a step belong to arriving at it, not to what is tapped on it.
  const arrived = useRef(cat);
  useEffect(() => {
    arrived.current = cat;
  });
  useEffect(() => {
    if (step >= CATS_PER_ROUND) return;
    const timers = [
      setTimeout(() => sfx.play('slide', { volume: 0.6 }), 0),
      setTimeout(() => sfx.play('slide', { volume: 0.6, pitch: 1.15 }), 250),
      setTimeout(() => {
        if (!arrived.current?.same) return;
        if (game.style === 'net') sfx.play('match');
        else sfx.play('fail', { volume: 0.5 });
        haptics.light();
      }, 520),
    ];
    return () => timers.forEach(clearTimeout);
  }, [step, game.style]);

  if (!cat) return <Review cast={cast} view={view} score={score} onChange={() => setStep(0)} />;

  const theirs: Cell = cat.cells[partner.id]!;
  const mine: Cell = cat.cells[me.id]!;
  const asks = needsVerdict(cat, partner.id);
  const raised = asks && verdicts[step] === 'really';
  const last = step === CATS_PER_ROUND - 1;
  const forward = () => setStep(step + 1);
  const bonk = cat.same && game.style === 'clash';

  const accept = () => {
    setVerdict(cast, view.n, step, 'ok');
    sfx.play('tap');
    haptics.tap();
    forward();
  };
  const really = () => {
    setVerdict(cast, view.n, step, 'really');
    sfx.tone(330, 0.12);
    sfx.tone(440, 0.18, { delay: 0.13 });
    haptics.light();
  };
  const allow = () => {
    setVerdict(cast, view.n, step, 'ok');
    sfx.play('pop');
  };

  return (
    <Frame
      cast={cast} view={view}
      footer={!asks ? <Button block size="lg" onClick={forward}>{t(last ? 'btn.finish' : 'btn.next')}</Button> : raised ? (
        <div className="flex gap-2">
          <Button size="lg" variant="secondary" className="flex-[1.4]" onClick={allow}>{t('verdict.allow')}</Button>
          <Button size="lg" className="flex-1" onClick={forward}>{t(last ? 'btn.finish' : 'btn.next')}</Button>
        </div>
      ) : (
        <div className="flex gap-2">
          <Button size="lg" variant="secondary" className="flex-1" aria-label={`Say Really? to ${partner.name}'s answer ${theirs.text}`} onClick={really}>{t('verdict.really')}</Button>
          <Button size="lg" className="flex-[1.4]" aria-label={`Accept ${partner.name}'s answer ${theirs.text}`} onClick={accept}>{t(last ? 'btn.acceptLast' : 'btn.accept')}</Button>
        </div>
      )}
    >
      <div className="flex min-h-11 items-center gap-2">
        <IconButton label="Previous category" icon={ChevronLeft} variant="soft" disabled={step === 0} onClick={() => setStep(step - 1)} />
        <p className="nums flex-1 text-center text-sm font-bold text-ink-2">Category {step + 1} of {CATS_PER_ROUND}</p>
        <span className="flex w-11 justify-center gap-1" aria-hidden="true">
          {score.cats.map((c) => <span key={c.cat} className={cx('size-1.5 rounded-pill', c.cat === step ? 'bg-primary' : c.cat < step ? 'bg-ink-3' : 'bg-line-strong')} />)}
        </span>
      </div>
      <div className="mt-2 flex items-center justify-center gap-3">
        <LetterTile letter={view.def.letter} size="md" />
        <h2 className="min-w-0 font-display text-2xl leading-tight font-bold text-balance text-ink">{view.def.cats[step]!.text}</h2>
      </div>
      <p className="sr-only" aria-live="polite">
        {`${view.def.cats[step]!.text}. Your answer: ${mine.text || t('verdict.blank')}. ${partner.name}'s answer: ${theirs.text || t('verdict.blank')}.${relationWord(cat)}`}
      </p>
      <div key={step} className="mt-4 grid grid-cols-[repeat(auto-fit,minmax(min(8.75rem,100%),1fr))] gap-2">
        <AnswerCard cast={cast} view={view} cat={cat} author={me} tilted={false} />
        <AnswerCard cast={cast} view={view} cat={cat} author={partner} tilted={raised}>
          {raised && <Badge tone="warn" icon="🤨">{t('verdict.really')}</Badge>}
          {asks && verdicts[step] === 'ok' && <Badge tone="good" icon={Check}>{t('verdict.accept')}</Badge>}
        </AnswerCard>
      </div>
      <div className="mt-3 min-h-11"><RelationLine cast={cast} view={view} cat={cat} settled={false} /></div>
      <motion.div key={`o${step}`} className="mt-2 flex items-end justify-center gap-6" initial={still ? { opacity: 0 } : { y: 14, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.25 }}>
        <BrowOtter raised={raised} look={me.otter} size={76} mood={bonk ? 'worried' : cat.same ? 'love' : 'calm'} />
        <OtterAvatar look={partner.otter} size={76} mood={bonk ? 'worried' : cat.same ? 'love' : raised ? 'worried' : 'calm'} />
      </motion.div>
    </Frame>
  );
}

/** My six verdicts, before they count. */
function Review({ cast, view, score, onChange }: { cast: CastView; view: RoundView; score: RoundScore; onChange: () => void }) {
  const still = useReducedMotion();
  const { me, partner, game } = cast;
  const verdicts = view.facts.sides[me.id]!.verdicts;
  const sweep = score.matches === CATS_PER_ROUND;
  const none = !score.cats.some((c) => needsVerdict(c, partner.id));
  useEffect(() => {
    if (!sweep) return;
    sfx.play('win');
    if (!still) celebrate('hearts');
    // Once, when all six have been seen.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <Frame
      cast={cast} view={view}
      footer={
        <div className="flex flex-col gap-2">
          <Button
            block size="lg" icon="🔒"
            onClick={() => {
              sfx.play('place');
              haptics.medium();
              lockVerdicts(cast, view);
            }}
          >
            {t('reveal.lock')}
          </Button>
          <Button block variant="ghost" onClick={onChange}>{t('btn.change')}</Button>
        </div>
      }
    >
      {sweep && (
        <Card tone="good" className="mb-4 flex flex-col items-center gap-2 text-center">
          <div className="flex gap-2"><OtterAvatar look={me.otter} size={72} mood="love" /><OtterAvatar look={partner.otter} size={72} mood="love" /></div>
          <p className="font-display text-xl font-bold text-balance text-ink">{t(`sweep.${game.style}`)}</p>
        </Card>
      )}
      <h2 className="font-display text-2xl font-bold text-ink">{t('reveal.review')}</h2>
      {none && <p className="mt-1 text-ink-2">{t('reveal.reviewNone')}</p>}
      <Card padded={false} className="mt-3">
        <ul className="divide-y divide-line">
          {score.cats.map((c) => {
            const { text } = c.cells[partner.id]!;
            const asks = needsVerdict(c, partner.id);
            return (
              <li key={c.cat} className="flex items-center gap-3 px-4 py-2.5">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm text-ink-2">{view.def.cats[c.cat]!.text}</span>
                  <span className={cx('block font-bold wrap-anywhere', text ? 'text-ink' : 'text-ink-3')}>{text || t('verdict.blank')}</span>
                </span>
                {c.same ? <Badge tone="good" icon="🟰">Same</Badge>
                  : !asks ? <Badge>–</Badge>
                    : verdicts[c.cat] === 'really' ? <Badge tone="warn" icon="🤨">{t('verdict.really')}</Badge>
                      : <Badge tone="good" icon={Check}>{t('verdict.accept')}</Badge>}
              </li>
            );
          })}
        </ul>
      </Card>
    </Frame>
  );
}

export function Reveal({ cast, view }: { cast: CastView; view: RoundView }) {
  const { round, markSeen } = view.handle;
  if (view.score && round.phase === 'seen') return <Stepper cast={cast} view={view} score={view.score} />;
  return (
    <Frame cast={cast} view={view}>
      <SealedRevealCard
        title={t('reveal.card', { n: view.n, L: view.def.letter.toUpperCase() })}
        left={<Count n={round.mine?.n} />} right={<Count n={round.theirs?.n} />}
        ready={round.phase === 'ready'} verdict={t('reveal.open')} onDone={markSeen}
      />
    </Frame>
  );
}
