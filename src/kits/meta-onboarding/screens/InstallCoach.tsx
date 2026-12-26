// S1 /install: what a browser tab shows. Preview (or who invited you), the code to keep, and the steps for
// exactly this browser. Always a way to carry on in the tab, after one honest note.
import { useEffect, useMemo, useState, type ReactElement, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { Copy, Download } from 'lucide-react';
import { useReducedMotion } from '@/core/fx';
import { Button, Card, Sheet, formatTime, toast } from '@/core/ui';
import { BeachScene, Figure } from '../art/scene';
import { AddStep, OpenStep, PreviewArt, ShareStep } from '../art/install';
import { groupCode, joinUrl } from '../codes';
import { PRESETS } from '../content/otters';
import { PREFS } from '../docs';
import { codeFromSearch } from '../gate';
import { useBusy, useRaft } from '../hooks';
import { readPendingCode, savePendingCode } from '../ops/pairing';
import { markTiming } from '../ops/store';
import { platformFamily } from '../platform';
import { useEnv, type CodeTicket } from '../ports';
import { t, type StringKey } from '../strings';
import type { JoinFailure, Platform, RaftPeek } from '../types';
import { CodeBoard, Frame, QrCard, TextButton, codeText } from './parts';

const LOOKS: [unknown, unknown] = [PRESETS[2].look, PRESETS[1].look];
const PEEK_WAIT_MS = 3000;

function PreviewStrip(): ReactElement {
  const cards = ['cove', 'together', 'play'] as const;
  const reduced = useReducedMotion();
  const [at, setAt] = useState(0);
  const [touched, setTouched] = useState(false);
  useEffect(() => {
    if (reduced || touched) return;
    const timer = setInterval(() => setAt((i) => (i + 1) % cards.length), 4000);
    return () => clearInterval(timer);
  }, [reduced, touched, cards.length]);
  return (
    <div>
      <Card padded={false} className="overflow-hidden">
        <motion.div key={at} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: reduced ? 0.15 : 0.35 }}>
          <PreviewArt kind={cards[at]} />
          <p className="min-h-[4.2rem] px-4 py-3 text-ink-2">{t(`install.preview.${cards[at]}`)}</p>
        </motion.div>
      </Card>
      <div className="flex justify-center">
        {cards.map((c, i) => (
          <button key={c} type="button" aria-label={t('install.preview.dot', { n: i + 1 })} aria-pressed={i === at} onClick={() => { setTouched(true); setAt(i); }} className="grid h-11 w-11 place-items-center">
            <span className={`h-2 rounded-pill transition-all ${i === at ? 'w-6 bg-primary' : 'w-2 bg-line-strong'}`} />
          </button>
        ))}
      </div>
    </div>
  );
}

function Step({ n, title, hint, art }: { n: number; title: string; hint: string; art?: ReactNode }): ReactElement {
  return (
    <li className="flex items-center gap-4 border-b border-line py-4 last:border-0">
      {art && <div className="overflow-hidden rounded-[14px] bg-primary-soft px-1 pt-2">{art}</div>}
      <div className="min-w-0 flex-1">
        <span className="grid h-7 w-7 place-items-center rounded-pill bg-primary text-sm font-extrabold text-primary-ink" aria-hidden="true">{n}</span>
        <p className="mt-2 text-[1.06rem] font-extrabold leading-snug text-ink">{title}</p>
        <p className="mt-1 text-[0.95rem] leading-snug text-ink-2">{hint}</p>
      </div>
    </li>
  );
}

export function PlatformSteps({ platform }: { platform: Platform }): ReactElement {
  const { useInstall } = useEnv().device;
  const { canPrompt, installedNow, prompt } = useInstall();
  if (platformFamily(platform) === 'ios') {
    const other = platform === 'ios-other';
    return (
      <ol>
        <Step n={1} title={t('install.ios.1')} hint={t(other ? 'install.ios.1.other' : 'install.ios.1.hint')} art={<ShareStep top={other} />} />
        <Step n={2} title={t('install.ios.2')} hint={t('install.ios.2.hint')} art={<AddStep />} />
        <Step n={3} title={t('install.ios.3')} hint={t('install.ios.3.hint')} art={<OpenStep />} />
      </ol>
    );
  }
  if (installedNow) return <p role="status" className="rounded-card bg-good-soft p-4 font-bold text-ink">{t('install.android.done')}</p>;
  if (canPrompt && platform === 'android-chromium') {
    return <Button size="lg" block icon={Download} onClick={() => void prompt()}>{t('install.android.btn')}</Button>;
  }
  return (
    <ol>
      <Step n={1} title={t('install.android.1')} hint={t('install.android.1.hint')} />
      <Step n={2} title={t('install.android.2')} hint={t('install.android.2.hint')} />
    </ol>
  );
}

