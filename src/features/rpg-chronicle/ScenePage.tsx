// One scene (spec 3.5): what was picked and by whom, and the door to its full text.
import { useMemo, type JSX } from 'react';
import { ChevronLeft, ChevronRight, BookOpen, PartyPopper } from 'lucide-react';
import { useNav } from '@/core/nav';
import { Badge, Button, Card, cx } from '@/core/ui';
import { HeroPair, HeroPortrait } from '@/kits/rpg-art';
import { FrayMascot, NpcPortrait, RegionBackdrop } from '@/kits/rpg-art-world';
import type { Beat, ContentIndex, Id, PullDef } from '@/kits/rpg-engine';
import { COLLECTIONS, useStations } from '@/kits/rpg-save';
import { cleanName, DiceTray, RpgNotice, RpgScreen } from '@/kits/rpg-ui';
import { day, KindGlyph } from './bits';
import { SignalNotice, titleOf, useStory } from './Chapter';
import { say } from './content/strings';
import { FRAY, partyOpen, toastsOf } from './logic/pages';
import { picksOf, type Pick, type PickCard } from './logic/picks';
import { chapterPath, scenePath } from './logic/resolve';
import { tell } from './logic/tell';
import { buildTimeline, scenesOf } from './logic/timeline';
import { pagesOf, STORY, useAsked, useAtMost, useBook, useDoor, useFestival, type Book } from './sources';
import { useStill } from './visit';

const LOST_MS = 3000;

function beatsOf(c: ContentIndex | null, sceneId: Id | undefined): Beat[] {
  return c && sceneId && c.has('scene', sceneId) ? c.scene(sceneId).sections.flatMap((s) => s.beats) : [];
}
function endsOf(c: ContentIndex | null, beats: readonly Beat[]): readonly [string, string] | undefined {
  const pull = beats.find((b) => b.k === 'pull');
  if (!c || pull?.k !== 'pull') return undefined;
  return c.get<PullDef>('pull', pull.pullId)?.ends ?? (c.all('snarl') as { pull?: PullDef }[]).find((s) => s.pull?.id === pull.pullId)?.pull?.ends;
}
/** Whoever speaks first and is not one of the two. */
function speakerOf(c: ContentIndex | null, beats: readonly Beat[]): { art: Id; name: string } | undefined {
  for (const b of beats) if (c && b.k === 'line' && c.has('npc', b.who)) return c.npc(b.who);
  return undefined;
}

export function ScenePage({ chapterId, runId }: { chapterId: string; runId: string }): JSX.Element {
  const nav = useNav();
  const ids = useMemo(() => [chapterId], [chapterId]);
  const book = useBook(ids);
  const { entries, pages, loading } = useStory(chapterId);
  const festival = useFestival(chapterId);
  const story = useDoor(STORY);
  const hearth = useStations().hearth?.level ?? 1;
  const asked = useAtMost(useAsked(COLLECTIONS.yarn, pagesOf(chapterId)), LOST_MS);

  const scenes = useMemo(() => scenesOf(buildTimeline(chapterId, entries, pages)), [chapterId, entries, pages]);
  const at = scenes.findIndex((r) => r.f.runId === runId);
  const row = scenes[at];
  if (!row) {
    return (
      <RpgScreen title={say('book')}>
        {loading || !asked ? <RpgNotice kind="loading" /> : (
          <div className="flex flex-col items-center">
            <RpgNotice kind="error" detail={say('scene.lost')} />
            <Button onClick={() => nav.go('/c', { replace: true })}>{say('scene.lost.button')}</Button>
          </div>
        )}
      </RpgScreen>
    );
  }

  const { f, page } = row;
  const sceneId = page?.sceneId ?? f.defId;
  const beats = beatsOf(book.index, sceneId);
  const regionId = page?.regionId ?? (book.index?.has('chapter', chapterId) ? book.index.chapter(chapterId).regionId : undefined);
  const region = regionId && book.index?.has('region', regionId) ? book.index.region(regionId).name : undefined;
  const cards = page ? picksOf(page, book.names.member, endsOf(book.index, beats)) : f.pick !== undefined ? [{ k: 'pick' as const, text: `${f.pick.replace(/\.$/, '')}.` }] : [];
  const meId = book.me?.memberId ?? '';
  const star = book.campaign?.stars.find((s) => s.chapterId === chapterId)?.name ?? festival?.star;
  const toasts = page && toastsOf(festival, page);
  const openParty = story && page !== undefined && partyOpen(festival, page, meId, star);
  const party = page?.pull !== undefined && (star !== undefined || toasts !== undefined);
  const run = `/r/${encodeURIComponent(runId)}`;
  const step = (n: number): JSX.Element => {
    const to = scenes[at + n];
    const Icon = n < 0 ? ChevronLeft : ChevronRight;
    return to?.f.runId ? (
      <button type="button" className="chron-step" onClick={() => nav.go(scenePath(chapterId, to.f.runId!), { replace: true })}>
        {n < 0 && <Icon size={18} aria-hidden="true" />}{say(n < 0 ? 'scene.prev' : 'scene.next')}{n > 0 && <Icon size={18} aria-hidden="true" />}
      </button>
    ) : <span />;
  };

  return (
    <RpgScreen title={titleOf(book, f, page?.title) ?? say('row.scene')} subtitle={[region, day(row.at)].filter(Boolean).join(' · ')} {...(regionId ? { regionId } : {})} back={`/f/rpg-chronicle${chapterPath(chapterId)}`} onBack={nav.back}>
      <div className="flex flex-col gap-4 pb-6" data-testid="scene" key={runId}>
        {book.offline && <SignalNotice retry={book.retry} />}
        {hearth >= 2 && regionId && <Plate book={book} regionId={regionId} npc={speakerOf(book.index, beats)} />}
        <Card className="chron-page"><p className="chron-said leading-snug wrap-anywhere" data-testid="line">{book.settled ? tell(f, book.names) : ' '}</p></Card>

        <section className="flex flex-col gap-3">
          <h2 className="px-1 font-display text-lg font-semibold">{say('scene.picked')}</h2>
          {cards.length === 0 && <p className="px-1 text-ink-2">{say(page ? 'scene.nothing' : 'scene.damp')}</p>}
          {cards.length > 0 && <ol className="flex flex-col gap-3" data-testid="picks">{cards.map((c, i) => <li key={i}><Picked card={c} book={book} /></li>)}</ol>}
          {cards.length > 0 && !page && <p className="px-1 text-ink-2">{say('scene.damp')}</p>}
        </section>

        {party && (
          <section className="flex flex-col gap-2">
            <h2 className="px-1 font-display text-lg font-semibold">{say('scene.party')}</h2>
            <Card className="flex flex-col gap-3" data-testid="party">
                {star !== undefined && <p className="flex items-center gap-3 font-semibold"><KindGlyph kind="star.named" size={32} /><span className="min-w-0 flex-1 wrap-anywhere">{say('scene.star', { star: cleanName(star) })}</span></p>}
                {toasts?.map((x) => (
                  <p key={x.name} dir="auto" className="leading-snug wrap-anywhere" data-testid="toast">
                    {x.text ? <><b>{cleanName(x.name)}: </b>{x.text}</> : say('scene.toast.cup', { name: cleanName(x.name) })}
                  </p>
                ))}
            </Card>
          </section>
        )}

        {page && story && (
          <div className="flex flex-col gap-2">
            <Button block size="lg" icon={BookOpen} onClick={() => nav.open(STORY, `${run}/again`)}>{say(page.took.includes(meId) ? 'scene.again' : 'scene.first')}</Button>
            {openParty && <Button block variant="secondary" icon={PartyPopper} onClick={() => nav.open(STORY, `${run}/festival`)}>{say('scene.party.join')}</Button>}
          </div>
        )}
        <nav className="flex justify-between gap-2" aria-label={say('filter.scenes')}>{step(-1)}{step(1)}</nav>
      </div>
    </RpgScreen>
  );
}

