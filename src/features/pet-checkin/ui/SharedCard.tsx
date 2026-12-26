// What my partner sees of a full share. The preview in the flow and the real thing are this same component.
import type { ReactNode } from 'react';
import { Card, cx } from '@/core/ui';
import { INTENT_BY_ID } from '../content/intents';
import { STATES } from '../content/states';
import { TAG_BY_ID } from '../content/tags';
import { wishHeader } from '../content/wishes';
import { wordLabel } from '../content/words';
import type { SharedEntry } from '../types';
import { SeaGlyph } from './SeaGlyph';

export function TagRow({ tags, className }: { tags: readonly string[]; className?: string }): ReactNode {
  const known = tags.map((id) => TAG_BY_ID[id]).filter((t) => t !== undefined);
  if (!known.length) return null;
  return (
    <ul aria-label="Tags" className={cx('flex flex-wrap gap-1.5', className)}>
      {known.map((t) => <li key={t.id} className="inline-flex items-center gap-1 rounded-pill bg-surface-2 px-2.5 py-1 text-sm font-semibold text-ink"><span aria-hidden="true">{t.icon}</span>{t.label}</li>)}
    </ul>
  );
}
export const Note = ({ text }: { text: string }): ReactNode => <p className="whitespace-pre-wrap wrap-anywhere text-lg leading-snug text-ink">“{text}”</p>;

/** What the day was pointed at. A direction, so nothing here says whether it happened. */
export function IntentLine({ intent }: { intent: string | undefined }): ReactNode {
  const i = intent ? INTENT_BY_ID[intent] : undefined;
  return i ? <p className="text-ink-2">For today: <span className="font-bold text-ink"><span aria-hidden="true">{i.icon}</span> {i.label}</span></p> : null;
}

export function SharedCard({ shared, name, label }: { shared: SharedEntry; name: string; label?: string }): ReactNode {
  const s = STATES[shared.state];
  return (
    <Card padded={false} as="article" aria-label={label ?? `${name}'s Fluff-Up`} className="overflow-hidden">
      <div className={cx('flex items-center gap-3 px-4 py-3.5', s.soft)}>
        <SeaGlyph state={shared.state} size={44} className={s.text} />
        <div className="min-w-0">
          <p className={cx('font-display text-2xl font-semibold leading-tight', s.text)}>{s.name}</p>
          {shared.word && <p className="wrap-anywhere text-lg font-bold text-ink">{wordLabel(shared.word)}</p>}
        </div>
      </div>
      <div className="grid gap-3 px-4 py-3.5">
        {shared.note && <Note text={shared.note} />}
        <TagRow tags={shared.tags} />
        <IntentLine intent={shared.intent} />
        <div>
          <p className="font-bold text-ink">{wishHeader(shared.wish, name)}</p>
          {shared.oneThing && <p className="mt-1 wrap-anywhere text-ink-2">The one thing: <span className="font-bold text-ink">{shared.oneThing}</span></p>}
        </div>
      </div>
    </Card>
  );
}
