// A sealed answer, as a soap bubble. Four states; none of them says anything about a missing answer.
import type { CSSProperties, JSX, ReactNode } from 'react';
import { BubbleArt, BubbleRibbonMark, BubbleSealMark } from './glyphs';
import { useStageLabels } from './labels';
import { countBadge, safeColor } from './logic';
import { PartnerOtter } from './PartnerOtter';
import { cx, useMotion } from './parts';
import type { SealedBubbleProps } from './types';

const REM = { sm: 2.75, md: 4.5, lg: 7 } as const;
const PX = { sm: 44, md: 72, lg: 112 } as const;

export function SealedBubble(p: SealedBubbleProps): JSX.Element {
  const labels = useStageLabels();
  const motion = useMotion();
  const size = p.size ?? 'md';
  const rem = REM[size];
  const badge = countBadge(p.count);
  const label = p.label ?? (
    p.state === 'empty' ? labels.bubble.empty
      : p.state === 'mine' ? labels.bubble.mine
        : p.state === 'both' ? labels.bubble.both
          : p.who ? labels.bubble.theirs(p.who.name, p.count) : labels.bubble.theirsAnon(p.count));
  const interactive = typeof p.onOpen === 'function' && (p.state === 'theirs' || p.state === 'both');
  const box: CSSProperties = { width: `${rem}rem`, height: `${rem}rem` };
  const otterPx = Math.round(PX[size] * 0.4);

  let art: ReactNode;
  if (p.state === 'both') {
    art = (
      <>
        <span className={cx('absolute left-0 top-0 block h-[68%] w-[68%]', motion && 'psk-bob')}>
          <BubbleArt size="100%" variant="full" />
        </span>
        <span className={cx('absolute bottom-0 right-0 block h-[68%] w-[68%]', motion && 'psk-bob-alt')}>
          <BubbleArt size="100%" variant="full" rim={safeColor(p.who?.color)} />
        </span>
      </>
    );
  } else if (p.state === 'empty') {
    art = <BubbleArt size="100%" variant="empty" className="text-ink-3" />;
  } else if (p.state === 'mine') {
    art = (
      <span className={cx('block h-full w-full', motion && 'psk-bob')}>
        <BubbleArt size="100%" variant="full">
          <BubbleSealMark />
        </BubbleArt>
      </span>
    );
  } else {
    art = (
      <span className={cx('relative block h-full w-full', motion && 'psk-bob')}>
        <BubbleArt size="100%" variant="full" rim={safeColor(p.who?.color)} shimmer={motion}>
          <BubbleRibbonMark />
        </BubbleArt>
        {p.who && otterPx >= 24 ? (
          <span aria-hidden="true" className="absolute inset-0 flex items-center justify-center pb-[6%]">
            <PartnerOtter who={p.who} size={otterPx} silent />
          </span>
        ) : null}
      </span>
    );
  }

  const inner = (
    <>
      {badge ? (
        <span aria-hidden="true" className="absolute inset-0">
          <span className="absolute inset-0 translate-x-[9%] translate-y-[-7%] rounded-full border-2 border-primary/35" />
          <span className="absolute inset-0 translate-x-[4.5%] translate-y-[-3.5%] rounded-full border-2 border-primary/50" />
        </span>
      ) : null}
      <span aria-hidden="true" className="absolute inset-0">{art}</span>
      {badge ? (
        <span aria-hidden="true" data-bubble-count={badge}
          className="nums absolute -right-1 -top-1 flex h-[1.375rem] min-w-[1.375rem] items-center justify-center rounded-pill bg-accent px-1 text-[0.75rem] font-extrabold leading-none text-accent-ink ring-2 ring-surface">
          {badge}
        </span>
      ) : null}
    </>
  );

  if (interactive) {
    return (
      <button type="button" aria-label={label} onClick={p.onOpen} data-stage="SealedBubble" data-state={p.state}
        className="relative inline-flex min-h-[2.75rem] min-w-[2.75rem] flex-none items-center justify-center rounded-full">
        <span className="relative block" style={box}>{inner}</span>
      </button>
    );
  }
  return (
    <span role="img" aria-label={label} data-stage="SealedBubble" data-state={p.state}
      className="relative inline-block flex-none" style={box}>
      {inner}
    </span>
  );
}
