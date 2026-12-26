// The reader: one page at a time, for two or with Barnacle (spec 3.3 to 3.8).
import { useEffect, useRef, useState } from 'react';
import type { JSX } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { BookOpen, BookX, Flame, FlameKindling, Moon, Type } from 'lucide-react';
import { useNav } from '@/core/nav';
import { useMySetting, useSpaceSetting } from '@/core/services';
import { Button, Menu, SegmentedControl, Sheet, Switch } from '@/core/ui';
import { haptics, useReducedMotion } from '@/core/fx';
import { barnacle } from '@/kits/party-play-kit';
import { HostLine, PartnerOtter, SealButton, SealedBubble, SessionShell, WaitingPanel, bubbleState, partySfx } from '@/kits/party-stage-kit';
import { Cover } from '../art/covers';
import { AirBand } from '../art/AirBand';
import { MY_TEXT_SIZE, OUR_READ_ALOUD } from '../config';
import { fill, visibleHalf } from '../logic/text';
import { nodeOf } from '../logic/walk';
import { LANTERN, PUT_BACK, READER, SIZES, lanternLine } from '../strings';
import type { ReaderModel, StopView } from '../hooks/model';
import type { Air, StopAnswer, TextSize } from '../types';
import { ForkPanel } from '../ui/ForkPanel';
import type { Vote } from '../ui/ForkPanel';
import { Lamplight, LanternBanner, LanternGlyph } from '../ui/LanternBanner';
import { PageText } from '../ui/PageText';
import { Reveal, voteText } from '../ui/Reveal';
import { SoFar } from '../ui/SoFar';
import { MyHalf, SplitPanel, tellingAnswer } from '../ui/SplitPanel';
import type { Telling } from '../ui/SplitPanel';
import { Tideline } from '../ui/Tide';
import { Ending } from './Ending';
import '../ui/tales.css';

/** The weather carries on from the last page that named one. */
function airAt(model: ReaderModel): Air {
  for (let p = model.page; p >= 0; p--) {
    const { air } = nodeOf(model.tale, model.walk.path[p] as string);
    if (air) return air;
  }
  return 'day';
}

/** After sealing: what is in the bubble, and what to do meanwhile. */
function Sealed({ model, stop, full, onSoFar }: { model: ReaderModel; stop: StopView; full: boolean; onSoFar: () => void }): JSX.Element {
  const nav = useNav();
  const together = model.lantern?.view === 'lit';
  const said = stop.kind === 'fork' ? voteText(model.node, stop.mine) : null;
  return (
    <section data-sealed="" className="flex flex-col items-center gap-4">
      <SealedBubble state={bubbleState(true, model.partnerSealed)} who={model.other} size="lg" />
      {said ? <p className="-mt-2 text-center text-[0.9375rem] font-bold text-ink-2 [overflow-wrap:anywhere]">{`“${said}”`}</p> : null}
      {model.queued ? <p role="status" className="text-center text-[0.9375rem] font-semibold text-ink-2">{READER.offline}</p> : null}
      {together ? <PartnerOtter who={model.other} mood="curious" size={64} /> : (
        <div className="flex w-full flex-col gap-4">
          <WaitingPanel headline={stop.kind === 'fork' ? READER.waiting : READER.waitingSplit} actions={[
            ...(full ? [] : [{ label: READER.another, hint: READER.anotherHint, onPress: () => nav.go('/') }]),
            { label: READER.withBarnacle, onPress: () => nav.go('/') },
            ...(model.page > 0 ? [{ label: READER.reread, onPress: onSoFar }] : []),
            { label: READER.browse, onPress: () => nav.go('/endings') },
          ]} />
          <HostLine text={barnacle.line('waiting', `${model.seed}:${stop.slot}`)} />
        </div>
      )}
    </section>
  );
}

