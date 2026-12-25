// "Two sides of it" (spec 3.5, 4.6): the clams while something is sealed, the two lines once they are open, and the
// sheet a line is written in.
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { Pencil } from 'lucide-react';
import { celebrate, haptics } from '@/core/fx';
import { setPresenceRoute, useConnection } from '@/core/sdk';
import { Avatar, Button, IconButton, Sheet, Skeleton, TextArea, cx, toast } from '@/core/ui';
import { sendWave, whoName, type Keepsake } from '@/kits/us-common-kit';
import { SealError, SealedPairView, sealErrorMessage, useSealedPair, type SealedPair } from '@/kits/us-seal-kit';
import { loadPrompt, dealOne, prepare, renderText } from '@/kits/us-prompt-kit';
import { COPY, SIDE_NUDGES } from './copy';
import { useAbout, useDriftwood } from './hooks';
import { pairIdOf, pickIndex } from './ids';
import { takeIntent } from './intent';
import { composeMode, mySide, readyToOpen, sideBadge, sideScene, theirSide } from './logic';
import { COLL, ID, PAIR_OPTIONS, SIDE_MAX, kindInfo, type KeepsakeMeta, type SideBody } from './model';
import { payForBothSides, report, sendSideAhead, setNudge, takeSideBack, writeSide, type Ctx } from './store';

const AUTO_OPEN_MS = 400;
const NUDGE_PACK = 'memory-my-side';
const NUDGE_WAIT_MS = 1_000;