type Look = { state: 'none' } | { state: 'looking' } | { state: 'found'; peek: RaftPeek | null } | { state: 'washed'; reason: JoinFailure };

/** Looks up who is behind the code, for at most three seconds. */
function usePeek(code: string | undefined): Look {
  const { identity } = useEnv();
  const [look, setLook] = useState<Look>(code ? { state: 'looking' } : { state: 'none' });
  useEffect(() => {
    if (!code) return;
    let alive = true;
    const settle = (next: Look) => { if (alive) { setLook(next); alive = false; } };
    const timer = setTimeout(() => settle({ state: 'none' }), PEEK_WAIT_MS);
    void identity.peekCode(code).then(
      (res) => settle(res.ok ? { state: 'found', peek: res.value } : { state: 'washed', reason: res.reason }),
      () => settle({ state: 'none' }),
    );
    return () => { alive = false; clearTimeout(timer); };
  }, [code, identity]);
  return look;
}

/** `shares`: the installed app reads what this tab stores, so the code is waiting there without anybody copying it. */
function CodeCard({ code, washed, shares }: { code: string; washed: 'unknown' | 'expired' | 'full' | null; shares: boolean }): ReactElement {
  const env = useEnv();
  useEffect(() => {
    if (!shares) return;
    if (!washed) savePendingCode(env, code);
    else if (readPendingCode(env) === code) env.prefs.set(PREFS.pendingCode, null);
  }, [env, code, washed, shares]);
  if (washed) return <Card tone="warn"><p>{t(`join.${washed}`)}</p></Card>;
  const copy = async () => {
    toast(t((await env.device.copy(code)) ? 'invite.copied' : 'invite.copy.failed'), { key: 'copy' });
  };
  return (
    <Card tone="primary">
      <p className="text-sm font-bold text-ink-2">{t('install.code.title')}</p>
      <div className="mt-1 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <p className={`whitespace-nowrap font-extrabold tracking-[0.08em] text-ink ${code.length > 6 ? 'text-[1.55rem]' : 'text-[2rem]'}`}>{groupCode(code)}</p>
        <Button className="shrink-0 whitespace-nowrap" size="sm" variant="secondary" icon={Copy} onClick={() => void copy()}>{t('invite.btn.copy')}</Button>
      </div>
      <p className="mt-2 text-[0.95rem] text-ink-2">{t(shares ? 'install.code.kept' : 'install.code.help')}</p>
    </Card>
  );
}

/** An iPhone's Home Screen app shares nothing with this tab, so a short-lived code carries the member across. */
function MoveIn(): ReactElement {
  const env = useEnv();
  const { busy, failed, run } = useBusy();
  const [ticket, setTicket] = useState<CodeTicket | null>(null);
  const [offline, setOffline] = useState(false);
  const get = () => run(async () => {
    const res = await env.identity.linkPhone();
    setOffline(!res.ok);
    if (res.ok) setTicket(res.value);
  });
  const copy = async () => {
    if (ticket) toast(t((await env.device.copy(codeText(ticket.code))) ? 'invite.copied' : 'invite.copy.failed'), { key: 'copy' });
  };
  return (
    <div className="mt-4 flex flex-col gap-3" aria-live="polite" data-move-in>
      {ticket && <CodeBoard code={ticket.code} />}
      {ticket && <p className="text-center text-ink-2">{t('install.moved.code', { time: formatTime(ticket.expiresAt) })}</p>}
      {(offline || failed) && <p className="text-ink-2">{t(offline ? 'confirm.remove.offline' : 'error.retry')}</p>}
      <div className="flex flex-wrap justify-center gap-2">
        {ticket && <Button variant="secondary" icon={Copy} onClick={() => void copy()}>{t('invite.btn.copy')}</Button>}
        <Button variant={ticket ? 'ghost' : 'secondary'} block={!ticket} loading={busy} onClick={() => void get()}>{t(ticket ? 'install.moved.again' : 'install.moved.btn.link')}</Button>
      </div>
    </div>
  );
}

