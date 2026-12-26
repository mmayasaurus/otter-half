// A written crossing (spec 3.9): the recipient crosses it, the author looks on from the bank.
import { useEffect, useState } from 'react';
import { useNav } from '@/core/nav';
import { now, useMe } from '@/core/sdk';
import type { Json, Member } from '@/core/sdk';
import { Badge, Button, Card, Screen, confirmDialog, toast } from '@/core/ui';
import { BoardBody, Controls, Field, Strip, useBoard } from './Board';
import { banks, count, owns, t } from './copy';
import { Finish, OtterWay, Shortcut } from './Finish';
import { useReceiving, useTossing } from './gifts';
import { OfflineChip } from './parts';
import { crossingOfMail } from './rules';
import type { MailResult, Run } from './rules';
import { KEY, mailOver, mailRunId, markSeen, report, stepStored, useAsked, useClearNotices } from './store';
import type { Mail, Stream } from './store';
import { MODULE_ID } from './game';
import { GiftButton } from './Versus';
import { Gone, Loading, NudgeButton } from './Waiting';

interface Props { mail: Mail; stream: Stream; partner: Member }

export function mailResult(value: Json | undefined): MailResult | null {
  if (typeof value !== 'object' || value === null || !('path' in value) || !Array.isArray(value.path)) return null;
  const { crossed, steps, backs, path, ears, gifts } = value;
  return { crossed: crossed === true, steps: Number(steps) || 0, backs: Number(backs) || 0, path: path.filter((w) => typeof w === 'string'), ears: ears === true, gifts: Number(gifts) || 0 };
}
const fromRun = (run: Run): MailResult => ({ crossed: run.end === 'across', steps: run.steps, backs: run.backs, path: run.path, ears: run.ears, gifts: run.gifts });

export function mailStatus(mail: Mail, partner: string): string {
  if (mail.status === 'sent') return 'Not opened yet';
  if (mail.status === 'opened') return `${partner} is crossing`;
  const result = mailResult(mail.result);
  return mail.status === 'solved' ? `${partner} crossed in ${result?.steps ?? '…'}` : `${partner} swam for it`;
}

function Note({ lead, text, fresh }: { lead: string; text: string; fresh: boolean }) {
  return (
    <div className={fresh ? 'ss-note motion-reduce:animate-none' : undefined}>
      <Card tone="accent" className="text-center">
        <p className="text-sm text-ink-2">{lead}</p>
        <p className="mt-1 font-display text-lg font-bold wrap-anywhere whitespace-pre-wrap text-ink">{text}</p>
      </Card>
    </div>
  );
}

function Crossing({ mail, run, partner, stream }: Props & { run: Run }) {
  const nav = useNav();
  const x = crossingOfMail(mail.pub);
  const act = (action: Parameters<typeof stepStored>[1]) => void stepStored(mailRunId(mail.id), action, x);
  const gifts = useReceiving('m', mail.id, true, stream.flagsOf(mail.id));
  const board = useBoard({
    thing: mail.id, x, from: x.start, path: run.path, steps: run.steps, goal: x.target, open: run.end === null,
    lay: (w, ears) => act({ t: 'lay', w, at: now(), ears }),
    back: (ears) => act({ t: 'back', at: now(), ears }),
  });
  return (
    <Screen title={banks(x)} subtitle={`Written by ${partner.name}`} back={() => nav.go('/')} scroll={false} padded={false} actions={<OfflineChip />}>
      <BoardBody
        strip={<Strip board={board} help={gifts.canAsk && <Button variant="secondary" block onClick={gifts.ask}>Ask {partner.name} for a stone</Button>} />}
        field={<Field board={board} />}
        controls={
          <Controls
            board={board} onSwim={() => act({ t: 'swim', at: now() })}
            extras={<GiftButton waiting={gifts.waiting} partner={partner.name} onUse={() => gifts.use(board, (w) => act({ t: 'lay', w, at: now(), ears: board.ears, gift: true }))} />}
          />
        }
      />
    </Screen>
  );
}

