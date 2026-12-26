// Small notes above the question: an answer that was set aside, and a question that is adrift.
import { useState } from 'react';
import type { ReactElement } from 'react';
import { ChevronDown, X } from 'lucide-react';
import { Button, Card, IconButton, Row, cx, toast } from '@/core/ui';
import { LINES, TOASTS } from '../copy';
import type { SetAside } from '../model';
import { useTide } from '../tide';

export function DisplacedNote({ kept, onDismiss }: { kept: SetAside; onDismiss(): void }): ReactElement {
  const { say } = useTide();
  const [open, setOpen] = useState(false);
  const words = [say(kept.label), kept.text].filter(Boolean).join(' · ');
  const copy = (): void => {
    navigator.clipboard.writeText(words).then(() => toast(TOASTS.copied), () => toast("Couldn't copy it. The words are right here.", { tone: 'warn' }));
  };
  return (
    <Card tone="cove">
      <div className="flex items-start gap-2">
        <p className="min-w-0 flex-1 text-ink">{LINES.settled}</p>
        <IconButton label="Dismiss this note" icon={X} size="sm" onClick={onDismiss} />
      </div>
      <Button variant="ghost" size="sm" aria-expanded={open} iconRight={<ChevronDown size={18} className={cx('transition-transform', open && 'rotate-180')} />} onClick={() => setOpen(!open)}>
        Set aside
      </Button>
      {open && (
        <div className="mt-1 flex flex-col gap-2 rounded-control bg-surface px-4 py-3">
          <p className="text-sm font-semibold text-ink-2 [overflow-wrap:anywhere]">{say(kept.promptText)}</p>
          <p className="whitespace-pre-wrap text-ink [overflow-wrap:anywhere]">{words}</p>
          <div><Button variant="secondary" size="sm" onClick={copy}>Copy</Button></div>
        </div>
      )}
    </Card>
  );
}

export function AdriftNote({ onBack }: { onBack(): void }): ReactElement {
  return (
    <Row gap={2} wrap align="center" justify="between">
      <p className="min-w-0 flex-1 basis-48 text-sm text-ink-2">{LINES.adrift}</p>
      <Button variant="ghost" size="sm" onClick={onBack}>Bring it back</Button>
    </Row>
  );
}
