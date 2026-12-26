import { useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { getFeature } from '@/core/registry';
import { ConflictError, OfflineError } from '@/core/sdk';
import { celebrate, useReducedMotion } from '@/core/fx';
import { Avatar, Button, Card, OtterAvatar, TimeAgo } from '@/core/ui';
import { LexiconError, useLexicon } from '@/kits/word-kit';
import type { LexiconEntry, Word } from '@/kits/word-kit';
import { copy } from './copy';
import { wordFx } from './fx';
import { useKitPeople } from './owner';
import type { KitPerson } from './owner';
import { toastStore } from './toast';
import { UNDO_MS } from './vouch';
import { WordRow } from './WordRow';
import './play.css';

type Verdict = 'vouched' | 'declined';

/** Verdicts wait UNDO_MS before they are saved; leaving the screen or the app saves them at once. */
function useDeferredVerdicts(decide: (word: Word, status: Verdict) => Promise<void>, onVouched: (word: Word) => void) {
  const [chosen, setChosen] = useState<Readonly<Record<Word, Verdict>>>({});
  const [problem, setProblem] = useState<Readonly<Record<Word, string>>>({});
  const waiting = useRef(new Map<Word, { status: Verdict; timer: ReturnType<typeof setTimeout> }>());
  const latest = useRef({ decide, onVouched });
  useEffect(() => {
    latest.current = { decide, onVouched };
  });

  const forget = (word: Word) =>
    setChosen((all) => {
      const { [word]: _gone, ...rest } = all;
      return rest;
    });

  const save = useRef(async (word: Word): Promise<void> => {
    const item = waiting.current.get(word);
    if (!item) return;
    clearTimeout(item.timer);
    waiting.current.delete(word);
    try {
      await latest.current.decide(word, item.status);
      if (item.status === 'vouched') latest.current.onVouched(word);
    } catch (error) {
      // Decided or withdrawn elsewhere: the live list already shows the truth.
      const gone = error instanceof ConflictError || (error instanceof LexiconError && error.code === 'not-found');
      if (!gone) setProblem((all) => ({ ...all, [word]: error instanceof OfflineError ? copy.inbox.offline : copy.inbox.failed }));
    }
    forget(word);
  });

  useEffect(() => {
    const pending = waiting.current;
    const saveAll = () => {
      for (const word of [...pending.keys()]) void save.current(word);
    };
    const onHide = () => {
      if (document.visibilityState === 'hidden') saveAll();
    };
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', saveAll);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', saveAll);
      saveAll();
    };
  }, []);

  return {
    chosen,
    problem,
    choose(word: Word, status: Verdict) {
      if (waiting.current.has(word)) return;
      setProblem(({ [word]: _old, ...rest }) => rest);
      setChosen((all) => ({ ...all, [word]: status }));
      waiting.current.set(word, { status, timer: setTimeout(() => void save.current(word), UNDO_MS) });
    },
    undo(word: Word) {
      const item = waiting.current.get(word);
      if (!item) return;
      clearTimeout(item.timer);
      waiting.current.delete(word);
      forget(word);
    },
  };
}

function InboxRow({ entry, verdict, problem, people, onChoose, onUndo }: {
  entry: LexiconEntry;
  verdict: Verdict | undefined;
  problem: string | undefined;
  people: { me: KitPerson | null; partner: KitPerson | null };
  onChoose: (status: Verdict) => void;
  onUndo: () => void;
}) {
  const still = useReducedMotion();
  const title = getFeature(entry.askedIn)?.title ?? null;
  return (
    <li className="flex flex-col gap-3 border-t border-line py-3.5 first:border-t-0" data-word={entry.word}>
      <div>
        <div className="flex"><div style={{ width: `min(100%, ${entry.word.length * 36}px)` }}><WordRow length={Math.min(15, Math.max(2, entry.word.length))} letters={[...entry.word]} size="sm" /></div></div>
        <p className="mt-1.5 text-sm text-ink-2">
          {title && `${copy.inbox.askedIn(title)} · `}
          <TimeAgo ts={entry.askedAt} />
        </p>
      </div>
      {verdict ? (
        <div className="flex min-h-12 items-center gap-3" role="status">
          {verdict === 'vouched' && people.me && people.partner && (
            <span className="wpk-bump inline-flex" data-still={still ? 'true' : undefined} aria-hidden="true">
              <Avatar member={people.me} size={34} mood="happy" decorative />
              <Avatar member={people.partner} size={34} mood="excited" decorative />
            </span>
          )}
          <span className="flex-1 font-bold text-ink">{copy.inbox.decided[verdict]}</span>
          <Button variant="ghost" onClick={onUndo}>{copy.inbox.undo}</Button>
        </div>
      ) : (
        <div className="flex gap-2">
          <Button className="flex-1" onClick={() => onChoose('vouched')} aria-label={`${copy.inbox.vouch} for ${entry.word}`}>{copy.inbox.vouch}</Button>
          <Button className="flex-1" variant="ghost" onClick={() => onChoose('declined')} aria-label={`${copy.inbox.decline}, ${entry.word}`}>{copy.inbox.decline}</Button>
        </div>
      )}
      {problem && !verdict && <p className="text-sm font-bold text-warn" role="alert">{problem}</p>}
    </li>
  );
}

