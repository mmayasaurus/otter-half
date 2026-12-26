// The content of a float card, block by block. The reveal plays the blocks one after another, a saved card shows them
// all; both are built here from the same reading, so two phones and two visits can never disagree.
import { useState } from 'react';
import type { ReactNode } from 'react';
import { useFeature } from '@/core/registry';
import { useNav } from '@/core/nav';
import { Button, Card } from '@/core/ui';
import { FollowUp, PartnerOtter, RevealStage, TalkingOverlay } from '@/kits/party-stage-kit';
import type { Who } from '@/kits/party-stage-kit';
import { LinePair } from '../components/LinePair';
import { Said } from '../components/Said';
import { FUZZY_TITLE, useLater } from '../hooks/useCards';
import { chatsOf, driftText, monthOf, pairings, sharesOf } from '../logic/compare';
import type { Pairing } from '../logic/compare';
import { discoveriesOf, fuzzyChats, shownOf } from '../logic/fuzzies';
import type { FuzzyChat } from '../logic/fuzzies';
import { lineText, openerOf, placedLines } from '../logic/score';
import { lineAria, listOf, storyLine } from '../logic/words';
import type { FuzzyQuiz, LineQuiz, Quiz, Reading, Warm } from '../types';
import { FuzzyPanel } from './FuzzyPanel';

export interface Beat {
  id: 'pop' | 'lines' | 'shares' | `chat${number}` | 'try';
  /** The one sentence a screen reader hears when this beat arrives. */
  said: string;
  render: (motion: 'pop' | 'still') => ReactNode;
}
export interface CardModel { title: string; text: string; beats: Beat[]; pairs: Pairing[] }

const Heading = ({ children }: { children: ReactNode }) => <h2 className="font-display text-[1.3125rem] font-semibold leading-tight text-ink">{children}</h2>;

export function Opener({ title, text }: { title: string; text: string }) {
  return (
    <div className="py-1 text-center">
      <h2 data-card-title="" className="font-display text-[1.75rem] font-semibold leading-tight text-ink">{title}</h2>
      {text ? <p data-card-opener="" className="mx-auto max-w-[24rem] pt-2 text-[1.0625rem] leading-snug text-ink-2">{text}</p> : null}
    </div>
  );
}

/** One difference: both answers side by side, then something to say about it. */
function Talk(p: { label: string; nudge: string; children?: ReactNode }) {
  const later = useLater();
  const [talking, setTalking] = useState(false);
  const line = storyLine(p.label, p.nudge);
  return (
    <div className="flex flex-col gap-3">
      {p.children}
      <FollowUp text={p.nudge} laterDone={later.has(line)} onTellMeLater={() => later.add(line)} onTalking={() => setTalking(true)} />
      {talking ? <TalkingOverlay onResume={() => setTalking(false)} /> : null}
    </div>
  );
}

function LineTalk({ pair, me, other, still }: { pair: Pairing; me: Who; other: Who; still: boolean }) {
  return (
    <div data-chat={pair.q.id} className={still ? undefined : 'hwf-postcard'}>
      <Talk label={pair.q.label} nudge={pair.q.nudge}>
        <h3 className="text-[1.0625rem] font-extrabold leading-snug text-ink">{pair.q.label}</h3>
        <RevealStage me={me} partner={other} verdict="none" instant={still} left={<Said q={pair.q} a={pair.a.a} note={pair.a.note} />} right={<Said q={pair.q} a={pair.b.a} note={pair.b.note} />} />
      </Talk>
    </div>
  );
}

