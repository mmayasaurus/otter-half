// The room a bite is played in: header, menu, the play area with its input below, and the panel at the end.
import { useState, type ReactElement, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { CircleHelp, Eye, Settings } from 'lucide-react';
import { useReducedMotion } from '@/core/fx';
import { useMe } from '@/core/sdk';
import { Badge, Button, confirmDialog, Menu, OtterAvatar, Screen } from '@/core/ui';
import type { Dictionary } from '@/kits/word-kit';
import { hashSeed } from '@/kits/word-kit';
import { useHowTo } from '@/kits/word-play-kit';
import { BITE_NAME, fill, RESULT_LINES, SPECIAL_LINES } from './content';
import { DropGlyphs } from './Paths';
import { MODULE, STONE_CAP } from './rules';
import { HowTo, SettingsSheet, useGuide } from './Sheets';
import type { Bite, BiteProgress, Drops, OpenTable } from './types';

export interface WayOn {
  label: string;
  onPress: () => void;
}
export type Mode = 'scored' | 'replay' | 'practice';

/** What every bite screen is given, whichever mode it is played in. */
export interface BiteRoom<B extends Bite> {
  mode: Mode;
  /** 'Tuesday', 'Practice', 'Replay · 3 Jan' */
  when: string;
  /** Day key or practice key: keeps the wording of a result the same every time it is opened. */
  tableKey: string;
  table: OpenTable;
  dict: Dictionary;
  run: BiteProgress[B];
  update(change: (run: BiteProgress[B]) => BiteProgress[B]): void;
  onBack: () => void;
  /** Where to go when it is over; the first one is the main button. */
  onward: readonly WayOn[];
}

const GIVE_UP: Record<Bite, { title: string; body: string }> = {
  code: { title: 'Show the word?', body: 'This bite will score 0 drops.' },
  tangle: { title: 'Show the word?', body: 'This bite will score 0 drops.' },
  stones: { title: 'Show a path?', body: 'This bite will score 0 drops.' },
};
export async function confirmGiveUp(bite: Bite): Promise<boolean> {
  return confirmDialog({ ...GIVE_UP[bite], confirmLabel: 'Show me', cancelLabel: 'Keep going' });
}

function resultLine(bite: Bite, drops: Drops, room: Pick<BiteRoom<Bite>, 'table' | 'tableKey'>, runs: BiteProgress): string {
  const { table } = room;
  const answer = (bite === 'code' ? table.code.answer : table.tangle.answer).toUpperCase();
  const stones = bite === 'stones' ? runs.stones : undefined;
  if (stones?.solved && stones.laid.length < table.stones.par) return SPECIAL_LINES.underPar;
  if (stones?.solved === false && stones.laid.length >= STONE_CAP) return SPECIAL_LINES.stoneCap;
  if (bite === 'tangle' && runs.tangle?.found) return fill(SPECIAL_LINES.otherWord, { answer, found: runs.tangle.found.toUpperCase() });
  return fill(RESULT_LINES[bite][drops][hashSeed(room.tableKey, bite, 'line') % 3]!, { answer });
}

interface FrameProps<B extends Bite> {
  bite: B;
  room: BiteRoom<B>;
  /** Set once the bite is over and its last move has been shown. */
  drops: Drops | null;
  /** It was already over when the screen opened. */
  readOnly: boolean;
  onGiveUp: () => void;
  /** Keyboard, rack or buttons, in the thumb zone. */
  input: ReactNode;
  children: ReactNode;
}

export function BiteFrame<B extends Bite>({ bite, room, drops, readOnly, onGiveUp, input, children }: FrameProps<B>): ReactElement {
  const still = useReducedMotion();
  const me = useMe();
  const howTo = useGuide(`${MODULE}.${bite}`);
  const [settings, setSettings] = useState(false);
  const over = room.run?.endedAt !== undefined;
  const { table } = room;
  const aid = { code: table.code.answer, tangle: table.tangle.answer, stones: table.stones.commonPath.join() }[bite];

  const giveUp = async (): Promise<void> => {
    if (await confirmGiveUp(bite)) onGiveUp();
  };

  return (
    <Screen
      title={BITE_NAME[bite]} subtitle={room.when} back={room.onBack}
      actions={
        <>
          {room.mode !== 'scored' && <Badge>Unscored</Badge>}
          <Menu
            label="Bite options"
            items={[
              { label: 'How to play', icon: CircleHelp, onSelect: howTo.show },
              !over && { label: bite === 'stones' ? 'Show me a path' : 'Show me', icon: Eye, onSelect: () => void giveUp() },
              { label: 'Settings', icon: Settings, onSelect: () => setSettings(true) },
            ]}
          />
        </>
      }
      footer={
        drops === null ? input : (
          <motion.section
            aria-label="Result" className="flex flex-col items-center gap-3 pt-2 text-center"
            initial={still ? { opacity: 0 } : { y: 60, opacity: 0 }} animate={{ y: 0, opacity: 1 }}
            transition={still ? { duration: 0.2 } : { type: 'spring', stiffness: 260, damping: 24 }}
          >
            <div className="flex items-end gap-3">
              <span aria-hidden="true"><OtterAvatar look={me.otter} size={64} mood={drops === 3 ? 'excited' : drops > 0 ? 'happy' : 'calm'} /></span>
              <DropGlyphs drops={drops} size={42} pour={!readOnly} />
            </div>
            <p className="font-display text-xl leading-snug font-bold text-balance" role="status">
              {resultLine(bite, drops, room, { [bite]: room.run })}
            </p>
            <div className="flex w-full gap-2">
              {room.onward.map((way, i) => (
                <Button key={way.label} size="lg" block variant={i === 0 ? 'primary' : 'secondary'} onClick={way.onPress}>{way.label}</Button>
              ))}
            </div>
          </motion.section>
        )
      }
    >
      <div data-tide-answer={import.meta.env.DEV ? aid : undefined} className="flex min-h-full flex-col">{children}</div>
      <HowTo topic={bite} open={howTo.open} onClose={howTo.hide} />
      <SettingsSheet open={settings} onClose={() => setSettings(false)} />
    </Screen>
  );
}
