import { ChevronRight } from 'lucide-react';
import { useNav } from '@/core/nav';
import { usePartner } from '@/core/sdk';
import { useDip } from './hooks/useDip';

export default function Widget() {
  const nav = useNav();
  const partner = usePartner();
  const { view, state, empty, gameTitle, gameIcon, loading } = useDip();
  const known = !empty && view !== undefined;
  const status = state === 'open' ? 'Dip in'
    : state === 'open-partner-in' ? `${partner?.name ?? 'Your partner'} has dipped`
      : state === 'sealed' ? 'Sealed under a shell'
        : state === 'pair-ready' ? 'Both dipped: open the shells'
          : state === 'pair-seen' ? (view?.pairScore !== undefined && !view.mixedRules && !view.split ? `Pair score ${view.pairScore}` : 'Both shells are open')
            : loading ? '' : 'Open the arcade';
  return (
    <button
      type="button" onClick={() => nav.open('arcade-daily-dip')} data-testid="dip-widget" data-state={state ?? 'empty'}
      className="flex min-h-12 w-full items-center gap-3 text-left"
    >
      <span aria-hidden="true" className="flex-none text-2xl leading-none">{known ? gameIcon : '🌊'}</span>
      <span className="min-w-0 flex-1">
        <span className="block font-bold leading-tight text-ink">{known ? `Today’s pool: ${gameTitle}` : 'The arcade'}</span>
        <span className="block min-h-5 text-sm text-ink-2">{status}</span>
      </span>
      <ChevronRight className="size-5 flex-none text-ink-3" aria-hidden="true" />
    </button>
  );
}
