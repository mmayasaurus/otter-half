// Opening an envelope: the ceremony plus the "let them know" choice (spec 3.3, 6.3, section 8).
import { useEffect, useRef, useState, type JSX, type ReactNode } from 'react';
import type { Json } from '@/core/sdk';
import { useToday } from '@/core/services';
import { useReducedMotion } from '@/core/fx';
import { Button, OtterAvatar, Sheet, Switch, confirmDialog, toast } from '@/core/ui';
import { ENVELOPE_COPY, fill } from './copy';
import { localDayOf } from './envelope-logic';
import { daysUntil, envelopeWords } from './envelope-view-logic';
import { sealErrorMessage } from './errors';
import { juice } from './fx';
import { LookArt, type LookStage } from './looks';
import { gateNow } from './platform';
import { usePeople, type Person } from './people';
import type { Envelope, EnvelopeLook, MemberId } from './types';
import { markDone, openEnvelope, tellSenderNow, useEnvelope } from './use-envelopes';
import { useTimeline, type Step } from './use-timeline';

export interface OpenEnvelopeSheetProps<T> {
  collection: string;
  envelope: Envelope<T> | undefined;
  look: EnvelopeLook;
  open: boolean;
  onClose(): void;
  renderBody(body: T, from: MemberId): ReactNode;
  /** fired once, the first time this reader opens it */
  onOpened?(r: { told: boolean }): void;
}

/** Remembers which envelope the sheet was opened with: an inbox list drops it the moment it is opened. */
export function OpenEnvelopeSheet<T>(p: OpenEnvelopeSheetProps<T>): JSX.Element {
  const { collection, envelope, open } = p;
  const [heldId, setHeldId] = useState<string>();
  const [last, setLast] = useState<Envelope<T>>();
  if (envelope && envelope.id !== heldId) setHeldId(envelope.id);
  const live = useEnvelope<Json>(collection, open ? (envelope?.id ?? heldId) : undefined) as Envelope<T> | undefined;
  const shown = live ?? (open ? undefined : last);
  if (open && live && live !== last) setLast(live);
  return (
    <EnvelopeSheetView envelope={shown} look={p.look} open={open} onClose={p.onClose} renderBody={p.renderBody} onOpened={p.onOpened}
      actions={{
        open: (id, tellSender) => openEnvelope(collection, id, { tellSender }),
        tellNow: (id) => tellSenderNow(collection, id),
        done: (e) => (e.rule.type === 'after' ? markDone(e.rule.ref) : Promise.resolve()),
      }} />
  );
}

export interface EnvelopeSheetActions<T> {
  open(id: string, tellSender: boolean): Promise<{ told: boolean }>;
  tellNow(id: string): Promise<void>;
  done(e: Envelope<T>): Promise<void>;
}
export type EnvelopeSheetViewProps<T> = Omit<OpenEnvelopeSheetProps<T>, 'collection'> & { actions: EnvelopeSheetActions<T> };

/** The sheet without any data access, for the demo page and tests. */
export function EnvelopeSheetView<T>({ envelope, look, open, onClose, renderBody, onOpened, actions }: EnvelopeSheetViewProps<T>): JSX.Element {
  return (
    <Sheet open={open} onClose={onClose} title={envelope?.label ?? ENVELOPE_COPY.closedTitle}>
      {envelope
        ? <Contents key={envelope.id} envelope={envelope} look={look} renderBody={renderBody} onOpened={onOpened} actions={actions} />
        : <p className="py-6 text-center text-ink-2">{ENVELOPE_COPY.gone}</p>}
    </Sheet>
  );
}

const CEREMONY_MS: Record<EnvelopeLook, number> = { bottle: 640, letter: 480, capsule: 760 };

