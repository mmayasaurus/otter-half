// Puzzle mail (spec 4.6): puzzles sent like letters, with an optional private secret that opens afterwards.
import { useCallback, useEffect, useMemo } from 'react';
import { ConflictError, OfflineError, useCollection, useConnection, useSession } from '@/core/sdk';
import type { BatchOp, Doc, Json } from '@/core/sdk';
import { KIND_MAX, MAIL_OPEN_MAX, MAIL_PUB_MAX, MAIL_RESULT_MAX, MAIL_SECRET_MAX, MAIL_TITLE_MAX } from './config';
import { cached, realIO, type DuoIO } from './io';
import { clearMyNotice, noticeKey, sendNotice } from './notices';
import { DuoError, type JsonLike, type MailDraft, type MailStatus, type PuzzleMail, type PuzzleMailHandle } from './types';
import { checkBytes, checkId, checkKind, checkText, isRecord, warnDev } from './validate';

export const mailColl = (moduleId: string): string => `${checkId(moduleId, 'module id')}.mail`;
export const secretColl = (moduleId: string): string => `${checkId(moduleId, 'module id')}.mail-secret`;

// ---- status -----------------------------------------------------------------------------------------------------------

export function nextMailStatus(
  current: MailStatus, action: 'open' | 'solve' | 'give-up', actor: 'author' | 'recipient',
): MailStatus | null {
  if (actor !== 'recipient') return null;
  if (current === 'solved' || current === 'gave-up') return null;
  if (action === 'open') return current === 'sent' ? 'opened' : null;
  return action === 'solve' ? 'solved' : 'gave-up';
}

/** Status follows from which fields exist, so it can only move forward whatever order writes arrive in. */
export function mailStatus(d: { openedAt?: unknown; finishedAt?: unknown; outcome?: unknown }): MailStatus {
  if (typeof d.finishedAt === 'number') return d.outcome === 'solved' ? 'solved' : 'gave-up';
  return typeof d.openedAt === 'number' ? 'opened' : 'sent';
}

const isFinished = (status: MailStatus): boolean => status === 'solved' || status === 'gave-up';

export function secretIsDue(mail: Pick<PuzzleMail<unknown>, 'hasSecret' | 'revealOn' | 'status'>): boolean {
  return mail.hasSecret && (mail.status === 'solved' || (mail.status === 'gave-up' && mail.revealOn === 'finished'));
}

// ---- reading ---------------------------------------------------------------------------------------------------------

/** What a late write onto a recalled mail leaves behind: a document without a sender or a puzzle. */
export function isDebris(doc: Doc<unknown>): boolean {
  return !doc.locked && !(isRecord(doc.data) && typeof doc.data.from === 'string' && doc.data.pub !== undefined);
}

export function readMail<Pub>(doc: Doc<unknown>, secret: Doc<unknown> | undefined): PuzzleMail<Pub> | null {
  const d = doc.data;
  if (isDebris(doc) || !isRecord(d) || typeof d.to !== 'string') return null;
  const mail: PuzzleMail<Pub> = {
    id: doc.id,
    from: d.from as string,
    to: d.to,
    kind: typeof d.kind === 'string' ? d.kind : '',
    pub: d.pub as Pub,
    status: mailStatus(d),
    hasSecret: d.hasSecret === true,
    revealOn: d.revealOn === 'solved' ? 'solved' : 'finished',
    secretOpen: secret !== undefined && !secret.private && !secret.locked,
    sentAt: typeof d.sentAt === 'number' ? d.sentAt : doc.createdAt,
  };
  if (typeof d.title === 'string') mail.title = d.title;
  if (typeof d.openedAt === 'number') mail.openedAt = d.openedAt;
  if (typeof d.finishedAt === 'number') mail.finishedAt = d.finishedAt;
  if (d.result !== undefined) mail.result = d.result as Json;
  return mail;
}

/** All readable mail, newest first. */
export function readAll<Pub>(mails: readonly Doc<unknown>[], secrets: readonly Doc<unknown>[]): PuzzleMail<Pub>[] {
  const byId = new Map(secrets.map((s) => [s.id, s]));
  return mails
    .map((doc) => readMail<Pub>(doc, byId.get(doc.id)))
    .filter((m): m is PuzzleMail<Pub> => m !== null)
    .sort((a, b) => b.sentAt - a.sentAt || (a.id < b.id ? 1 : -1));
}

function getMail(io: DuoIO, moduleId: string, id: string): PuzzleMail<unknown> {
  const doc = io.db.get<unknown>(mailColl(moduleId), id);
  const mail = doc ? readMail<unknown>(doc, io.db.get(secretColl(moduleId), id)) : null;
  if (!mail) throw new DuoError('invalid', `There is no mail "${id}"`);
  return mail;
}

// ---- actions ---------------------------------------------------------------------------------------------------------

