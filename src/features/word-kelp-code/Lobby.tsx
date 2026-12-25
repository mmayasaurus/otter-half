// The lobby (spec 3.1): what waits for me, what waits for my partner, and everything we have cracked so far.
import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { BookOpen, Eye, HandHeart, Settings2, Undo2 } from 'lucide-react';
import { useNav } from '@/core/nav';
import { usePartner } from '@/core/sdk';
import type { Member } from '@/core/sdk';
import { useMySetting, useStats } from '@/core/services';
import {
  AvatarPair, Badge, Button, Card, EmptyState, IconButton, ListRow, Menu, Screen, Section, SegmentedControl, Sheet, Skeleton, Switch,
  confirmDialog, formatDay, toast,
} from '@/core/ui';
import { ResultGlyphs, VouchInbox, useWordPrefs } from '@/kits/word-play-kit';
import { guessWord, owns, t } from './copy';
import { MODULE_ID } from './game';
import { HOLD_SETTING, LEN_SETTING } from './HideWord';
import { HowTo, OfflineChip } from './parts';
import { LENGTHS, averageGuesses, hiddenWord, other } from './rules';
import type { Len, Verdict } from './rules';
import { mayNudgeDuel, mayNudgeInvite, myInviteWord, nudgeDuel, nudgeInvite, withdrawInvite } from './store';
import type { Duel, InviteDoc, Shore } from './store';

const PAGE = 20;

function resultText({ kind, diff }: Verdict, partnerName: string): string {
  switch (kind) {
    case 'win': return `You by ${diff}`;
    case 'loss': return `${partnerName} by ${diff}`;
    case 'only-me': return 'You';
    case 'only-them': return partnerName;
    case 'in-sync': return t('inSync');
    case 'both-away': return t('bothAway');
    default: return t('calledOff');
  }
}

function RecordCard({ seen, begun, partner }: { seen: readonly Duel[]; begun: boolean; partner: Member | null }) {
  const { h2h } = useStats(MODULE_ID);
  const lines = useMemo(() => LENGTHS.flatMap((n) => {
    const of = seen.filter((d) => d.state.cfg.length === n);
    const mine = averageGuesses(of.map((d) => d.mine));
    const theirs = averageGuesses(of.map((d) => d.theirs));
    return mine === null && theirs === null ? [] : [{ n, mine, theirs }];
  }), [seen]);
  const show = (n: number | null) => (n === null ? '–' : n.toFixed(1));
  return (
    <Card tone="good" className="flex flex-col items-center gap-2 text-center">
      <AvatarPair size={56} />
      {seen.length === 0 || !partner ? (
        <p className="font-bold text-ink-2">{t(begun ? 'noneOpened' : 'noDuels')}</p>
      ) : (
        <>
          <p className="nums flex flex-wrap justify-center gap-x-2 font-display text-lg font-bold text-ink">
            <span>You {h2h.me}</span><span aria-hidden="true">·</span><span>{t('inSync')} {h2h.draws}</span><span aria-hidden="true">·</span><span>{partner.name} {h2h.partner}</span>
          </p>
          {lines.map(({ n, mine, theirs }) => (
            <p key={n} className="nums text-sm text-ink-2">{t('letters', { n })}: you {show(mine)}, {partner.name} {show(theirs)} average</p>
          ))}
        </>
      )}
    </Card>
  );
}

function HistoryRow({ duel, partner, onOpen }: { duel: Duel; partner: Member; onOpen: () => void }) {
  const { state, mySeat, verdict } = duel;
  const side = (label: string, word: string | null, board: Duel['mine']): ReactNode => (
    <span className="flex min-w-0 flex-1 flex-col items-center gap-1.5">
      <span className="text-xs text-ink-2">{label}</span>
      <span className="font-display leading-none font-bold tracking-wide text-ink">{(word ?? '…').toUpperCase()}</span>
      {board.rows.length > 0 && <ResultGlyphs rows={board.rows.map((r) => r.marks)} size={12} maxRows={4} />}
      <span className="nums text-xs text-ink-2">{board.status === 'cracked' ? guessWord(board.rows.length) : t(board.status === 'open' ? 'unfinished' : 'away')}</span>
    </span>
  );
  return (
    <Card padded="sm" onClick={onOpen}>
      <span className="flex flex-col gap-2">
        <span className="flex items-center justify-between gap-2">
          <span className="text-sm text-ink-2">{formatDay(duel.finishedAt)}</span>
          {verdict && <Badge tone={verdict.kind === 'in-sync' ? 'good' : undefined}>{resultText(verdict, partner.name)}</Badge>}
        </span>
        <span className="flex items-start gap-3">
          {side(t('hid', { p: partner.name }), hiddenWord(state, other(mySeat)), duel.mine)}
          {side(t('youHid'), hiddenWord(state, mySeat), duel.theirs)}
        </span>
      </span>
    </Card>
  );
}

