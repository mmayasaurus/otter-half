// Home card: one line about what is in the bay, under the title the shell draws. Never a number, never what my partner has or has not opened.
import type { ReactElement } from 'react';
import { ChevronRight } from 'lucide-react';
import { useNav } from '@/core/nav';
import { now } from '@/core/sdk';
import { Skeleton } from '@/core/ui';
import { BottleArt } from './Bottle';
import { capsuleReady } from './capsule';
import { widgetState, type WidgetState } from './logic';
import { FEATURE, metaOf } from './model';
import { TinArt } from './TinArt';
import { useBay, useBottleUs, useCapsules, useNoticeRunner, useNotesLoading, useSent } from './useNotes';

export default function Widget(): ReactElement {
  const nav = useNav();
  const us = useBottleUs();
  const groups = useBay(us.myTz);
  const loading = useNotesLoading();
  const { capsules } = useCapsules();
  useNoticeRunner(us, useSent(), capsules);
  const state = widgetState({ capsuleReady: capsuleReady(capsules, { me: us.me.id, now: now(), today: us.today }), groups, now: now(), paired: us.partner !== null });
  const line: Record<WidgetState, string> = {
    capsule: 'A capsule is ready to open', one: 'A bottle is ready to open', many: 'Bottles are ready to open',
    whenever: `${us.Name} left you bottles for whenever`, write: `Write ${us.name} something for later`, 'write-alone': 'Write a bottle for later',
  };
  // Only a bottle the line speaks of is drawn; what has not opened yet stays between the lines.
  const first = loading ? undefined : state === 'one' || state === 'many' ? groups.ready[0] : state === 'whenever' ? groups.whenever[0] : undefined;
  const hot = state === 'capsule' || state === 'one' || state === 'many';
  return (
    <button type="button" onClick={() => nav.open(FEATURE)} data-testid="bottles-widget" data-state={loading ? 'loading' : state} className="flex min-h-12 w-full items-center gap-3 text-left active:opacity-70">
      {state === 'capsule' ? <TinArt size={42} days={0} /> : <BottleArt id={first?.id ?? us.me.id} size={30} sticker={first && metaOf(first).st} look={first ? 'corked' : 'empty'} />}
      <span className={`min-w-0 flex-1 font-bold ${hot ? 'text-accent' : 'text-ink-2'}`}>{loading ? <Skeleton variant="text" lines={1} /> : line[state]}</span>
      <ChevronRight className="size-5 flex-none text-ink-3" aria-hidden="true" />
    </button>
  );
}