export interface VouchInboxProps {
  /** 'banner' (default): one line until tapped; 'list': always open */
  variant?: 'banner' | 'list';
  /** default false: renders nothing when empty */
  showEmpty?: boolean;
}

/** Words your partner asked about, waiting for your verdict. */
export function VouchInbox(props: VouchInboxProps) {
  const { pendingForMe, decide } = useLexicon();
  return <VouchInboxView {...props} pendingForMe={pendingForMe} decide={decide} />;
}

/** The inbox without its data source (internal; the demo page feeds it samples while signed out). */
export function VouchInboxView({ variant = 'banner', showEmpty = false, pendingForMe, decide }: VouchInboxProps & {
  pendingForMe: readonly LexiconEntry[];
  decide: (word: Word, status: Verdict) => Promise<void>;
}) {
  const people = useKitPeople();
  const [open, setOpen] = useState(false);
  const card = useRef<HTMLDivElement>(null);
  /** Where the last verdict was tapped: by the time it is saved the card may have left with its last word. */
  const spot = useRef<{ x: number; y: number } | null>(null);
  const choose = (word: Word, status: Verdict) => {
    const row = card.current?.querySelector(`[data-word="${word}"]`)?.getBoundingClientRect();
    if (row) spot.current = { x: row.left + row.width / 2, y: row.top + row.height / 2 };
    verdicts.choose(word, status);
  };
  const verdicts = useDeferredVerdicts(decide, (word) => {
    wordFx.vouched();
    celebrate('stars', { origin: spot.current, count: 18, power: 0.7 });
    toastStore.showNext({ kind: 'vouch', text: copy.inbox.nowAWord(word) });
  });
  const asker = people.partner;
  const n = asker ? pendingForMe.length : 0;

  if (n === 0 || !asker) return showEmpty ? <p className="py-2 text-center text-ink-3">{copy.inbox.empty}</p> : null;

  const list = (
    <ul>
      {pendingForMe.map((entry) => (
        <InboxRow
          key={entry.word}
          entry={entry}
          verdict={verdicts.chosen[entry.word]}
          problem={verdicts.problem[entry.word]}
          people={people}
          onChoose={(status) => choose(entry.word, status)}
          onUndo={() => verdicts.undo(entry.word)}
        />
      ))}
    </ul>
  );
  if (variant === 'list') {
    return (
      <div ref={card}>
        <Card>
          <p className="mb-1 font-bold text-ink">{copy.inbox.heading(asker.name, pendingForMe[0].word)}</p>
          {list}
        </Card>
      </div>
    );
  }
  return (
    <div ref={card}>
      <Card padded={false}>
        <button type="button" className="wpk-banner" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
          <span className="relative inline-flex flex-none" aria-hidden="true">
            <OtterAvatar look={asker.otter} size={44} mood="happy" />
            <HeldPebble letter={pendingForMe[0].word[0]} />
          </span>
          <span className="flex-1 font-bold text-ink">{copy.inbox.banner(asker.name, n)}</span>
          <ChevronDown size={20} className="flex-none text-ink-2" style={{ transform: open ? 'rotate(180deg)' : undefined }} aria-hidden="true" />
        </button>
        {open && <div className="px-4">{list}</div>}
      </Card>
    </div>
  );
}

function HeldPebble({ letter }: { letter: string }) {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" className="absolute -right-1.5 -bottom-0.5">
      <path d="M12.6 1.8C18.7 1.5 22.3 5.3 22.2 11.6 22.1 18.3 18.5 22.2 12.2 22.2 5.7 22.2 1.8 18.5 1.8 12.2 1.8 5.9 5.9 2.1 12.6 1.8Z" fill="var(--oh-surface)" stroke="var(--oh-line-strong)" strokeWidth="2" />
      <text x="12" y="16.5" textAnchor="middle" fontSize="13" fontWeight="600" fill="var(--oh-ink)" style={{ fontFamily: 'var(--font-display)' }}>{letter.toUpperCase()}</text>
    </svg>
  );
}

/** Pending asks for me, for lobby badges. */
export function useVouchCount(): number {
  const { partner } = useKitPeople();
  const { pendingForMe } = useLexicon();
  return partner ? pendingForMe.length : 0;
}
