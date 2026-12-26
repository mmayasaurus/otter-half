// The short answers: one growing field per line. Return moves on; on the last line it puts the keyboard away.
import { useRef } from 'react';
import type { ReactNode } from 'react';
import { TextArea } from '@/core/ui';
import { LIMITS } from '../types';

export function LineFields({ lines, leads, labels, onChange, max = LIMITS.line, countFrom = LIMITS.lineCountFrom, autoFocus }: {
  lines: readonly string[]; leads: readonly string[];
  /** One visible or spoken name per field; a single field is named by its question. */
  labels: readonly { text: string; hidden?: boolean; optional?: boolean }[];
  onChange(index: number, text: string): void;
  max?: number; countFrom?: number; autoFocus?: boolean;
}): ReactNode {
  const fields = useRef<(HTMLTextAreaElement | null)[]>([]);
  return (
    <div className="grid gap-3">
      {lines.map((text, i) => (
        <TextArea key={i} ref={(el) => { fields.current[i] = el; }} value={text} onChange={(v) => onChange(i, v.replace(/\n+/g, ' '))}
          label={labels[i]?.text ?? `Line ${i + 1}`} hideLabel={labels[i]?.hidden} optional={labels[i]?.optional} placeholder={leads[i] ?? ''}
          minRows={1} maxRows={8} maxLength={max} showCount={text.length >= countFrom} autoComplete="off" autoFocus={autoFocus && i === 0}
          enterKeyHint={i < lines.length - 1 ? 'next' : 'done'} submitOnEnter
          onSubmit={() => (i < lines.length - 1 ? fields.current[i + 1]?.focus() : fields.current[i]?.blur())} />
      ))}
    </div>
  );
}