export function lineCard(quiz: LineQuiz, reading: Reading, me: Who, other: Who, earlier?: Reading): CardModel {
  const lines = placedLines(quiz, reading.places, me.id, other.id);
  const { title, text } = openerOf(quiz, lines);
  const pairs = pairings(quiz, reading.answers, me.id, other.id);
  const shares = sharesOf(pairs);
  const chats = chatsOf(pairs);
  const month = earlier ? monthOf(earlier.at, reading.at) : '';
  const tryLine = quiz.tries.find((t) => t.id === reading.tryId)?.text;
  const placed = lines.filter((l) => l.spots);

  const beats: Beat[] = [
    { id: 'pop', said: `${title}. ${text}`, render: () => <Opener title={title} text={text} /> },
    {
      id: 'lines',
      said: placed.length ? placed.map((l) => lineAria(l.line, [{ name: me.name, spot: l.spots![me.id]! }, { name: other.name, spot: l.spots![other.id]! }])).join(' ') : 'No line had enough to go on this time.',
      render: (motion) => (
        <div className="flex flex-col gap-3">
          {lines.map((l) => {
            const before = earlier?.places[l.line.id];
            const drift = driftText(l, before, me, other, month);
            const marker = (who: Who) => ({ who, spot: l.spots![who.id]!, ...(drift && before ? { before: before[who.id] } : {}) });
            return (
              <Card key={l.line.id}>
                <LinePair line={l.line} markers={l.spots ? [marker(me), marker(other)] : []} drift={motion === 'pop'} />
                <p data-line-text={l.line.id} className="pt-2 text-[1rem] leading-snug text-ink">{lineText(l, me, other)}</p>
                {drift ? <p data-drift={l.line.id} className="pt-2 text-[0.9375rem] font-bold leading-snug text-ink-2">{drift}</p> : null}
              </Card>
            );
          })}
        </div>
      ),
    },
  ];
  if (shares.length) {
    beats.push({
      id: 'shares', said: `Things you share. ${shares.map((s) => s.text).join('. ')}.`,
      render: () => (
        <Card tone="good">
          <Heading>Things you share</Heading>
          <ul data-shares="" className="m-0 flex list-none flex-col gap-2 p-0 pt-3">{shares.map((s) => <li key={s.id} className="text-[1rem] font-semibold leading-snug text-ink">{s.text}</li>)}</ul>
        </Card>
      ),
    });
  }
  chats.forEach((pair, i) => beats.push({
    id: `chat${i}`, said: `Worth a chat: ${pair.q.label}.`,
    render: (motion) => (
      <div className="flex flex-col gap-3">
        {i === 0 ? <Heading>Worth a chat</Heading> : null}
        <LineTalk pair={pair} me={me} other={other} still={motion === 'still'} />
      </div>
    ),
  }));
  if (!chats.length && pairs.length) {
    const text2 = 'You landed side by side on nearly everything this time.';
    beats.push({ id: 'chat0', said: text2, render: () => <div className="flex flex-col gap-2"><Heading>Worth a chat</Heading><p className="text-[1rem] leading-snug text-ink">{text2}</p></div> });
  }
  beats.push({ id: 'try', said: `Try this week. ${tryLine ?? ''}`, render: () => (tryLine ? <TryThis texts={[{ text: tryLine }]} /> : null) });
  return { title, text, beats, pairs };
}

export function TryThis({ texts }: { texts: { who?: Who; text: string }[] }) {
  return (
    <Card tone="accent">
      <Heading>Try this week</Heading>
      <div data-try="" className="flex flex-col gap-3 pt-3">
        {texts.map((t) => (
          <div key={t.who?.id ?? 'both'} className="flex items-start gap-3">
            {t.who ? <PartnerOtter who={t.who} size={36} silent /> : null}
            <p className="min-w-0 text-[1.0625rem] font-semibold leading-snug text-ink">{t.who ? <span className="block text-[0.875rem] font-bold text-ink-2">{t.who.name}</span> : null}{t.text}</p>
          </div>
        ))}
      </div>
    </Card>
  );
}

// ---- Warm Fuzzies ----------------------------------------------------------------------------------------------

const NOBODY: Warm = { top: [] };