function TurnButton({ model, label }: { model: ReaderModel; label: string }): JSX.Element {
  const lamp = model.lantern;
  const lit = lamp?.view === 'lit';
  const half = lit && (lamp.ready || lamp.theirsReady);
  return (
    <div className="flex flex-col gap-1.5">
      {lit && lamp.theirsReady && !lamp.ready ? (
        <p role="status" className="flex items-center justify-center gap-2 text-[0.875rem] font-bold text-ink-2">
          <PartnerOtter who={model.other} size={24} silent />{lanternLine.ready(model.other.name)}
        </p>
      ) : null}
      <Button size="lg" block variant={half && lamp.ready ? 'secondary' : 'primary'} {...(lit ? { 'aria-pressed': lamp.ready } : {})}
        onClick={() => { haptics.tap(); model.turn(); }}
        icon={half && lamp.ready ? <PartnerOtter who={model.me} size={24} silent /> : <BookOpen aria-hidden="true" />}>
        {half && lamp.ready ? <span className="relative">{label}<span aria-hidden="true" className="absolute -bottom-1 left-0 h-1 w-1/2 rounded-pill bg-tone" /></span> : label}
      </Button>
      {model.skip ? <Button variant="ghost" block onClick={() => { haptics.tap(); model.skip?.(); }}>{READER.known}</Button> : null}
    </div>
  );
}

