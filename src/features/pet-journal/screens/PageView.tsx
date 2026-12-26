// One page: mine with its dial, my partner's with a reply tray, or nothing at all (spec 3.5, 3.6).
import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import { rng } from '@/core/gamekit';
import { now } from '@/core/sdk';
import { Button, Card, Menu, Row, Screen, Section, SegmentedControl, Sheet, Stack, confirmDialog, toast } from '@/core/ui';
import { PAGE_PRESSED } from '../content/lines';
import { usePrompts } from '../content/load';
import { answeredIn } from '../logic/pages';
import { another, shelfOfPrompt } from '../logic/pick';
import { answerKey, buildShown, pageKey, replyKey } from '../logic/show';
import { monthOf } from '../logic/weeks';
import { useLaunch } from '../query';
import { deletePage, noticed, saveQuietly, showPage, takePageBack, useMonthPages, useMyPage, useOpenedLeft, useRecentPages, useReplies, useSeenLeftAt, useShown } from '../store';
import type { Who } from '../store';
import type { PageRow, ShownRow } from '../types';
import { Couch } from '../ui/Couch';
import { Nothing, Waiting } from '../ui/Nothing';
import { PageBody } from '../ui/PageBody';
import { KeptReplies, ReplyList } from '../ui/ReplyList';
import { ReplyTray, SORRY } from '../ui/ReplyTray';
import { pressedSeen, wasPressed } from '../ui/pressed';

const sorry = (): void => void toast(SORRY, { tone: 'warn' });

function WhoCanRead({ who, page }: { who: Who; page: PageRow }): ReactNode {
  const { partner } = who;
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!partner) {
    return <Section className="mt-0" title="Who can read this"><Card variant="inset"><p className="text-ink-2">Sharing switches on when your partner joins the Raft.</p></Card></Section>;
  }
  const shown = Boolean(page.shownAt);
  const show = (): void => {
    setBusy(true);
    showPage(who, page).then(() => { setAsking(false); sfx.play('pop'); }, sorry).finally(() => setBusy(false));
  };
  return (
    <Section className="mt-0" title="Who can read this">
      <Card>
        {/* The kit's ShareDial also offers "Make this my usual", which this module never honours: pages are shown one at a time. */}
        <SegmentedControl<'me' | 'full'> label="Who can read this" value={shown ? 'full' : 'me'}
          options={[{ value: 'me', label: 'Just me', icon: '🫧' }, { value: 'full', label: 'Shown', icon: '🪟' }]}
          onChange={(v) => { if (v === 'full' && !shown) setAsking(true); else if (v === 'me' && shown) takePageBack(page).catch(sorry); }} />
        <p className="mt-2 text-sm text-ink-2" aria-live="polite">{shown ? `Shown to ${partner.name}. You can take it back whenever you like.` : 'Only you. Not even a ripple.'}</p>
      </Card>
      <Sheet open={asking} onClose={() => setAsking(false)} title={`What ${partner.name} will see`} description="Tags and the time of day stay with you."
        footer={<Stack gap={2}><Button block size="lg" loading={busy} onClick={show}>Show it</Button><Button block variant="ghost" onClick={() => setAsking(false)}>Keep it to myself</Button></Stack>}>
        {/* The very object that would be written, drawn by the very component that will draw it. */}
        <PageBody page={buildShown(page, page.id, who.me.id, now())} />
      </Sheet>
    </Section>
  );
}

function Pressed({ page, fresh }: { page: PageRow; fresh: boolean }): ReactNode {
  const reduced = useReducedMotion();
  const { pages } = useMonthPages(monthOf(page.day));
  const tender = page.shelf === 'settle';
  const [arrived, setArrived] = useState(fresh);
  const line = rng(page.id).pick(PAGE_PRESSED);
  useEffect(() => {
    if (!fresh) return undefined;
    const timers = [setTimeout(() => { setArrived(false); pressedSeen(page.id); }, 1500)];
    if (!tender) {
      sfx.play('flip');
      timers.push(setTimeout(() => sfx.play('place', { volume: 0.5 }), reduced ? 0 : 600));
    }
    haptics.light();
    return () => timers.forEach(clearTimeout);
  }, [fresh, tender, reduced, page.id]);
  return (
    <div>
      <Couch pages={pages} size={112} face={arrived ? (tender ? 'tender' : 'proud') : 'content'} fresh={fresh ? page.id : undefined} pressing={fresh && !reduced} />
      <p className="mt-3 text-center font-display text-xl font-semibold text-ink" role="status">{line}</p>
    </div>
  );
}

