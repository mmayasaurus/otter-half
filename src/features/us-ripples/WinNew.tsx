// Share a win of any size; my own otter celebrates at once, network or not (spec 3.6).
import { useEffect, useState, type ReactElement } from 'react';
import { motion } from 'motion/react';
import { celebrate, haptics, sfx, useReducedMotion } from '@/core/fx';
import { rng } from '@/core/gamekit';
import { useNav } from '@/core/nav';
import { now } from '@/core/sdk';
import { Button, PartnerGate, Screen, SegmentedControl, TextArea } from '@/core/ui';
import { shareWin } from './actions';
import { ANIMS } from './anims';
import { COPY, WIN_PLACEHOLDERS, WIN_SIZES, fill } from './catalog';
import { WIN_MAX } from './constants';
import { useRaft } from './hooks';
import { Performer, Water, useStage } from './Stage';
import { Trophy } from './Trophy';
import type { Win, WinSize } from './types';
import { selfLine, validWinText } from './wins';

export function SizePicker({ value, onChange }: { value: WinSize; onChange: (size: WinSize) => void }): ReactElement {
  return (
    <div className="flex flex-col gap-1.5">
      <SegmentedControl label="How big is it?" value={value} onChange={onChange} options={WIN_SIZES.map((s) => ({ value: s.id, label: s.name, icon: s.emoji }))} />
      <p className="text-center text-sm text-ink-2">{COPY.smallCounts}</p>
    </div>
  );
}

export function WinNew(): ReactElement {
  const raft = useRaft();
  const [text, setText] = useState('');
  const [size, setSize] = useState<WinSize>('minnow');
  const [shared, setShared] = useState<{ id: string; win: Win } | null>(null);
  const [example] = useState(() => WIN_PLACEHOLDERS[Math.floor(now() / 1000) % WIN_PLACEHOLDERS.length]);
  if (!raft.partner) return <Screen title="Share a win"><PartnerGate>{null}</PartnerGate></Screen>;
  if (shared) return <Celebration {...shared} partnerName={raft.partner.name} />;
  const share = (): void => {
    if (validWinText(text)) setShared(shareWin(raft, text, size));
  };
  return (
    <Screen title="Share a win" footer={<Button block variant="accent" icon="🏆" disabled={!validWinText(text)} onClick={share}>Share</Button>}>
      <div className="flex flex-col gap-5">
        <TextArea label="What went right?" value={text} onChange={setText} maxLength={WIN_MAX} showCount autoFocus minRows={4} placeholder={example} onSubmit={share} />
        <SizePicker value={size} onChange={setSize} />
        <div className="grid place-items-center pt-2"><Trophy size={size} variant={0} px={120} /></div>
      </div>
    </Screen>
  );
}

function Celebration({ id, win, partnerName }: { id: string; win: Win; partnerName: string }): ReactElement {
  const { me } = useRaft();
  const nav = useNav();
  const reduced = useReducedMotion();
  const { playing, perform } = useStage();
  useEffect(() => {
    const act = win.size === 'whale' ? ANIMS.puff : win.size === 'dolphin' ? ANIMS.splash : ANIMS.bounce;
    perform({ left: act, cues: [] });
    sfx.play('win');
    haptics.success();
    celebrate(win.size === 'minnow' ? 'stars' : 'confetti');
    if (win.size !== 'whale') return;
    const again = setTimeout(() => celebrate('stars'), 400);
    return () => clearTimeout(again);
  }, [win.size, perform]);
  return (
    <Screen
      title="Share a win" padded={false} back={() => nav.go('/', { replace: true })}
      footer={(
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secondary" onClick={() => nav.go('/wins', { replace: true })}>See the shelf</Button>
          <Button onClick={() => nav.go('/', { replace: true })}>Done</Button>
        </div>
      )}
    >
      <Water className="grid h-[clamp(11rem,30dvh,18rem)] place-items-end justify-center pb-4"><Performer member={me} side="left" size={148} playing={playing} mood="excited" /></Water>
      <div className="flex flex-1 flex-col items-center gap-4 px-6 pb-8 pt-6 text-center">
        <h2 className="font-display text-2xl font-semibold leading-tight text-ink" role="status">{selfLine(win.size, id, rng)}</h2>
        <motion.div initial={reduced ? { opacity: 0 } : { y: -60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={reduced ? { duration: 0.2 } : { type: 'spring', stiffness: 260, damping: 14, delay: 0.35 }}>
          <Trophy size={win.size} variant={win.trophy} px={132} />
        </motion.div>
        <div aria-hidden="true" className="-mt-4 h-2.5 w-44 rounded-pill bg-line-strong/60 shadow-card" />
        <p className="font-display text-xl leading-snug text-ink [overflow-wrap:anywhere]">“{win.text}”</p>
        <p className="text-ink-2">{fill(COPY.onTheShelf, { name: partnerName })}</p>
      </div>
    </Screen>
  );
}
