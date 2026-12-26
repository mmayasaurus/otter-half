// The home card (spec 3.11): the first thing that applies, in one line. It never loads the dictionary.
import { useEffect } from 'react';
import { useMatches } from '@/core/match';
import { useNav } from '@/core/nav';
import { useCollection, usePartner } from '@/core/sdk';
import { sweepMail, usePuzzleMail } from '@/kits/word-duo-kit';
import { banks } from './copy';
import { MODULE_ID, game } from './game';
import type { Flags, LadderPub, LadderSecret, VersusRound } from './rules';
import { COLL, mailOver, report, useLetter } from './store';

export default function Widget() {
  const nav = useNav();
  const partner = usePartner();
  const letter = useLetter();
  const { active } = useMatches(game);
  const rounds = useCollection<VersusRound>(COLL.rounds).docs;
  const flags = useCollection<Flags>(COLL.flags).docs;
  const { inbox } = usePuzzleMail<LadderPub, LadderSecret>(MODULE_ID);
  useEffect(() => {
    sweepMail(MODULE_ID).catch(report('mail not swept'));
  }, []);
  const relay = partner && active.find((m) => m.myTurn);
  const done = new Set(flags.filter((d) => d.data.doneAt !== undefined).map((d) => d.id));
  const round = partner && rounds.find((d) => d.data.closedAt === undefined && !done.has(`${d.id}.${letter}`));
  const mail = partner && inbox.find((m) => !mailOver(m));
  const [text, path] = relay ? [`Your stone: ${banks(relay.data.state.x)}`, `/m/${relay.id}`]
    : round ? ['A crossing is waiting', `/v/${round.id}`]
      : mail ? ['A crossing is waiting', `/mail/${mail.id}`]
        : ['Practise a crossing', '/solo'];
  return (
    <button type="button" onClick={() => nav.open(MODULE_ID, path)} className="flex min-h-11 w-full items-center gap-3 text-left">
      <span aria-hidden="true" className="grid size-10 flex-none place-items-center rounded-control bg-tone-soft text-xl">🪨</span>
      <span className="min-w-0 flex-1 leading-snug font-bold text-ink">{text}</span>
    </button>
  );
}