function Recipient({ mail, stream, partner }: Props) {
  const nav = useNav();
  const { mail: handle } = stream;
  const x = crossingOfMail(mail.pub);
  const run = stream.runs.get(mailRunId(mail.id)) ?? null;
  const over = mailOver(mail);
  const result = run?.end ? fromRun(run) : over ? mailResult(mail.result) : null;
  const [arrived] = useState(result === null);
  const isNew = mail.status === 'sent';
  useEffect(() => {
    if (isNew) handle.markOpened(mail.id).catch(report('mail not opened'));
  }, [isNew, handle, mail.id]);
  const missing = !run && !over;
  useEffect(() => {
    if (missing) stepStored(mailRunId(mail.id), { t: 'start', at: now() }, crossingOfMail(mail.pub));
  }, [missing, mail.id, mail.pub]);
  if (!result) return run ? <Crossing mail={mail} run={run} stream={stream} partner={partner} /> : <Loading title={banks(x)} />;
  const note = mail.pub.hasNote ? handle.secretOf(mail.id)?.note : undefined;
  return (
    <Screen
      title={banks(x)} subtitle={`Written by ${partner.name}`} back={() => nav.go('/')} actions={<OfflineChip />}
      footer={
        <div className="flex gap-2">
          <Button variant="secondary" className="flex-1" onClick={() => nav.go('/')}>{t('back')}</Button>
          <Button className="flex-1" onClick={() => nav.go('/write')}>Write one back</Button>
        </div>
      }
    >
      <div className="mx-auto max-w-md">
        <Finish thing={mail.id} x={x} {...result} heading="Your crossing" partner={partner} fresh={arrived} note={run?.end === 'cap' ? t('capHit') : null}>
          {mail.pub.hasNote && (
            <div className="w-full">
              {note ? <Note lead={t('noteLead', { p: partner.name })} text={note} fresh={arrived} />
                : <p role="status" className="rounded-card bg-surface-2 px-4 py-3 text-sm text-balance text-ink-2">{t('noteLater', { ps: owns(partner.name) })}</p>}
            </div>
          )}
        </Finish>
      </div>
    </Screen>
  );
}

export async function takeBack(stream: Stream, id: string, partner: string): Promise<boolean> {
  const ok = await confirmDialog({ title: 'Take it back?', body: `It disappears from ${owns(partner)} stream.`, confirmLabel: 'Take it back', cancelLabel: 'Leave it' });
  if (!ok) return false;
  try {
    await stream.mail.recall(id);
    return true;
  } catch (error) {
    report('mail not recalled')(error);
    toast(`That needs a connection, and only works while ${partner} has not opened it.`);
    return false;
  }
}

function Author({ mail, stream, partner }: Props) {
  const nav = useNav();
  const x = crossingOfMail(mail.pub);
  const over = mailOver(mail);
  const result = over ? mailResult(mail.result) : null;
  const flags = stream.flagsOf(mail.id);
  const seen = flags.seenAt !== undefined;
  const { left, toss } = useTossing('m', mail.id);
  useClearNotices(KEY.done(mail.id));
  useEffect(() => {
    if (over && !seen) markSeen(mail.id);
  }, [over, seen, mail.id]);
  const note = stream.mail.secretOf(mail.id)?.note;
  return (
    <Screen title={banks(x)} subtitle={`You wrote this for ${partner.name}`} back={() => nav.go('/')} actions={<OfflineChip />}>
      <div className="mx-auto flex max-w-md flex-col gap-4">
        <Card className="flex flex-col items-center gap-2 text-center">
          <Badge tone={mail.status === 'solved' ? 'good' : undefined}>{mailStatus(mail, partner.name)}</Badge>
          <p className="nums font-display text-lg font-bold text-ink">{count(x.len, 'letter')} · par {x.par}</p>
        </Card>
        {note && <Note lead="Your note under the last stone:" text={note} fresh={false} />}
        {result ? (
          <Finish thing={mail.id} x={x} {...result} heading={`${owns(partner.name)} crossing`} partner={null} walker={partner} fresh={false} />
        ) : over ? null : (
          <>
            <Card className="flex flex-col items-center gap-2">
              <h3 className="text-sm font-bold text-ink-2">{t('otterRoute')}</h3>
              <div className="w-44"><OtterWay x={x} /></div>
              <Shortcut x={x} />
            </Card>
            {left > 0 && <Button variant="secondary" block icon="🪨" onClick={toss}>Toss {partner.name} a stone</Button>}
            <NudgeButton thing={mail.id} sub={`/mail/${mail.id}`} since={mail.sentAt} flags={flags} partner={partner.name} />
            {mail.status === 'sent' && <Button variant="ghost" onClick={() => void takeBack(stream, mail.id, partner.name).then((ok) => ok && nav.go('/', { replace: true }))}>Take it back</Button>}
          </>
        )}
      </div>
    </Screen>
  );
}

export function MailRoute({ id, stream }: { id: string; stream: Stream }) {
  const me = useMe();
  const asked = useAsked(`${MODULE_ID}.mail`);
  const { mail, partner } = stream;
  const item = mail.inbox.find((m) => m.id === id) ?? mail.sent.find((m) => m.id === id);
  useClearNotices(KEY.nudge(id, me.id), KEY.ask(`m.${id}`, me.id));
  if (stream.loading || (!item && !asked)) return <Loading title="A written crossing" />;
  if (!item || !partner) return <Gone />;
  const Side = item.to === me.id ? Recipient : Author;
  return <Side key={id} mail={item} stream={stream} partner={partner} />;
}
