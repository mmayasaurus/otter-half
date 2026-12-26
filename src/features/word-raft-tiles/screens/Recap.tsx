// The story of a finished game. Worked out once, by whoever asks first, and then the same on both phones.
import { useEffect, useMemo, useState } from 'react';
import { useNav } from '@/core/nav';
import { ConflictError, db, now, useDoc, useMe } from '@/core/sdk';
import { Button, Card, ProgressBar, Screen, Section, toast } from '@/core/ui';
import type { Dictionary } from '@/kits/word-kit';
import { OwnerBadge, useOwnerStyle } from '@/kits/word-play-kit';
import { finalScores, summarise } from '@/kits/word-tiles-kit';
import type { Seat, SeatReview } from '@/kits/word-tiles-kit';
import { MiniBoard } from '../components/MiniBoard';
import { Shore } from '../components/Shore';
import { COLL, MODULE } from '../config';
import { copy } from '../data/copy';
import { ratingOf } from '../game/defs';
import { buildChoicesLine, choicesLine, missedCaption, missedPlay, recapDoc } from '../game/recap';
import type { Missed, RecapDoc } from '../game/recap';
import { other } from '../game/view';
import type { GameView } from '../game/view';
import { useAnalysis } from '../hooks/useBackground';
import { usePartnerHandle, useSoloHandle } from '../hooks/useGame';
import type { GameHandle, Player } from '../hooks/useGame';
import { useTileLexicon } from '../platform/lexicon';
import type { TileWords } from '../platform/lexicon';
import { gamePath } from '../platform/match';
import type { PartnerKind } from '../platform/match';

export function PartnerRecap({ kind, id }: { kind: PartnerKind; id: string }) {
  return <RecapGate game={usePartnerHandle(kind, id)} words={useTileLexicon()} base={gamePath(kind, id)} />;
}
export function SoloRecap() {
  const words = useTileLexicon();
  return <RecapGate game={useSoloHandle(words)} words={words} base="/solo" />;
}

export function RecapGate({ game, words, base }: { game: GameHandle; words: TileWords; base: string }) {
  const nav = useNav();
  const early = game.phase === 'ready' && game.view !== null && !game.view.finished;
  useEffect(() => {
    if (early) nav.go(base, { replace: true });
  }, [early, nav, base]);
  if (game.phase !== 'ready' || !game.view || early) {
    const putAway = async () => {
      if (await game.resign()) nav.go('/', { replace: true });
    };
    return <Shore phase={game.phase === 'ready' ? 'loading' : game.phase} busy={game.busy} onPutAway={() => void putAway()} />;
  }
  return <Recap key={game.id} game={game} view={game.view} words={words} base={base} />;
}

/** Create-if-absent, so that two phones never show two different stories. */
async function keep(id: string, doc: RecapDoc, isPrivate: boolean): Promise<void> {
  try {
    await db.set<RecapDoc>(COLL.recaps, id, doc, { ifRev: 0, ...(isPrivate ? { private: true } : {}) });
  } catch (error) {
    // Theirs came first: the live document now shows it. Offline it is worked out again next time.
    if (!(error instanceof ConflictError)) console.warn(`${MODULE}: the recap stays on this phone for now`, error);
  }
}

