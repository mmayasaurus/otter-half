// Same Wavelength — a round-based game on a durable room: both pick a number in secret, then the picks open.
// Nobody has to be online at the same time, and a reload changes nothing.
import { useEffect, useState } from 'react';
import { celebrate, haptics, sfx } from '@/core/fx';
import { useRoom, useSealedRound } from '@/core/live';
import { link } from '@/core/nav';
import { OfflineError, useMe, usePartner, type Member } from '@/core/sdk';
import { notify } from '@/core/services';
import { Button, Card, OtterAvatar, Screen, cx, toast } from '@/core/ui';
import { INITIAL_WAVE, MAX_PICK, MIN_PICK, PROMPTS, closeness, inTune, promptFor, scoreRound, type WaveRound, type WaveState } from './wavelength';

const FEATURE = 'meta-demo-live';
const PICKS = `${FEATURE}.picks`;
const NUMBERS = Array.from({ length: MAX_PICK - MIN_PICK + 1 }, (_, i) => MIN_PICK + i);

function explain(error: unknown): void {
  toast(error instanceof OfflineError ? 'You are offline. The next round will be here when you are back.' : 'That did not stick. Give it another tap.');
}

export function WaveScreen() {
  const me = useMe();
  const partner = usePartner();
  const room = useRoom<WaveState>(FEATURE, 'wave', INITIAL_WAVE);
  const round = useSealedRound<number>(PICKS, room.roundKey);
  const [choice, setChoice] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const prompt = promptFor(room.game, room.round);
  const name = partner?.name ?? 'your partner';
  const { roundKey, markSeen } = room;
  const { revealed, mine, theirs } = round;

  // A new round starts with a clean slate.
  useEffect(() => setChoice(null), [roundKey]);

  useEffect(() => {
    if (!revealed) return;
    void markSeen().catch(() => undefined);
    void notify.clear(`wave:${roundKey}`).catch(() => undefined);
  }, [revealed, roundKey, markSeen]);

  const lockIn = async (): Promise<void> => {
    if (choice === null) return;
    haptics.success();
    sfx.play('place');
    const partnerWaiting = round.theyAnswered;
    const written = await round.submit(choice);
    if (written && !partnerWaiting) {
      await notify.partner({
        feature: FEATURE,
        kind: 'turn',
        title: `${me.name} picked a number`,
        body: prompt.text,
        link: link(FEATURE, '/wave'),
        key: `wave:${roundKey}`,
      });
    }
  };

  const next = async (): Promise<void> => {
    if (mine === null || theirs === null || !partner) return;
    setBusy(true);
    try {
      await room.nextRound((s) => scoreRound(s, room.game, room.round, { [me.id]: mine, [partner.id]: theirs }));
    } catch (error) {
      explain(error);
    } finally {
      setBusy(false);
    }
  };

  const restart = async (): Promise<void> => {
    try {
      await room.reset();
    } catch (error) {
      explain(error);
    }
  };

  let footer = (
    <Button block size="lg" disabled={choice === null} onClick={() => void lockIn().catch(explain)}>
      {choice === null ? 'Pick a number' : `Lock in ${choice}`}
    </Button>
  );
  if (round.iAnswered) {
    footer = revealed ? (
      <Button block size="lg" loading={busy} onClick={() => void next()}>
        Next question
      </Button>
    ) : (
      <p className="py-3 text-center font-bold text-ink-2">Waiting for {name}. No rush, it keeps.</p>
    );
  }

  return (
    <Screen title="Same Wavelength" subtitle={`Round ${room.round} · ${room.state.total} points together`} footer={footer}>
      <div className="flex flex-col gap-4">
        <Card>
          <p className="font-display text-2xl font-semibold leading-snug text-ink" data-testid="wave-prompt">
            {prompt.text}
          </p>
          <div className="mt-4 flex justify-between gap-4 text-sm font-bold text-ink-2">
            <span>1 · {prompt.low}</span>
            <span className="text-right">10 · {prompt.high}</span>
          </div>

          {!round.iAnswered && (
            <div role="group" aria-label="Your number" className="mt-3 grid grid-cols-5 gap-2">
              {NUMBERS.map((n) => (
                <button
                  key={n}
                  type="button"
                  aria-pressed={choice === n}
                  onClick={() => {
                    haptics.tap();
                    sfx.play('tap');
                    setChoice(n);
                  }}
                  className={cx(
                    'min-h-13 rounded-control border-2 font-display text-xl font-semibold transition-transform active:scale-95',
                    choice === n ? 'border-primary bg-primary text-primary-ink' : 'border-line bg-surface-2 text-ink',
                  )}
                >
                  {n}
                </button>
              ))}
            </div>
          )}
          {round.iAnswered && !revealed && (
            <p className="mt-4 rounded-control bg-surface-2 p-3 text-center text-ink-2">
              You picked <strong className="text-ink">{mine}</strong>. It stays sealed until {name} picks too.
            </p>
          )}
          {!round.iAnswered && (
            <p className="mt-3 text-center text-sm font-bold text-ink-2" role="status">
              {round.theyAnswered ? `${name} has picked. Your turn!` : 'Picks stay secret until you have both chosen.'}
            </p>
          )}
          {revealed && partner && mine !== null && theirs !== null && (
            <Reveal key={roundKey} me={me} partner={partner} mine={mine} theirs={theirs} />
          )}
        </Card>

        {revealed && (
          <p className="text-center text-sm font-bold text-ink-3" role="status">
            {room.seen.theirs ? `${name} has seen this one` : `${name} has not seen this yet`}
          </p>
        )}

        {room.state.played > 0 && <History state={room.state} me={me} partner={partner} onRestart={() => void restart()} />}
      </div>
    </Screen>
  );
}

