import { useEffect, useMemo, useState, useContext, type CSSProperties, type JSX, type ReactNode } from 'react';
import { useNav } from '@/core/nav';
import { Button, cx, Screen, Sheet, Skeleton } from '@/core/ui';
import { hash32 } from '@/kits/rpg-engine';
import { RpgUiProvider, ScreenTitleContext } from './context';
import { COPY, LOADING_LINES, NOTICE_COPY, say } from './copy';
import { graphemes } from './graphemes';
import { NoticeArt, StepsGlyph, TwoPawsGlyph } from './glyphs';
import { whole } from './num';
import { tintOf } from './tint';
import type { RpgNoticeProps, RpgScreenProps } from './types';

const DEFAULT_CAP = 9;
function StepChip({ banked, freeNow, cap = DEFAULT_CAP }: { banked: number; freeNow: boolean; cap?: number }): JSX.Element {
  const [open, setOpen] = useState(false);
  const n = whole(banked);
  const count = say(COPY.stepsCount, { n });
  return (
    <>
      <button
        type="button" className="rpgu-steps rpgu-press" data-free={freeNow || undefined} data-none={(!freeNow && n === 0) || undefined}
        aria-label={freeNow ? say(COPY.stepsFree) : count} onClick={() => setOpen(true)}
      >
        {freeNow ? <TwoPawsGlyph size={22} /> : <StepsGlyph size={18} />}
        {freeNow ? <><span className="rpgu-steps__long">{say(COPY.stepsFree)}</span><span className="rpgu-steps__short">{say(COPY.stepsFreeShort)}</span></> : <><span className="rpgu-steps__long nums whitespace-nowrap" data-keep>{count}</span><span className="rpgu-steps__least nums">{n}</span></>}
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title={say(COPY.stepsTitle)} tone="adventure">
        <div className="flex flex-col gap-3 pb-2">
          <p>{[say(COPY.stepsRule), say(COPY.stepsEach, { cap: whole(cap) }), say(COPY.stepsShared), say(COPY.stepsSide)].join(' ')}</p>
          <p className="rounded-control bg-surface-2 px-3 py-2 font-bold">{say(COPY.stepsReady, { n })}</p>
        </div>
      </Sheet>
    </>
  );
}

/** From here on a title takes a smaller size; any title may use two lines, so the Step chip cuts nothing off. */
const LONG_TITLE = 16;
const PATH = /^\/f\/([a-z0-9-]+)(\/.*)?$/;
export function RpgScreen(p: RpgScreenProps): JSX.Element {
  const { title, subtitle, back, onBack, steps, regionId, party, names, banner, actions, footer, scroll, padded, children } = p;
  const nav = useNav();
  const tint = tintOf(regionId, p.tint);
  const goBack = (): void => {
    const to = back === undefined ? null : PATH.exec(back);
    if (onBack) onBack();
    else if (to) nav.open(to[1], to[2] ?? '/');
    else nav.back();
  };
  const style = {
    display: 'contents',
    '--rpg-header': tint ? `color-mix(in oklab, ${tint} 14%, var(--oh-surface))` : 'var(--oh-adventure-soft)',
    '--rpg-rope': tint ? `color-mix(in oklab, ${tint} 55%, var(--oh-line))` : 'var(--oh-adventure)',
    ...(tint && { '--rpg-tint': tint }),
  } as CSSProperties;
  const body = <ScreenTitleContext value={title}>{children}</ScreenTitleContext>;
  return (
    <div style={style}>
      <Screen
        className="rpgu-screen" tone="adventure" title={<span className="rpgu-title" data-long={graphemes(title).length > LONG_TITLE || undefined}>{title}</span>} subtitle={subtitle} back={goBack} backLabel={say(COPY.back)} footer={footer} scroll={scroll} padded={padded}
        actions={steps || actions ? <>{steps && <StepChip {...steps} />}{actions}</> : undefined}
        headerExtra={(
          <>
            {banner && <div className="-mx-4 mb-1">{banner}</div>}
            <span className="rpgu-stripe" aria-hidden="true" />
          </>
        )}
      >
        {party || names ? <RpgUiProvider party={party} names={names}>{body}</RpgUiProvider> : body}
      </Screen>
    </div>
  );
}

const LOADING_AFTER = 250;
function Loading({ compact }: { compact?: boolean }): JSX.Element | null {
  const title = useContext(ScreenTitleContext);
  const [show, setShow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setShow(true), LOADING_AFTER);
    return () => clearTimeout(timer);
  }, []);
  const line = useMemo(() => say(LOADING_LINES[hash32(title) % LOADING_LINES.length]), [title]);
  if (!show) return null;
  return (
    <div role="status" className="flex flex-col gap-3">
      <p className="text-center font-display text-lg text-ink-2">{line}</p>
      {!compact && <><Skeleton height={96} /><Skeleton height={64} /><Skeleton height={64} /></>}
    </div>
  );
}

export function RpgNotice({ kind, detail, onRetry, onAction, compact }: RpgNoticeProps): JSX.Element | null {
  if (kind === 'loading') return <Loading compact={compact} />;
  const copy = NOTICE_COPY[kind];
  const retry = kind === 'offline' || kind === 'error';
  const act = retry ? onRetry : onAction;
  const body: ReactNode = retry && detail ? detail : say(copy.body);
  const button = act && <Button size={compact ? 'sm' : 'lg'} variant={compact ? 'secondary' : 'primary'} onClick={() => act()}>{say(copy.button)}</Button>;
  return (
    <div role={kind === 'error' ? 'alert' : 'status'} className={cx(compact ? 'flex min-h-11 flex-wrap items-center justify-end gap-x-3 gap-y-1.5 bg-surface-2 px-4 py-2' : 'flex flex-col items-center gap-4 px-4 py-8 text-center')}>
      <NoticeArt kind={kind} size={compact ? 44 : 156} />
      <div className={compact ? 'min-w-[min(100%,12rem)] flex-1' : 'min-w-0'}>
        {compact ? <p className="leading-snug font-bold">{say(copy.title)}</p> : <h2 className="font-display text-xl leading-tight font-semibold">{say(copy.title)}</h2>}
        <p className={cx('text-ink-2 wrap-anywhere', compact ? 'text-sm leading-snug' : 'mt-1 max-w-xs')}>{body}</p>
      </div>
      {button}
    </div>
  );
}
