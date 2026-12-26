// The footer belongs to the screen, the buttons in it to the phase that is on.
import { createContext, useContext, type JSX, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

export const FooterSlot = createContext<HTMLElement | null>(null);
export function PhaseFooter({ children }: { children: ReactNode }): JSX.Element | null {
  const slot = useContext(FooterSlot);
  return slot ? createPortal(children, slot) : null;
}
export function PhaseBody({ children, label, className = '' }: { children: ReactNode; label?: string; className?: string }): JSX.Element {
  return <section aria-label={label} className={`flex flex-col gap-3 px-3 pt-2.5 pb-3 ${className}`}>{children}</section>;
}
