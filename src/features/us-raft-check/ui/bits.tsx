// Small pieces more than one screen needs.
import { useEffect, useRef, useState } from 'react';
import type { ReactElement, ReactNode, RefObject } from 'react';
import { CalendarPlus, ListPlus } from 'lucide-react';
import { useConnection } from '@/core/sdk';
import type { Member } from '@/core/sdk';
import { useNav } from '@/core/nav';
import { Avatar, Button, EmptyState, Screen, Sheet, Skeleton, cx, toast } from '@/core/ui';
import { canHandoff, handoff } from '@/kits/us-common-kit';
import { BIGGER_THAN_AN_APP, HINTS, RANGE_LINE, SECTION_TITLES } from '../content';
import type { PageSection, Voice } from '../logic/state';
import { cut, softCheck, splitItems } from '../logic/text';
import { checkRef } from '../model';
import { useRaft } from '../raft';
import type { Draft } from '../types';
import { AskView } from './CurrentPicker';

/** "Bigger than an app", always as plain text, always leading somewhere. */
export function BiggerThanAnApp({ className }: { className?: string }): ReactElement {
  const nav = useNav();
  const [open, setOpen] = useState(false);
  return (
    <div className={cx('text-center', className)}>
      <button type="button" className="min-h-11 px-3 text-sm text-ink-2 underline underline-offset-4"
        onClick={() => (canHandoff('us-almanac') ? nav.open('us-almanac', '/bigger-than-an-app') : setOpen(true))}>
        Bigger than an app
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Bigger than an app"><p className="pb-4 text-left text-ink">{BIGGER_THAN_AN_APP}</p></Sheet>
    </div>
  );
}

/** One quiet line per screen while there is no connection. Nothing is disabled by it. */
export function RangeLine(): ReactElement | null {
  const { online } = useConnection();
  return online ? null : <p role="status" className="rounded-control bg-surface-2 px-4 py-2 text-center text-sm text-ink-2">{RANGE_LINE}</p>;
}

export function Drifted(): ReactElement {
  const nav = useNav();
  return (
    <Screen title="Raft Check">
      <EmptyState icon="🛶" title="That one has drifted off" action={<Button onClick={() => nav.go('/', { replace: true })}>Back to the raft</Button>} />
    </Screen>
  );
}
export function Loading({ title = 'Raft Check' }: { title?: string }): ReactElement {
  return <Screen title={title}><div className="flex flex-col gap-4" aria-busy="true"><Skeleton className="h-36 w-full" /><Skeleton className="h-24 w-full" /></div></Screen>;
}

/** Where you are, as dots, with the words for whoever cannot see them. */
export function StepDots({ count, at, label }: { count: number; at: number; label: string }): ReactElement {
  return (
    <div role="img" aria-label={`Step ${at + 1} of ${count}, ${label}`} className="flex items-center justify-center gap-2 py-1">
      {Array.from({ length: count }, (_, i) => (
        <span key={i} className={cx('h-2 rounded-pill transition-[width] duration-200 motion-reduce:transition-none', i === at ? 'w-7 bg-tone' : i < at ? 'w-2 bg-tone' : 'w-2 bg-line-strong/50')} />
      ))}
    </div>
  );
}

/** The step's title takes the focus on every step, so a screen reader starts there and the keyboard is not lost. */
export function StepTitle({ children, id, big = false, className }: { children: ReactNode; id: string; big?: boolean; className?: string }): ReactElement {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    ref.current?.focus({ preventScroll: true });
  }, [id]);
  return <h2 ref={ref} tabIndex={-1} className={cx('font-display leading-tight text-balance text-ink outline-none', big ? 'text-3xl' : 'text-2xl', className)}>{children}</h2>;
}

/** A gentle second look at a sentence. It never blocks, and once waved away it stays away for this draft. */
export function SoftHint({ text, field, draft, onDismiss }: { text: string | undefined; field: string; draft: Draft; onDismiss(key: string): void }): ReactElement | null {
  const hint = softCheck(text ?? '');
  const key = `${field}:${hint}`;
  if (!hint || draft.hintsDismissed.includes(key)) return null;
  return (
    <div role="status" className="rc-fade flex items-start gap-2 rounded-control bg-surface-2 py-1 pr-1 pl-4 text-sm text-ink-2">
      <p className="flex-1 py-2">{HINTS[hint]}</p>
      <Button size="sm" variant="ghost" onClick={() => onDismiss(key)}>Fine as it is</Button>
    </div>
  );
}

