// What a message looks like, by kind (spec 3.1). The row around it owns gestures, time and reactions.
import { memo, useLayoutEffect, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { motion, useInView } from 'motion/react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { blobs, now } from '@/core/sdk';
import type { Member } from '@/core/sdk';
import { useFeature } from '@/core/registry';
import { cx, formatDay } from '@/core/ui';
import { RefChip, Sticker } from '@/kits/us-common-kit';
import { CLAMP_LINES } from '../model';
import type { ChatMessage, Msg } from '../model';
import { QuickTapSticker } from '../art/QuickTapSticker';
import { t } from '../content/copy';
import { quickTap } from '../content/quickTaps';
import { emojiOnly, emojiSize } from '../logic/emoji';
import { linkify } from '../logic/linkify';
import { labels } from '../data/env';
import { useRowActions } from './actions';
import { PhotoGrid } from './PhotoGrid';

const Words = memo(function Words({ text }: { text: string }): ReactElement {
  return (
    <>
      {linkify(text).map((token, i) => (token.t === 'url' ? (
        <a key={i} href={token.v} target="_blank" rel="noopener noreferrer" className="font-bold text-primary underline underline-offset-2 [overflow-wrap:anywhere]">{token.v}</a>
      ) : <span key={i}>{token.v}</span>))}
    </>
  );
});

/** Long messages fold after twelve lines. */
function LongText({ text }: { text: string }): ReactElement {
  const box = useRef<HTMLParagraphElement>(null);
  const [open, setOpen] = useState(false);
  const [long, setLong] = useState(false);
  const mayBeLong = text.length > 220 || text.split('\n').length > CLAMP_LINES;
  useLayoutEffect(() => {
    const el = box.current;
    if (el && !open) setLong(mayBeLong && el.scrollHeight > el.clientHeight + 2);
  }, [text, mayBeLong, open]);
  return (
    <>
      <p
        ref={box} className="whitespace-pre-wrap text-[0.9875rem] leading-snug text-ink [overflow-wrap:anywhere]"
        style={mayBeLong && !open ? { display: '-webkit-box', WebkitLineClamp: CLAMP_LINES, WebkitBoxOrient: 'vertical', overflow: 'hidden' } : undefined}
      >
        <Words text={text} />
      </p>
      {long || open ? (
        <button type="button" className="-mb-2 -ml-2 min-h-11 px-2 text-sm font-extrabold text-primary" onClick={() => setOpen(!open)}>
          {t(open ? 'show.less' : 'show.more')}
        </button>
      ) : null}
    </>
  );
}

const FRESH_TAP_MS = 24 * 60 * 60_000;
/** Animated taps already played on this phone since the app was opened. */
const played = new Set<string>();

function Tap({ msg, sender, other }: { msg: Msg; sender: Member | null; other: Member | null }): ReactElement {
  const actions = useRowActions();
  const box = useRef<HTMLButtonElement>(null);
  const seen = useInView(box, { once: true, amount: 0.6 });
  const [play, setPlay] = useState(0);
  const tap = quickTap(msg.d.tap);
  const run = (): void => {
    setPlay((n) => n + 1);
    if (tap?.id === 'home-safe' && actions.soundOn()) {
      sfx.tone(523, 0.22, { delay: 0.55 });
      sfx.tone(784, 0.34, { delay: 0.78 });
    }
    if (tap?.id === 'hug') setTimeout(() => haptics.medium(), 620);
  };
  const first = useRef(run);
  useLayoutEffect(() => {
    if (!seen || played.has(msg.id) || now() - msg.d.at > FRESH_TAP_MS) return;
    played.add(msg.id);
    first.current();
  }, [seen, msg.id, msg.d.at]);
  if (!tap) return <Pebble>{t('unknown.kind')}</Pebble>;
  return (
    <button ref={box} type="button" onClick={run} className="flex flex-col items-center gap-0.5 rounded-card" aria-label={`${tap.label}. Play it again`}>
      <QuickTapSticker tap={tap.id} sender={sender} other={other} play={play} />
      <span className="rounded-pill bg-bg/70 px-2 text-sm font-bold text-ink-2">{tap.label}</span>
    </button>
  );
}

const Pebble = ({ children }: { children: ReactNode }): ReactElement => (
  <span className="inline-flex rounded-pill bg-surface-2 px-4 py-2 text-sm text-ink-2">{children}</span>
);

function Share({ d }: { d: ChatMessage }): ReactElement | null {
  const { feature } = useFeature(d.share?.module);
  if (!d.share) return null;
  return (
    <div className="flex min-w-40 max-w-full flex-col">
      {feature ? <span className="px-1 pt-0.5 text-xs font-bold text-ink-2">From {feature.title}</span> : null}
      <RefChip target={d.share} />
    </div>
  );
}

/** True for kinds that stand on their own, without a bubble around them. */
export function isBare(d: ChatMessage): boolean {
  if (d.kind === 'sticker' || d.kind === 'tap') return true;
  return d.kind === 'text' && emojiSize(emojiOnly(d.text)) > 0;
}

export function Bubble({ msg, mine, last, author, other, quote, fresh }: {
  msg: Msg; mine: boolean; last: boolean; author: Member | null; other: Member | null; quote: ReactNode; fresh: boolean;
}): ReactElement {
  const actions = useRowActions();
  const reduced = useReducedMotion();
  const d = msg.d;
  if (isBare(d)) {
    const size = d.kind === 'text' ? emojiSize(emojiOnly(d.text)) : 0;
    return (
      <div className={cx('flex flex-col', mine ? 'items-end' : 'items-start')}>
        {quote ? <div className="mb-1 max-w-full rounded-card bg-surface px-2 pt-2">{quote}</div> : null}
        {d.kind === 'sticker' ? (
          labels.sticker(d.sticker ?? '') ? <Sticker id={d.sticker!} size={120} /> : <Pebble>sticker</Pebble>
        ) : d.kind === 'tap' ? <Tap msg={msg} sender={author} other={other} /> : (
          <motion.p
            className="py-0.5 leading-tight" style={{ fontSize: size, transformOrigin: '50% 100%' }}
            initial={fresh && !reduced ? { y: -14, scaleY: 1.06 } : false} animate={{ y: 0, scaleY: 1 }}
            transition={{ type: 'spring', duration: 0.5, bounce: 0.62 }}
          >
            {d.text}
          </motion.p>
        )}
      </div>
    );
  }
  const photos = d.kind === 'photo' ? d.photos ?? [] : [];
  const caption = photos.length > 0 && d.text;
  return (
    <div
      className={cx(
        'relative rounded-card text-ink', photos.length && !caption && !quote ? 'p-1' : photos.length ? 'p-1.5' : 'px-3.5 py-2',
        mine ? 'bg-primary-soft' : 'border border-line bg-surface', last && (mine ? 'rounded-br-md' : 'rounded-bl-md'),
      )}
    >
      {quote}
      {photos.length ? (
        <PhotoGrid
          photos={photos.map((p) => ({ url: blobs.url(p.thumb), w: p.w, h: p.h }))} onOpen={(n) => actions.photo(msg, n)}
          alt={d.text || t('photo.alt', { name: author?.name ?? 'your partner', day: formatDay(d.at) })}
        />
      ) : null}
      {d.kind === 'share' ? <Share d={d} /> : null}
      {d.text ? <div className={cx(photos.length > 0 && 'max-w-[min(260px,72vw)] px-2 pb-1 pt-2', d.kind === 'share' && 'pt-1.5')}><LongText text={d.text} /></div> : null}
      {last ? (
        <span aria-hidden="true" className={cx('absolute bottom-2 h-4 w-[3px] rounded-pill', mine ? '-right-px' : '-left-px')} style={{ background: author?.color ?? 'var(--oh-line-strong)' }} />
      ) : null}
    </div>
  );
}