export function SideBlock({ k }: { k: Keepsake }): ReactElement | null {
  const { ctx } = useDriftwood();
  const { meta } = useAbout(k.id);
  const { me, partner } = ctx;
  const { online } = useConnection();
  const pair = useSealedPair<SideBody>(COLL.sides, pairIdOf(k.id), PAIR_OPTIONS);
  const P = pair.state;
  const [writing, setWriting] = useState(() => takeIntent(k.id, 'side'));
  // The opening ceremony outlives the moment the pair counts as opened: the clams stay until it is over.
  const [ceremony, setCeremony] = useState(false);
  const [fresh, setFresh] = useState(false);
  const wrotePlainly = useRef(false);
  // Set before the write: the pair is ready to open while the write is still on its way.
  const [secondIn, setSecondIn] = useState(false);
  const clams = useRef<HTMLDivElement>(null);

  const ready = readyToOpen(P);
  useEffect(() => {
    if (ready) setCeremony(true);
  }, [ready]);
  // Opened on another phone of mine, or the ceremony never got to its end.
  useEffect(() => {
    if (!ceremony || ready || P.status !== 'revealed') return;
    const timer = setTimeout(() => setCeremony(false), 2_500);
    return () => clearTimeout(timer);
  }, [ceremony, ready, P.status]);
  // Second one in: the clams open by themselves. The kit's view has no prop for it, so this presses its button.
  useEffect(() => {
    if (!ready || !secondIn || !online) return;
    const timer = setTimeout(() => {
      setSecondIn(false);
      const open = [...(clams.current?.querySelectorAll('button') ?? [])].find((b) => b.textContent?.trim() === OPEN_LABEL);
      open?.click();
    }, AUTO_OPEN_MS);
    return () => clearTimeout(timer);
  }, [ready, secondIn, online]);

  const badge = sideBadge(k, P, me.id, partner?.id ?? null);
  const scene = ceremony ? 'clams' : sideScene(k, P, me.id, partner?.id ?? null);
  const twoOpen = badge === 'two' && !ceremony;
  // Both open here. Keyed per keepsake, so both phones may say so and the two of you are paid once.
  useEffect(() => {
    if (!twoOpen) return;
    if (payForBothSides(k, P, wrotePlainly.current) && wrotePlainly.current) {
      setFresh(true);
      celebrate('pearls');
    }
  }, [twoOpen, k, P]);
  // A letter that drifted over is simply shown, so showing it is opening it.
  const letterShown = scene === 'lines' && P.status === 'theirs-only' && P.theirs?.via !== undefined && P.seenAt === undefined;
  const { markSeen } = pair;
  useEffect(() => {
    if (letterShown) markSeen();
  }, [letterShown, markSeen]);

  if (!kindInfo(k.kind).sides && !k.sides) return null;
  const canWrite = kindInfo(k.kind).sides;
  const mine = mySide(k, P, me.id);
  const theirs = theirSide(k, P, partner?.id ?? null);
  const write = (): void => setWriting(true);

  const wave = (): void => {
    sendWave('left-you-something', k.source).then((result) => {
      const line = {
        sent: 'Wave sent', 'held-for-quiet-hours': `It'll land when ${partner?.name ?? 'your partner'} is up`, 'cap-reached': "Today's three waves are out at sea",
        'too-soon': 'Already waved about this. Give it an hour', 'no-partner': '',
      }[result];
      if (line) toast(line, { icon: '👋', key: 'us-memories.wave' });
    }, report('sending a wave'));
  };

  let body: ReactElement;
  if (!P.ready) body = <Skeleton variant="card" height={150} />;
  else if (scene === 'clams') {
    body = (
      <div ref={clams} className="flex flex-col gap-3">
        {badge === 'theirs-tucked' && partner ? <p className="text-center font-semibold text-ink-2">{COPY.theirsTucked(partner.name)}</p> : null}
        <SealedPairView<SideBody>
          state={P}
          renderBody={(b) => <SideText text={b.text} />}
          actions={{
            sendMineNow: () => sendSideAhead(ctx, k, pair),
            unsend: () => takeSideBack(ctx, k, pair),
            removeMine: () => takeSideBack(ctx, k, pair),
            markSeen: pair.markSeen,
          }}
          onEdit={write}
          onWave={partner ? wave : undefined}
          onRevealed={() => {
            setCeremony(false);
            setFresh(true);
            celebrate('pearls');
          }}
          labels={{ waiting: COPY.mineTucked(partner?.name ?? 'your partner'), sendNow: 'Show mine now', open: OPEN_LABEL }}
        />
        {badge === 'theirs-tucked' && !P.mine && canWrite ? <Button block size="lg" onClick={write}>{COPY.addToOpen}</Button> : null}
      </div>
    );
  } else if (scene === 'lines') {
    body = (
      <div className="dw-sides grid gap-3" data-two={mine && theirs ? 'true' : undefined}>
        {mine ? <Line ctx={ctx} mine text={mine} fresh={fresh} onEdit={canWrite ? write : undefined} /> : null}
        {theirs ? <Line ctx={ctx} text={theirs} fresh={fresh} /> : null}
        {!mine && canWrite ? <Button variant="secondary" block icon={Pencil} onClick={write}>{COPY.addSide}</Button> : null}
      </div>
    );
  } else {
    body = partner ? (
      <div className="flex flex-col gap-3">
        <SealedPairView<SideBody> state={P} renderBody={(b) => <SideText text={b.text} />} />
        {canWrite ? <Button block icon={Pencil} onClick={write}>{COPY.addSide}</Button> : null}
      </div>
    ) : <Button block icon={Pencil} onClick={write}>{COPY.addSide}</Button>;
  }

  return (
    <section aria-labelledby={`sides-${k.id}`} data-sides={badge ?? 'none'}>
      <h3 id={`sides-${k.id}`} className="mb-2.5 font-display text-lg font-semibold text-ink">{COPY.sidesHeading}</h3>
      {body}
      <SideSheet
        open={writing}
        onClose={() => setWriting(false)}
        k={k} pair={pair} meta={meta} current={mine}
        onWritten={(how) => {
          setWriting(false);
          haptics.light();
          if (how === 'plain') wrotePlainly.current = true;
        }}
        onSealing={(going) => setSecondIn(going && P.theirs?.exists === true && !P.theirs.removed)}
      />
    </section>
  );
}
const OPEN_LABEL = 'Open together';

const SideText = ({ text }: { text: string }): ReactElement => <p className="whitespace-pre-line break-words text-[1.0625rem] leading-snug">{text}</p>;

function Line({ ctx, mine = false, text, fresh, onEdit }: { ctx: Ctx; mine?: boolean; text: string; fresh: boolean; onEdit?(): void }): ReactElement | null {
  const who = mine ? ctx.me : ctx.partner;
  if (!who) return null;
  return (
    <article
      className="flex min-w-0 flex-col gap-2 rounded-card border border-line p-3.5 text-ink"
      style={{ background: `color-mix(in oklab, ${who.color} 13%, var(--oh-surface))`, borderTop: `4px solid ${who.color}` }}
    >
      <div className="flex min-h-9 items-center gap-2">
        <span className={cx(fresh && (mine ? 'dw-lean-in' : 'dw-lean-out'))}><Avatar member={who} size={34} decorative mood={fresh ? 'love' : 'happy'} /></span>
        <h4 className="min-w-0 flex-1 truncate text-sm font-bold text-ink-2">{whoName(who.id, ctx.me, ctx.partner)}</h4>
        {onEdit ? <IconButton label="Change your side" icon={Pencil} className="-my-1 -mr-2" onClick={onEdit} /> : null}
      </div>
      <SideText text={text} />
    </article>
  );
}

