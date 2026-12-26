// Thank-yous: the tray of ones left for me, and the composer that drops mine in the jar the moment I tap.
import { useMemo, useRef, useState } from 'react';
import type { ReactElement } from 'react';
import { motion } from 'motion/react';
import { useNav } from '@/core/nav';
import { Button, TextArea } from '@/core/ui';
import { CARE_CURRENTS, CurrentChips, canHandoff, giveThanks, openThanks, useThanks } from '@/kits/us-common-kit';
import type { ThanksView } from '@/kits/us-common-kit';
import { sealErrorMessage } from '@/kits/us-seal-kit';
import { MAX } from '../logic/half';
import { report } from '../model';
import { useRaft } from '../raft';
import type { CareCurrent, HalfBody } from '../types';
import { useFeel } from './Calm';
import { warn } from './bits';

const TRAY_MAX = 6;
type Given = NonNullable<HalfBody['thanks']>;

/** Face-down pieces left for me since last time, oldest first. A turned piece stays put until I move on. */
export function ThanksTray({ title }: { title: string }): ReactElement | null {
  const nav = useNav();
  const { me } = useRaft();
  const notes = useThanks({ to: me.id, kind: 'note' });
  const [turned, setTurned] = useState<string[]>([]);
  const waiting = useMemo(() => notes.filter((n) => !n.sealed && (!n.openedAt || turned.includes(n.id))).sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1)), [notes, turned]);
  if (waiting.length === 0) return null;
  const turn = (id: string): void => {
    setTurned((t) => [...t, id]);
    openThanks(id).catch(report('opening a thank-you'));
  };
  return (
    <section>
      <h3 className="font-bold text-ink">{title}</h3>
      <ul className="mt-2 flex flex-col gap-2">
        {waiting.slice(0, TRAY_MAX).map((n, i) => <li key={n.id}><Piece note={n} index={i} up={turned.includes(n.id)} onTurn={() => turn(n.id)} /></li>)}
      </ul>
      {waiting.length > TRAY_MAX && (canHandoff('us-jar')
        ? <Button variant="ghost" size="sm" onClick={() => nav.open('us-jar', '/')}>The rest are in the jar</Button>
        : <p className="mt-2 text-sm text-ink-2">The rest are in the jar</p>)}
    </section>
  );
}

function Piece({ note, index, up, onTurn }: { note: ThanksView; index: number; up: boolean; onTurn(): void }): ReactElement {
  const feel = useFeel();
  const { partnerName } = useRaft();
  const face = 'rounded-card border-2 px-4 py-3 [backface-visibility:hidden]';
  const words = note.text ?? [note.parts?.did, note.parts?.says, note.parts?.meant].filter(Boolean).join(' ');
  return (
    <div className="rc-flip">
      <div className="rc-flip-in relative" data-up={up}>
        <div className={`${face} border-shell/50 bg-shell-soft`} aria-hidden={!up}>
          <p className="min-h-6 break-words whitespace-pre-wrap text-ink">{up ? words : '\u00a0'}</p>
          {up && note.current && CARE_CURRENTS[note.current] && <p className="mt-1 text-sm text-ink-2">{CARE_CURRENTS[note.current].emoji} {CARE_CURRENTS[note.current].label}</p>}
        </div>
        {!up && (
          <button type="button" className={`${face} absolute inset-0 flex items-center justify-center gap-2 border-cove/40 bg-cove-soft font-bold text-ink [transform:rotateY(180deg)]`}
            onClick={() => { feel.play('flip'); feel.touch('tap'); onTurn(); }}>
            <Glass hue={index} />Turn over a piece from {partnerName}
          </button>
        )}
      </div>
    </div>
  );
}

function Glass({ hue }: { hue: number }): ReactElement {
  const tones = ['var(--oh-cove)', 'var(--oh-together)', 'var(--oh-shell)', 'var(--oh-pearl)'];
  return (
    <svg viewBox="0 0 24 24" className="size-6 flex-none" aria-hidden="true">
      <path d="M5 8 L12 3 L20 7 L19 17 L10 21 L4 16 Z" fill={tones[hue % 4]} opacity="0.75" stroke={tones[hue % 4]} strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M8 9 L12 6.5 L15 8" fill="none" stroke="var(--oh-surface)" strokeWidth="1.6" strokeLinecap="round" opacity="0.8" />
    </svg>
  );
}

export interface ThanksDrop {
  drop(): void;
  busy: boolean;
}
/** Gives the note once. While it is on its way a second tap does nothing, and a refusal keeps the words. */
export function useThanksDrop(text: string, current: CareCurrent | undefined, onGiven: (given: Given) => void): ThanksDrop {
  const feel = useFeel();
  const { partner } = useRaft();
  const [busy, setBusy] = useState(false);
  const sending = useRef(false);
  const drop = (): void => {
    const words = text.trim();
    if (!words || !partner || sending.current) return;
    sending.current = true;
    setBusy(true);
    giveThanks({ to: partner.id, kind: 'note', text: words, ...(current ? { current } : {}) })
      .then((id) => {
        feel.play('place');
        feel.touch('light');
        onGiven({ id: id || 'given', text: words, ...(current ? { current } : {}) });
      })
      .catch((e: unknown) => {
        report('giving a thank-you')(e);
        warn(sealErrorMessage(e));
      })
      .finally(() => {
        sending.current = false;
        setBusy(false);
      });
  };
  return { drop, busy };
}

export function ThanksFields({ text, current, onChange, label = 'Thank you for…' }: {
  text: string; current: CareCurrent | undefined; onChange(text: string, current: CareCurrent | undefined): void; label?: string;
}): ReactElement {
  return (
    <div className="flex flex-col gap-3">
      <TextArea label={label} value={text} maxLength={MAX.thanks} minRows={3} onChange={(t) => onChange(t, current)} />
      <div>
        <p className="text-sm font-bold text-ink-2">How did it land? <span className="font-normal">Only if you like.</span></p>
        <CurrentChips value={current} onChange={(c) => onChange(text, c)} />
      </div>
    </div>
  );
}

/** It has left. The words stay on the page; the piece of glass goes up and over the top edge. */
export function GivenThanks({ thanks, fresh, note }: { thanks: Given; fresh: boolean; note?: string }): ReactElement {
  const { still } = useFeel();
  const { partnerName } = useRaft();
  return (
    <div className="relative rounded-card border-2 border-shell/50 bg-shell-soft px-4 py-4">
      <p className="break-words whitespace-pre-wrap text-ink">{thanks.text}</p>
      <p role="status" className="mt-2 text-sm font-bold text-ink-2">{note ?? `In the jar. ${partnerName} can find it now.`}</p>
      {fresh && !still && (
        <motion.span aria-hidden="true" className="pointer-events-none absolute top-2 left-1/2 z-10 -ml-5 [&>svg]:size-10"
          initial={{ opacity: 0, scale: 2.4, y: 20, rotate: 0 }}
          animate={{ opacity: [0, 1, 1, 0], scale: [2.4, 1, 0.9, 0.7], y: [20, 0, -160, -420], x: [0, 10, 60, 120], rotate: [0, 30, 140, 260] }}
          transition={{ duration: 0.5, times: [0, 0.3, 0.7, 1], ease: 'easeIn' }}><Glass hue={0} /></motion.span>
      )}
    </div>
  );
}
