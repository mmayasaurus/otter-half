// After the verdicts (spec 3.4 e): points, appeals, and what is still open.
import { useState } from 'react';
import { Check, Flag } from 'lucide-react';
import { motion } from 'motion/react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import type { Member } from '@/core/sdk';
import { Badge, Button, Card, Screen, Sheet, TextField, cx, toast } from '@/core/ui';
import { LetterTile, OwnerBadge } from '@/kits/word-play-kit';
import { CATS_PER_ROUND, PLEA_MAX } from '../config';
import { t } from '../data/strings';
import type { CatView } from '../logic/score';
import { needsVerdict } from '../logic/score';
import { StarButton } from '../parts/bits';
import { RelationLine, starLabel } from '../parts/judge';
import { NextButton, useStatusLines } from '../parts/next';
import { answerChallenge, challengedCount, setVerdict, starId, toggleStar, useCasts, useStars } from '../store';
import type { CastView, RoundView } from '../store';

function AnswerCell({ cast, view, cat, author, onAppeal }: { cast: CastView; view: RoundView; cat: CatView; author: Member; onAppeal: (cat: number) => void }) {
  const still = useReducedMotion();
  const { ids } = useStars();
  const { me } = cast;
  const cell = cat.cells[author.id]!;
  const mine = author.id === me.id;
  const L = view.def.letter.toUpperCase();
  const kept = ids.has(starId(cast.id, view.n, cat.cat, author.id));
  const judge = view.facts.sides[mine ? cast.partner.id : me.id]!;
  const settled = view.phase === 'final';
  const accepted = judge.judged && needsVerdict(cat, author.id) && !cell.challenged;
  const withdraw = !mine && cell.challenged && !cell.appealed && !settled;
  const note = cell.appealed ? view.facts.sides[author.id]!.appeal?.note : undefined;
  return (
    <div className="flex min-w-0 flex-col rounded-control bg-surface-2 p-2">
      <div className="flex items-start gap-1.5">
        <OwnerBadge owner={author.id} size="xs" />
        <span className={cx('min-w-0 flex-1 leading-snug font-bold wrap-anywhere', cell.present ? 'text-ink' : 'text-ink-3', cell.text !== '' && !cell.present && 'line-through')}>
          {cell.text || t('verdict.blank')}
        </span>
        <span className="nums font-display text-lg leading-none font-bold text-ink" aria-label={`${cell.points} points`}>{cell.points}</span>
      </div>
      <div className="mt-1 flex flex-1 flex-wrap items-end justify-between gap-1">
        <span className="flex min-w-0 flex-1 flex-wrap items-center gap-1 self-center">
          {cell.text !== '' && !cell.present && <span className="text-xs text-ink-2">{t('verdict.off', { L })}</span>}
          {accepted && <Badge tone="good" icon={Check}>{t('verdict.stands')}</Badge>}
          {cell.challenged && !cell.appealed && <Badge tone="warn" icon="🤨">{t('verdict.really')}</Badge>}
          {cell.appealed && (
            <motion.span initial={still ? { opacity: 0 } : { y: -14, rotate: -25, opacity: 0 }} animate={{ y: 0, rotate: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 400, damping: 14 }}>
              <Badge tone="accent" icon={Flag}>{t('appeal.flag')}</Badge>
            </motion.span>
          )}
          {cell.bonus && <Badge tone="good">{t('verdict.bonus', { L })}</Badge>}
        </span>
        {cell.present && <StarButton on={kept} label={starLabel(kept, mine ? 'my' : `${author.name}'s`, cell.text)} onToggle={() => toggleStar(cast, view, cat.cat, author.id)} />}
      </div>
      {note && <p className="mt-1 text-sm text-ink-2 italic wrap-anywhere">“{note}”</p>}
      {mine && cell.challenged && view.phase === 'appeal' && (
        <Button size="sm" className="mt-1 min-h-11" icon={Flag} onClick={() => onAppeal(cat.cat)}>{t('appeal.flag')}</Button>
      )}
      {withdraw && (
        <Button
          size="sm" variant="secondary" className="mt-1 min-h-11"
          onClick={() => {
            setVerdict(cast, view.n, cat.cat, 'ok');
            sfx.play('pop');
            toast(t('verdict.allowed'));
          }}
        >
          {t('verdict.allow')}
        </Button>
      )}
    </div>
  );
}

function CategoryRow({ cast, view, cat, onAppeal }: { cast: CastView; view: RoundView; cat: CatView; onAppeal: (cat: number) => void }) {
  const [wide, setWide] = useState(false);
  const { me, partner } = cast;
  const settled = view.phase === 'final';
  return (
    <li className="px-3 py-3">
      <button type="button" aria-expanded={wide} className="flex min-h-8 w-full items-center text-left text-sm font-semibold text-ink-2" onClick={() => setWide(!wide)}>
        <span className={cx('min-w-0', !wide && 'truncate')}>{view.def.cats[cat.cat]!.text}</span>
      </button>
      <div className="mt-1 grid grid-cols-[repeat(auto-fit,minmax(min(8.75rem,100%),1fr))] gap-2">
        <AnswerCell cast={cast} view={view} cat={cat} author={me} onAppeal={onAppeal} />
        <AnswerCell cast={cast} view={view} cat={cat} author={partner} onAppeal={onAppeal} />
      </div>
      {(cat.same || cat.mark || !settled) && cat.relation && <div className="mt-1.5"><RelationLine cast={cast} view={view} cat={cat} settled={settled} /></div>}
    </li>
  );
}