function Mine({ who, page }: { who: Who; page: PageRow }): ReactNode {
  const nav = useNav();
  const { done, carryOn } = useLaunch();
  const { prompts } = usePrompts();
  const { pages } = useRecentPages();
  const saved = nav.query.get('saved') === '1';
  const [fresh] = useState(() => saved && wasPressed(page.id));
  const replyCount = useReplies(page.id).length;
  useEffect(() => noticed(replyKey(page.id)), [page.id, replyCount]);

  const letGo = async (): Promise<void> => {
    if (!(await confirmDialog({ title: 'Let this page go?', body: 'It can’t be fished back out.', confirmLabel: 'Let it go', danger: true }))) return;
    deletePage(page).then(() => (saved ? done() : nav.back()), sorry);
  };
  const again = (): void => {
    const cur = prompts?.find((p) => p.id === page.promptId);
    const path = page.kind === 'free' || page.kind === 'one' ? `/${page.kind}` : cur && prompts ? `/write/${another(prompts, cur, answeredIn(pages), Math.random()).id}` : '/';
    nav.go(carryOn(path), { replace: true });
  };
  return (
    <Screen title={saved ? 'Pressed' : 'A page'} back={saved ? done : true}
      actions={<Menu label="Page" items={[{ label: 'Edit', onSelect: () => nav.go(`/page/${page.id}/edit?m=${monthOf(page.day)}`) }, 'divider', { label: 'Delete', danger: true, onSelect: () => void letGo() }]} />}
      footer={saved ? <Row gap={2}><Button className="flex-1" variant="secondary" size="lg" onClick={again}>Another</Button><Button className="flex-1" size="lg" onClick={done}>Done</Button></Row> : undefined}>
      <Stack gap={6}>
        {saved && <Pressed page={page} fresh={fresh} />}
        <PageBody page={page} tags={page.tags} />
        <WhoCanRead who={who} page={page} />
        {who.partner && page.shownAt && <ReplyList who={who} target={page.id} name={who.partner.name} />}
        <KeptReplies kept={page.kept} name={who.partner?.name ?? 'before'} />
      </Stack>
    </Screen>
  );
}

function Theirs({ who, page, name }: { who: Who; page: ShownRow; name: string }): ReactNode {
  const [seenAt] = useSeenLeftAt();
  const [opened, setOpened] = useOpenedLeft();
  useEffect(() => noticed(pageKey(page.id), answerKey(page.id)), [page.id]);
  useEffect(() => {
    if (page.shownAt > seenAt && !opened.includes(page.id)) saveQuietly(setOpened([...opened, page.id].slice(-40)));
  }, [page.id, page.shownAt, seenAt, opened, setOpened]);
  const asked = useReplies(page.id).some((r) => r.reply?.kind === 'answer');
  useEffect(() => { if (asked) noticed(answerKey(page.id)); }, [asked, page.id]);
  return (
    <Screen title={`From ${name}`}>
      <Stack gap={6}>
        <PageBody page={page} />
        <ReplyTray who={who} target={page.id} about={shelfOfPrompt(page.promptId)} name={name} />
      </Stack>
    </Screen>
  );
}

export default function PageView({ who, id }: { who: Who; id: string }): ReactNode {
  const nav = useNav();
  const { page, loading } = useMyPage(id, nav.query.get('m'));
  const { shown, loading: shownLoading } = useShown();
  const theirs = useMemo(() => shown.find((s) => s.id === id && s.by !== who.me.id), [shown, id, who.me.id]);
  if (page) return <Mine who={who} page={page} />;
  if (theirs && who.partner) return <Theirs who={who} page={theirs} name={who.partner.name} />;
  return loading || shownLoading ? <Waiting /> : <Nothing />;
}
