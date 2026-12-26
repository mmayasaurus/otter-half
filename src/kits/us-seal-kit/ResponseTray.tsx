// Kind, whole-sentence ways to answer something the partner shared (spec 4.6). Never a heart, a thumb or a score.
import { useState, type JSX } from 'react';
import { Check, MessageCircleQuestionMark, Shuffle } from 'lucide-react';
import { now } from '@/core/sdk';
import { settings, useMySetting } from '@/core/services';
import { Button, Chip, IconButton, cx, toast } from '@/core/ui';
import { ThreadButton, ThreadSheet, postComment, refKey, removeComment, useThreadCount, type UsRef } from '@/kits/us-common-kit';
import { TRAY_COPY, fill } from './copy';
import { sealErrorMessage } from './errors';
import { juice } from './fx';
import { usePeople } from './people';
import { REPLIED, repliedKey, withReplied, type RepliedMap } from './replied';
import { REPLY_KINDS, askMoreFor, replyFor, seedOf } from './replies';
import type { MemberId } from './types';
import { useTimeline } from './use-timeline';

export interface ResponseTrayProps {
  /** the thing being replied to; replies go into its thread */
  target: UsRef;
  /** author of the disclosure; if it is me, the tray renders nothing */
  by?: MemberId;
  /** up to 3 follow-up questions */
  askMore?: string[];
  quiet?: boolean;
}

const NONE: RepliedMap = {};

export function ResponseTray(p: ResponseTrayProps): JSX.Element {
  const { me } = usePeople();
  if (p.by !== undefined && p.by === me.id) return <></>;
  return <Tray key={refKey(p.target)} {...p} />;
}

function Tray({ target, askMore, quiet = false }: ResponseTrayProps): JSX.Element {
  const { me, partner, paired } = usePeople();
  const play = useTimeline();
  useThreadCount(target); // loads the thread, and tells the common kit who we are before the first post
  const [replied, setReplied] = useMySetting<RepliedMap>(REPLIED, NONE);
  const [step, setStep] = useState(0);
  const [sent, setSent] = useState<string | null>(null);
  const [more, setMore] = useState(false);
  const [writing, setWriting] = useState(false);
  const key = repliedKey(target);
  const seed = seedOf(`${refKey(target)}:${me.id}`);

  const remember = (at: number | null): Promise<void> => setReplied(withReplied(settings.getMine<RepliedMap>(REPLIED, NONE), key, at));
  const send = async (line: string): Promise<void> => {
    if (sent !== null) return;
    setSent(line);
    const before = settings.getMine<RepliedMap>(REPLIED, NONE)[key] ?? null; // an earlier reply still stands after Undo
    const fx = juice(quiet);
    fx.sound('tap');
    fx.touch('light');
    try {
      const id = await postComment(target, { text: line });
      await remember(now());
      // The tick stays for a moment before the tray folds away.
      play([{ at: 450, run: () => { setSent(null); setMore(false); } }]);
      toast(TRAY_COPY.sent, {
        duration: 4000,
        action: { label: TRAY_COPY.undo, onClick: () => { void takeBack(id, before); } },
      });
    } catch (e) {
      setSent(null);
      toast(sealErrorMessage(e), { tone: 'warn' });
    }
  };
  const takeBack = async (id: string, before: number | null): Promise<void> => {
    try {
      await removeComment(id);
      await remember(before);
      toast(TRAY_COPY.undone);
    } catch (e) {
      toast(sealErrorMessage(e), { tone: 'warn' });
    }
  };

  const sheet = <ThreadSheet target={target} open={writing} onClose={() => setWriting(false)} />;
  if (key in replied && !more && sent === null) {
    return (
      <div role="group" aria-label={fill(TRAY_COPY.group, { name: partner.name })} className="flex min-h-11 flex-wrap items-center gap-x-2 gap-y-1">
        <span className="inline-flex items-center gap-1.5 font-semibold text-ink-2"><Check size={18} aria-hidden="true" className="text-good" />{TRAY_COPY.replied}</span>
        <ThreadButton target={target} compact />
        <Button variant="ghost" size="sm" className="ml-auto" onClick={() => setMore(true)}>{TRAY_COPY.sayMore}</Button>
        {sheet}
      </div>
    );
  }
  return (
    <div role="group" aria-label={fill(TRAY_COPY.group, { name: partner.name })} className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <p className="text-sm font-bold text-ink-2">{TRAY_COPY.askMore}</p>
        <div className="flex flex-wrap gap-2">
          {askMoreFor(askMore, seed).map((q) => (
            <Chip key={q} icon={sent === q ? Check : MessageCircleQuestionMark} selected={sent === q} onClick={() => void send(q)}>{q}</Chip>
          ))}
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-bold text-ink-2">{TRAY_COPY.replies}</p>
          <IconButton label={TRAY_COPY.shuffle} icon={Shuffle} variant="plain" onClick={() => setStep((n) => n + 1)} />
        </div>
        {REPLY_KINDS.map((kind) => {
          const line = replyFor(kind, seed, step, quiet);
          const chosen = sent === line;
          return (
            <button key={kind} type="button" data-reply={kind} disabled={sent !== null && !chosen} onClick={() => void send(line)}
              className={cx('flex min-h-14 w-full items-center gap-3 rounded-control border px-4 py-2 text-left transition-colors duration-150 disabled:opacity-60',
                chosen ? 'border-good bg-good text-good-ink' : 'border-line bg-surface text-ink active:bg-surface-2')}>
              <span className="min-w-0 flex-1">
                <span className="block leading-snug">{line}</span>
                <span className={cx('block text-sm', chosen ? 'text-good-ink' : 'text-ink-3')}>{TRAY_COPY.kind[kind]}</span>
              </span>
              {chosen && <Check size={20} aria-hidden="true" className="shrink-0" />}
            </button>
          );
        })}
      </div>
      <Button variant="ghost" onClick={() => setWriting(true)}>{TRAY_COPY.ownWords}</Button>
      {!paired && <p className="text-center text-sm text-ink-2">{TRAY_COPY.noPartner}</p>}
      {sheet}
    </div>
  );
}
