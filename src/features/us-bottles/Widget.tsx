// Home card: one line about what is in the bay. Never a number, never what my partner has or has not opened.
import type { ReactElement } from 'react';
import { ChevronRight } from 'lucide-react';
import { useNav } from '@/core/nav';
import { now } from '@/core/sdk';
import { capsuleReady } from './capsule';
import { widgetState, type WidgetState } from './logic';
import { FEATURE } from './model';
import { useBay, useBottleUs, useCapsules, useNoticeRunner, useNotesLoading, useSent } from './useNotes';

export default function Widget(): ReactElement {
  const nav = useNav();
  const us = useBottleUs();
  const groups = useBay(us.today, us.myTz);
  const loading = useNotesLoading();
  const { capsules } = useCapsules();
  useNoticeRunner(us, useSent(), capsules);
  const state = widgetState({ capsuleReady: capsuleReady(capsules, { me: us.me.id, now: now(), today: us.today }), groups, now: now(), paired: us.partner !== null });
  const line: Record<WidgetState, string> = {
    capsule: 'A capsule is ready to open', one: 'A bottle is ready to open', many: 'Bottles are ready to open',
    whenever: `${us.Name} left you bottles for whenever`, write: `Write ${us.name} something for later`, 'write-alone': 'Write a bottle for later',
  };
  const hot = state === 'capsule' || state === 'one' || state === 'many';
  return (
    <button type="button" onClick={() => nav.open(FEATURE)} data-testid="bottles-widget" data-state={loading ? 'loading' : state} className="flex min-h-12 w-full items-center gap-3 text-left">
      <span aria-hidden="true" className="flex-none text-2xl leading-none">{state === 'capsule' ? '⏳' : '💌'}</span>
      <span className="min-w-0 flex-1">
        <span className="block font-bold leading-tight text-ink">Bottle Notes</span>
        <span className={`block min-h-5 text-sm ${hot ? 'font-bold text-accent' : 'text-ink-2'}`}>{loading ? '' : line[state]}</span>
      </span>
      <ChevronRight className="size-5 flex-none text-ink-3" aria-hidden="true" />
    </button>
  );
}
