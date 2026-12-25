// A game that is over: what we did together, never who did more.
import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { celebrate, sfx, useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import { useConnection, useMe, type Member } from '@/core/sdk';
import { leaveTo, useFinishReceipt } from '@/kits/party-play-kit';
import { HostLine, SessionShell, SummaryCard } from '@/kits/party-stage-kit';
import { line } from '../lines';
import { memory } from '../memory';
import type { Extra, Row } from '../model';
import { useFaces } from '../parts/cards';
import { Review } from '../parts/Review';
import { finishGame } from '../store';
import { summaryLines } from '../view';

export function Summary({ row, drifted, partner, extras }: { row: Row; drifted: boolean; partner: Member; extras: ReadonlyMap<string, Extra> }) {
  const nav = useNav();
  const me = useMe();
  const still = useReducedMotion();
  const { online } = useConnection();
  const { state, config, players } = row.match;
  const receipt = useFinishReceipt(row.id);
  const [paidBefore] = useState(receipt !== undefined);
  const faces = useFaces(state.log);

  const latest = useRef(row);
  useEffect(() => { latest.current = row; });
  useEffect(() => { if (online) void finishGame(latest.current, me.id); }, [online, row.id, me.id]);

  // The fanfare belongs to the moment a game ends, not to looking at it again.
  const paid = receipt !== undefined && !paidBefore;
  const cheered = useRef(false);
  useEffect(() => {
    if (!paid || cheered.current) return;
    cheered.current = true;
    sfx.play('success');
    if (receipt.shells > 0 || receipt.pearls > 0) celebrate('shells');
  }, [paid, receipt]);

  const { launch } = config;
  const earlier = state.n - state.log.length;
  const again = () => {
    memory.first = players[0] === me.id ? 'partner' : 'me';
    nav.go('/start');
  };
  return (
    <SessionShell title="Dare or Share" me={me} partner={partner} onExit={nav.back}>
      <HostLine text={line('wrap', row.id)} />
      <SummaryCard title={drifted ? 'This game drifted off.' : 'Cards down.'} lines={state.n > 0 ? summaryLines(state) : ['It never got its first card.']}
        rewards={receipt ? { shells: receipt.shells, pearls: receipt.pearls } : undefined}
        primary={launch ? { label: 'Back to Moonpath', onPress: () => leaveTo(launch.returnTo) } : { label: 'Play again', onPress: again }}
        secondary={{ label: 'Back to the Sandbar', onPress: () => nav.open('party-sandbar') }} />
      {state.log.length > 0 ? (
        <section aria-label="The cards we played" className="flex flex-col gap-3">
          {earlier > 0 ? <p className="px-1 text-sm font-semibold text-ink-2">+ {earlier} earlier {earlier === 1 ? 'card' : 'cards'}</p> : null}
          {state.log.map((e, i) => (
            <motion.div key={e.n} initial={paidBefore || still || i > 7 ? false : { opacity: 0, y: -30 - i * 24, rotate: i % 2 ? 7 : -7 }} animate={{ opacity: 1, y: 0, rotate: 0 }}
              transition={{ delay: i * 0.05, duration: 0.35, ease: 'easeOut' }}>
              <Review row={row} entry={e} shown={faces(e.cardId)} extra={extras.get(`${row.id}.${e.n}`)} me={me} partner={partner} stamps="ask" />
            </motion.div>
          ))}
          {state.log.some((e) => e.blobId) ? <p className="px-1 text-sm text-ink-2">Dare photos stay for 30 days.</p> : null}
        </section>
      ) : null}
    </SessionShell>
  );
}
