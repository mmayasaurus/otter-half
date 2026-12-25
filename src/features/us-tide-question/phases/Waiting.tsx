// I have answered and my partner has not: my answer, two clamshells afloat, and nothing to hurry anyone.
import { useEffect, useState } from 'react';
import type { ReactElement } from 'react';
import { motion } from 'motion/react';
import { useReducedMotion } from '@/core/fx';
import { Badge, Button, Card, PartnerGate, Row } from '@/core/ui';
import { SyncWave, ThreadButton } from '@/kits/us-common-kit';
import type { Prompt } from '@/kits/us-prompt-kit';
import { ClamPair } from '../art';
import { LINES, PLAIN_WAITING, WAITING_LINES } from '../copy';
import { fill, pickLine } from '../logic';
import { dayRef } from '../model';
import type { TideAnswer, TideDay } from '../model';
import type { Side } from '../pairs';
import { neutral } from '../store';
import { useTide } from '../tide';
import { AnswerBody } from './Answer';

const TUCK_MS = 350;

export function Waiting({ day, prompt, mine, justSealed, pending, busy, sentAhead, waved, onEdit, onTakeBack, onWave }: {
  day: TideDay; prompt: Prompt; mine: Side; justSealed: boolean; pending: boolean; busy: boolean; sentAhead: boolean; waved: boolean;
  onEdit?(): void; onTakeBack(): void; onWave(): void;
}): ReactElement {
  const { me, partner, partnerName } = useTide();
  const still = useReducedMotion();
  const [tucked, setTucked] = useState(!justSealed);
  useEffect(() => {
    if (tucked) return undefined;
    const timer = setTimeout(() => setTucked(true), still ? 0 : TUCK_MS);
    return () => clearTimeout(timer);
  }, [tucked, still]);

  const line = !partner ? LINES.dock : sentAhead ? fill(LINES.sentAhead, { name: partnerName })
    : day.depth >= 3 ? PLAIN_WAITING : fill(pickLine(`${day.day}:wait`, WAITING_LINES), { name: partnerName });
  const body: TideAnswer | undefined = mine.body;
  return (
    <div className="flex flex-col gap-4">
      <div className="relative">
        <ClamPair
          mine={{
            member: me, name: 'You', state: !tucked ? 'open' : sentAhead ? 'ajar' : 'sealed', mood: 'happy', teaser: mine.teaser,
            label: `Your answer, ${sentAhead ? 'sent ahead' : 'sealed'}${mine.teaser ? `, hint: ${mine.teaser}` : ''}`,
          }}
          theirs={{ member: partner, name: partner?.name ?? 'On the dock', state: 'dim', mood: 'sleepy', label: partner ? `${partner.name}'s clamshell, open and empty` : 'An empty clamshell' }}
        />
        {!tucked && !still && (
          <motion.span
            aria-hidden="true" className="absolute top-2 left-1/2 block h-20 w-56 rounded-card border border-line bg-surface shadow-pop"
            initial={{ x: '-50%', y: -30, scale: 1, opacity: 1 }} animate={{ x: '-105%', y: 34, scale: 0.16, opacity: 0.2 }} transition={{ duration: TUCK_MS / 1000, ease: 'easeIn' }}
          />
        )}
      </div>
      <p className="text-center font-display text-xl text-balance text-ink" role="status">{line}</p>
      {pending && <p className="flex items-center justify-center gap-2 text-sm text-ink-2"><SyncWave pending />Safe on this phone. It travels when you're back online.</p>}

      {body && (
        <Card>
          <div className="flex flex-col gap-2">
            <AnswerBody body={body} prompt={prompt} by={me} mine />
            <Row gap={1} wrap justify="end">
              {sentAhead && <Badge tone="cove" className="mr-auto">Sent ahead</Badge>}
              {onEdit && <Button variant="ghost" size="sm" disabled={busy} onClick={onEdit}>Edit</Button>}
              <Button variant="ghost" size="sm" disabled={busy} onClick={onTakeBack}>Take it back</Button>
            </Row>
          </div>
        </Card>
      )}

      <PartnerGate compact title="A clamshell for two" body="Your answer keeps here. It opens once your partner has joined and added theirs.">
        <Row gap={2} wrap justify="center">
          {sentAhead && <ThreadButton target={dayRef(day.day, neutral(day.promptText))} />}
          {!sentAhead && !waved && <Button variant="ghost" size="sm" icon="👋" disabled={busy} onClick={onWave}>Wave</Button>}
        </Row>
      </PartnerGate>
    </div>
  );
}