function Recap({ game, view, words, base }: { game: GameHandle; view: GameView; words: TileWords; base: string }) {
  const nav = useNav();
  const me = useMe();
  const { players } = game;
  const { kind, stored, state, mySeat, id } = view;
  const { data: saved } = useDoc<RecapDoc>(COLL.recaps, id);
  const { progress, run } = useAnalysis();
  const [local, setLocal] = useState<RecapDoc | null>(null);
  const [leaving, setLeaving] = useState(false);
  const recap = saved ?? local;
  const text = copy.recap;
  const final = finalScores(state);
  const rating = kind === 'coop' ? ratingOf(final, stored.par) : null;

  const work = async () => {
    if (!words.lex) return;
    try {
      const analysis = await run(stored, words.lex);
      if (!analysis) return;
      const doc = recapDoc(analysis, { stored, kind, humanSeat: mySeat, lex: words.lex, by: me.id, at: now() });
      setLocal(doc);
      await keep(id, doc, kind === 'solo');
    } catch (error) {
      console.warn(`${MODULE}: the recap failed`, error);
      toast(text.failed, { tone: 'warn' });
    }
  };
  const again = async () => {
    setLeaving(true);
    const path = await game.again();
    setLeaving(false);
    if (path) nav.go(path, { replace: true });
  };
  const line = kind === 'coop' ? [final.shared, rating && copy.result.rating[rating], stored.par && copy.build.par(stored.par)].filter(Boolean).join(' · ')
    : ([mySeat, other(mySeat)] as const).map((s) => `${players[s].me ? 'You' : players[s].name} ${view.resignedBy === null ? final.scores[s] : state.scores[s]}`).join(' · ');

  return (
    <Screen
      title={view.name} subtitle={line} back={() => nav.go(base)}
      footer={
        <div className="flex gap-2">
          <Button className="flex-1" variant="secondary" onClick={() => nav.go(base)}>{text.game}</Button>
          <Button className="flex-1" loading={leaving || game.busy} onClick={() => void again()}>{kind === 'solo' ? copy.result.again : copy.result.rematch}</Button>
        </div>
      }
    >
      <h2 className="mb-4 font-display text-2xl font-semibold text-ink">{text.title}</h2>
      {recap ? <Story recap={recap} view={view} players={players} />
        : (
          <Card padded>
            {progress ? (
              <div data-testid="recap-progress">
                <ProgressBar label={text.progress} value={progress.done} max={progress.total} showValue={`${progress.done} / ${progress.total}`} />
                <p className="mt-2 text-sm font-semibold text-ink-2">{text.progress}</p>
              </div>
            ) : (
              <>
                <p className="mb-3 text-ink">{text.offer}</p>
                {words.status === 'error'
                  ? <Button block variant="secondary" onClick={words.retry}>{`${copy.strip.dictFailed} ${copy.strip.dictRetry}`}</Button>
                  : <Button block disabled={!words.lex} onClick={() => void work()}>{words.lex ? text.work : copy.strip.dictLoading}</Button>}
              </>
            )}
          </Card>
        )}
      <Highlights view={view} players={players} core={words.core} />
    </Screen>
  );
}

function Story({ recap, view, players }: { recap: RecapDoc; view: GameView; players: readonly [Player, Player] }) {
  const { kind, mySeat, stored } = view;
  const text = copy.recap;
  // Mine first in Versus; the only one otherwise.
  const missed = kind === 'versus' ? [recap.missed[mySeat], recap.missed[other(mySeat)]] : recap.missed;
  const real = missed.filter((m): m is Missed => Boolean(m));
  const model = view.resignedBy === null ? finalScores(view.state).winner : other(view.resignedBy);
  const sentence = kind === 'coop' ? buildChoicesLine(recap.bySeat) : choicesLine(recap.bySeat, model, players);
  const seats: readonly Seat[] = [mySeat, other(mySeat)];
  return (
    <div className="flex flex-col gap-6" data-testid="story">
      <Section title={kind === 'coop' ? text.missedBuild : text.missedTitle}>
        {real.length === 0 ? <p className="text-ink-2">{text.nothing}</p> : (
          <div className="flex flex-col gap-3">
            {real.map((m) => {
              const play = missedPlay(m, stored);
              const placed = play?.best.move.kind === 'place' ? play.best.move.tiles : [];
              return (
                <Card key={m.index} padded>
                  {kind === 'versus' && <p className="mb-2 flex items-center gap-2 font-bold text-ink">{players[m.seat].memberId && <OwnerBadge owner={players[m.seat].memberId!} size="sm" />}{text.missedOf(players[m.seat])}</p>}
                  {play && <div className="flex justify-center"><MiniBoard state={play.before} size={220} letters ghost={placed} label={`The raft before turn ${m.index + 1}, with ${m.bestWord.toUpperCase()} sketched in`} /></div>}
                  <p className="mt-2 text-ink">{missedCaption(m, stored, players[m.seat])}</p>
                </Card>
              );
            })}
          </div>
        )}
      </Section>
      <Section title={text.choices}>
        <Card padded>
          <div className="flex flex-col gap-4">
            {seats.map((seat) => <Pair key={seat} player={players[seat]} review={recap.bySeat[seat]} />)}
          </div>
          <p className="mt-4 font-semibold text-ink" data-testid="sentence">{sentence}</p>
        </Card>
      </Section>
      <Section title={text.turns} description={text.turnsHint}>
        <Turns moves={recap.moves} players={players} />
      </Section>
    </div>
  );
}

