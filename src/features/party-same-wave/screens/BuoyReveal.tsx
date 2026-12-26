// The buoy comes up (spec 3.8). One line, the same picture on both phones.
import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Sparkles } from 'lucide-react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { now } from '@/core/sdk';
import { FollowUp, PartnerOtter, PromptCard, RevealStage, TalkingOverlay, partySfx, popDelay } from '@/kits/party-stage-kit';
import type { OtterMood, Who } from '@/kits/party-stage-kit';
import { BuoyLine } from '../components/BuoyLine';
import { bandCaption } from '../content/lines';
import { packTitle } from '../deck';
import type { Later } from '../hooks/useLater';
import { BAND_NAMES, scoreLine } from '../logic/score';
import type { BandId } from '../logic/score';
import { apartText, positionText, revealText } from '../logic/text';
import type { BuoyRow } from '../logic/types';

const LIVE_DELAY_MS = 300;
const MOODS: Record<BandId, OtterMood> = { on: 'delighted', wake: 'smug', ripple: 'idle', open: 'curious' };
export const BAND_TONE: Record<BandId, string> = { on: 'bg-good-soft', wake: 'bg-primary-soft', ripple: 'bg-surface-2', open: 'bg-pearl-soft' };

/** The stage mounts what is inside it in the very frame it pops: that is the moment the buoy starts to rise. */
function PopSignal({ onPop }: { onPop: () => void }) {
  const latest = useRef(onPop);
  latest.current = onPop;
  useEffect(() => latest.current(), []);
  return null;
}

function Spot({ what, pos }: { what: string; pos: number }) {
  return (
    <p className="text-center leading-tight">
      <span className="nums block font-display text-3xl font-semibold">{pos}</span>
      <span className="mt-1 block text-sm font-bold text-ink-2">{what}</span>
    </p>
  );
}

function ring(band: BandId): void {
  if (band === 'on') {
    sfx.tone(880, 0.5, { type: 'triangle', volume: 0.7 });
    sfx.tone(1175, 0.7, { type: 'triangle', volume: 0.6, delay: 0.16 });
    partySfx.twin();
    haptics.success();
  } else if (band === 'open') {
    sfx.play('splash', { pitch: 0.7 });
    partySfx.discovery();
  } else sfx.play('splash', { volume: band === 'wake' ? 0.8 : 0.5 });
}

export function BuoyReveal(p: {
  row: BuoyRow & { clue: string; mark: number }; index: number; seed: string; pack: string | undefined; me: Who; other: Who; iGave: boolean;
  live: boolean; sealedAt: number; followUp?: { text: string } & Later; onSeen: () => void;
}) {
  const { row, me, other, iGave } = p;
  const reduced = useReducedMotion();
  const [delay] = useState(() => (p.live ? LIVE_DELAY_MS : popDelay(p.sealedAt, now())));
  const [up, setUp] = useState(false);
  const [settled, setSettled] = useState(false);
  const [talking, setTalking] = useState(false);
  const { band, points, d } = scoreLine(row.target, row.mark);
  const giver = iGave ? me : other;
  const guesser = iGave ? other : me;
  const author = row.authorId === me.id ? me : row.authorId !== undefined && row.authorId === other.id ? other : undefined;
  const mark = { what: iGave ? `${other.name}'s marker` : 'Your marker', pos: row.mark };
  const buoy = { what: iGave ? 'Your buoy' : `${other.name}'s buoy`, pos: row.target };
  const [left, right] = iGave ? [buoy, mark] : [mark, buoy];
  const spoken = (s: { what: string; pos: number }): string => `${s.what} at ${positionText(s.pos, row.left, row.right)}`;

  const { onSeen } = p;
  const seen = useRef(false);
  useEffect(() => {
    if (!settled || seen.current) return;
    seen.current = true;
    onSeen();
  }, [settled, onSeen]);

  return (
    <>
      <motion.div animate={settled && author && !reduced ? { rotate: [0, -2, 2, -1, 0] } : { rotate: 0 }} transition={{ duration: 0.7 }}>
        <PromptCard size="md" text={`“${row.clue}”`} {...(up && author ? { from: author } : { eyebrow: up || p.pack ? packTitle(p.pack) : 'Same Wave' })} note={iGave ? 'Your clue' : `${giver.name}'s clue`} />
      </motion.div>
      <BuoyLine left={row.left} right={row.right} marker={row.mark} who={guesser} {...(up ? { target: row.target, showRings: true, breach: true } : {})} />
      {up ? (
        <motion.div data-band={band} initial={reduced ? { opacity: 0 } : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, delay: reduced ? 0 : 0.35 }}
          className={`flex items-center gap-3 rounded-card px-4 py-3 text-ink ${BAND_TONE[band]}`}>
          <PartnerOtter who={other} mood={MOODS[band]} size={48} silent />
          <div className="min-w-0 flex-1">
            <p className="font-display text-xl font-semibold leading-tight">{BAND_NAMES[band]} · {points}</p>
            <p className="nums mt-0.5 flex items-center gap-1.5 text-[0.9375rem] font-bold leading-snug text-ink-2">
              {d === 0 ? <Sparkles size={17} aria-hidden="true" className="text-accent" /> : null}{apartText(d)}
            </p>
          </div>
        </motion.div>
      ) : null}
      <RevealStage me={me} partner={other} verdict="none" caption={bandCaption(p.seed, p.index, band)} delayMs={delay} onDone={() => setSettled(true)}
        answers={{ me: spoken(left), partner: spoken(right) }}
        left={<><PopSignal onPop={() => { setUp(true); ring(band); }} /><Spot {...left} /></>} right={<Spot {...right} />} />
      {settled ? <p className="px-1 text-center text-sm leading-snug text-ink-2">{revealText(row, iGave ? 'You' : giver.name, iGave ? guesser.name : 'You')}</p> : null}
      {settled && p.followUp ? (
        <FollowUp text={p.followUp.text} onTellMeLater={p.followUp.onTellMeLater} laterDone={p.followUp.done} onTalking={() => setTalking(true)} />
      ) : null}
      {talking ? <TalkingOverlay onResume={() => setTalking(false)} /> : null}
    </>
  );
}
