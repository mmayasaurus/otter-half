// Home screen card: where the voyage stands and whether a board is waiting for me.
import { ChevronRight } from 'lucide-react';
import { now } from '@/core/sdk';
import { useNav } from '@/core/nav';
import { rescueRows, useVoyage } from './data/store';
import { GAME_ID } from './logic/constants';
import { placeName } from './screens/level/Intro';

export default function Widget() {
  const nav = useNav();
  const voyage = useVoyage();
  const { chart, me, partner, loading } = voyage;
  const rows = rescueRows(voyage, me.id, now());
  const name = partner?.name ?? 'Your partner';
  const waiting = rows.toHelp.length + rows.back.length + rows.passed.length;
  const status = loading ? ''
    : rows.toHelp[0] ? `${name} needs a paw on Level ${rows.toHelp[0].data.level}`
      : rows.back[0] ? `${name} took the wheel on your board`
        : rows.passed[0] ? `${name} passed Level ${rows.passed[0].data.level} to you`
          : placeName(chart.next);
  return (
    <button
      type="button" onClick={() => nav.open(GAME_ID, waiting > 0 ? '/' : `/level/${chart.next}`)} data-testid="sgv-widget"
      className="flex min-h-12 w-full items-center gap-3 text-left"
    >
      <span aria-hidden="true" className="flex-none text-2xl leading-none">⛵</span>
      <span className="min-w-0 flex-1">
        <span className="block font-bold leading-tight text-ink">
          Level {chart.next}{waiting > 0 ? ` · ${waiting === 1 ? 'one board' : `${waiting} boards`} waiting` : ''}
        </span>
        <span className="block min-h-5 truncate text-sm text-ink-2">{status}</span>
      </span>
      <ChevronRight className="size-5 flex-none text-ink-3" aria-hidden="true" />
    </button>
  );
}