export function Reader({ model, onExit, full = false }: { model: ReaderModel; onExit: () => void; full?: boolean }): JSX.Element {
  const [size, setSize] = useMySetting<TextSize>(MY_TEXT_SIZE, 'm');
  const [aloud, setAloud] = useSpaceSetting<boolean>(OUR_READ_ALOUD, true);
  const [sheet, setSheet] = useState<'sofar' | 'size' | null>(null);
  const still = useReducedMotion();
  const { page, phase, stop, node, lantern } = model;
  const at = `${model.id}:${page}`;

  // What I am about to seal. It belongs to one page.
  const [draft, setDraft] = useState<{ at: string; vote?: Vote; way?: Telling; text: string }>({ at, text: '' });
  const mine = draft.at === at ? draft : { at, text: '' };
  const answer: StopAnswer | null = stop?.kind === 'split' ? tellingAnswer(node.id, mine.way, mine.text)
    : mine.vote ? { n: node.id, v: mine.vote } : null;

  // Every new page starts at the top, with the focus on its first words.
  const top = useRef<HTMLDivElement>(null);
  const first = useRef<HTMLParagraphElement>(null);
  const lastPage = useRef(page);
  const [turned, setTurned] = useState(false);
  useEffect(() => {
    if (lastPage.current === page) return;
    lastPage.current = page;
    setTurned(true);
    partySfx.pageTurn();
    if (visibleHalf(node, model.seat)) haptics.medium();
    top.current?.closest('.oh-screen__body')?.scrollTo({ top: 0 });
  }, [page, node, model.seat]);
  const focusPage = (el: HTMLParagraphElement | null): void => {
    const isNew = el !== null && el !== first.current;
    first.current = el;
    if (isNew && turned) el.focus({ preventScroll: true });
  };

  const lit = lantern?.view === 'lit';
  const readerSeat = page % 2 === 0 ? 'a' : 'b';
  const items = [
    lantern && (lantern.view === 'lit' || lantern.view === 'waiting'
      ? { label: LANTERN.off, icon: Moon, onSelect: lantern.out }
      : { label: LANTERN.on, icon: Flame, onSelect: lantern.light }),
    { label: READER.soFar, icon: BookOpen, onSelect: () => setSheet('sofar') },
    { label: READER.size, icon: Type, onSelect: () => setSheet('size') },
    model.keepForLater && { label: READER.later, icon: FlameKindling, onSelect: model.keepForLater },
    model.putBack && { label: PUT_BACK.action, icon: BookX, onSelect: model.putBack },
  ];

  let footer: JSX.Element | undefined;
  if (phase === 'page') footer = <TurnButton model={model} label={READER.turn} />;
  else if (phase === 'after') footer = <TurnButton model={model} label={READER.readOn} />;
  else if (phase === 'vote' || phase === 'sealed') {
    const split = stop?.kind === 'split';
    footer = (
      <SealButton ready={answer !== null} sealed={phase === 'sealed'} onSeal={() => { if (answer) model.seal(answer); }}
        {...(model.unseal ? { onUnseal: model.unseal } : {})}
        labels={{ seal: split ? READER.passOn : READER.sealVote, unseal: split ? READER.changeLine : READER.changeVote, notReady: split ? READER.sayFirst : READER.pickFirst }} />
    );
  }

  return (
    <SessionShell title={model.card.title} me={model.me} partner={model.other} onExit={onExit} footer={footer}
      {...(model.partnerState ? { partnerState: model.partnerState } : {})}
      menu={<><span className="contents">{lit ? <span role="img" aria-label={LANTERN.on} data-lantern="lit" className="flex"><LanternGlyph size={22} /></span> : null}</span><Menu label={READER.menu} items={items} /></>}>
      <div ref={top} className="-mt-1"><Tideline done={model.done} /></div>
      {lit ? <Lamplight /> : null}
      {lantern && phase !== 'ending' ? <LanternBanner lantern={lantern} partner={model.other.name} /> : null}
      {page > 0 ? <AirBand air={airAt(model)} /> : null}
      <AnimatePresence mode="wait" initial={false}>
        <motion.article key={page} data-page={page} data-phase={phase} className="flex flex-col gap-5 pb-2"
          initial={still ? { opacity: 0 } : { opacity: 0, x: 26 }} animate={{ opacity: 1, x: 0, transition: { duration: 0.24, ease: 'easeOut' } }}
          exit={still ? { opacity: 0, transition: { duration: 0.1 } } : { opacity: 0, y: -8, transition: { duration: 0.12 } }}>
          {page === 0 ? <Cover cover={model.card.cover} className="aspect-[16/8] w-full rounded-card shadow-card" /> : null}
          {lit && aloud && !stop ? (
            <p data-aloud="" className="flex items-center justify-center gap-2 text-[0.875rem] font-bold text-ink-2">
              <PartnerOtter who={readerSeat === model.seat ? model.me : model.other} size={28} silent />
              {lanternLine.aloud(readerSeat === model.seat, model.other.name)}
            </p>
          ) : null}
          <PageText paragraphs={node.text.map((t) => fill(t, model.names))} size={size} page={page} first={focusPage} />
          {stop?.kind === 'split' ? <MyHalf model={model} size={size} tearing={turned && phase === 'vote'} /> : null}
          {lit && stop?.kind === 'split' && phase === 'vote' ? <p className="text-center text-[0.9375rem] font-bold text-ink-2">{LANTERN.halves}</p> : null}
          {phase === 'vote' && stop?.kind === 'fork' ? (
            <ForkPanel model={model} stop={stop} value={mine.vote} onPick={(vote) => { model.touch(); setDraft({ ...mine, vote }); }} />
          ) : null}
          {phase === 'vote' && stop?.kind === 'split' ? (
            <SplitPanel model={model} way={mine.way} text={mine.text} onWay={(way) => { model.touch(); setDraft({ ...mine, way }); }} onText={(text) => setDraft({ ...mine, text })} />
          ) : null}
          {phase === 'sealed' && stop ? <Sealed model={model} stop={stop} full={full} onSoFar={() => setSheet('sofar')} /> : null}
          {(phase === 'reveal' || phase === 'after') && stop ? <Reveal key={stop.slot} model={model} stop={stop} /> : null}
          {model.end ? <Ending model={model} end={model.end} /> : null}
        </motion.article>
      </AnimatePresence>
      <SoFar model={model} size={size} open={sheet === 'sofar'} onClose={() => setSheet(null)} />
      <Sheet open={sheet === 'size'} onClose={() => setSheet(null)} title={READER.size}>
        <div className="flex flex-col gap-5 pb-2">
          <SegmentedControl label={READER.size} options={SIZES} value={size} onChange={(v) => void setSize(v)} />
          <PageText paragraphs={[fill(node.text[0] ?? '', model.names)]} size={size} />
          {model.solo ? null : <Switch label={LANTERN.aloud} value={aloud} onChange={(v) => void setAloud(v)} />}
        </div>
      </Sheet>
    </SessionShell>
  );
}