function MyInviteRow({ invite, partner }: { invite: InviteDoc; partner: Member }) {
  const { cfg, status } = invite.data;
  if (status === 'passed') {
    return (
      <ListRow
        leading="🍃" clamp={false} title={t('passedRow', { p: partner.name })}
        trailing={<Button size="sm" variant="secondary" onClick={() => void withdrawInvite(invite.id)}>{t('clear')}</Button>}
      />
    );
  }
  const peek = async () => {
    const word = await myInviteWord(invite.id);
    if (word) toast(`${t('myWord')}: ${word.toUpperCase()}`);
  };
  const takeBack = async () => {
    const ok = await confirmDialog({ title: t('withdrawAsk'), body: t('withdrawBody', { p: partner.name }), confirmLabel: t('withdraw') });
    if (ok) await withdrawInvite(invite.id);
  };
  return (
    <ListRow
      leading="🎁" clamp={false} title={t('myInvite', { n: cfg.length, p: partner.name })}
      trailing={
        <Menu label={t('menu')} items={[
          { label: t('peek'), icon: Eye, onSelect: () => void peek() },
          mayNudgeInvite(invite) && { label: t('nudge'), icon: HandHeart, onSelect: () => void nudgeInvite(invite).then(() => toast(t('nudged'))) },
          { label: t('withdraw'), icon: Undo2, onSelect: () => void takeBack() },
        ]} />
      }
    />
  );
}

function SettingsSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { keyboard, setKeyboard } = useWordPrefs();
  const [length, setLength] = useMySetting<Len>(LEN_SETTING, 5);
  const [hold, setHold] = useMySetting(HOLD_SETTING, false);
  return (
    <Sheet open={open} onClose={onClose} title={t('settings')}>
      <div className="flex flex-col gap-5">
        <div>
          <p className="mb-2 font-bold text-ink">{t('keyboard')}</p>
          <SegmentedControl label={t('keyboard')} value={keyboard} onChange={setKeyboard} options={[{ value: 'qwerty', label: 'QWERTY' }, { value: 'abc', label: 'ABC' }]} />
          <p className="mt-1.5 text-sm text-ink-2">{t('keyboardHint')}</p>
        </div>
        <div>
          <p className="mb-2 font-bold text-ink">{t('defaultLength')}</p>
          <SegmentedControl label={t('defaultLength')} value={length} onChange={(n) => void setLength(n)} options={LENGTHS.map((n) => ({ value: n, label: t('letters', { n }) }))} />
        </div>
        <Switch label={t('defaultHold')} description={t('holdCourseHint')} value={hold} onChange={(on) => void setHold(on)} />
      </div>
    </Sheet>
  );
}

