// Tap Race — the smallest complete live game: lobby, countdown, ten seconds of play, result, rematch, solo.
import { useEffect, useRef } from 'react';
import { celebrate, haptics, sfx } from '@/core/fx';
import { LiveLobby, ReconnectOverlay, secondsLeft, useLiveSession, useSyncedClock, type LiveSession } from '@/core/live';
import { useNav } from '@/core/nav';
import { Button, Card, OtterAvatar, ProgressBar, Screen } from '@/core/ui';
import { RACE_MS, initRace, raceResult, reduceRace, tapsPerSecond, trackPosition, type RaceInput, type RaceResult, type RaceState } from './tapRace';

type RaceSession = LiveSession<RaceState, RaceInput, RaceResult>;

export function RaceScreen() {
  const nav = useNav();
  const live = useLiveSession<RaceState, RaceInput, RaceResult>({
    feature: 'meta-demo-live',
    sessionId: 'race',
    init: initRace,
    reduce: reduceRace,
    result: raceResult,
    predict: true,
    dropTimeoutMs: 20_000, // a reload on a slow phone is not a forfeit
  });
  const racing = live.phase === 'countdown' || live.phase === 'playing';

  return (
    <Screen
      title="Tap Race"
      scroll={!racing}
      footer={
        live.phase === 'ended' ? (
          <div className="flex gap-3">
            <Button variant="secondary" onClick={nav.back}>
              Done
            </Button>
            <Button block onClick={live.reset}>
              Race again
            </Button>
          </div>
        ) : undefined
      }
    >
      <LiveLobby session={live} title="Tap Race">
        <Card variant="flat">
          <p className="text-ink-2">Ten seconds. One big button. Whoever taps more wins, and thumbs are allowed to swap.</p>
        </Card>
      </LiveLobby>
      {racing && live.state && <Track live={live} />}
      {live.phase === 'ended' && live.state && <Result live={live} />}
      <ReconnectOverlay session={live} />
    </Screen>
  );
}

function racerName(live: RaceSession, id: string): string {
  return id === live.me.id ? 'You' : (live.partner?.name ?? 'Partner');
}

function racerLook(live: RaceSession, id: string) {
  return id === live.me.id ? live.me.otter : live.partner?.otter;
}

function Track({ live }: { live: RaceSession }) {
  const playing = live.phase === 'playing';
  useSyncedClock(10, playing && !live.paused);
  const elapsed = live.elapsed();
  const left = secondsLeft(elapsed, RACE_MS);
  const state = live.state!;
  const mine = state.taps[live.me.id] ?? 0;

  const tap = (): void => {
    if (!live.send({ tap: 1 })) return;
    haptics.tap();
    sfx.play('tap', { pitch: 1 + Math.min(0.6, mine / 120) });
  };

  return (
    <div className="flex h-full flex-col gap-4">
      <div>
        <div className="mb-2 flex items-baseline justify-between">
          <span className="font-bold text-ink-2">Time left</span>
          <span className="font-display text-3xl font-semibold tabular-nums text-ink" data-testid="time-left">
            {left} s
          </span>
        </div>
        <ProgressBar value={Math.max(0, 1 - elapsed / RACE_MS)} label="Time left" />
      </div>

      <div className="flex flex-col gap-3">
        {live.players.map((id) => (
          <div key={id}>
            <div className="flex items-baseline justify-between px-1">
              <span className="font-bold text-ink">{racerName(live, id)}</span>
              <span className="font-display text-xl font-semibold tabular-nums text-ink" data-testid={id === live.me.id ? 'my-taps' : 'their-taps'}>
                {state.taps[id] ?? 0}
              </span>
            </div>
            <div className="relative h-14 overflow-hidden rounded-pill border border-line bg-cove-soft">
              <div
                className="absolute inset-y-0 left-0 flex w-[calc(100%-3.5rem)] items-center transition-transform duration-150 ease-out"
                style={{ transform: `translateX(${trackPosition(state.taps[id] ?? 0, state) * 100}%)` }}
              >
                <OtterAvatar look={racerLook(live, id)} size={52} mood="excited" />
              </div>
            </div>
          </div>
        ))}
      </div>

      <button
        type="button"
        disabled={!playing}
        onPointerDown={tap}
        onKeyDown={(e) => {
          if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) {
            e.preventDefault();
            tap();
          }
        }}
        className="mt-auto min-h-48 flex-1 touch-manipulation select-none rounded-card bg-play font-display text-5xl font-bold text-play-ink shadow-pop transition-transform active:scale-[0.97] disabled:opacity-60"
      >
        {playing ? 'Tap!' : 'Ready…'}
      </button>
    </div>
  );
}

function Result({ live }: { live: RaceSession }) {
  const { result, endReason, state, me, solo, round } = live;
  const won = result?.winner === me.id && !solo;
  const cheered = useRef(0);
  useEffect(() => {
    if (cheered.current === round) return;
    cheered.current = round;
    if (won) {
      celebrate('confetti');
      sfx.play('win');
    } else {
      sfx.play('success');
    }
  }, [won, round]);

  let headline = 'A dead heat!';
  if (endReason === 'partner-left') headline = 'Race called off';
  else if (solo) headline = 'Good paddling!';
  else if (result?.winner) headline = won ? 'You win!' : `${live.partner?.name ?? 'Your partner'} wins!`;

  const ranked = [...live.players].sort((x, y) => (state!.taps[y] ?? 0) - (state!.taps[x] ?? 0));
  return (
    <div className="flex flex-col gap-4 text-center">
      <h2 className="mt-2 font-display text-4xl font-semibold text-ink" data-testid="race-result">
        {headline}
      </h2>
      <div className="flex flex-col gap-3">
        {ranked.map((id) => {
          const taps = state!.taps[id] ?? 0;
          return (
            <Card key={id}>
              <div className="flex items-center gap-3 text-left">
                <OtterAvatar look={racerLook(live, id)} size={64} mood={result?.winner === id ? 'love' : 'happy'} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold text-ink">{racerName(live, id)}</p>
                  <p className="text-ink-2">{tapsPerSecond(taps)} taps a second</p>
                </div>
                <span className="font-display text-3xl font-semibold tabular-nums text-ink" data-testid={id === me.id ? 'my-taps' : 'their-taps'}>
                  {taps}
                </span>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
