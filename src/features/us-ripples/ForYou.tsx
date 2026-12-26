// "For you": what has landed on my side of the water. No heading count, no numbers (spec 3.1 item 4).
import { useState, type ReactElement, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronRight, X } from 'lucide-react';
import { useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import type { Member } from '@/core/sdk';
import { Button, Card, IconButton, OtterAvatar } from '@/core/ui';
import type { Scene } from './anims';
import { COPY, fill } from './catalog';
import { FOR_YOU_ROWS } from './constants';
import type { ForYouRow } from './ripples';
import { Paw } from './Paw';
import { Photo, RippleCard } from './RippleCard';
import type { Ripple, Row, Win } from './types';
import { firstLine } from './wins';

/** One-time cards that live only while the Pond is open. */
export interface Note {
  id: string;
  text: string;
  link?: string;
}

const Entry = ({ children }: { children: ReactNode }): ReactElement => {
  const reduced = useReducedMotion();
  return (
    <motion.li
      layout={reduced ? false : 'position'}
      initial={reduced ? { opacity: 0 } : { opacity: 0, y: 18, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: reduced ? 0.2 : 0.32, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.li>
  );
};

export function ForYou({ partner, rows, ripples, wins, notes, bundle, landed, onScene, onDropNote, onWaveBundle }: {
  partner: Member;
  rows: ForYouRow[];
  ripples: Map<string, Row<Ripple>>;
  wins: Map<string, Row<Win>>;
  notes: Note[];
  bundle: { rows: Row<Ripple>[]; waved: boolean } | null;
  landed: ReadonlySet<string>;
  onScene: (scene: Scene) => void;
  onDropNote: (id: string) => void;
  onWaveBundle: () => void;
}): ReactElement | null {
  const nav = useNav();
  const [all, setAll] = useState(false);
  if (rows.length === 0 && notes.length === 0 && !bundle) return null;
  const shown = all ? rows : rows.slice(0, FOR_YOU_ROWS);
  return (
    <section aria-label={COPY.forYou} className="flex flex-col gap-2">
      <h2 className="font-display text-xl font-semibold text-ink">{COPY.forYou}</h2>
      <ul className="flex flex-col gap-2">
        <AnimatePresence initial={false} mode="popLayout">
          {notes.map((n) => (
            <Entry key={n.id}>
              <Card padded="sm" tone="together" className="flex items-center gap-3">
                <OtterAvatar look={partner.otter} size={36} mood="happy" animated={false} />
                <p className="min-w-0 flex-1 font-bold text-ink">{n.text}</p>
                {n.link ? <IconButton label="Open" icon={ChevronRight} onClick={() => nav.go(n.link ?? '/')} /> : null}
                <IconButton label="Tidy away" icon={X} onClick={() => onDropNote(n.id)} />
              </Card>
            </Entry>
          ))}
          {shown.map((row) => {
            const key = `${row.type}:${row.id}`;
            if (row.type === 'print') {
              return (
                <Entry key={key}>
                  <Card padded="sm" onClick={() => nav.go(`/print/${encodeURIComponent(row.id)}`)} className="flex w-full items-center gap-3 text-left">
                    <Paw color={partner.color} size={44} warm />
                    <span className="min-w-0 flex-1">
                      <span className="block font-display text-lg font-semibold leading-snug text-ink">{fill(COPY.printFromPartner, { name: partner.name })}</span>
                      <span className="text-sm font-bold text-ink-2">Press your paw to it</span>
                    </span>
                    <ChevronRight className="size-5 text-ink-2" aria-hidden="true" />
                  </Card>
                </Entry>
              );
            }
            if (row.type === 'ripple') {
              const ripple = ripples.get(row.id);
              return ripple ? <Entry key={key}><RippleCard row={ripple} autoplay={landed.has(row.key)} onAnswer={onScene} /></Entry> : null;
            }
            const win = wins.get(row.id);
            const title = row.what === 'reply' ? COPY.winReplyForYou : row.what === 'more' ? COPY.winMoreForYou : COPY.winForYou;
            return win ? (
              <Entry key={`${key}:${row.what}`}>
                <Card padded="sm" onClick={() => nav.go(`/win/${encodeURIComponent(row.id)}`)} className="flex w-full items-center gap-3 text-left">
                  <span aria-hidden="true" className="grid size-11 place-items-center rounded-pill bg-shell-soft text-2xl">🏆</span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-display text-lg font-semibold leading-snug text-ink">{fill(title, { name: partner.name })}</span>
                    <span className="block truncate text-sm text-ink-2">{firstLine(win.data.text, 60)}</span>
                  </span>
                  <ChevronRight className="size-5 text-ink-2" aria-hidden="true" />
                </Card>
              </Entry>
            ) : null;
          })}
          {bundle ? (
            <Entry key="bundle">
              <Card padded="sm" className="flex flex-col gap-3">
                <p className="font-display text-lg font-semibold leading-snug text-ink">{fill(COPY.bundleTitle, { name: partner.name })}</p>
                <ul className="flex flex-wrap gap-2">
                  {bundle.rows.map((r) => (
                    <li key={r.id} className="max-w-full rounded-card bg-surface-2 px-3 py-1.5 text-sm font-bold text-ink [overflow-wrap:anywhere]"><span aria-hidden="true">{r.data.emoji} </span>{r.data.label}</li>
                  ))}
                </ul>
                {bundle.rows.filter((r) => r.data.photo).map((r) => <Photo key={r.id} r={r.data} name={partner.name} />)}
                {bundle.waved ? <p className="text-sm font-bold text-ink-2">{COPY.bundleDone}</p> : <div><Button size="sm" variant="secondary" icon="👋" onClick={onWaveBundle}>Wave back</Button></div>}
              </Card>
            </Entry>
          ) : null}
        </AnimatePresence>
      </ul>
      {rows.length > shown.length ? <Button variant="ghost" size="sm" onClick={() => setAll(true)}>{COPY.showEarlier}</Button> : null}
    </section>
  );
}