function Plate({ book, regionId, npc }: { book: Book; regionId: Id; npc: { art: Id; name: string } | undefined }): JSX.Element {
  const { me, partner, seat } = book.party;
  const [a, b] = seat === 'b' ? [partner, me] : [me, partner];
  return (
    <div className="chron-plate" data-testid="plate">
      <RegionBackdrop regionId={regionId} variant="scene" decorative still />
      <div className="absolute inset-x-0 bottom-0 flex items-end justify-center gap-2">
        {a && b ? <HeroPair a={a.look} b={b.look} ids={[a.memberId, b.memberId]} scene="side-by-side" size={104} />
          : me && <><HeroPortrait look={me.look} size={72} /><FrayMascot mood="bouncy" size={56} decorative still /></>}
        {npc && <span className="mb-1"><NpcPortrait npcId={npc.art} name={npc.name} size={72} still /></span>}
      </div>
    </div>
  );
}

function Face({ pick, book }: { pick: Pick; book: Book }): JSX.Element {
  const look = [book.party.me, book.party.partner].find((h) => h?.memberId === pick.id)?.look;
  if (pick.id === FRAY) return <FrayMascot mood="holding" size={36} decorative still />;
  return look ? <HeroPortrait look={look} size={36} /> : <span className="chron-sign" style={{ width: 36, height: 36 }} aria-hidden="true">{Array.from(pick.name)[0]}</span>;
}

function Picked({ card, book }: { card: PickCard; book: Book }): JSX.Element {
  const still = useStill();
  if (card.k === 'pick') return <Card padded="md"><p className="leading-snug font-semibold wrap-anywhere">{card.text}</p></Card>;
  if (card.k === 'pull') {
    return (
      <Card>
        <h3 className="font-bold">{say('pick.ends')}</h3>
        <ul className="mt-1 flex flex-col gap-1">{card.lines.map((l) => <li key={l} className="leading-snug wrap-anywhere">{l}</li>)}</ul>
      </Card>
    );
  }
  if (card.k === 'check') {
    return (
      <Card className="flex flex-col gap-2" data-dice={card.dice.join('')}>
        <h3 className="font-bold wrap-anywhere">{card.text}</h3>
        <DiceTray dice={card.dice as [number, number]} kept={card.kept} modifier={card.modifier} band={card.band} instant quiet />
        {card.paw && <p className="text-center text-sm font-semibold text-ink-2">{card.paw}</p>}
      </Card>
    );
  }
  // two shells that open; as one when both had the same thought
  return (
    <Card className="flex flex-col gap-3" data-testid="cross" data-sync={card.sync || undefined}>
      {card.sync && <Badge tone="good" className="self-start">{say('pick.sync')}</Badge>}
      <div className={card.sync ? 'chron-shells chron-shells-one' : 'chron-shells'}>
        {card.picks.map((p) => (
          <div key={p.id} className={cx('chron-shell', !still && 'chron-unclose')}>
            <span className="flex items-center gap-2 text-sm font-bold"><Face pick={p} book={book} /><span className="min-w-0 wrap-anywhere">{p.name}</span></span>
            <span className="leading-snug wrap-anywhere">{p.label}</span>
          </div>
        ))}
      </div>
      {card.settled && <p className="leading-snug font-semibold wrap-anywhere">{card.settled}</p>}
    </Card>
  );
}