/** Calendar and list buttons for a line you wrote. Each hides itself when there is nowhere to send it. */
export function HandoffButtons({ text, checkId, list = false, compact = false }: { text: string; checkId: string; list?: boolean; compact?: boolean }): ReactElement | null {
  const calendar = canHandoff('us-calendar', 'new-event');
  const lists = list && canHandoff('us-lists', 'add-items');
  if (!calendar && !lists) return null;
  const from = checkRef(checkId);
  const empty = !text.trim();
  return (
    <div className="flex flex-wrap gap-2">
      {calendar && (
        <Button size="sm" variant={compact ? 'ghost' : 'secondary'} icon={CalendarPlus} disabled={empty} aria-label="Put it in the Calendar"
          onClick={() => handoff({ to: 'us-calendar', action: 'new-event', draft: { title: cut(text, 120), from } })}>{compact ? 'Calendar' : 'Put it in the Calendar'}</Button>
      )}
      {lists && (
        <Button size="sm" variant={compact ? 'ghost' : 'secondary'} icon={ListPlus} disabled={empty} aria-label="Add to a list"
          onClick={() => handoff({ to: 'us-lists', action: 'add-items', draft: { listKind: 'todo', items: splitItems(text), from } })}>{compact ? 'List' : 'Add to a list'}</Button>
      )}
    </div>
  );
}

export function usePerson(): (id: string | undefined) => Member | null {
  const { me, partner } = useRaft();
  return (id) => (id === me.id ? me : id === partner?.id ? partner : null);
}

/** One section of a check: its title, the nudge once if you both had the same one, and each voice beside its owner. */
export function SectionView({ section, checkId, handoffs = false, children }: { section: PageSection; checkId: string; handoffs?: boolean; children?: ReactNode }): ReactElement {
  return (
    <section>
      <h2 className="font-display text-xl text-ink">{SECTION_TITLES[section.kind]}</h2>
      {section.nudge && <p className="text-sm text-ink-2">{section.nudge}</p>}
      <div className="mt-2 flex flex-col gap-3">
        {children ?? section.voices.map((v, i) => (
          <VoiceView key={v.by ?? `us${i}`} voice={v}>
            {handoffs && v.text && (section.kind === 'week' || section.kind === 'plan') && <HandoffButtons compact text={v.text} checkId={checkId} list={section.kind === 'week'} />}
          </VoiceView>
        ))}
      </div>
    </section>
  );
}
function VoiceView({ voice, children }: { voice: Voice; children?: ReactNode }): ReactElement {
  const person = usePerson()(voice.by);
  const { me, partner } = useRaft();
  return (
    <div className="flex items-start gap-3">
      <span className="flex flex-none -space-x-3 pt-0.5">
        {person ? <Avatar member={person} size={36} /> : [partner, me].map((m) => m && <Avatar key={m.id} member={m} size={30} />)}
      </span>
      <div className="min-w-0 flex-1">
        <span className="sr-only">{person ? (person.id === me.id ? 'You: ' : `${person.name}: `) : 'Both of you: '}</span>
        {voice.q && <p className="text-sm text-ink-2">{voice.q}</p>}
        {voice.text && <p className="break-words whitespace-pre-wrap text-ink">{voice.text}</p>}
        {voice.ask && <AskView ask={voice.ask} />}
        {children && <div className="-ml-3">{children}</div>}
      </div>
    </div>
  );
}

/** A text that is saved a moment after you stop typing, and when you leave. */
export function useNote(value: string, save: (text: string) => void): [string, (text: string) => void] {
  const [local, setLocal] = useState<string | null>(null);
  const pending = useRef<{ timer: number; text: string } | null>(null);
  const latest = useRef(save);
  useEffect(() => {
    latest.current = save;
  });
  const flush = useRef(() => {
    if (!pending.current) return;
    clearTimeout(pending.current.timer);
    const { text } = pending.current;
    pending.current = null;
    latest.current(text);
  });
  useEffect(() => flush.current, []);
  const change = (text: string): void => {
    if (pending.current) clearTimeout(pending.current.timer);
    setLocal(text);
    pending.current = { text, timer: window.setTimeout(() => flush.current(), 600) };
  };
  return [local ?? value, change];
}

/** Reads the caret of the field inside `box`, so a note lands where you were typing. */
export function caretIn(box: RefObject<HTMLElement | null>): number | null {
  const el = box.current?.querySelector<HTMLTextAreaElement | HTMLInputElement>('textarea, input');
  return el ? el.selectionStart : null;
}
export const warn = (message: string): void => void toast(message, { tone: 'warn' });
