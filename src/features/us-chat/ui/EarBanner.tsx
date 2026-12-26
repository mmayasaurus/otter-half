// What one of us needs right now, pinned above the thread for two hours at most (spec 3.6, 4.11).
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactElement, ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronDown, X } from 'lucide-react';
import { haptics, useReducedMotion } from '@/core/fx';
import { dailySeed } from '@/core/gamekit';
import { usePref } from '@/core/prefs';
import type { Member } from '@/core/sdk';
import { notify } from '@/core/services';
import { Button, Chip, cx, formatClock } from '@/core/ui';
import type { EarPin } from '../model';
import { t } from '../content/copy';
import { earLabel, earMode, startersFor } from '../content/ear';
import { endEar } from '../data/ear';
import type { EarView } from '../data/ear';
import { background } from '../data/env';
import { earKey } from '../data/notify';
import { needsPrompt } from '../logic/ear';

const GLOW_MS = 6000;

function Ribbon({ children, glow }: { children: ReactNode; glow?: boolean }): ReactElement {
  const reduced = useReducedMotion();
  return (
    <motion.section
      className="overflow-hidden" initial={reduced ? { opacity: 0 } : { height: 0 }} animate={reduced ? { opacity: 1 } : { height: 'auto' }}
      exit={reduced ? { opacity: 0 } : { height: 0 }} transition={{ duration: 0.24, ease: 'easeOut' }}
    >
      <div className={cx('mx-3 mt-2 rounded-card border-2 bg-together-soft px-3.5 py-2.5 text-ink transition-shadow duration-700', glow ? 'border-together shadow-pop' : 'border-together/40')}>{children}</div>
    </motion.section>
  );
}

/** The heading of a request that can be folded to one line. It keeps its height whether the words take one line or two. */
function Fold({ folded, onToggle, children }: { folded: boolean; onToggle(): void; children: ReactNode }): ReactElement {
  return (
    <button type="button" aria-expanded={!folded} onClick={onToggle} className={cx('-mt-1.5 flex min-h-11 w-full items-center gap-2 py-1.5 text-left', folded ? '-mb-1.5' : '-mb-1')}>
      <span className="min-w-0 flex-1 font-display text-base font-semibold leading-tight [overflow-wrap:anywhere]">{children}</span>
      <ChevronDown className={cx('size-5 shrink-0 text-ink-2 transition-transform duration-200', !folded && 'rotate-180')} aria-hidden="true" />
    </button>
  );
}

/** `crowded`: they asked for an ear too. Theirs is the one to act on, so mine waits as one line and the thread keeps its room. */
function Mine({ pin, crowded, onChange }: { pin: EarPin; crowded: boolean; onChange(): void }): ReactElement {
  const [closing, setClosing] = useState(false);
  const [wide, setWide] = useState(false);
  const head = <>{earMode(pin.mode)?.emoji} {t('ear.mine', { label: earLabel(pin.mode) })}</>;
  const end = (helped: boolean): void => {
    haptics.light();
    background('closing an ear', endEar(pin, helped));
  };
  if (crowded && !wide) return <Fold folded onToggle={() => setWide(true)}>{head}</Fold>;
  return (
    <>
      {crowded ? <Fold folded={false} onToggle={() => setWide(false)}>{head}</Fold> : <p className="font-display text-base font-semibold leading-tight">{head}</p>}
      <p className="mt-0.5 text-sm text-ink-2 [overflow-wrap:anywhere]">{pin.note ? `${pin.note} · ` : ''}{t('ear.until', { time: formatClock(pin.expiresAt) })}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {closing ? (
          <>
            <Button size="sm" onClick={() => end(true)}>{t('ear.thatHelped')}</Button>
            <Button size="sm" variant="ghost" onClick={() => end(false)}>{t('ear.justClosing')}</Button>
          </>
        ) : (
          <>
            <Button size="sm" variant="secondary" onClick={onChange}>{t('ear.change')}</Button>
            <Button size="sm" onClick={() => setClosing(true)}>{t('ear.allGood')}</Button>
          </>
        )}
      </div>
    </>
  );
}