// ------------------------------------------------------------------------------------------------- the sheet

function SideSheet({ open, onClose, k, pair, meta, current, onWritten, onSealing }: {
  open: boolean; onClose(): void; k: Keepsake; pair: SealedPair<SideBody>; meta: KeepsakeMeta | undefined; current: string;
  onWritten(how: 'plain' | 'edit' | 'sealed'): void;
  /** true just before my line is sealed, false when that did not work */
  onSealing(going: boolean): void;
}): ReactElement {
  const { ctx } = useDriftwood();
  const partnerId = ctx.partner?.id ?? null;
  const mode = composeMode(k, pair.state, partnerId);
  const sealed = mode !== 'plain';
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);
  const nudge = useNudge(open, k, meta);

  const start = useRef('');
  start.current = pair.state.draft?.text ?? current;
  useEffect(() => {
    if (!open) return;
    setText(start.current);
    setPresenceRoute(`/f/${ID}`);
    return () => setPresenceRoute(null);
  }, [open]);

  const attempt = async (work: () => Promise<void>): Promise<void> => {
    if (busy) return;
    setBusy(true);
    try {
      await work();
    } catch (e) {
      if (!(e instanceof SealError)) report('writing a side')(e);
      toast(sealErrorMessage(e), { tone: 'warn' });
    } finally {
      setBusy(false);
    }
  };
  const save = (): Promise<void> => attempt(async () => {
    if (!text.trim()) return;
    if (mode === 'sealed') onSealing(true);
    try {
      await writeSide(ctx, k, pair, mode, text, !!current);
    } catch (e) {
      onSealing(false);
      throw e;
    }
    onWritten(mode);
  });
  const takeBack = (): Promise<void> => attempt(async () => {
    await takeSideBack(ctx, k, pair);
    pair.clearDraft();
    onClose();
    toast('Taken back');
  });
  const close = (): void => {
    // Emptied on purpose: there is no draft to come back to.
    if (!text.trim() && pair.state.draft) pair.clearDraft();
    onClose();
  };

  return (
    <Sheet
      open={open} onClose={close} title="Your side of it" initialFocus={field}
      footer={(
        <div className="flex gap-2">
          {current && !sealed ? <Button variant="ghost" disabled={busy} onClick={() => void takeBack()}>Take it back</Button> : null}
          <Button block disabled={busy || !text.trim()} onClick={() => void save()}>{sealed ? 'Tuck it in' : 'Save'}</Button>
        </div>
      )}
    >
      <p className="mb-3 min-h-14 font-display text-xl leading-snug text-balance text-ink">{nudge}</p>
      <TextArea
        ref={field} label="Your side" hideLabel value={text} maxLength={SIDE_MAX} minRows={2} maxRows={6} showCount={text.length >= 110}
        hint={sealed && ctx.partner ? COPY.sideHelp(ctx.partner.name) : undefined}
        onChange={(v) => { setText(v); if (v.trim()) pair.saveDraft({ text: v }); }}
        onSubmit={() => void save()}
      />
    </Sheet>
  );
}

/** One question above the field; the same one for both of you once somebody has opened the sheet. */
function useNudge(open: boolean, k: Keepsake, meta: KeepsakeMeta | undefined): string {
  const { ctx } = useDriftwood();
  const fallback = SIDE_NUDGES[pickIndex(k.id, SIDE_NUDGES.length)] ?? '';
  const [line, setLine] = useState<string | null>(null);
  const ask = meta?.ask;
  const { title, id: kid } = k;
  const me = ctx.me.name;
  const partner = ctx.partner?.name ?? 'your partner';
  useEffect(() => {
    if (!open) return;
    let live = true;
    const settle = (text: string): void => {
      if (live) setLine((now) => now ?? text);
    };
    const timer = setTimeout(() => settle(fallback), NUDGE_WAIT_MS);
    void nudgePrompt(kid, title, ask).then((text) => settle(text ? renderText(text, { me, partner, memory: title }) : fallback), () => settle(fallback));
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [open, kid, title, ask, me, partner, fallback]);
  return line ?? '';
}
async function nudgePrompt(kid: string, memory: string, ask: string | undefined): Promise<string | null> {
  if (ask) return (await loadPrompt(ask))?.text ?? null;
  await prepare([NUDGE_PACK]);
  const prompt = dealOne({ packs: [NUDGE_PACK], maxDepth: 2, forms: ['text'], vars: { memory }, seed: kid });
  if (!prompt) return null;
  setNudge(kid, prompt.id).catch(report('keeping the question'));
  return prompt.text;
}

