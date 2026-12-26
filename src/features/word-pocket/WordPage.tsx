// One word: what the two of you say it means, and where it came from (spec 3.2).
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import { Button, Card, EmptyState, OtterAvatar, Screen, Skeleton, cx, formatDate } from '@/core/ui';
import { OwnerBadge, WordRow } from '@/kits/word-play-kit';
import type { Word } from '@/kits/word-kit';
import { MeaningSheet } from './MeaningSheet';
import { SOLO, copy, promptFor } from './content';
import { nextBlank, sortAlbum } from './logic/album';
import { lineBy, readNote } from './logic/pocket';
import type { Line, NoteView, PocketWord } from './logic/pocket';
import { wordPath } from './logic/route';
import { Part, Saving, StarButton, WordMenu, useSheetRoute } from './parts';
import { failed, saveLine, useNote, usePocket, useSort, useWaited } from './store';
import { longDate } from './words';

interface Arrival {
  at: number;
  mine: boolean;
}

/** The line that has just come on top while I was looking: mine writes itself in, the other one's fades in. */
function useArrival(view: NoteView, ready: boolean): Arrival | null {
  const { me, partner } = usePocket();
  const [arrival, setArrival] = useState<Arrival | null>(null);
  const known = useRef<{ mine?: number; theirs?: number } | null>(null);
  const top = view.current;
  const mine = lineBy(view, me.id)?.at;
  const theirs = lineBy(view, partner?.id)?.at;
  useLayoutEffect(() => {
    if (!ready) return;
    const before = known.current;
    known.current = { mine, theirs };
    if (!before || !top) return;
    const isMine = top.by === me.id;
    // My own line going away also puts the other one on top, but that one is old news.
    if (top.at === (isMine ? before.mine : before.theirs)) return;
    setArrival({ at: top.at, mine: isMine });
    sfx.play(isMine ? 'place' : 'pop');
    if (isMine) haptics.light();
  }, [ready, top, mine, theirs, me.id]);
  return arrival && arrival.at === top?.at ? arrival : null;
}

function Quote({ line, arrival, pending }: { line: Line; arrival: Arrival | null; pending: boolean }) {
  const { nameOf } = usePocket();
  return (
    <figure key={`${line.by} ${line.at}`} className={cx(arrival && (arrival.mine ? 'wpo-write' : 'wpo-fade'))}>
      <blockquote className="font-display text-2xl leading-snug wrap-anywhere text-ink">“{line.text}”</blockquote>
      <figcaption className="mt-3 flex flex-wrap items-center gap-2 text-ink-2">
        {line.kind && <em>{line.kind}</em>}
        <OwnerBadge owner={line.by} size="sm" />
        <span>— {nameOf(line.by)}, {formatDate(line.at)}</span>
        {pending && <Saving />}
      </figcaption>
    </figure>
  );
}

function Origin({ item }: { item: PocketWord }) {
  const { nameOf, gameName } = usePocket();
  const { find, vouched } = item;
  return (
    <Part title={copy.origin}>
      <div className="flex flex-col gap-2 text-ink-2">
        {find && <p>{copy.foundBy(nameOf(find.foundBy), gameName(find.foundIn), longDate(find.foundAt))}</p>}
        {vouched && (
          <p>{copy.vouchedBy(nameOf(vouched.askedBy), gameName(vouched.askedIn), nameOf(vouched.decidedBy ?? ''), longDate(vouched.decidedAt ?? vouched.askedAt))}</p>
        )}
      </div>
    </Part>
  );
}

export function WordPage({ word, editing }: { word: Word; editing: boolean }) {
  const nav = useNav();
  const still = useReducedMotion();
  const { me, partner, pocket, album, groups, nameOf, notesRead, settled } = usePocket();
  const [sort] = useSort();
  const waited = useWaited();
  const note = useNote(word);
  const item = pocket.get(word);
  const view = useMemo(() => readNote(note, me.id, partner?.id ?? null), [note, me.id, partner?.id]);
  const arrival = useArrival(view, notesRead);
  const sheet = useSheetRoute(editing && item !== undefined, wordPath(word));
  // A fresh editor each time it opens; the old one may still be sliding out.
  const [openings, setOpenings] = useState({ n: 0, open: false });
  const open = sheet.open && notesRead;
  if (openings.open !== open) setOpenings({ n: openings.n + (open ? 1 : 0), open });
  const nameless = useMemo(() => nextBlank(sortAlbum(album, sort, groups), word), [album, sort, groups, word]);

  const { current, earlier } = view;
  if (!item && !(waited && settled)) {
    return (
      <Screen title={word} tone="play">
        <div aria-busy="true"><Skeleton variant="card" height={72} className="mb-6" /><Skeleton variant="card" height={160} /></div>
      </Screen>
    );
  }
  if (!item && !current) {
    return (
      <Screen title={word} tone="play">
        <EmptyState title={copy.notHere} body={copy.notHereBody} action={<Button onClick={() => nav.go('/', { replace: true })}>{copy.backToPocket}</Button>} />
      </Screen>
    );
  }

  const edit = (): void => nav.go(wordPath(word, true));
  return (
    <Screen
      title={word} tone="play"
      actions={item && <><StarButton word={word} stars={item.stars} />{item.vouched && <WordMenu word={word} />}</>}
    >
      <div className={cx(still && 'wpo-still')}>
        <div key={arrival?.mine ? arrival.at : 'calm'} className={cx('mt-2 mb-7', arrival?.mine && 'wpo-hop')}>
          <WordRow length={word.length} letters={[...word]} size="lg" label={word} />
        </div>

        <Part title={copy.meaning}>
          {!item && <p className="mb-3 text-ink-2">{copy.orphan}</p>}
          <div className="relative">
            {arrival && !arrival.mine && partner && <span key={arrival.at} className="wpo-peek" aria-hidden="true"><OtterAvatar look={partner.otter} size={64} mood="happy" /></span>}
            <Card className="relative z-1" padded="lg">
              <div aria-live="polite">
                {current
                  ? <Quote key={`${current.by} ${current.at}`} line={current} arrival={arrival} pending={item?.pending ?? false} />
                  : <p className="font-display text-xl leading-snug text-ink-3 italic">{promptFor(word)}</p>}
              </div>
              {item && (
                <Button className="mt-4" variant={current ? 'secondary' : 'primary'} block={!current} onClick={edit}>
                  {!current ? copy.sayIt : current.by === me.id ? copy.change : copy.rewrite}
                </Button>
              )}
            </Card>
          </div>
          {earlier && (
            <div className="mt-3 rounded-card bg-surface-2 px-4 py-3 text-ink-2">
              <p className="text-sm">{copy.before(nameOf(earlier.by))}</p>
              <p className="mt-1 text-lg leading-snug wrap-anywhere">“{earlier.text}”</p>
              {item && earlier.by === me.id && (
                <Button className="mt-1 -ml-3" variant="ghost" onClick={() => void saveLine(word, earlier.text, earlier.kind).catch(failed)}>{copy.backOnTop}</Button>
              )}
            </div>
          )}
          {!partner && item && <p className="mt-3 text-sm text-ink-2">{SOLO.lines}</p>}
        </Part>

        {item && <Origin item={item} />}
        {nameless && <Button block variant="ghost" onClick={() => nav.go(wordPath(nameless), { replace: true })}>{copy.another}</Button>}
      </div>
      {item && <MeaningSheet key={openings.n} word={word} view={view} open={open} onClose={() => sheet.close()} />}
    </Screen>
  );
}