export function Lobby({ shore }: { shore: Shore }) {
  const nav = useNav();
  const partner = usePartner();
  const [howTo, setHowTo] = useState(false);
  const [settings, setSettings] = useState(false);
  const [limit, setLimit] = useState(PAGE);
  const { duels, invitesToMe, myInvites, plateFull, loading } = shore;
  const { ready, toCrack, sealed, seen } = useMemo(() => ({
    ready: duels.filter((d) => !d.live && !d.seen),
    toCrack: duels.filter((d) => d.live && d.mine.status === 'open'),
    sealed: duels.filter((d) => d.live && d.mine.status !== 'open'),
    seen: duels.filter((d) => !d.live && d.seen),
  }), [duels]);
  const empty = duels.length + invitesToMe.length + myInvites.length === 0;

  const body = () => {
    if (loading) return <Skeleton lines={5} />;
    if (empty || !partner) {
      return <EmptyState icon="🌿" title={t('emptyTitle')} body={t('emptyBody', { p: partner?.name ?? 'your partner' })} />;
    }
    return (
      <>
        {ready.length + invitesToMe.length + toCrack.length > 0 && (
          <Section title={t('forYou')}>
            <Card padded={false}>
              {ready.map((d) => (
                <ListRow key={d.id} leading="🐚" title={t('revealReady')} subtitle={t(d.calledOff ? 'calledOff' : 'revealSub')} trailing={<Badge tone="accent" variant="solid">New</Badge>} onClick={() => nav.go(`/m/${d.id}`)} />
              ))}
              {invitesToMe.map((d) => (
                <ListRow key={d.id} leading="🎁" clamp={false} title={t('inviteRow', { p: partner.name, n: d.data.cfg.length })} subtitle={plateFull ? t('plateFull') : t('hideBack')} disabled={plateFull} onClick={() => nav.go(`/i/${d.id}`)} />
              ))}
              {toCrack.map((d) => (
                <ListRow
                  key={d.id} leading="🌿" clamp={false} title={t('crackRow', { ps: owns(partner.name), n: d.state.cfg.length })}
                  subtitle={`You: ${guessWord(d.mine.rows.length)} · ${partner.name}: ${guessWord(d.theirs.rows.length)}`} onClick={() => nav.go(`/m/${d.id}`)}
                />
              ))}
            </Card>
          </Section>
        )}
        {myInvites.length + sealed.length > 0 && (
          <Section title={t('waitingOn', { p: partner.name })}>
            <Card padded={false} variant="flat">
              {myInvites.map((d) => <MyInviteRow key={d.id} invite={d} partner={partner} />)}
              {sealed.map((d) => (
                <ListRow
                  key={d.id} leading={<ResultGlyphs rows={d.mine.rows.map((r) => r.marks)} size={12} maxRows={3} />} clamp={false}
                  title={t('sealedRow', { p: partner.name })} subtitle={d.mine.status === 'cracked' ? t('crackedIn', { n: d.mine.rows.length }) : t('gotAway')}
                  trailing={mayNudgeDuel(d) ? <Button size="sm" variant="secondary" onClick={(e) => {
                    e.stopPropagation();
                    void nudgeDuel(d).then(() => toast(t('nudged')));
                  }}>{t('nudge')}</Button> : undefined}
                  onClick={mayNudgeDuel(d) ? undefined : () => nav.go(`/m/${d.id}`)}
                />
              ))}
            </Card>
          </Section>
        )}
        {seen.length > 0 && (
          <Section title={t('history')}>
            <div className="flex flex-col gap-3">
              {seen.slice(0, limit).map((d) => <HistoryRow key={d.id} duel={d} partner={partner} onOpen={() => nav.go(`/m/${d.id}`)} />)}
              {seen.length > limit && <Button variant="ghost" onClick={() => setLimit((n) => n + PAGE)}>{t('showMore')}</Button>}
            </div>
          </Section>
        )}
      </>
    );
  };

  return (
    <Screen
      title="Kelp Code" subtitle={t('tagline')}
      actions={
        <>
          <OfflineChip />
          <IconButton label={t('howTo')} icon={BookOpen} onClick={() => setHowTo(true)} />
          <IconButton label={t('settings')} icon={Settings2} onClick={() => setSettings(true)} />
        </>
      }
      footer={
        <div className="flex flex-col gap-2">
          {plateFull && <p role="status" className="text-center text-sm font-bold text-ink-2">{t('plateFull')}</p>}
          <div className="flex gap-2">
            <Button variant="secondary" className="flex-1" onClick={() => nav.go('/practice')}>{t('practise')}</Button>
            <Button className="flex-[1.4]" icon="🌿" disabled={plateFull} onClick={() => nav.go('/new')}>{t('hide')}</Button>
          </div>
        </div>
      }
    >
      <div className="mx-auto max-w-lg">
        <RecordCard seen={seen} begun={duels.length > 0} partner={partner} />
        <div className="mt-3 empty:hidden"><VouchInbox /></div>
        <div className="mt-6">{body()}</div>
      </div>
      <HowTo open={howTo} onClose={() => setHowTo(false)} partnerName={partner?.name ?? null} />
      <SettingsSheet open={settings} onClose={() => setSettings(false)} />
    </Screen>
  );
}
