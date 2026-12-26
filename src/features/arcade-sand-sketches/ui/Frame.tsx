// What every playing screen shares: the kit's shell with my settings, and the words after a picture is uncovered.
import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { celebrate, floatText } from '@/core/fx';
import { Currency, Screen } from '@/core/ui';
import { ArcadeShell, Hud, type RewardGrant, type RunContext } from '@/kits/arcade-kit';
import { useCalmEffects } from '@/kits/arcade-board-kit';
import { BoardSettings } from '../board/SketchTable';
import { HOW_TO } from '../content/copy';
import { GAME_ID } from '../logic/constants';

export function Frame({ title, count, timerMs, paused, onPausedChange, onQuit, settings, context, wakeLock, saved = false, children }: {
  title: string; count?: string; timerMs?: number; paused: boolean; onPausedChange: (paused: boolean) => void; onQuit: () => void;
  settings?: ReactNode; context?: RunContext; wakeLock?: boolean;
  /** Nothing is lost by leaving: everywhere except on the clock. */
  saved?: boolean; children: ReactNode;
}) {
  return (
    <ArcadeShell
      gameId={GAME_ID} paused={paused} onPausedChange={onPausedChange} onQuit={onQuit} howTo={[...HOW_TO]} wakeLock={wakeLock} context={context} saved={saved}
      settings={<BoardSettings>{settings}</BoardSettings>}
      hud={(
        <Hud
          timerMs={timerMs}
          objective={(
            <span className="flex flex-col leading-tight">
              <span className="truncate">{title}</span>
              {count && <span className="truncate text-xs text-ink-2 nums" data-testid="ss-progress">{count}</span>}
            </span>
          )}
        />
      )}
    >
      {children}
    </ArcadeShell>
  );
}

/** Quiet first frame while the phone reads its own cache. */
export function Blank() {
  return <Screen hideHeader><div className="min-h-40" aria-busy="true" /></Screen>;
}

export function Grants({ grants }: { grants: readonly RewardGrant[] }) {
  const calm = useCalmEffects();
  const ref = useRef<HTMLDivElement>(null);
  const shells = grants.reduce((n, g) => n + g.shells, 0);
  const pearls = grants.reduce((n, g) => n + g.pearls, 0);
  const cheered = useRef(false);
  useEffect(() => {
    if (!pearls || cheered.current) return;
    cheered.current = true;
    celebrate('pearls', { origin: ref.current, count: 14 });
    if (!calm) floatText(`+${pearls}`, ref.current);
  }, [pearls, calm]);
  return (
    <div ref={ref} className="flex min-h-8 items-center justify-center gap-2" data-testid="ss-grants">
      {shells > 0 && <Currency kind="shells" amount={shells} signed pill />}
      {pearls > 0 && <Currency kind="pearls" amount={pearls} signed pill />}
    </div>
  );
}

/** The title, a warm line, what it earned, and what to do next. */
export function Outro({ line, title, detail, grants = [], children, actions }: {
  line: string; title: string; detail?: ReactNode; grants?: readonly RewardGrant[]; children?: ReactNode; actions: ReactNode;
}) {
  return (
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col gap-3 text-center">
      <div aria-live="polite">
        <p className="text-ink-2">{line}</p>
        <h2 className="text-balance font-display text-3xl leading-tight" data-testid="ss-title">{title}</h2>
        {detail && <p className="mt-1 text-sm font-bold text-ink-2 nums">{detail}</p>}
      </div>
      {grants.length > 0 && <Grants grants={grants} />}
      {children}
      <div className="mt-auto flex flex-col gap-2 pt-2">{actions}</div>
    </div>
  );
}
