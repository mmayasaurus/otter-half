// Hands a daily played offline over to the shared session: open or join it, then lock in the kept answers in order.
import { useEffect, useRef } from 'react';
import { useConnection, usePartner, useSpace } from '@/core/sdk';
import { day, useToday } from '@/core/services';
import { notifyPartner, useSealedAll, useSealedStep, useSession } from '@/kits/party-play-kit';
import { DAILY_N, DAILY_OPEN_DAYS, MODULE_ID } from '../config';
import { openDailySession } from '../hooks/deal';
import { later } from '../hooks/quiet';
import { useCarried, type Carried } from '../hooks/useCarried';
import { dailyId, useTriviaSessions } from '../hooks/useTriviaSessions';
import type { TriviaAnswer } from '../logic/types';

export function CarryDaily() {
  const { all: [carried], carry } = useCarried();
  const { online } = useConnection();
  return carried && online ? <Handover key={carried.day} carried={carried} done={() => carry(carried.day, null)} /> : null;
}

function Handover({ carried, done }: { carried: Carried; done: () => void }) {
  const space = useSpace();
  const partner = usePartner();
  const today = useToday();
  const { tidy } = useTriviaSessions();
  const id = dailyId(carried.day);
  const { status, session } = useSession(id);
  const { mine } = useSealedAll<TriviaAnswer>(id);
  const have = new Set(mine.map((s) => s.step));
  const next = carried.answers.findIndex((_, i) => !have.has(i));
  const { seal } = useSealedStep<TriviaAnswer>(id, Math.max(0, next));
  const tooOld = day.diff(carried.day, today) > DAILY_OPEN_DAYS;
  const partnerDone = !!partner && (session?.sealed[partner.id]?.length ?? 0) === DAILY_N;
  const sent = useRef(false);

  useEffect(() => {
    if (status === 'loading') return;
    if (status === 'missing') {
      // A day nobody opened in time stays closed, for both of us.
      if (tooOld) { done(); return; }
      void tidy().then(() => openDailySession(space, carried.day)).catch(later('opening the six played offline'));
      return;
    }
    if (next === -1) {
      if (sent.current && partner && mine.length === DAILY_N) {
        void notifyPartner({ id, moduleId: MODULE_ID }, partnerDone ? 'reveal' : 'waiting',
          partnerDone ? 'A Trivia Tides result is ready to pop.' : "Today's Daily Six is ready when you are.").catch(later('a notice'));
      }
      done();
      return;
    }
    if (session!.status !== 'collecting') { done(); return; }
    sent.current = true;
    void seal(carried.answers[next]!).catch(later('handing over an answer'));
    // One step per change: the session appears, then each answer in turn.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, next, session?.status, tooOld]);
  return null;
}