export async function sendMailCore(io: DuoIO, moduleId: string, draft: MailDraft<JsonLike, JsonLike>): Promise<string> {
  const coll = mailColl(moduleId);
  checkKind(draft.kind, KIND_MAX);
  const title = checkText(draft.title, 'The title', MAIL_TITLE_MAX);
  checkBytes(draft.pub, 'The puzzle', MAIL_PUB_MAX);
  const hasSecret = draft.secret !== undefined;
  if (hasSecret) checkBytes(draft.secret, 'The secret', MAIL_SECRET_MAX);
  const from = io.me.id;
  const to = io.partner?.id;
  if (!to) throw new DuoError('forbidden', 'There is no partner to send mail to yet');
  await cached(io, coll);
  const open = readAll(io.db.list(coll), []).filter((m) => m.from === from && !isFinished(m.status));
  if (open.length >= MAIL_OPEN_MAX) throw new DuoError('limit', `At most ${MAIL_OPEN_MAX} unfinished puzzles at a time`);

  const id = io.newId();
  const mail = {
    v: 1, from, to, kind: draft.kind, ...(title ? { title } : {}), pub: draft.pub as Json,
    hasSecret, revealOn: draft.revealOn ?? 'finished', sentAt: io.now(),
  };
  const ops: BatchOp[] = [{ op: 'set', coll, id, data: mail }];
  if (hasSecret) {
    ops.unshift({ op: 'set', coll: secretColl(moduleId), id, data: { v: 1, mailId: id, secret: draft.secret as Json }, opts: { private: true } });
  }
  await io.db.batch(ops); // together, so mail never arrives without its secret
  await sendNotice(io, moduleId, 'mail', id, draft.notify);
  return id;
}

export async function openMailCore(io: DuoIO, moduleId: string, id: string): Promise<void> {
  const coll = mailColl(moduleId);
  await cached(io, coll);
  const mail = getMail(io, moduleId, id);
  const mine = mail.to === io.me.id;
  if (mine && mail.status !== 'sent') return; // opening twice, or after finishing, changes nothing
  if (!nextMailStatus(mail.status, 'open', mine ? 'recipient' : 'author')) throw new DuoError('forbidden', 'Only the recipient can open this');
  await io.db.merge(coll, id, { openedAt: io.now() });
  await clearMyNotice(io, moduleId, 'mail', id);
}

export async function finishMailCore(
  io: DuoIO, moduleId: string, id: string, status: 'solved' | 'gave-up', result?: JsonLike,
): Promise<void> {
  const coll = mailColl(moduleId);
  if (result !== undefined) checkBytes(result, 'The result', MAIL_RESULT_MAX);
  await cached(io, coll);
  const mail = getMail(io, moduleId, id);
  const actor = mail.to === io.me.id ? 'recipient' : 'author';
  const next = nextMailStatus(mail.status, status === 'solved' ? 'solve' : 'give-up', actor);
  if (!next) throw new DuoError('forbidden', 'This puzzle cannot be finished here');
  const at = io.now();
  await io.db.merge(coll, id, {
    finishedAt: at, outcome: status,
    ...(mail.openedAt === undefined ? { openedAt: at } : {}),
    ...(result !== undefined ? { result } : {}),
  });
  await clearMyNotice(io, moduleId, 'mail', id);
  // Only the author's phone can open the secret, so the author gets a reason to surface.
  if (secretIsDue({ ...mail, status: next })) await sendNotice(io, moduleId, 'maildone', id, undefined);
}

export async function recallMailCore(io: DuoIO, moduleId: string, id: string): Promise<void> {
  const coll = mailColl(moduleId);
  await cached(io, coll);
  const mail = getMail(io, moduleId, id);
  if (mail.from !== io.me.id) throw new DuoError('forbidden', 'Only the sender can take this back');
  if (mail.status !== 'sent') throw new DuoError('forbidden', 'It has already been opened');
  const rev = io.db.get(coll, id)?.rev ?? 0;
  if (rev === 0) throw new OfflineError('This is still on its way; try again in a moment');
  const ops: BatchOp[] = [{ op: 'del', coll, id, opts: { ifRev: rev } }];
  if (mail.hasSecret) ops.push({ op: 'del', coll: secretColl(moduleId), id });
  try {
    await io.db.batch(ops);
  } catch (err) {
    if (err instanceof ConflictError) throw new DuoError('forbidden', 'It has already been opened');
    throw err;
  }
  await io.platform.clearNotice(noticeKey(moduleId, 'mail', id, mail.to)).catch((err: unknown) => warnDev('a notice could not be cleared', err));
}

