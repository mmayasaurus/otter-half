// The picture of an option: its emoji, or the first letter of what somebody typed.
import type { ReactElement } from 'react';
import { cx } from '@/core/ui';
import type { Option } from '../types';

const SIZE = { sm: ['text-2xl', 'size-8 text-lg'], md: ['text-4xl', 'size-11 text-2xl'], lg: ['text-6xl', 'size-16 text-4xl'], xl: ['text-[72px]', 'size-28 text-6xl'] } as const;

export function Face({ option, size = 'md' }: { option: Pick<Option, 'title' | 'emoji'> | undefined; size?: keyof typeof SIZE }): ReactElement {
  const [emoji, letter] = SIZE[size];
  if (option?.emoji) return <span className={cx('shrink-0 leading-none', emoji)} aria-hidden="true">{option.emoji}</span>;
  const first = [...(option?.title ?? '')].find((c) => /[\p{L}\p{N}]/u.test(c)) ?? [...(option?.title ?? '?')][0];
  return <span className={cx('grid shrink-0 place-items-center rounded-pill border-2 border-line-strong bg-pearl-soft font-display font-semibold uppercase leading-none text-ink', letter)} aria-hidden="true">{first}</span>;
}
