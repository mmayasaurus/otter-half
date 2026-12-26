// Work that has to go on whichever screen is open: handing in finished runs, confirming a meet, tidying up.
import { useEffect } from 'react';
import { link } from '@/core/nav';
import { useConnection, usePartner } from '@/core/sdk';
import type { Doc } from '@/core/sdk';
import { DuoError, useHintGifts, useSealedRound } from '@/kits/word-duo-kit';
import { NOTICE } from './copy';
import { MODULE_ID } from './game';
import { crossingOfMail, resultOf } from './rules';
import type { Run, VersusResult, VersusRound } from './rules';
import {
  KEY, clearNotice, countCrossing, dropRun, dropTrail, endMeet, finishMail, mailOver, mailRunId, report, setFlags, versusRunId,
} from './store';
import type { Mail, MailHandle, MeetView, RoundNews } from './store';

/** Things this phone is in the middle of handing in: an effect may run twice. */
const busy = new Set<string>();
function once(key: string, work: () => Promise<unknown>): void {
  if (busy.has(key)) return;
  busy.add(key);
  work().catch((error: unknown) => {
    if (!(error instanceof DuoError)) report(`${key} not handed in`)(error);
  }).finally(() => busy.delete(key));
}

export function RoundKeeper({ doc, run, letter, onNews }: { doc: Doc<VersusRound>; run: Run | undefined; letter: 'a' | 'b'; onNews: (id: string, news: RoundNews) => void }): null {
  const { id, data } = doc;
  const { round, submit } = useSealedRound<VersusResult>(MODULE_ID, id, { notify: { ...NOTICE.reveal, link: link(MODULE_ID, `/v/${id}`) } });
  const gifts = useHintGifts(MODULE_ID, `v.${id}`).unopened;
  const { loading, myDone } = round;
  const closed = data.closedAt !== undefined;
  useEffect(() => {
    if (!loading) onNews(id, { sealed: round, gifts });
  }, [id, loading, round, gifts, onNews]);

  useEffect(() => {
    if (loading || !run) return;
    if (myDone || closed) {
      dropRun(versusRunId(id, letter));
      return;
    }
    if (!run.end) return;
    const result = resultOf(run);
    once(`round ${id}`, async () => {
      await submit(result);
      setFlags(id, { doneAt: result.endedAt });
      clearNotice(KEY.versus(id));
      if (result.crossed) countCrossing(result.steps, data.x.par);
    });
  }, [loading, run, myDone, closed, id, letter, submit, data.x.par]);
  return null;
}

export function MailKeeper({ mail, handle, run, onGifts }: { mail: Mail; handle: MailHandle; run: Run | undefined; onGifts: (id: string, unopened: number) => void }): null {
  const partner = usePartner();
  const gifts = useHintGifts(MODULE_ID, `m.${mail.id}`).unopened;
  const over = mailOver(mail);
  useEffect(() => onGifts(mail.id, over ? 0 : gifts), [mail.id, over, gifts, onGifts]);
  useEffect(() => {
    if (!run) return;
    if (over) dropRun(mailRunId(mail.id));
    else if (run.end) once(`mail ${mail.id}`, () => finishMail(handle, mail, crossingOfMail(mail.pub), run, partner));
  }, [run, over, mail, handle, partner]);
  return null;
}

export function MeetKeeper({ meet }: { meet: MeetView }): null {
  const { online } = useConnection();
  const { id, settled, side, near, far } = meet;
  const due = !meet.data.done && (meet.now.met || meet.now.spent);
  const moves = near.length + far.length;
  useEffect(() => {
    if (online && due) once(`meet ${id}.${moves}`, () => endMeet(id, false));
  }, [online, due, id, moves]);
  const mine = side === 'n' ? near.length : far.length;
  useEffect(() => {
    if (settled && mine > 0) dropTrail(id, side);
  }, [settled, mine, id, side]);
  return null;
}

