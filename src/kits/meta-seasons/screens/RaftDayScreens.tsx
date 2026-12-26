// A5: every Raft Day so far, and one of them with its question and the two sealed answers.
import { type ReactElement, type ReactNode, useEffect, useRef, useState } from 'react';
import { celebrate, haptics, sfx } from '@/core/fx';
import { go } from '@/core/nav';
import { Avatar, Badge, Button, Card, Currency, cx, EmptyState, ListRow, Screen, TextArea, toast } from '@/core/ui';
import { useConnection } from '@/core/sdk';
import { ANSWER_MAX } from '../actions';
import { longDate } from '../calendar/dates';
import { raftDayDate, raftDaysSoFar } from '../calendar/raftday';
import { COLL } from '../docs';
import { keepDraft, raftDraft, readDraft } from '../drafts';
import { useRaftDay, useRaftDays, useSnap } from '../hooks';
import { almanacCore } from '../store';
import { t } from '../strings';
import type { RaftDayInfo } from '../types';
import { dateWords } from '../words';
import '../components/almanac.css';

const PAGE = 24;
const COUNT_FROM = 240;
const STATE = { revealed: 'raft.state.revealed', 'mine-in': 'raft.state.mine', 'theirs-in': 'raft.state.theirs', open: 'raft.state.open' } as const;
const STATE_TONE = { revealed: 'good', 'mine-in': 'primary', 'theirs-in': 'accent', open: 'cove' } as const;

const monthWords = (n: number) => (n % 12 !== 0 ? t('raft.month', { n }) : n === 12 ? t('raft.year') : t('raft.years', { n: n / 12 }));

function Solo(): ReactElement {
  return (
    <Screen title={t('raft.title')} tone="together">
      <EmptyState icon="🛟" title={t('raft.solo')} body={t('raft.solo.body')} />
    </Screen>
  );
}

/** A corked bottle with a rolled note in it. */
function Bottle({ size = 88, className }: { size?: number; className?: string }): ReactElement {
  return (
    <svg width={size} height={size * 0.7} viewBox="0 0 100 70" aria-hidden className={className}>
      <path d="M4 58q12-6 24 0t24 0 24 0 24 0" fill="none" stroke="var(--oh-cove)" strokeWidth="3.5" strokeLinecap="round" />
      <g transform="rotate(-14 50 36)">
        <rect x="16" y="22" width="52" height="27" rx="11" fill="color-mix(in oklab, var(--oh-good) 30%, var(--oh-surface))" stroke="var(--oh-good)" strokeWidth="2.6" />
        <path d="M66 28h12v15H66" fill="color-mix(in oklab, var(--oh-good) 30%, var(--oh-surface))" stroke="var(--oh-good)" strokeWidth="2.6" strokeLinejoin="round" />
        <rect x="77" y="29.5" width="10" height="12" rx="2.5" fill="var(--oh-shell)" stroke="var(--oh-ink-3)" strokeWidth="1.4" />
        <rect x="26" y="29" width="30" height="13" rx="3" fill="#fff6e0" stroke="var(--oh-shell)" strokeWidth="1.6" />
        <path d="M41 29v13" stroke="var(--oh-accent)" strokeWidth="3" />
      </g>
    </svg>
  );
}

export function RaftDaysScreen(): ReactElement {
  const { settings, today } = useSnap();
  const all = useRaftDays();
  const [shown, setShown] = useState(PAGE);
  if (!settings.pairedDay) return <Solo />;
  return (
    <Screen title={t('raft.title')} tone="together">
      <div className="flex flex-col gap-4">
        <p className="text-ink-2">{t('raft.intro')}</p>
        {all.length === 0 ? (
          <EmptyState icon="🛟" title={t('raft.first', { date: longDate(raftDayDate(1, settings.pairedDay)) })} />
        ) : (
          <Card padded={false}>
            {all.slice(0, shown).map((d) => (
              <ListRow key={d.n} leading={d.isYear ? '🏮' : '🛟'} tone="together" clamp={false} onClick={() => go(`/almanac/raft-days/${d.n}`)}
                title={monthWords(d.n)}
                subtitle={<span className="flex flex-col items-start gap-1.5"><span>{dateWords(d.date, today)}</span><Badge tone={STATE_TONE[d.state]} variant="soft">{t(STATE[d.state])}</Badge></span>} />
            ))}
          </Card>
        )}
        {all.length > shown && <Button variant="ghost" block onClick={() => setShown((s) => s + PAGE)}>{t('raft.earlier')}</Button>}
      </div>
    </Screen>
  );
}

function Answer({ who, children, popped }: { who: 'me' | 'partner'; children: ReactNode; popped: boolean }): ReactElement | null {
  const { me, partner } = useSnap().people;
  const m = who === 'me' ? me : partner;
  if (!m) return null;
  return (
    <div className={cx('flex flex-col gap-2', popped && 'al-pop')}>
      <span className="flex items-center gap-2 font-semibold text-ink"><Avatar member={m} size={32} />{who === 'me' ? t('raft.mine') : t('raft.theirs', { name: m.name })}</span>
      <p className="al-paper text-ink">{children}</p>
    </div>
  );
}