function AppealSheet({ cast, view, cat, onClose }: { cast: CastView; view: RoundView; cat: number | null; onClose: () => void }) {
  const [plea, setPlea] = useState('');
  const answer = cat === null ? '' : view.score?.cats[cat]?.cells[cast.me.id]?.text ?? '';
  const spend = () => {
    if (cat === null) return;
    answerChallenge(cast, view, cat, plea);
    sfx.play('success');
    haptics.success();
    toast(t('appeal.done'), { icon: '🚩' });
    onClose();
  };
  return (
    <Sheet
      open={cat !== null} onClose={onClose} title={t('appeal.title', { a: answer })} description={t('appeal.body')}
      footer={<Button block size="lg" icon={Flag} onClick={spend}>{t('appeal.spend')}</Button>}
    >
      <TextField label={t('appeal.plea')} placeholder={t('appeal.plea')} optional value={plea} onChange={setPlea} maxLength={PLEA_MAX} showCount onSubmit={spend} autoComplete="off" />
    </Sheet>
  );
}

function Banner({ cast, view }: { cast: CastView; view: RoundView }) {
  const p = cast.partner.name;
  const [icon, text, more] = view.phase === 'appeal'
    ? ['🤨', t('sheet.appeal', { p, k: challengedCount(view, cast.me.id) }), t('sheet.appealHow')]
    : view.phase === 'awaiting-verdicts' ? ['🌊', t('sheet.judging', { p })]
      : view.phase === 'awaiting-appeal' ? ['🌊', t('sheet.awaiting', { p })]
        : ['🔒', t('sheet.final', { n: view.n })];
  return (
    <Card tone={view.phase === 'appeal' ? 'warn' : 'good'} padded="sm" className="flex items-start gap-3">
      <span aria-hidden="true" className="text-2xl leading-none">{icon}</span>
      <p role="status" className="min-w-0 flex-1 font-bold text-ink">{text}{more && <span className="mt-0.5 block text-sm font-normal text-ink-2">{more}</span>}</p>
    </Card>
  );
}

function Footer({ cast, view }: { cast: CastView; view: RoundView }) {
  const { done } = useCasts();
  const lines = useStatusLines(cast);
  if (view.phase === 'appeal') {
    return (
      <Button
        block size="lg" variant="secondary"
        onClick={() => {
          answerChallenge(cast, view, -1);
          sfx.play('pop');
          toast(t('appeal.gone'));
        }}
      >
        {t('appeal.letGo')}
      </Button>
    );
  }
  return (
    <div className="flex flex-col gap-2">
      {cast.action.kind === 'wait' && view.phase === 'final' && <p className="text-center text-sm font-bold text-ink-2">{lines[0]}</p>}
      <NextButton cast={cast} done={done} block size="lg" />
    </div>
  );
}

export function RoundSheet({ cast, view }: { cast: CastView; view: RoundView }) {
  const nav = useNav();
  const [appealing, setAppealing] = useState<number | null>(null);
  const { me, partner, game } = cast;
  const { score } = view;
  if (!score) return null;
  const totals = game.final?.byRound[view.n - 1] ?? score.totals;
  return (
    <Screen
      title={t('reveal.card', { n: view.n, L: view.def.letter.toUpperCase() })} subtitle={t(`style.${game.style}.with`, { p: partner.name })}
      back={() => nav.go(`/g/${cast.id}`)} footer={<Footer cast={cast} view={view} />}
    >
      <div className="mx-auto flex max-w-lg flex-col gap-4">
        <Banner cast={cast} view={view} />
        {score.matches === CATS_PER_ROUND && <p className="text-center font-display text-lg font-bold text-balance text-good">{t(`sweep.${game.style}`)}</p>}
        <Card padded="sm" className="flex items-center gap-3">
          <LetterTile letter={view.def.letter} size="md" />
          <div className="flex min-w-0 flex-1 flex-wrap justify-around gap-x-4 gap-y-1">
            {[me, partner].map((m) => (
              <span key={m.id} className="flex min-w-0 items-center gap-2">
                <OwnerBadge owner={m.id} size="sm" />
                <span className="truncate font-bold text-ink-2">{m.name}</span>
                <span className="nums font-display text-2xl leading-none font-bold text-ink">{totals[m.id] ?? 0}</span>
              </span>
            ))}
            {game.style === 'net' && <span className="nums text-sm font-bold text-good">{score.matches} of 6 the same</span>}
          </div>
        </Card>
        <Card padded={false}>
          <ul className="divide-y divide-line">
            {score.cats.map((cat) => <CategoryRow key={cat.cat} cast={cast} view={view} cat={cat} onAppeal={setAppealing} />)}
          </ul>
        </Card>
      </div>
      <AppealSheet key={appealing ?? 'none'} cast={cast} view={view} cat={appealing} onClose={() => setAppealing(null)} />
    </Screen>
  );
}
