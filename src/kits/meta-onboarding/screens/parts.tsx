// Pieces shared by the screens of this kit.
import { useEffect, useRef, type ReactElement, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check } from 'lucide-react';
import qrcode from 'qrcode-generator';
import { sfx, useReducedMotion } from '@/core/fx';
import { Button, Screen } from '@/core/ui';
import { groupCode, spellCode } from '../codes';
import { PALETTE, sameColor } from '../content/colors';
import { useEnv } from '../ports';
import { t } from '../strings';
import type { RaftPeek } from '../types';
import { Figure } from '../art/scene';

/** Moves the focus to the heading of a new step, so a screen reader starts at the top. */
export function useFocusHeading(key: unknown): React.RefObject<HTMLDivElement | null> {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const heading = ref.current?.querySelector<HTMLElement>('h1, h2');
    if (!heading || ref.current?.contains(document.activeElement)) return;
    heading.tabIndex = -1;
    heading.style.outline = 'none';
    heading.focus({ preventScroll: true });
  }, [key]);
  return ref;
}

export function Frame({ title, back = true, footer, children, padded, actions, tone = 'primary' }: {
  title?: string; back?: boolean | (() => void); footer?: ReactNode; children: ReactNode; padded?: boolean; actions?: ReactNode; tone?: 'primary' | 'neutral';
}): ReactElement {
  const { nav } = useEnv();
  const ref = useFocusHeading(title);
  return (
    <div ref={ref} className="h-full">
      <Screen title={title} back={back === true ? nav.back : back} footer={footer} padded={padded} actions={actions} tone={tone} hideHeader={!title}>
        {children}
      </Screen>
    </div>
  );
}

/** A quiet in-text action. */
export function TextButton({ children, onClick, small }: { children: ReactNode; onClick(): void; small?: boolean }): ReactElement {
  return <Button variant="ghost" size={small ? 'sm' : 'md'} block onClick={onClick}>{children}</Button>;
}

/** Something went wrong, said calmly, next to a way on. */
export function Trouble({ text, onRetry }: { text: string; onRetry?(): void }): ReactElement {
  return (
    <div role="status" className="rounded-card bg-warn-soft p-4 text-ink">
      <p>{text}</p>
      {onRetry && <Button className="mt-3" size="sm" variant="secondary" onClick={onRetry}>Try again</Button>}
    </div>
  );
}

/** The code on a split-flap board: symbols flip in one after another; digits settle in the accent colour. */
export function CodeBoard({ code, dim }: { code: string; dim?: boolean }): ReactElement {
  const reduced = useReducedMotion();
  useEffect(() => {
    if (reduced) return;
    [...code].forEach((_, i) => sfx.play('tick', { delay: i * 0.06, volume: 0.35, pitch: 1 + i * 0.03 }));
  }, [code, reduced]);
  const half = Math.ceil(code.length / 2);
  const small = code.length > 6;
  return (
    <div role="img" aria-label={spellCode(code)} className={`flex flex-wrap justify-center gap-x-4 gap-y-2 ${dim ? 'opacity-50' : ''}`} data-code={code}>
      {[code.slice(0, half), code.slice(half)].map((group, g) => (
        <span key={g} className="flex gap-1.5" aria-hidden="true">
          {[...group].map((symbol, i) => (
            <span key={`${i}-${symbol}`} className={`relative grid place-items-center overflow-hidden rounded-[10px] font-extrabold tabular-nums shadow-card ${small ? 'h-[3.1rem] w-[2.1rem] text-[1.75rem]' : 'h-[3.7rem] w-[2.7rem] text-[2.3rem]'}`} style={{ background: '#1d3f40' }}>
              <motion.span
                style={{ color: /\d/.test(symbol) ? '#ffd36b' : '#fff6e4' }}
                initial={reduced ? { opacity: 0 } : { rotateX: -90, opacity: 0 }}
                animate={reduced ? { opacity: 1 } : { rotateX: 0, opacity: 1 }}
                transition={{ delay: reduced ? 0 : (g * half + i) * 0.06, duration: reduced ? 0.15 : 0.22 }}
              >
                {symbol}
              </motion.span>
              <span className="absolute inset-x-0 top-1/2 h-px" style={{ background: '#0b2324' }} />
            </span>
          ))}
        </span>
      ))}
    </div>
  );
}
/** The code as plain inline text. */
export const codeText = (code: string): string => groupCode(code, '-');

const QUIET = 4;
/** Always dark on white, 240 px, four modules of quiet zone; the link is written underneath. */
export function QrCard({ url }: { url: string }): ReactElement {
  const qr = qrcode(0, 'M');
  qr.addData(url);
  qr.make();
  const n = qr.getModuleCount();
  let d = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.isDark(y, x)) d += `M${x + QUIET} ${y + QUIET}h1v1h-1z`;
  return (
    <figure className="mx-auto w-[240px] overflow-hidden rounded-card shadow-card" style={{ background: '#ffffff', color: '#14201f' }}>
      <svg viewBox={`0 0 ${n + QUIET * 2} ${n + QUIET * 2}`} width="240" height="240" shapeRendering="crispEdges" role="img" aria-label="QR code with the invite link">
        <path d={d} fill="#14201f" />
      </svg>
      <figcaption className="break-all px-4 pb-4 text-center text-sm">{url.replace(/^https?:\/\//, '')}</figcaption>
    </figure>
  );
}

/** Eight colours in two rows. A colour that is taken shows whose it is and cannot be picked. */
export function Swatches({ value, onChange, taken }: { value?: string; onChange(color: string): void; taken?: RaftPeek['inviter'] }): ReactElement {
  return (
    <div role="radiogroup" aria-label={t('you.colour')} className="grid grid-cols-4 gap-3">
      {PALETTE.map((s) => {
        const theirs = sameColor(s.color, taken?.color);
        const selected = !theirs && sameColor(s.color, value);
        return (
          <button
            key={s.id} type="button" role="radio" aria-checked={selected} aria-disabled={theirs || undefined}
            aria-label={theirs ? t('you.colour.taken', { name: taken?.name ?? '' }) : s.name}
            onClick={() => { if (!theirs) { sfx.play('tap'); onChange(s.color); } }}
            className="flex min-h-[82px] flex-col items-center gap-2 rounded-card py-1 text-sm text-ink-2"
          >
            <span
              className="relative grid h-[52px] w-[52px] place-items-center rounded-pill"
              style={{ background: s.color, boxShadow: selected ? '0 0 0 3px var(--oh-bg), 0 0 0 6px var(--oh-ink)' : undefined, opacity: theirs ? 0.55 : 1 }}
            >
              {theirs && <Figure look={taken?.otter} size={40} />}
              {selected && <Check size={26} strokeWidth={3.5} color="#fffaf0" />}
            </span>
            <span className="leading-tight">{theirs ? t('you.colour.taken', { name: taken?.name ?? '' }) : s.name}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Swaps its content with a short fade; one thing at a time. */
export function Beat({ id, children }: { id: string; children: ReactNode }): ReactElement {
  const reduced = useReducedMotion();
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={id} className="flex min-h-full flex-col"
        initial={{ opacity: 0, y: reduced ? 0 : 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
        transition={{ duration: reduced ? 0.15 : 0.28 }}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}