function Reveal({ me, partner, mine, theirs }: { me: Member; partner: Member; mine: number; theirs: number }) {
  const { points, label, diff } = closeness(mine, theirs);
  useEffect(() => {
    if (diff === 0) celebrate('hearts');
    sfx.play(diff <= 1 ? 'match' : 'success');
  }, [diff]);
  const at = (n: number): string => `${((n - MIN_PICK) / (MAX_PICK - MIN_PICK)) * 100}%`;
  return (
    <div className="mt-4 text-center" data-testid="wave-reveal">
      <div className="relative mx-7 h-40" aria-hidden="true">
        <div className="absolute inset-x-0 top-1/2 h-2 -translate-y-1/2 rounded-pill bg-cove-soft" />
        <div
          className="absolute top-1/2 h-2 -translate-y-1/2 rounded-pill bg-cove"
          style={{ left: at(Math.min(mine, theirs)), width: `${(diff / (MAX_PICK - MIN_PICK)) * 100}%` }}
        />
        <div className="absolute bottom-1/2 flex -translate-x-1/2 flex-col items-center" style={{ left: at(mine) }}>
          <OtterAvatar look={me.otter} size={56} mood={diff <= 1 ? 'love' : 'happy'} />
          <span className="h-3 w-1 rounded-pill bg-ink-2" />
        </div>
        <div className="absolute top-1/2 flex -translate-x-1/2 flex-col items-center" style={{ left: at(theirs) }}>
          <span className="h-3 w-1 rounded-pill bg-ink-2" />
          <OtterAvatar look={partner.otter} size={56} mood={diff <= 1 ? 'love' : 'happy'} />
        </div>
      </div>
      <p className="font-display text-2xl font-semibold text-ink">{label}</p>
      <p className="mt-1 text-ink-2">
        You said {mine}, {partner.name} said {theirs}. <strong className="text-ink">+{points}</strong>
      </p>
    </div>
  );
}

function History({ state, me, partner, onRestart }: { state: WaveState; me: Member; partner: Member | null; onRestart: () => void }) {
  return (
    <Card variant="flat">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display text-lg font-semibold text-ink">
          {inTune(state)} points a round
        </h2>
        <Button size="sm" variant="ghost" onClick={onRestart}>
          Start over
        </Button>
      </div>
      <ul className="mt-2 flex flex-col gap-2">
        {state.history.map((h: WaveRound) => (
          <li key={h.round} className="flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 flex-1 text-ink-2">{PROMPTS[h.prompt]?.text}</span>
            <span className="shrink-0 font-bold tabular-nums text-ink">
              You {h.picks[me.id]} · {partner?.name ?? 'Partner'} {partner ? h.picks[partner.id] : ''}
            </span>
          </li>
        ))}
      </ul>
    </Card>
  );
}
