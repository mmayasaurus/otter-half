import { useEffect, useMemo, useRef, useState } from 'react';
import { useNav } from '@/core/nav';
import { Badge, Screen } from '@/core/ui';
import { PAGES, puzzleById } from '../content/pack';
import { boardDone } from '../data/model';
import { useAllWork, useBoards, usePeople, useSolves } from '../data/store';
import { PictureSheet } from '../ui/PictureSheet';
import { Tile } from '../ui/Tile';

export function PackScreen() {
  const nav = useNav();
  const people = usePeople();
  const solves = useSolves();
  const boards = useBoards();
  const work = useAllWork();
  const [picked, setPicked] = useState<string | null>(null);
  const target = nav.query.get('page');
  const here = useRef<HTMLElement>(null);
  useEffect(() => { here.current?.scrollIntoView({ block: 'start' }); }, [target]);
  const shared = useMemo(
    () => new Set(boards.open.flatMap((b) => (!boardDone(b.data) && b.data.source.k === 'pack' ? [b.data.source.id] : []))),
    [boards.open],
  );
  return (
    <Screen title="The Sketchbook" subtitle={`${solves.count} of 120 uncovered`}>
      <div className="flex flex-col gap-8 pb-6 pt-3">
        {PAGES.map((page) => {
          const done = page.puzzles.filter((p) => solves.has(p.id)).length;
          return (
            <section key={page.id} ref={page.id === target ? here : undefined} className="scroll-mt-4" aria-label={page.title}>
              <header className="mb-3">
                <div className="flex items-baseline gap-2">
                  <h2 className="font-display text-xl">{page.title}</h2>
                  <Badge tone="shell">{page.size === 'mixed' ? 'Mixed sizes' : `${page.size}×${page.size}`}</Badge>
                  <span className="ml-auto text-sm font-bold text-ink-2 nums">{done} of 12</span>
                </div>
                <p className="text-sm text-ink-2">{page.blurb}</p>
              </header>
              <div className="grid grid-cols-4 gap-2.5">
                {page.puzzles.map((src) => {
                  const puzzle = puzzleById(src.id)!;
                  return (
                    <Tile
                      key={src.id} puzzle={puzzle} people={people} solved={solves.has(src.id)} together={solves.us.has(src.id)}
                      theirs={solves.theirs.has(src.id)} board={shared.has(src.id)} work={work.get(`p-${src.id}`)} onClick={() => setPicked(src.id)}
                    />
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
      <PictureSheet puzzle={picked ? puzzleById(picked) ?? null : null} onClose={() => setPicked(null)} />
    </Screen>
  );
}
