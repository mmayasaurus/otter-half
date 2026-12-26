// One person's warmers. A low rating or a guess that missed never reaches this component: the card does not hold it.
import { useEffect } from 'react';
import { Check, Sprout } from 'lucide-react';
import { Card } from '@/core/ui';
import { FollowUp, PartnerOtter, partySfx } from '@/kits/party-stage-kit';
import type { Who } from '@/kits/party-stage-kit';
import { useLater } from '../hooks/useCards';
import { discoveriesOf, shownOf } from '../logic/fuzzies';
import { storyLine } from '../logic/words';
import type { FuzzyQuiz, Warm } from '../types';

export function FuzzyPanel(p: { quiz: FuzzyQuiz; who: Who; partner: Who; warm: Warm; guesses: Warm; still: boolean }) {
  const { quiz, who, partner, warm, guesses } = p;
  const later = useLater();
  const shown = shownOf(warm);
  const fresh = discoveriesOf(warm, guesses);
  const all = warm.top.length === quiz.gestures.length;
  const question = 'Nothing here quite hit the spot. What would?';
  const line = storyLine(who.name, question);
  const chime = !p.still && fresh.length > 0;
  useEffect(() => { if (chime) partySfx.discovery(); }, [chime]);
  const more = warm.top.slice(shown.length);
  const spotted = (id: string): boolean => Boolean(guesses.guess?.includes(id));

  return (
    <Card data-warm-of={who.id}>
      <div className="flex items-center gap-3">
        <PartnerOtter who={who} size={44} silent mood={p.still ? 'idle' : 'delighted'} />
        <h3 className="min-w-0 font-display text-[1.1875rem] font-semibold leading-tight text-ink [overflow-wrap:anywhere]">What melts {who.name}</h3>
      </div>
      {shown.length ? (
        <ul className="m-0 flex list-none flex-col gap-3 p-0 pt-3">
          {shown.map((id) => (
            <li key={id} data-warmer={id}>
              <p className="text-[1rem] font-bold leading-snug text-ink">{quiz.gestures.find((g) => g.id === id)?.text}</p>
              {spotted(id) ? <Tag icon="check" text={`${partner.name} spotted this one.`} /> : fresh.includes(id) ? <Tag icon="sprout" text="New discovery" /> : null}
            </li>
          ))}
          {all ? <li className="text-[1rem] font-semibold text-ink-2">Honestly? All ten.</li> : more.length ? <li className="text-[1rem] font-semibold text-ink-2">and a few more</li> : null}
        </ul>
      ) : <div className="pt-3"><FollowUp text={question} laterDone={later.has(line)} onTellMeLater={() => later.add(line)} /></div>}
      {/* A guess can also land on one of the few that are not listed. */}
      {more.filter(spotted).map((id) => <div key={id} className="pt-3"><p className="text-[1rem] font-bold leading-snug text-ink">{quiz.gestures.find((g) => g.id === id)?.text}</p><Tag icon="check" text={`${partner.name} spotted this one.`} /></div>)}
      {warm.own ? <p className="pt-3 text-[1rem] leading-snug text-ink [overflow-wrap:anywhere]">And in {who.name}'s words: “{warm.own}”</p> : null}
    </Card>
  );
}

function Tag({ icon, text }: { icon: 'check' | 'sprout'; text: string }) {
  const Icon = icon === 'check' ? Check : Sprout;
  return (
    <p className={`mt-1 inline-flex items-center gap-1.5 rounded-pill px-2.5 py-1 text-[0.8125rem] font-extrabold leading-tight text-ink ${icon === 'check' ? 'bg-good-soft' : 'bg-pearl-soft'}`}>
      <Icon size={14} strokeWidth={3} aria-hidden="true" className={icon === 'check' ? 'text-good' : 'text-pearl'} />{text}
    </p>
  );
}