export function InstallCoach(): ReactElement {
  const env = useEnv();
  const raft = useRaft();
  const { path, search } = env.nav.useLocation();
  const platform = env.device.platform();
  const family = platformFamily(platform);
  const code = useMemo(() => (raft ? undefined : codeFromSearch(search)), [raft, search]);
  const look = usePeek(code);
  const [note, setNote] = useState(false);
  const { available, mine } = env.hooks.useRaftKey();
  const keys = available && !mine;
  const mode = raft ? 'moved-in' : code && (look.state === 'found' || look.state === 'looking') ? 'invited' : 'fresh';
  const peek = look.state === 'found' ? look.peek : null;
  const url = code ? joinUrl(env.device.origin(), code) : env.device.origin();

  useEffect(() => markTiming(env, 'firstTapAt'), [env]);
  // Coming back here undoes an earlier "carry on in the browser".
  useEffect(() => { if (path === '/install' && env.device.installSkipped()) env.device.setInstallSkipped(false); }, [env, path]);

  const carryOn = () => {
    env.device.setInstallSkipped(true);
    setNote(false);
    env.nav.go(raft ? '/' : code ? `/join?c=${code}` : '/welcome');
  };
  const inApp = platform === 'ios-inapp' || platform === 'android-inapp';

  return (
    <Frame back={false}>
      <div className="mx-auto flex max-w-[27rem] flex-col gap-5 pb-safe-4 pt-3">
        {mode === 'invited' ? (
          <div className="text-center">
            <motion.div className="flex justify-center" initial={{ y: 10 }} animate={{ y: 0 }}>
              {look.state === 'looking' ? <div className="h-[132px] w-[132px] animate-pulse rounded-pill bg-surface-2" /> : <Figure look={peek?.inviter.otter ?? PRESETS[2].look} pose="wave" mood="excited" size={132} />}
            </motion.div>
            <h1 className="mt-2 text-[1.7rem] leading-tight text-ink [overflow-wrap:anywhere]">
              {peek ? t('install.invited', { name: peek.inviter.name, raft: peek.raftName }) : t('install.invited.plain')}
            </h1>
          </div>
        ) : (
          <>
            <BeachScene looks={LOOKS} />
            <div>
              <h1 className="text-[1.85rem] leading-tight text-ink">{t(mode === 'moved-in' ? 'install.moved.title' : 'install.title')}</h1>
              <p className="mt-2 text-ink-2">
                {t(mode === 'moved-in'
                  ? family === 'ios' ? 'install.moved.body' : 'install.moved.body.android'
                  : family === 'ios' ? 'install.lead' : family === 'android' ? 'install.lead.android' : 'install.desktop.title')}
              </p>
              {mode === 'moved-in' && family === 'ios' && (
                <>
                  <MoveIn />
                  {keys && <TextButton small onClick={() => env.nav.go('/welcome/raft-key')}>{t('install.moved.btn')}</TextButton>}
                </>
              )}
            </div>
          </>
        )}
        {code && <CodeCard code={code} washed={look.state === 'washed' && look.reason !== 'offline' && look.reason !== 'slow-down' ? look.reason : null} shares={family === 'android' && !inApp} />}
        {inApp && (
          <Card tone="accent">
            <p className="font-bold text-ink">{t(family === 'ios' ? 'install.inapp.ios' : 'install.inapp.android')}</p>
            <Button className="mt-3" size="sm" variant="secondary" icon={Copy} onClick={() => void env.device.copy(url).then((done) => toast(t(done ? 'invite.copied' : 'invite.copy.failed'), { key: 'copy' }))}>
              {t('install.inapp.btn')}
            </Button>
          </Card>
        )}
        {family === 'desktop' ? (
          <div className="flex flex-col items-center gap-4 text-center">
            <p className="text-ink-2">{t('install.desktop.body')}</p>
            <QrCard url={url} />
          </div>
        ) : (
          <PlatformSteps platform={platform} />
        )}
        {mode === 'fresh' && <PreviewStrip />}
        <TextButton onClick={() => setNote(true)}>{t('install.skip.btn')}</TextButton>
      </div>
      <Sheet
        open={note} onClose={() => setNote(false)} title={t('install.note.title')}
        footer={(
          <div className="flex flex-col gap-2">
            <Button block onClick={carryOn}>{t('install.note.btn.go')}</Button>
            <Button block variant="ghost" onClick={() => setNote(false)}>{t('install.note.btn.back')}</Button>
          </div>
        )}
      >
        <p className="text-ink-2">{t(`install.note.${family}` as StringKey)}</p>
      </Sheet>
    </Frame>
  );
}
