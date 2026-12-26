// The opened day: both answers side by side, ways to respond, and everything you can do with a pair afterwards.
import { useEffect, useRef, useState } from 'react';
import type { ReactElement, ReactNode } from 'react';
import { RotateCcw, Star } from 'lucide-react';
import { celebrate } from '@/core/fx';
import { Badge, Button, Card, Chip, Currency, Menu, Row } from '@/core/ui';
import { ThreadButton } from '@/kits/us-common-kit';
import type { Prompt } from '@/kits/us-prompt-kit';
import { ResponseTray, SaveForLaterButton, markTalked, useTalkLater } from '@/kits/us-seal-kit';
import { HoldingPaws } from '../art';
import { BOTH_IN_PERSON, LINES, MILESTONE_LINES, PLAIN_REVEAL, REVEAL_CAPTIONS } from '../copy';
import { effectiveMark, pickLine } from '../logic';
import { dayRef } from '../model';
import type { TideDay } from '../model';
import type { Sides } from '../pairs';
import { markDayTalked, neutral } from '../store';
import { useTide } from '../tide';
import { AnswerBody, EmptySide } from './Answer';

export function Opened({ day, prompt, sides, justOpened, busy, composer, onStar, onTakeBack, onAgain, onTalked }: {
  day: TideDay; prompt: Prompt; sides: Sides; justOpened: boolean; busy: boolean;
  /** the input for writing mine again; it takes the place of my empty side */
  composer?: ReactNode;
  onStar(on: boolean): void; onTakeBack(): void; onAgain?(): void; onTalked(work: () => Promise<void>): void;
}): ReactElement {
  const { me, partner } = useTide();
  const talkLater = useTalkLater('in-person');
  const heading = useRef<HTMLDivElement>(null);
  const [said, setSaid] = useState('');
  const swim = day.depth >= 3;
  const ref = dayRef(day.day, neutral(day.promptText));
  useParty(day, justOpened);

  useEffect(() => {
    if (!justOpened) return;
    heading.current?.focus({ preventScroll: true });
    setSaid(LINES.bothOpen);
  }, [justOpened]);

  const mineInPerson = sides.mine.body?.form === 'in-person' || effectiveMark(day, me.id)?.inPerson === true;
  const theirsInPerson = sides.theirs.body?.form === 'in-person' || effectiveMark(day, partner?.id)?.inPerson === true;
  const caption = mineInPerson && theirsInPerson ? BOTH_IN_PERSON : swim ? PLAIN_REVEAL : pickLine(`${day.day}:reveal`, REVEAL_CAPTIONS);
  // The line speaks of the two of us, so it goes when a side has been taken back.
  const both = !!sides.mine.live && !!sides.theirs.live;
  const starred = day.starred[me.id] === true;
  const talked = async (): Promise<void> => {
    for (const item of talkLater) if (item.target.module === ref.module && item.target.id === day.day) await markTalked(item.id);
    await markDayTalked(day.day);
  };

  return (
    <div className="flex flex-col gap-4">
      <p className="sr-only" aria-live="polite">{said}</p>
      <div className="flex flex-col items-center gap-2 text-center">
        {both && <p className="font-display text-xl text-balance text-ink">{caption}</p>}
        {day.pearlDay && !swim && (
          <span className="inline-flex items-center gap-2 text-sm font-semibold text-ink-2"><Currency kind="pearls" amount={1} size="sm" />{LINES.sameDay}</span>
        )}
      </div>
      {day.milestone && !swim && (
        <Card tone="together">
          <div className="flex flex-col items-center gap-3 text-center">
            <HoldingPaws me={me} partner={partner} />
            <p className="mt-1 font-display text-lg text-balance text-ink">{MILESTONE_LINES[day.milestone] ?? `${day.milestone} questions answered together.`}</p>
          </div>
        </Card>
      )}

      <div ref={heading} tabIndex={-1} role="group" aria-label={`${partner?.name ?? 'Your partner'}'s answer`} className="rounded-card outline-none">
        {sides.theirs.body ? (
          <Card>
            <div className="flex flex-col gap-4">
              <AnswerBody body={sides.theirs.body} prompt={prompt} by={partner} mine={false} />
              <ResponseTray target={ref} by={partner?.id} askMore={prompt.askMore} quiet={swim} />
            </div>
          </Card>
        ) : <EmptySide text={sides.theirs.live ? `${LINES.bringing}.` : LINES.theirsEmpty} />}
      </div>
      <div role="group" aria-label="Your answer">
        {sides.mine.body ? (
          <Card>
            <div className="relative">
              <AnswerBody body={sides.mine.body} prompt={prompt} by={me} mine />
              <span className="absolute -top-1 -right-2"><Menu label="More for this pair" items={[{ label: 'Take my answer back', danger: true, disabled: busy, onSelect: onTakeBack }]} /></span>
            </div>
          </Card>
        ) : composer ?? <EmptySide text={LINES.tookBack} action={onAgain && <Button variant="secondary" size="sm" icon={RotateCcw} onClick={onAgain}>Answer again</Button>} />}
      </div>

      {(mineInPerson || theirsInPerson) && (
        day.talkedAt ? <p className="text-center text-sm font-semibold text-ink-2">{LINES.talkedAbout}</p>
          : <Button variant="secondary" block disabled={busy} onClick={() => onTalked(talked)}>We talked about it</Button>
      )}
      <Row gap={1} wrap align="center">
        <Chip selected={starred} icon={Star} disabled={busy} onClick={() => onStar(!starred)}>Keep this one</Chip>
        <SaveForLaterButton target={ref} text={ref.title} compact />
        <span className="ml-auto"><ThreadButton target={ref} /></span>
      </Row>
      {day.starred[partner?.id ?? ''] === true && !starred && <Badge tone="warn" icon={Star} className="self-start">{partner?.name} keeps this one</Badge>}
    </div>
  );
}

/** Pearls and milestones, once, on the phone that just opened the pair. Never on Swim. */
function useParty(day: TideDay, justOpened: boolean): void {
  const thrown = useRef({ pearls: false, stars: false });
  const pearls = justOpened && !!day.pearlDay && day.depth < 3;
  const stars = justOpened && !!day.milestone && day.depth < 3;
  useEffect(() => {
    if (stars && !thrown.current.stars) {
      thrown.current.stars = true;
      celebrate('stars');
    }
    if (pearls && !thrown.current.pearls) {
      thrown.current.pearls = true;
      celebrate('pearls');
    }
  }, [pearls, stars]);
}
