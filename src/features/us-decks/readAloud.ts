// Lantern Decks — what stands under a card so that its choices can be read out (spec section 4.4). Pure.
import type { Prompt } from '@/kits/us-prompt-kit';

export type ReadAloud =
  | { kind: 'list'; lead?: string; options: string[] }
  | { kind: 'or'; a: string; b: string }
  | { kind: 'scale'; left: string; right: string };

export function readAloud(p: Pick<Prompt, 'form' | 'options' | 'slider'>): ReadAloud | null {
  const options = p.options ?? [];
  switch (p.form) {
    case 'pick-one':
      return options.length > 0 ? { kind: 'list', options } : null;
    case 'pick-many':
      return options.length > 0 ? { kind: 'list', lead: 'Pick up to three:', options } : null;
    case 'this-or-that':
      return options.length >= 2 ? { kind: 'or', a: options[0]!, b: options[1]! } : null;
    case 'slider':
      return p.slider ? { kind: 'scale', left: p.slider.left, right: p.slider.right } : null;
    default:
      return null;
  }
}

/** The same thing as one sentence, for a screen reader. */
export function readAloudText(r: ReadAloud): string {
  if (r.kind === 'list') return `${r.lead ? `${r.lead} ` : ''}${r.options.join(', ')}.`;
  return r.kind === 'or' ? `${r.a}, or ${r.b}.` : `From ${r.left} to ${r.right}.`;
}