function Theirs({ pin, partner, me, onStarter, onHug }: { pin: EarPin; partner: Member; me: string; onStarter(text: string): void; onHug(): void }): ReactElement {
  const [folded, setFolded] = usePref<string>(`us-chat.earFolded.${me}`, '');
  const small = folded === pin.marker.id;
  const def = earMode(pin.mode);
  const starters = useMemo(() => startersFor(pin.mode, dailySeed('us-chat.starters')), [pin.mode]);
  const head = t('ear.theirs', { name: partner.name, label: earLabel(pin.mode) });
  return (
    <>
      <Fold folded={small} onToggle={() => setFolded(small ? '' : pin.marker.id)}>{def?.emoji} {head}</Fold>
      {small ? null : (
        <>
          {pin.note ? <p className="mb-1 text-[0.9375rem] [overflow-wrap:anywhere]">“{pin.note}”</p> : null}
          <p className="text-sm text-ink-2">{def?.job}</p>
          {pin.mode === 'hug' ? <Button size="sm" className="mt-2" icon="🫂" onClick={onHug}>{t('ear.sendHug')}</Button> : (
            <div className="us-chat-fade scrollbar-none -mx-3.5 -mb-1 mt-1 flex gap-2 overflow-x-auto px-3.5 py-1.5" role="group" aria-label="Ways to start, for the message box">
              {starters.map((s) => <Chip key={s} className="max-w-none shrink-0" onClick={() => onStarter(s)}>{s}</Chip>)}
            </div>
          )}
        </>
      )}
    </>
  );
}

export function EarBanners({ me, partner, mine, theirs, visible, onChange, onStarter, onHug }: {
  me: Member; partner: Member; mine: EarView; theirs: EarView;
  /** the thread is in front of me */
  visible: boolean;
  onChange(): void; onStarter(text: string): void; onHug(): void;
}): ReactElement {
  // "That helped" reaches the listener as six warm seconds, only if the banner was up.
  const [thanks, setThanks] = useState(false);
  const was = useRef(false);
  const helped = theirs.pin?.helped === true;
  useEffect(() => {
    const ended = was.current && !theirs.active;
    was.current = theirs.active;
    if (!ended || !helped || !visible) return;
    setThanks(true);
    haptics.success();
  }, [theirs.active, helped, visible]);
  useEffect(() => {
    if (!thanks) return;
    const timer = setTimeout(() => setThanks(false), GLOW_MS);
    return () => clearTimeout(timer);
  }, [thanks]);

  // Seen here, so the inbox item has done its job.
  const marker = theirs.active ? theirs.pin?.marker.id : undefined;
  useEffect(() => {
    if (marker && visible) background('clearing the ear notice', notify.clear(earKey(partner.id)));
  }, [marker, visible, partner.id]);

  return (
    <div className="us-chat-ears scrollbar-none relative z-10 shrink-0 overflow-y-auto" aria-live="polite">
      <AnimatePresence initial={false}>
        {theirs.active && theirs.pin ? (
          <Ribbon key="theirs"><Theirs pin={theirs.pin} partner={partner} me={me.id} onStarter={onStarter} onHug={onHug} /></Ribbon>
        ) : thanks ? <Ribbon key="thanks" glow><p className="text-center font-display text-base font-semibold">{t('ear.helped')}</p></Ribbon> : null}
        {mine.active && mine.pin ? <Ribbon key="mine"><Mine key={mine.pin.marker.id} pin={mine.pin} crowded={theirs.active} onChange={onChange} /></Ribbon> : null}
      </AnimatePresence>
    </div>
  );
}

/** Asked once, on the next visit after the two hours ran out. */
export function EarPrompt({ pin, t: at }: { pin: EarPin | undefined; t: number }): ReactElement | null {
  if (!pin || !needsPrompt(pin, at)) return null;
  return (
    <div className="mb-2 flex items-center gap-2 rounded-card bg-together-soft py-1.5 pl-3.5 pr-1 text-ink">
      <span className="flex-1 text-sm font-bold">{t('ear.prompt')}</span>
      <Button size="sm" onClick={() => background('closing an ear', endEar(pin, true))}>{t('ear.thatHelped')}</Button>
      <button type="button" aria-label="Close" className="grid size-11 place-items-center text-ink-2" onClick={() => background('closing an ear', endEar(pin, false))}><X className="size-5" aria-hidden="true" /></button>
    </div>
  );
}
