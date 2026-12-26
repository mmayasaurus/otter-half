// The front page (spec 3.1): what is open, what to decide next, your usuals, and what came of the last ones.
import { useState, type ReactElement, type ReactNode } from 'react';
import { ChevronRight, Layers, ScrollText, Settings } from 'lucide-react';
import { haptics } from '@/core/fx';
import { useNav } from '@/core/nav';
import { now } from '@/core/sdk';
import { Button, Card, ListRow, Menu, Screen, Section, Sheet, Skeleton, Stack, Switch, TimeAgo, type Tone } from '@/core/ui';
import { DECKS } from '../content/meta';
import { inWords, capital } from '../copy';
import { useFavourites, usePicks, useSets, useWorld } from '../hooks';
import { hubPicks, moveOf } from '../logic/moves';
import { strikesAllowed, survivors } from '../logic/pick';
import { Face } from '../parts/Face';
import { SeeSaw } from '../parts/SeeSaw';
import type { Pick } from '../types';

const TILE_TONE: Record<string, Tone> = { food: 'accent', takeaway: 'play', film: 'pearl', cozy: 'shell', weekend: 'cove', chores: 'adventure' };

export function Hub(): ReactElement {
  const nav = useNav();
  const { me } = useWorld();
  const { picks, loading } = usePicks();
  const { sets } = useSets();
  const [settings, setSettings] = useState(false);
  const [more, setMore] = useState(false);
  const [adrift, setAdrift] = useState(false);
  const { fresh, drifted } = hubPicks(picks, me.id, now());
  const shown = more ? fresh : fresh.slice(0, 3);
  const lately = picks.filter((p) => p.status === 'decided' && !p.deletedAt && p.result).sort((a, b) => b.result!.at - a.result!.at).slice(0, 3);
  const brandNew = !loading && picks.length === 0 && sets.length === 0;
  const open = (to: string): void => {
    haptics.tap();
    nav.go(to);
  };

  return (
    <Screen title="Fair Pick" actions={
      <Menu label="More" items={[
        { label: 'Decks', icon: Layers, onSelect: () => nav.go('/decks') },
        { label: 'The log', icon: ScrollText, onSelect: () => nav.go('/log') },
        { label: 'Settings', icon: Settings, onSelect: () => setSettings(true) },
      ]} />
    }>
      <Stack gap={6}>
        {loading && <Skeleton variant="card" height={120} />}
        {(shown.length > 0 || drifted.length > 0) && (
          <Section aria-label="Open picks">
            <Stack gap={3}>
              {shown.map((p) => <NowCard key={p.id} pick={p} onOpen={() => open(`/pick/${p.id}`)} />)}
              {fresh.length > 3 && !more && <Button variant="ghost" size="sm" onClick={() => setMore(true)}>＋ {fresh.length - 3} more</Button>}
              {drifted.length > 0 && (
                <Card variant="flat" padded={false}>
                  <ListRow title={`Drifted off (${drifted.length})`} subtitle="No hurry. Still there if you want them." leading="🪵" onClick={() => setAdrift((v) => !v)}
                    trailing={<ChevronRight size={18} aria-hidden="true" className={adrift ? 'rotate-90 transition-transform' : 'transition-transform'} />} />
                  {adrift && drifted.map((p) => <ListRow key={p.id} leading={p.emoji} title={p.question} subtitle={<TimeAgo ts={p.movedAt} />} onClick={() => open(`/pick/${p.id}`)} />)}
                </Card>
              )}
            </Stack>
          </Section>
        )}

        <Section title="What are we deciding?">
          <Stack gap={3}>
            <div className="up-tiles">
              {DECKS.map((d) => (
                <Tile key={d.id} emoji={d.emoji} tone={TILE_TONE[d.id]} onClick={() => open(`/new/deck/${d.id}`)}>{d.title}</Tile>
              ))}
            </div>
            <Card padded={false}><ListRow leading="✏️" title="Something else" subtitle="Type your own" onClick={() => open('/new')} /></Card>
            <Card tone="cove" padded="sm" onClick={() => open('/new/mode/tide')}>
              <span className="flex min-h-11 items-center gap-3 text-left">
                <span className="up-bob text-3xl" aria-hidden="true">🪙</span>
                <span className="min-w-0 flex-1"><span className="block font-display text-lg font-semibold leading-tight">Ask the tide</span><span className="block text-sm text-ink-2">Coin, wheel or clams. Out of your paws.</span></span>
                <ChevronRight size={20} aria-hidden="true" className="shrink-0 text-ink-2" />
              </span>
            </Card>
          </Stack>
        </Section>

        {brandNew && (
          <div className="grid justify-items-center gap-3 pt-2 text-center">
            <SeeSaw size={64} />
            <p className="max-w-72 font-display text-lg italic text-ink-2">"I don't mind. You choose." "No, you choose."</p>
          </div>
        )}

        {sets.length > 0 ? (
          <Section title="Our usuals">
            <div className="scrollbar-none -mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2">
              {sets.map((s) => (
                <Card key={s.id} className="w-40 shrink-0 snap-start" onClick={() => open(`/new/set/${s.id}`)}>
                  <span className="flex h-full flex-col gap-1 text-left">
                    <span className="text-3xl" aria-hidden="true">{s.emoji}</span>
                    <span className="font-display text-lg font-semibold leading-tight [overflow-wrap:anywhere]">{s.name}</span>
                    <span className="mt-auto text-sm text-ink-2">{s.last ? `Last time: ${s.last.title}` : `${Object.keys(s.options).length} options`}</span>
                  </span>
                </Card>
              ))}
              <Card variant="outline" className="w-32 shrink-0 snap-start" onClick={() => open('/sets/new')}><span className="grid h-full min-h-24 place-items-center font-bold text-ink-2">＋ New</span></Card>
            </div>
          </Section>
        ) : lately.length > 0 && (
          <button type="button" className="min-h-11 text-left text-ink-2 underline decoration-line-strong underline-offset-4" onClick={() => open('/sets/new')}>Same options every week? Save them once.</button>
        )}

        {lately.length > 0 && (
          <Section title="Lately" action={<Button variant="ghost" size="sm" onClick={() => nav.go('/log')}>See the log</Button>}>
            <Card padded={false}>
              {lately.map((p) => (
                <ListRow key={p.id} leading={<Face option={p.options[p.result!.winner]} size="sm" />} title={p.options[p.result!.winner]?.title ?? p.question} subtitle={p.question}
                  trailing={<span className="text-sm text-ink-2"><TimeAgo ts={p.result!.at} /></span>} onClick={() => open(`/pick/${p.id}`)} />
              ))}
            </Card>
          </Section>
        )}
      </Stack>
      <SettingsSheet open={settings} onClose={() => setSettings(false)} />
    </Screen>
  );
}