export function fuzzyCard(quiz: FuzzyQuiz, reading: Reading, me: Who, other: Who): CardModel {
  const warm = reading.warm ?? {};
  const mine = warm[me.id] ?? NOBODY;
  const theirs = warm[other.id] ?? NOBODY;
  const text = (id: string): string => quiz.gestures.find((g) => g.id === id)?.text ?? '';
  const chats = fuzzyChats({ [me.id]: mine, [other.id]: theirs }).filter((c) => text(c.gesture));
  const tryOf = (who: Who, w: Warm, partner: Warm) => {
    const idea = quiz.gestures.find((g) => g.id === w.tryId)?.tryText ?? (partner.top.length ? undefined : partner.own && `In their own words: “${partner.own}”`);
    return idea ? [{ who, text: idea }] : [];
  };
  const tries = [...tryOf(me, mine, theirs), ...tryOf(other, theirs, mine)];
  const opener = "What each of you loves to receive, straight from the otter's mouth.";
  const beats: Beat[] = [
    { id: 'pop', said: `${FUZZY_TITLE} ${opener}`, render: () => <Opener title={FUZZY_TITLE} text={opener} /> },
    {
      id: 'lines',
      said: [[me, mine], [other, theirs]].map(([w, x]) => {
        const shown = shownOf(x as Warm).map(text).filter(Boolean);
        return shown.length ? `${(w as Who).name}: ${listOf(shown)}.` : `${(w as Who).name}: nothing here quite hit the spot.`;
      }).join(' '),
      render: (motion) => (
        <div className="flex flex-col gap-3">
          <FuzzyPanel quiz={quiz} who={me} partner={other} warm={mine} guesses={theirs} still={motion === 'still'} />
          <FuzzyPanel quiz={quiz} who={other} partner={me} warm={theirs} guesses={mine} still={motion === 'still'} />
        </div>
      ),
    },
    ...chats.map((c, i): Beat => {
      const who = c.whose === me.id ? me : other;
      return { id: `chat${i}`, said: `Worth a chat: ${text(c.gesture)}.`, render: (motion) => (
        <div className="flex flex-col gap-3">
          {i === 0 ? <Heading>Worth a chat</Heading> : null}
          <FuzzyTalk quiz={quiz} chat={c} who={who} fresh={discoveriesOf(warm[c.whose]!, c.whose === me.id ? theirs : mine).includes(c.gesture)} still={motion === 'still'} />
        </div>
      ) };
    }),
    { id: 'try', said: tries.length ? `Try this week. ${tries.map((t) => `${t.who.name}: ${t.text}`).join(' ')}` : 'That is the whole card.', render: () => (
      <div className="flex flex-col gap-3">{tries.length ? <TryThis texts={tries} /> : null}<CareMenuLink /></div>
    ) },
  ];
  return { title: FUZZY_TITLE, text: opener, beats, pairs: [] };
}

function FuzzyTalk(p: { quiz: FuzzyQuiz; chat: FuzzyChat; who: Who; fresh: boolean; still: boolean }) {
  const g = p.quiz.gestures.find((x) => x.id === p.chat.gesture)!;
  return (
    <div data-chat={g.id} className={p.still ? undefined : 'hwf-postcard'}>
      <Talk label={g.text} nudge={g.nudge}>
        <Card tone={p.fresh ? 'pearl' : undefined}>
          <div className="flex items-center gap-3">
            <PartnerOtter who={p.who} size={44} silent />
            <div className="min-w-0"><p className="text-[0.875rem] font-bold text-ink-2">{p.who.name}</p><p className="text-[1.0625rem] font-bold leading-snug text-ink">{g.text}</p></div>
          </div>
        </Card>
      </Talk>
    </div>
  );
}

/** Only when Together's Care Menu is installed. */
function CareMenuLink() {
  const { feature } = useFeature('us-care-menu');
  const nav = useNav();
  return feature ? <Button variant="ghost" block onClick={() => nav.open('us-care-menu')}>Go further with the Care Menu</Button> : null;
}

export function modelOf(quiz: Quiz, reading: Reading, me: Who, other: Who, earlier?: Reading): CardModel {
  return quiz.kind === 'fuzzies' ? fuzzyCard(quiz, reading, me, other) : lineCard(quiz, reading, me, other, earlier);
}
