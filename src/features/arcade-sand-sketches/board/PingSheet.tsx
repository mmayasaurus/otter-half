import { Sheet } from '@/core/ui';
import { COPY, PINGS } from '../content/copy';
import type { Live } from '../data/live';
import { lineName, type Axis } from '../logic/clues';

/** Point my partner at a line. Works only while they are looking at the same board. */
export function PingSheet({ line, live, partnerName, onClose }: {
  line: { axis: Axis; index: number } | null; live: Live; partnerName: string; onClose: () => void;
}) {
  return (
    <Sheet
      open={line !== null} onClose={onClose} title={line ? lineName(line.axis, line.index) : 'Point at a line'} tone="play"
      description={live.partnerHere ? `Show ${partnerName} what you mean` : COPY.partnerAway(partnerName)}
    >
      <div className="grid grid-cols-5 gap-2">
        {PINGS.map((p, emote) => (
          <button
            key={p.label} type="button" disabled={!live.partnerHere}
            className="flex min-h-16 flex-col items-center justify-center gap-1 rounded-control bg-surface-2 px-1 py-2 text-xs font-bold active:scale-95 disabled:opacity-50"
            onClick={() => { if (line) live.ping(line.axis, line.index, emote); onClose(); }}
          >
            <span className="text-2xl" aria-hidden="true">{p.emoji}</span>{p.label}
          </button>
        ))}
      </div>
    </Sheet>
  );
}
