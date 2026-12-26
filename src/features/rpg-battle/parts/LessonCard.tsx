import type { JSX } from 'react';
import { Button, Card } from '@/core/ui';
import { NpcPortrait } from '@/kits/rpg-art-world';
import type { Lesson } from '../logic/lessons';
import { say, T } from '../strings';

/** One paper card, in the flow of the page: it never covers what it talks about. */
export function LessonCard({ lesson, onDone }: { lesson: Lesson; onDone?(): void }): JSX.Element {
  return (
    <Card variant="flat" tone="adventure" padded="sm" className="rpgb-lesson">
      <div className="flex items-center gap-2.5">
        <NpcPortrait npcId={lesson.by} size={onDone ? 34 : 44} still decorative />
        <div className="min-w-0 flex-1"><h3 className="font-display text-base leading-tight font-semibold">{lesson.title}</h3><p className="text-sm leading-tight">{lesson.body}</p></div>
        {onDone && <Button size="sm" variant="secondary" onClick={onDone}>{say(T.gotIt)}</Button>}
      </div>
    </Card>
  );
}
