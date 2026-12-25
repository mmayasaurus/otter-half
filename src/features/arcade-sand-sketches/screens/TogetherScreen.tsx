import { useMemo, useState } from 'react';
import { Eraser } from 'lucide-react';
import { useNav } from '@/core/nav';
import { usePresence } from '@/core/sdk';
import { Avatar, AvatarPair, Button, Card, EmptyState, ListRow, Menu, PartnerGate, Screen, Section, Sheet, Stack, Switch, confirmDialog } from '@/core/ui';
import { newSeed } from '@/kits/arcade-kit';
import { packCells } from '@/kits/arcade-board-kit';
import { COPY } from '../content/copy';
import { boardLabel, boardSize, type BoardSource } from '../data/model';
import { rowsHolder, smoothBoard, useBoards, usePeople, type BoardRow, type People } from '../data/store';
import { OPEN_BOARDS_MAX, PATTERN_SIZE } from '../logic/constants';
import { generatePattern } from '../logic/pattern';
import { toGrid } from '../logic/shared';
import { Thumb } from '../render/Thumb';
import { progressPicture } from '../render/palette';
import { RowsChoice, useOpenBoard } from '../ui/PictureSheet';

export const seatColors = (people: People): [string, string] => {
  const mine = people.me.color;
  const theirs = people.partner?.color ?? '#A38C68';
  return people.seat === 0 ? [mine, theirs] : [theirs, mine];
};

export async function askSmooth(row: Pick<BoardRow, 'id'>): Promise<boolean> {
  if (!await confirmDialog({ title: COPY.smoothTitle, body: COPY.smoothSharedBody, confirmLabel: 'Smooth it over', danger: true })) return false;
  smoothBoard(row.id);
  return true;
}

export function BoardListRow({ row, people, menu }: { row: BoardRow; people: People; menu?: boolean }) {
  const nav = useNav();
  const presence = usePresence();
  const { data } = row;
  const here = presence.online && (presence.state as { ssBoard?: unknown } | undefined)?.ssBoard === row.id;
  const picture = useMemo(() => {
    const { states, owners } = toGrid(data.cells, data.size);
    return progressPicture(states, owners, seatColors(people), data.size);
  }, [data, people]);
  const lines = `${data.mode === 'split' ? `Half the Clues · you hold the ${rowsHolder(data, people.seat) === 'rows' ? 'rows' : 'columns'}` : 'Our sketch'} · ${boardSize(data)}`;
  const main = (
    <>
      <Thumb picture={picture} className="w-12 flex-none rounded-lg" />
      <span className="min-w-0 flex-1 text-left">
        <span className="block truncate font-bold">{boardLabel(data)}</span>
        <span className="block text-sm text-ink-2">{lines}{here ? ` · ${COPY.partnerHere(people.partnerName)}` : ''}</span>
      </span>
      {here && <Avatar member={people.partner} size={28} presence="online" decorative />}
    </>
  );
  return (
    <div className="flex items-center gap-1 border-b border-line p-2 last:border-0" data-testid={`ss-board-${row.id}`}>
      <button type="button" className="flex min-h-14 min-w-0 flex-1 items-center gap-3 rounded-control px-1 active:bg-surface-2" onClick={() => nav.go(`/board/${row.id}`)}>{main}</button>
      {menu && <Menu label={`Options for ${boardLabel(data)}`} items={[{ label: 'Smooth it over', icon: Eraser, danger: true, onSelect: () => void askSmooth(row) }]} />}
    </div>
  );
}

export function TogetherScreen() {
  const nav = useNav();
  const people = usePeople();
  const { open } = useBoards();
  const start = useOpenBoard();
  const [split, setSplit] = useState(nav.query.get('split') === '1' || nav.query.get('mode') === 'split');
  const [choosing, setChoosing] = useState<{ source: BoardSource } | null>(null);
  const full = open.length >= OPEN_BOARDS_MAX;
  const surprise = (): void => {
    const seed = newSeed();
    const source: BoardSource = { k: 'pattern', seed, mask: packCells(generatePattern(seed).mask, 1) };
    if (split) setChoosing({ source });
    else start(source, PATTERN_SIZE, 'shared');
  };
  return (
    <Screen title="Sketch Together" subtitle="One grid, two paws">
      <PartnerGate title="Two paws needed" body="Shared sketches open up once your partner has joined.">
        <div className="flex flex-col gap-6 pt-3">
          {open.length > 0 ? (
            <Section title="In the sand"><Card padded={false}>{open.map((row) => <BoardListRow key={row.id} row={row} people={people} menu />)}</Card></Section>
          ) : (
            <EmptyState compact icon={<AvatarPair size={56} />} title="Nothing in the sand yet" body={COPY.togetherEmpty} />
          )}
          <Section title="Start something">
            {full ? <p className="text-ink-2" data-testid="ss-full">{COPY.fourOpen}</p> : (
              <Stack gap={3}>
                <Switch
                  label="Half the Clues" value={split} onChange={setSplit}
                  description={`One of you holds the rows, the other the columns`}
                />
                <Button block size="lg" onClick={() => nav.go(split ? '/pack?page=tideline' : '/pack')}>Pick from the Sketchbook</Button>
                <Button block variant="secondary" onClick={surprise}>Surprise pattern</Button>
                {split && <p className="text-sm text-ink-2">In the Sketchbook, open any picture of 8×8 or larger and choose Half the Clues.</p>}
              </Stack>
            )}
          </Section>
          <Card padded={false}><ListRow leading="🖼️" title="Gallery" subtitle="Everything the two of you have uncovered" chevron onClick={() => nav.go('/gallery')} /></Card>
        </div>
      </PartnerGate>
      <Sheet open={choosing !== null} onClose={() => setChoosing(null)} label="Who reads the rows?" tone="play">
        <RowsChoice
          onClose={() => setChoosing(null)}
          onStart={(iReadRows) => { const c = choosing; setChoosing(null); if (c) start(c.source, PATTERN_SIZE, 'split', iReadRows); }}
        />
      </Sheet>
    </Screen>
  );
}