/** Found and Bag, always side by side: a number on its own would read like a grade. */
function Pair({ player, review }: { player: Player; review: SeatReview }) {
  const text = copy.recap;
  return (
    <div>
      <p className="mb-1.5 font-bold text-ink">{player.me ? 'You' : player.name}</p>
      <div className="grid grid-cols-2 gap-3">
        {([[text.found, text.foundHint, review.found, `${review.found}%`, 'primary'], [text.bag, text.bagHint, review.luck, String(review.luck), 'accent']] as const).map(([name, hint, value, shown, tone]) => (
          <div key={name}>
            <ProgressBar label={`${name}: ${hint}`} value={value} max={100} showValue={shown} size="sm" tone={tone} />
            <p className="mt-1 text-xs text-ink-2"><b>{name}</b> · {hint}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function Turns({ moves, players }: { moves: RecapDoc['moves']; players: readonly [Player, Player] }) {
  const styleOf = useOwnerStyle();
  const top = Math.max(1, ...moves.map(([, best]) => best));
  return (
    <ol className="flex flex-col gap-1" data-testid="turns">
      {moves.map(([played, best], i) => {
        const player = players[(i % 2) as Seat];
        const style = player.memberId ? styleOf(player.memberId) : null;
        const color = style?.color ?? 'var(--oh-ink-2)';
        return (
          <li key={i} className="flex items-center gap-2 text-xs font-bold text-ink-2 tabular-nums" aria-label={`Turn ${i + 1}, ${player.name}: ${played} of ${best}`}>
            <span className="w-5 text-right">{i + 1}</span>
            <span className="w-4 text-center text-ink">{style?.initial ?? player.name[0]}</span>
            <span className="relative h-3 flex-1">
              <span className="absolute inset-y-0 left-0 rounded-sm" style={{ width: `${(100 * best) / top}%`, border: `1.5px ${style?.pattern ?? 'solid'} ${color}` }} />
              <span className="absolute inset-y-0 left-0 rounded-sm" style={{ width: `${(100 * Math.min(played, best)) / top}%`, background: color }} />
            </span>
            <span className="w-12 text-right">{played} / {best}</span>
          </li>
        );
      })}
    </ol>
  );
}

function Highlights({ view, players, core }: { view: GameView; players: readonly [Player, Player]; core: Dictionary | null }) {
  const { state } = view;
  const text = copy.recap;
  const story = summarise(state);
  const deep = useMemo(() => {
    const found = new Map<string, Seat>();
    if (core) for (const entry of state.history) for (const { word } of entry.words) if (players[entry.seat].memberId && !found.has(word) && core.isDeepFind(word)) found.set(word, entry.seat);
    return [...found];
  }, [state, players, core]);
  const by = (seat: Seat) => (players[seat].memberId ? <OwnerBadge owner={players[seat].memberId!} size="xs" /> : <span className="text-xs font-bold">{players[seat].name}</span>);
  const row = (label: string, value: React.ReactNode) => <li className="flex items-baseline justify-between gap-3 py-2"><span className="flex-none text-sm text-ink-2">{label}</span><span className="flex min-w-0 flex-wrap items-center justify-end gap-x-2 text-right font-bold text-ink">{value}</span></li>;
  return (
    <Section title={text.highlights} className="mt-6">
      <Card padded>
        <ul className="divide-y divide-line">
          {story.bestPlay && row(copy.result.best, <>{story.bestPlay.word.toUpperCase()} {story.bestPlay.score} {by(story.bestPlay.seat)}</>)}
          {story.longestWord && row(copy.result.longest, <>{story.longestWord.word.toUpperCase()} {by(story.longestWord.seat)}</>)}
          {row(copy.lobby.labels.haul, view.kind === 'coop' ? story.fullRacks[0] + story.fullRacks[1] : <>{story.fullRacks[0]} {by(0)} {story.fullRacks[1]} {by(1)}</>)}
          {deep.length > 0 && row(text.deepFinds, deep.map(([word, seat]) => <span key={word} className="inline-flex items-center gap-1">{word.toUpperCase()} {by(seat)}</span>))}
        </ul>
      </Card>
    </Section>
  );
}