function Tile({ emoji, tone, onClick, children }: { emoji: string; tone?: Tone; onClick(): void; children: ReactNode }): ReactElement {
  return (
    <button type="button" className="up-tile" data-tone={tone} onClick={onClick}>
      <span aria-hidden="true">{emoji}</span>
      <span className="font-display text-xl font-semibold leading-tight">{children}</span>
    </button>
  );
}

/** What there is to do, and the word for doing it. */
export function nudge(p: Pick, me: string, name: string): { line: string; button?: string } {
  const n = (k: number): string => capital(inWords(k));
  switch (moveOf(p, me)) {
    case 'mine':
      switch (p.stage) {
        case 'swipe': return { line: p.halves?.swipe ? `${name}'s half is in. Your half?` : 'Your half?', button: 'Swipe' };
        case 'runoff': return { line: p.finalists?.length === 1 ? "One you're both open to" : `Down to ${inWords(p.finalists?.length ?? 0)}`, button: 'Runoff' };
        case 'strike': return { line: `Send up to ${inWords(strikesAllowed(p.order.length))} out to sea`, button: 'Strike' };
        case 'choose': return { line: `${n(survivors(p).length)} left. Yours to choose`, button: 'Choose' };
        case 'list': return { line: `${name} wants your shortlist`, button: 'List' };
        default: return { line: 'Your move', button: 'Open' };
      }
    case 'either': return p.stage === 'none' ? { line: 'Nothing crossed this time', button: 'Have a look' } : { line: "The tide's ready when you are", button: 'Ask the tide' };
    case 'none': return { line: 'Counting the paws…' };
    case 'theirs':
      if (p.stage === 'strike') return { line: `Off to ${name} for striking` };
      if (p.stage === 'list') return { line: `${name} is making the list` };
      return p.stage === 'choose' ? { line: `${name} has the last word` } : { line: "Your half's in" };
  }
}

function NowCard({ pick, onOpen }: { pick: Pick; onOpen(): void }): ReactElement {
  const { me, partner } = useWorld();
  const { line, button } = nudge(pick, me.id, partner?.name ?? 'your partner');
  if (!button) return <Card variant="flat" padded={false}><ListRow leading={pick.emoji} title={pick.question} subtitle={line} onClick={onOpen} /></Card>;
  return (
    <Card>
      <div className="flex items-start gap-3">
        <span className="text-4xl leading-none" aria-hidden="true">{pick.emoji}</span>
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-xl font-semibold leading-tight [overflow-wrap:anywhere]">{pick.question}</h2>
          <p className="mt-0.5 text-ink-2">{line}</p>
        </div>
      </div>
      <Button block className="mt-3" onClick={onOpen}>{button}</Button>
    </Card>
  );
}

function SettingsSheet({ open, onClose }: { open: boolean; onClose(): void }): ReactElement {
  const nav = useNav();
  const [favourites, setFavourites] = useFavourites();
  return (
    <Sheet open={open} onClose={onClose} title="Fair Pick settings">
      <Stack gap={2}>
        <Switch label="Deal old favourites" description="Up to two past winners in every handful. For both of you." value={favourites} onChange={(v) => void setFavourites(v)} />
        <ListRow leading="🙈" title="Dinner ideas we've hidden" subtitle="Bring one back whenever you like" onClick={() => { onClose(); nav.go('/decks/food'); }} />
      </Stack>
    </Sheet>
  );
}
