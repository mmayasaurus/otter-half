// The page every Locker screen sits on.
import { useEffect, useRef } from 'react';
import type { ReactElement, ReactNode } from 'react';
import { useReducedMotion } from '@/core/fx';
import { Screen } from '@/core/ui';

export interface LockerPageProps {
  title: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  footer?: ReactNode;
  back?: boolean | (() => void);
  children: ReactNode;
}

export function LockerPage({ title, children, ...rest }: LockerPageProps): ReactElement {
  const still = useReducedMotion();
  const heading = useRef<HTMLSpanElement>(null);
  // Screen readers start at the title of the page that just opened.
  useEffect(() => heading.current?.focus({ preventScroll: true }), []);
  return (
    <Screen {...rest} title={<span ref={heading} tabIndex={-1} className="lk-title">{title}</span>}>
      <div className="lk mx-auto max-w-[36rem] pb-8" data-still={still}>{children}</div>
    </Screen>
  );
}