function Detail({ d }: { d: RaftDayInfo }): ReactElement {
  const { people, today, ready } = useSnap();
  const { online } = useConnection();
  const draftId = raftDraft(people.me?.id ?? '', d.n);
  const [draft] = useState(() => readDraft(draftId));
  const [text, setText] = useState(draft ?? d.mine ?? '');
  const [dirty, setDirty] = useState(draft !== null);
  const [folding, setFolding] = useState(false);
  const [error, setError] = useState(false);
  const known = useRef<RaftDayInfo['state'] | null>(null);
  const [popped, setPopped] = useState(false);
  const loaded = ready && almanacCore().isLoaded(COLL.raftday);

  useEffect(() => {
    if (!dirty) setText(d.mine ?? '');
  }, [d.mine, dirty]);
  // Both corks go at once, on whichever phone is looking when the second answer lands.
  useEffect(() => {
    if (!loaded) return;
    const before = known.current;
    known.current = d.state;
    if (before === null || before === 'revealed' || d.state !== 'revealed') return;
    setPopped(true);
    sfx.play('pearl');
    haptics.success();
    celebrate('pearls');
  }, [d.state, loaded]);

  const seal = async () => {
    const first = d.mine === null;
    setError(false);
    if (first) setFolding(true);
    try {
      await d.answer(text);
      setDirty(false);
      keepDraft(draftId, null);
      sfx.play('whoosh');
      haptics.light();
      if (!online) toast(t('raft.offline'), { icon: '🍾' });
      else if (d.theirs === 'none') toast(t(first ? 'raft.sealedToast' : 'raft.updated'), { icon: '🍾' });
    } catch (e) {
      console.warn('[almanac] the answer was not sealed', e);
      setError(true);
    } finally {
      setTimeout(() => setFolding(false), 700);
    }
  };
  const clean = text.trim();
  const revealed = d.state === 'revealed' && typeof d.theirs === 'object';
  const unsent = revealed && dirty && clean.length > 0 && clean !== d.mine;
  const letGo = () => {
    keepDraft(draftId, null);
    setDirty(false);
  };
  return (
    <Screen
      title={monthWords(d.n)} subtitle={dateWords(d.date, today)} tone="together"
      footer={revealed ? undefined : (
        <Button block disabled={clean.length === 0 || clean === d.mine || !loaded} onClick={() => void seal()}>{t(d.mine === null ? 'raft.seal' : 'raft.update')}</Button>
      )}
    >
      <div className="flex flex-col gap-6">
        <h2 className="text-balance pt-2 text-center font-display text-2xl font-bold leading-snug text-ink">{d.question.text}</h2>
        {revealed ? (
          <>
            <div className="flex flex-col gap-5">
              <Answer who="me" popped={popped}>{d.mine}</Answer>
              <Answer who="partner" popped={popped}>{(d.theirs as { text: string }).text}</Answer>
            </div>
            <Card variant="flat" tone="pearl" className="flex flex-col items-center gap-2 text-center">
              <Currency kind="pearls" amount={3} signed pill size="lg" showLabel />
              <span className="text-sm text-ink-2">{t('raft.pearls')}</span>
            </Card>
            {unsent && (
              <Card as="section" className="flex flex-col gap-3" aria-label={t('raft.unsent')}>
                <h3 className="font-semibold text-ink">{t('raft.unsent')}</h3>
                <p className="al-paper text-ink">{clean}</p>
                <p className="text-sm text-ink-2">{t('raft.unsent.note', { name: people.partner?.name ?? '' })}</p>
                <Button size="sm" variant="secondary" block onClick={letGo}>{t('raft.unsent.done')}</Button>
              </Card>
            )}
          </>
        ) : (
          <>
            <div className={folding ? 'al-fold' : undefined}>
              <TextArea label={t('raft.mine')} placeholder={t('raft.mine.placeholder')} value={text} minRows={4} maxLength={ANSWER_MAX} showCount={text.length >= COUNT_FROM}
                error={error ? t('raft.failed') : undefined}
                onChange={(v) => {
                  setText(v);
                  setDirty(true);
                  keepDraft(draftId, v.trim() ? v : null);
                }} />
            </div>
            <Card variant="flat" className="flex flex-col items-center gap-3 text-center">
              {d.state === 'open' ? <span className="text-3xl" aria-hidden>🌊</span> : <Bottle className="al-bob" />}
              <p className="text-balance text-ink-2">
                {d.state === 'open' ? t('raft.none') : d.state === 'mine-in' ? t('raft.waiting') : t('raft.sealed', { name: people.partner?.name ?? '' })}
              </p>
            </Card>
          </>
        )}
      </div>
    </Screen>
  );
}

export function RaftDayScreen({ n }: { n: number }): ReactElement {
  const { settings, today } = useSnap();
  const real = settings.pairedDay !== null && Number.isInteger(n) && n >= 1 && n <= raftDaysSoFar(today, settings.pairedDay);
  const d = useRaftDay(real ? n : undefined);
  if (!settings.pairedDay) return <Solo />;
  if (!real || !d) {
    return (
      <Screen title={t('raft.title')} tone="together">
        <EmptyState icon="🛟" title={t('raft.unknown')} body={t('raft.unknown.body')}
          action={<Button onClick={() => go('/almanac/raft-days', { replace: true })}>{t('raft.back')}</Button>} />
      </Screen>
    );
  }
  return <Detail key={d.n} d={d} />;
}
