// Home: the Couch. Writing is one tap away; below it, whatever my partner chose to leave (spec 3.1).
import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { CalendarDays, Settings2 } from 'lucide-react';
import { useNav } from '@/core/nav';
import { now } from '@/core/sdk';
import { useToday } from '@/core/services';
import { Button, Card, IconButton, ListRow, Row, Screen, Section, Skeleton, Stack, formatDay } from '@/core/ui';
import { OtterAvatar } from '@/kits/pet-otter-kit';
import { SHELVES } from '../content/shelves';
import { draftPath, dropDraft, newestDraft } from '../drafts';
import type { DraftInfo } from '../drafts';
import { monthOf } from '../logic/weeks';
import { useOpenedLeft, useRecentPages, useSeenLeftAt, useSets, useShown } from '../store';
import type { Who } from '../store';
import { useThree } from '../three';
import { Couch } from '../ui/Couch';
import { PromptCard } from '../ui/PromptCard';
import { PageMark, ShelfMark } from '../ui/ShelfGlyph';
import { TideCard } from '../ui/TideCard';

function Questions({ who }: { who: Who }): ReactNode {
  const nav = useNav();
  const [reroll, setReroll] = useState(0);
  const { three, part, quiet, failed, retry } = useThree(who, reroll);
  return (
    <Section className="mt-0" title={quiet ? 'Something small, if you like.' : `A question for the ${part}`}>
      {failed ? <Card variant="inset"><p className="text-ink-2">The questions need a moment of connection the first time.</p><Button variant="ghost" size="sm" className="-ml-2 mt-1" onClick={retry}>Try again</Button></Card> : (
        <Stack gap={3}>
          {three ? three.map((p) => <PromptCard key={p.id} prompt={p} onClick={() => nav.go(`/write/${p.id}`)} />) : [0, 1, 2].map((i) => <Skeleton key={i} className="h-20 rounded-card" />)}
          <Button variant="ghost" size="sm" className="justify-self-center" onClick={() => setReroll((n) => n + 1)}>Three others</Button>
        </Stack>
      )}
    </Section>
  );
}

function Unfinished({ who }: { who: Who }): ReactNode {
  const nav = useNav();
  const [draft, setDraft] = useState<DraftInfo | null>(null);
  useEffect(() => {
    let alive = true;
    void newestDraft(who.me.id).then((d) => alive && setDraft(d));
    return () => {
      alive = false;
    };
  }, [who.me.id]);
  if (!draft) return null;
  const letGo = (): void => {
    void dropDraft(who.me.id, draft.composer).then(() => newestDraft(who.me.id)).then(setDraft);
  };
  return (
    <Card>
      <p className="font-bold text-ink">{draft.composer === 'tides' ? 'A set you started' : draft.composer.startsWith('edit.') ? 'A change you started' : 'A page you started'}</p>
      <p className="text-sm text-ink-2">{formatDay(draft.at, now())} · on this phone only</p>
      <Row gap={2} className="mt-2.5"><Button size="sm" onClick={() => nav.go(draftPath(draft.composer))}>Carry on</Button><Button size="sm" variant="ghost" onClick={letGo}>Let it go</Button></Row>
    </Card>
  );
}

function LeftForYou({ who, partner }: { who: Who; partner: NonNullable<Who['partner']> }): ReactNode {
  const nav = useNav();
  const { shown } = useShown();
  const [seenAt] = useSeenLeftAt();
  const [opened] = useOpenedLeft();
  const { mine } = useSets();
  const everything = <Button variant="ghost" size="sm" onClick={() => nav.go('/left')}>Everything shared</Button>;
  const waiting = shown.filter((s) => s.by !== who.me.id && s.shownAt > seenAt && !opened.includes(s.id)).slice(0, 3);
  if (!waiting.length) return shown.length || mine.some((m) => m.open) ? <div className="-mt-2 flex justify-center">{everything}</div> : null;
  return (
    <Section className="mt-0" title="Left for you" action={everything}>
      <Stack gap={3}>
        {waiting.map((s) => (
          <Card key={s.id} tone="accent" className="w-full text-left" onClick={() => nav.go(`/page/${s.id}`)}>
            <span className="flex items-center gap-3">
              <OtterAvatar memberId={partner.id} size={40} />
              <span className="min-w-0 flex-1"><span className="block font-bold text-ink">A page from {partner.name}</span><span className="block text-sm text-ink-2">{formatDay(s.day, now())}</span></span>
              <svg width={34} height={40} viewBox="0 0 34 40" aria-hidden="true" focusable="false"><path d="M4 3h18l9 9v25H4z" fill="var(--oh-surface)" stroke="var(--oh-accent)" strokeWidth={2.2} strokeLinejoin="round" /><path d="M22 3v9h9z" fill="var(--oh-accent-soft)" stroke="var(--oh-accent)" strokeWidth={2.2} strokeLinejoin="round" /><path d="M10 20h14M10 26h10" stroke="var(--oh-accent)" strokeWidth={2} strokeLinecap="round" opacity={0.5} /></svg>
            </span>
          </Card>
        ))}
      </Stack>
    </Section>
  );
}

export default function Home({ who }: { who: Who }): ReactNode {
  const nav = useNav();
  const month = monthOf(useToday());
  const { pages, loading } = useRecentPages();
  const thisMonth = useMemo(() => pages.filter((p) => monthOf(p.day) === month), [pages, month]);
  return (
    <Screen title="Reed Notes" actions={<><IconButton label="The reed bed" icon={<CalendarDays size={22} strokeWidth={2.4} />} onClick={() => nav.go('/bed')} /><IconButton label="Settings" icon={<Settings2 size={22} strokeWidth={2.4} />} onClick={() => nav.go('/settings')} /></>}>
      <Stack gap={6}>
        <div>
          <Couch pages={thisMonth} />
          {!loading && !pages.length && <p className="mt-2.5 text-center text-ink-2">Your pages stay on your side unless you hand one over.</p>}
        </div>
        <Unfinished who={who} />
        <Questions who={who} />
        {who.partner && <LeftForYou who={who} partner={who.partner} />}
        <TideCard who={who} />
        <Section className="mt-0" title="Shelves">
          <div className="grid grid-cols-2 gap-3">
            {SHELVES.map((s, i) => (
              <Card key={s.id} padded="sm" className={`flex w-full flex-col items-stretch justify-start text-left ${i === SHELVES.length - 1 ? 'col-span-2' : ''}`} onClick={() => nav.go(`/shelves/${s.id}`)}>
                <span className={i === SHELVES.length - 1 ? 'flex items-center gap-3' : 'block'}>
                  <ShelfMark shelf={s.id} size={38} />
                  <span className="min-w-0">
                    <span className={`block font-bold leading-tight text-ink ${i === SHELVES.length - 1 ? '' : 'mt-2'}`}>{s.name}</span>
                    <span className="mt-0.5 block text-sm leading-snug text-ink-2">{s.blurb}</span>
                  </span>
                </span>
              </Card>
            ))}
          </div>
          <Card padded={false} className="mt-3">
            <ListRow leading={<PageMark kind="free" size={40} />} title="A free page" subtitle="No question, just paper" chevron onClick={() => nav.go('/free')} />
            <ListRow leading={<PageMark kind="one" size={40} />} title="One good tide" subtitle="A single line, any day" chevron onClick={() => nav.go('/one')} />
          </Card>
        </Section>
      </Stack>
    </Screen>
  );
}
