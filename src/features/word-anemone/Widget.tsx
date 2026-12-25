// "Today's ring" on the home screen. Reads documents only: no dictionary, so it costs next to nothing.
import { useEffect, useState } from 'react';
import { useNav } from '@/core/nav';
import { useCollection, useDoc } from '@/core/sdk';
import { Card } from '@/core/ui';
import { sweepMail, usePuzzleMail, useRaftDay } from '@/kits/word-duo-kit';
import { DAILY_COLL, MODULE, dailyKey, foundColl } from './config';
import { MiniRing } from './components/AnemoneRing';
import { copy } from './data/copy';
import { rankName } from './data/ranks';
import { readLocal } from './hooks/local';
import { warn } from './hooks/report';
import { usePeople } from './hooks/usePeople';
import type { Seen } from './hooks/useSeen';
import { legalFinds, tideOf } from './logic/score';
import type { FoundDoc, GiftPub, GiftSecret, RingPayload } from './types';
import './anemone.css';

export default function Widget() {
  const nav = useNav();
  const people = usePeople();
  const { dayKey } = useRaftDay();
  const ringKey = dailyKey(dayKey);
  const { data } = useDoc<{ payload?: RingPayload }>(DAILY_COLL, ringKey);
  const { docs } = useCollection<FoundDoc>(foundColl(ringKey));
  const mail = usePuzzleMail<GiftPub, GiftSecret>(MODULE);
  const [seen, setSeen] = useState<Seen | null>(null);
  useEffect(() => {
    let alive = true;
    void readLocal<Seen>('seen', ringKey).then((saved) => alive && setSeen(saved ?? { rank: 1, at: 0 }));
    // A maker's phone hands over the word and note of a solved ring as soon as the app is open.
    sweepMail(MODULE).catch(warn('finished rings were not looked after'));
    return () => {
      alive = false;
    };
  }, [ringKey]);

  const ring = data?.payload;
  const gift = mail.inbox.find((m) => m.status === 'sent');
  let line: string = copy.widgetFresh;
  if (ring) {
    const finds = legalFinds(docs.filter((d) => !d.pending).map((d) => d.data), ring.letters);
    if (finds.length > 0) {
      const tide = tideOf(finds, ring.maxScore, { joint: [people.me.id, people.partner?.id ?? null] });
      const partner = people.partner;
      const news = partner && seen ? finds.filter((f) => f.by === partner.id && f.at > seen.at).length : 0;
      line = `${rankName(tide.rank)} · ${partner && news > 0 ? copy.widgetSince(partner.name, news) : copy.words(finds.length)}`;
    }
  }
  return (
    <Card onClick={() => (gift ? nav.open(MODULE, `/ring/${gift.id}`) : nav.open(MODULE))} padded="sm">
      <span className="flex items-center gap-3 text-left">
        <MiniRing letters={ring?.letters ?? ''} size={76} className="flex-none" />
        <span className="min-w-0">
          <span className="block font-display text-lg text-ink">{gift ? copy.widgetGift(people.nameOf(gift.from)) : copy.todaysRing}</span>
          <span className="block text-sm text-ink-2">{line}</span>
        </span>
      </span>
    </Card>
  );
}
