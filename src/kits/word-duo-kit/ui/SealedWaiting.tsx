// What a finished player sees while the other half is still to come: their own result, a tease, three things to do.
import { useEffect, useState, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { now, useConnection } from '@/core/sdk';
import { Button, Card, DEFAULT_OTTER_LOOK, formatTime, ListRow, OtterAvatar, TextField } from '@/core/ui';
import { TEASE_MAX } from '../config';
import { fillActions } from '../fallback';
import { featureTitle, go, isKnownFeature, link, useFeatures, usePendingWordTurn } from '../platform';
import { duoLine, fill, LINES, S } from '../strings';
import type { DuoAction, SealedRound, SealedWaitingProps, TeaseValue } from '../types';
import { oneLine, warnDev } from '../validate';
import { Bottle, RockNote } from './art';
import { useDuoMembers } from './members';
import { TeaseBanner } from './TeaseBanner';

function headline(round: SealedRound<unknown>, p: string | null, online: boolean): string {
  const vars = { p: p ?? '' };
  switch (round.phase) {
    case 'closed':
      if (!round.myDone && round.theirDone && !round.revealed) return LINES.opening[online ? 0 : 1];
      return duoLine(round.myDone ? 'closed.mine' : round.theirDone ? 'closed.theirs' : 'closed.none', round.id, vars);
    case 'opening':
      return LINES.opening[online ? 0 : 1];
    case 'ready':
    case 'seen':
      return duoLine('reveal.lead', round.id);
    case 'partner-in':
      return duoLine('partner-in', round.id, vars);
    default:
      return p === null ? duoLine('unpaired', round.id) : duoLine('waiting', round.id, vars);
  }
}

function useActions(own: readonly DuoAction[], moduleId: string): DuoAction[] {
  useFeatures(); // the registry fills in after start-up; render again when it has
  const turn = usePendingWordTurn(moduleId);
  const actions = fillActions(own, {
    moduleId, turn, path: (id) => link(id), title: (id) => (isKnownFeature(id) ? featureTitle(id) : null),
  });
  const short = actions.length < 3;
  useEffect(() => {
    if (short) warnDev(`SealedWaiting (${moduleId}) has fewer than three things to offer: pass more actions`);
  }, [short, moduleId]);
  return actions;
}

function press(action: DuoAction): void {
  sfx.play('tap');
  action.onPress?.();
  if (action.href) go(action.href);
}

function TeaseField({ roundId, partnerName, onSend }: { roundId: string; partnerName: string; onSend: (text: string) => void }) {
  const [text, setText] = useState('');
  const ready = oneLine(text).length > 0;
  const send = (): void => {
    if (!ready) return;
    sfx.play('pop');
    haptics.tap();
    onSend(oneLine(text));
  };
  return (
    <div className="flex flex-col gap-2">
      <TextField
        label={fill(LINES['tease.label'][0], { p: partnerName })}
        placeholder={duoLine('tease.prompt', roundId)}
        value={text} onChange={setText} onSubmit={send} maxLength={TEASE_MAX} autoComplete="off" enterKeyHint="send"
      />
      <div className="flex items-center justify-between gap-3">
        <span className="nums text-sm text-ink-3" aria-hidden="true">{fill(S.teaseCount, { n: text.length, max: TEASE_MAX })}</span>
        <Button size="sm" variant="secondary" disabled={!ready} onClick={send}>{S.teaseSend}</Button>
      </div>
    </div>
  );
}

function TeaseSent({ text, still }: { text: string; still: boolean }) {
  return (
    <div className="flex items-center gap-3" role="status">
      <motion.span
        className="shrink-0"
        initial={still ? { opacity: 0 } : { opacity: 0, y: -14, rotate: -20 }}
        animate={still ? { opacity: 1 } : { opacity: 1, y: [-14, 5, -2, 0], rotate: [-20, 8, -4, 0] }}
        transition={{ duration: still ? 0.2 : 0.8 }}
      >
        <Bottle className="w-12" />
      </motion.span>
      <p className="min-w-0">
        <span className="block text-sm text-ink-2">{S.teaseSent}</span>
        <span className="font-display text-lg leading-snug font-bold wrap-anywhere">{text}</span>
      </p>
    </div>
  );
}

function Result({ label, children }: { label: string; children: ReactNode }) {
  if (children === undefined || children === null) return null;
  return (
    <Card as="section" aria-label={label}>
      <h3 className="text-sm font-bold text-ink-2">{label}</h3>
      <div className="mt-1">{children}</div>
    </Card>
  );
}

export function SealedWaiting({ round, moduleId, mine, theirs, actions: own, tease, closesAt }: SealedWaitingProps) {
  const { me, partner } = useDuoMembers();
  const { online } = useConnection();
  const still = useReducedMotion();
  const actions = useActions(own, moduleId);
  const [justSent, setJustSent] = useState<{ round: string; text: string } | null>(null);

  const waiting = round.phase === 'waiting';
  const sent: TeaseValue | undefined = tease?.current ?? (me && justSent?.round === round.id ? { by: me.id, text: justSent.text } : undefined);
  const showTease = tease !== undefined && partner !== null && (sent !== undefined || (waiting && round.myDone));

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col items-center text-center">
        <div className="relative h-[96px] w-[208px]" aria-hidden="true">
          <span className="absolute bottom-0 left-0"><OtterAvatar look={me?.otter ?? DEFAULT_OTTER_LOOK} size={92} mood={waiting ? 'calm' : 'happy'} animated={!still} /></span>
          <RockNote className="absolute right-0 bottom-0 w-[116px]" />
        </div>
        <h2 className="mt-2 font-display text-2xl leading-tight font-bold text-balance">{headline(round, partner?.name ?? null, online)}</h2>
        {waiting && partner && closesAt !== undefined && closesAt > now() && (
          <p className="mt-1 text-ink-2 text-balance">{fill(S.closesAt, { time: formatTime(closesAt) })}</p>
        )}
      </div>

      {round.myDone ? (
        <Result label={S.mineLabel}>{mine}</Result>
      ) : (
        round.phase === 'closed' && round.revealed && <Result label={fill(S.theirsLabel, { p: partner?.name ?? '' })}>{theirs}</Result>
      )}

      {showTease && (
        <Card variant="flat">
          {!sent ? (
            <TeaseField
              key={round.id} roundId={round.id} partnerName={partner.name}
              onSend={(text) => {
                setJustSent({ round: round.id, text });
                tease.onSend(text);
              }}
            />
          ) : me && sent.by === me.id ? (
            <TeaseSent text={sent.text} still={still} />
          ) : (
            <TeaseBanner tease={sent} />
          )}
        </Card>
      )}

      <div>
        <p className="mb-2 px-1 font-bold text-ink-2">{duoLine('waiting.sub', round.id)}</p>
        <Card padded={false}>
          <ul className="divide-y divide-line">
            {actions.map((action, i) => (
              <motion.li
                key={`${action.label}|${action.href ?? ''}`}
                initial={still ? { opacity: 0 } : { opacity: 0, x: 24 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: still ? 0.15 : 0.3, delay: still ? 0 : i * 0.06, ease: 'easeOut' }}
              >
                <ListRow title={action.label} subtitle={action.hint} leading={action.icon} chevron clamp={false} onClick={() => press(action)} />
              </motion.li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}
