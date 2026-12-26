// A sheet or dialog that belongs to a small button. React sends the taps inside it up through that button's parents,
// so on a list row that can be tapped, every tap in the sheet would also open the row. This stops them here.
import type { ReactElement, ReactNode } from 'react';

export const Overlay = ({ children }: { children: ReactNode }): ReactElement => (
  <span className="contents" role="presentation" onClick={(event) => event.stopPropagation()}>{children}</span>
);