function Contents<T>({ envelope: e, look, renderBody, onOpened, actions }: Pick<EnvelopeSheetViewProps<T>, 'look' | 'renderBody' | 'onOpened' | 'actions'> & { envelope: Envelope<T> }): JSX.Element {
  const { me, partner } = usePeople();
  useToday(); // a new day changes the wording
  const at = gateNow();
  const today = localDayOf(at);
  const still = useReducedMotion();
  const play = useTimeline();
  const [tell, setTell] = useState(e.tellSender);
  const [opening, setOpening] = useState(false);
  const [fresh, setFresh] = useState(false);
  const [busy, setBusy] = useState(false);
  const opened = useRef(onOpened);
  useEffect(() => {
    opened.current = onOpened;
  });

  const sender = e.mine ? me : partner;
  const readable = e.state === 'opened' || e.mine;
  const showBody = readable && !opening && e.body !== undefined;
  const stage: LookStage = opening ? 'opening' : e.state === 'opened' ? 'open' : 'closed';
  const words = envelopeWords(e, look, { me: me.name, partner: partner.name, now: at, today });

  const attempt = async (work: () => Promise<void>): Promise<void> => {
    if (busy) return;
    setBusy(true);
    try {
      await work();
    } catch (err) {
      setOpening(false);
      toast(sealErrorMessage(err), { tone: 'warn' });
    } finally {
      setBusy(false);
    }
  };
  const openIt = (): Promise<void> => attempt(async () => {
    setOpening(true);
    const { told } = await actions.open(e.id, tell);
    const fx = juice(false);
    fx.touch(look === 'letter' ? 'light' : 'medium');
    const wait = still ? 0 : CEREMONY_MS[look];
    const sounds: Step[] = look === 'bottle'
      ? [{ at: still ? 0 : 180, run: () => fx.sound('pop') }, { at: still ? 120 : 460, run: () => fx.sound('splash', { volume: 0.4 }) }]
      : look === 'letter' ? [{ at: 0, run: () => fx.sound('flip') }]
      : [{ at: 0, run: () => fx.sound('slide') }, { at: still ? 120 : 520, run: () => fx.sound('success') }];
    play([
      ...sounds,
      { at: wait, always: true, run: () => { setOpening(false); setFresh(true); opened.current?.({ told }); } },
    ]);
  });
  const itHappened = (): Promise<void> => attempt(async () => {
    if (e.rule.type !== 'after') return;
    const sure = await confirmDialog({
      title: ENVELOPE_COPY.didItHappen, body: fill(ENVELOPE_COPY.markDoneBody, { title: e.rule.ref.title }),
      confirmLabel: ENVELOPE_COPY.markDoneConfirm, cancelLabel: ENVELOPE_COPY.notYet,
    });
    if (sure) await actions.done(e);
  });
  const tellNow = (): Promise<void> => attempt(async () => {
    await actions.tellNow(e.id);
    toast(ENVELOPE_COPY.toldToast);
  });

  return (
    <div className="flex flex-col items-center gap-4 pt-5 pb-2" data-still={still ? '' : undefined} data-envelope-sheet={opening ? 'opening' : e.state}>
      <LookArt look={look} size={showBody ? 116 : 184} stage={stage} ready={e.state === 'openable' && !e.mine && !opening} days={daysUntil(e.rule, today)} color={sender.color} />
      <p className="sr-only" role="status" aria-live="polite">{opening ? '' : words.spoken}</p>
      {!showBody && !opening && <p aria-hidden="true" className="text-center font-display text-lg text-balance">{e.mine ? ENVELOPE_COPY.yourOwn : words.rule}</p>}

      {showBody && (
        <article className={`w-full rounded-card border border-line bg-bg px-4 pt-3 pb-4 ${fresh ? 'sk-unroll' : ''}`}>
          <header className="mb-2 flex items-end justify-between gap-3">
            <span className="text-sm font-bold text-ink-2">{e.mine ? words.who : words.who.replace(/^f/, 'F')}</span>
            <WavingOtter person={sender} />
          </header>
          <div className="min-w-0 break-words">{renderBody(e.body as T, e.from)}</div>
        </article>
      )}
      {showBody && words.rule && <p className="text-center text-sm text-ink-2">{words.rule}</p>}

      {e.state === 'openable' && !e.mine && !opening && (
        <div className="flex w-full flex-col gap-3">
          <Switch label={fill(ENVELOPE_COPY.tellSwitch, { name: partner.name })} value={tell} onChange={setTell}
            description={tell ? ENVELOPE_COPY.tellHelpOn : ENVELOPE_COPY.tellHelpOff} />
          <Button block size="lg" variant="accent" loading={busy} onClick={() => void openIt()}>{ENVELOPE_COPY.openButton[look]}</Button>
        </div>
      )}
      {e.state === 'sealed' && !e.mine && e.rule.type === 'after' && (
        <Button block variant="secondary" disabled={busy} onClick={() => void itHappened()}>{ENVELOPE_COPY.didItHappen}</Button>
      )}
      {e.state === 'opened' && !e.mine && !e.tellSender && !opening && (
        <Button variant="ghost" size="sm" disabled={busy} onClick={() => void tellNow()}>{ENVELOPE_COPY.tellNow}</Button>
      )}
    </div>
  );
}

/** The sender's otter in the corner of the letter, paw up. */
function WavingOtter({ person }: { person: Person }): JSX.Element {
  return (
    <span aria-hidden="true" className="relative -mb-1 inline-block">
      <OtterAvatar look={person.otter} size={48} mood="happy" />
      <svg className="sk-hand absolute -right-1 -bottom-0.5" width="15" height="22" viewBox="0 0 18 26">
        <path d="M9 25 C4 25 3 20 4 14 C5 7 6 2 10 2 C15 2 16 7 15 13 C14.500 19 13 25 9 25 Z" fill={person.otter.fur} stroke="#3a2418" strokeOpacity="0.35" strokeWidth="1.4" />
        <ellipse cx="10.300" cy="7.500" rx="3" ry="3.400" fill={person.otter.belly} />
      </svg>
    </span>
  );
}