export async function revealSecretCore(io: DuoIO, moduleId: string, id: string): Promise<void> {
  await Promise.all([cached(io, mailColl(moduleId)), cached(io, secretColl(moduleId))]);
  const mail = getMail(io, moduleId, id);
  if (mail.from !== io.me.id) throw new DuoError('forbidden', 'Only the sender can open the secret');
  if (!mail.hasSecret || mail.secretOpen) return;
  await io.db.reveal(secretColl(moduleId), id);
  await clearMyNotice(io, moduleId, 'maildone', id);
}

/** Reveal every secret of mine that is due and tidy up after recalled mail. Offline: does what it can, throws nothing. */
export async function sweepMailCore(io: DuoIO, moduleId: string): Promise<number> {
  const coll = mailColl(moduleId);
  const secrets = secretColl(moduleId);
  await Promise.all([io.db.load(coll), io.db.load(secrets)]);
  for (const doc of io.db.list<unknown>(coll)) {
    if (doc.rev > 0 && isDebris(doc)) await io.db.del(coll, doc.id);
  }
  let count = 0;
  for (const mail of readAll(io.db.list(coll), io.db.list(secrets))) {
    if (mail.from !== io.me.id || !secretIsDue(mail) || mail.secretOpen) continue;
    if (!io.db.get(secrets, mail.id)) continue;
    try {
      await io.db.reveal(secrets, mail.id);
    } catch (err) {
      if (err instanceof OfflineError) return count; // next time
      warnDev(`could not open the secret of mail ${mail.id}`, err);
      continue;
    }
    count += 1;
    await clearMyNotice(io, moduleId, 'maildone', mail.id);
  }
  return count;
}

export function secretOfCore<S>(doc: Doc<unknown> | undefined): S | null {
  if (!doc || doc.locked || !isRecord(doc.data) || doc.data.secret === undefined) return null;
  return doc.data.secret as S;
}

// ---- public ----------------------------------------------------------------------------------------------------------

interface Sweep {
  /** asked for again while running: mail may have become due that this pass has already gone past */
  again: boolean;
  job: Promise<number>;
}
const sweeping = new Map<string, Sweep>();

/** One sweep at a time per module; a call during a sweep adds another pass to it and gets the total count. */
export function sweepMail(moduleId: string): Promise<number> {
  const running = sweeping.get(moduleId);
  if (running) {
    running.again = true;
    return running.job;
  }
  const sweep: Sweep = { again: false, job: Promise.resolve(0) };
  const run = async (): Promise<number> => {
    let count = 0;
    try {
      do {
        sweep.again = false;
        count += await sweepMailCore(realIO(), moduleId);
      } while (sweep.again);
    } finally {
      sweeping.delete(moduleId);
    }
    return count;
  };
  sweeping.set(moduleId, sweep);
  sweep.job = Promise.resolve().then(run);
  return sweep.job;
}

export function usePuzzleMail<Pub extends JsonLike, Secret extends JsonLike = never>(moduleId: string): PuzzleMailHandle<Pub, Secret> {
  const meId = useSession().me?.id;
  const { online } = useConnection();
  const { docs: mails } = useCollection<unknown>(mailColl(moduleId));
  const { docs: secrets } = useCollection<unknown>(secretColl(moduleId));
  const all = useMemo(() => readAll<Pub>(mails, secrets), [mails, secrets]);
  const inbox = useMemo(() => all.filter((m) => m.to === meId), [all, meId]);
  const sent = useMemo(() => all.filter((m) => m.from === meId), [all, meId]);

  // Sweep on mount, on reconnect and whenever another secret becomes due (or debris turns up).
  const due = useMemo(
    () => [...sent.filter((m) => secretIsDue(m) && !m.secretOpen).map((m) => m.id), ...mails.filter(isDebris).map((d) => d.id)].join(' '),
    [sent, mails],
  );
  useEffect(() => {
    if (!meId) return;
    sweepMail(moduleId).catch((err: unknown) => warnDev('the mail sweep failed', err));
  }, [moduleId, meId, online, due]);

  const send = useCallback(async (draft: MailDraft<Pub, Secret>) => sendMailCore(realIO(), moduleId, draft), [moduleId]);
  const markOpened = useCallback(async (id: string) => openMailCore(realIO(), moduleId, id), [moduleId]);
  const finish = useCallback(
    async (id: string, status: 'solved' | 'gave-up', result?: JsonLike) => finishMailCore(realIO(), moduleId, id, status, result),
    [moduleId],
  );
  const recall = useCallback(async (id: string) => recallMailCore(realIO(), moduleId, id), [moduleId]);
  const revealSecret = useCallback(async (id: string) => revealSecretCore(realIO(), moduleId, id), [moduleId]);
  const secretOf = useCallback((id: string) => secretOfCore<Secret>(secrets.find((s) => s.id === id)), [secrets]);

  return useMemo(
    () => ({ inbox, sent, send, markOpened, finish, recall, revealSecret, secretOf }),
    [inbox, sent, send, markOpened, finish, recall, revealSecret, secretOf],
  );
}
