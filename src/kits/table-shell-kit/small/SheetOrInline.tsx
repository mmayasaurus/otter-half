import type { ReactElement, ReactNode } from 'react';
import { Sheet } from '@/core/ui';

export interface SheetControl {
  /** Left out: the content is drawn inline, without an overlay. */
  open?: boolean;
  onClose?(): void;
}

/** Every sheet of this kit: a bottom sheet with `open`, the bare content without it. */
export function SheetOrInline(
  p: SheetControl & { title: string; footer?: ReactNode; dismissible?: boolean; size?: 'auto' | 'half' | 'full'; children: ReactNode },
): ReactElement {
  if (p.open === undefined) {
    return (
      <div className="flex flex-col gap-4">
        {p.children}
        {p.footer}
      </div>
    );
  }
  return (
    <Sheet open={p.open} onClose={() => p.onClose?.()} title={p.title} footer={p.footer} dismissible={p.dismissible} size={p.size}>
      <div className="flex flex-col gap-4 pb-2">{p.children}</div>
    </Sheet>
  );
}
