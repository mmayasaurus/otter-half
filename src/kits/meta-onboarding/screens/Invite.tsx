// S6 /welcome/invite: the tide code, ways to send it, the basket, and home. Nothing here waits for anybody.
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { BellRing, Copy, QrCode, RefreshCw, Share2 } from 'lucide-react';
import { Button, Card, Currency, Spinner, confirmDialog, formatTime, toast } from '@/core/ui';
import { dateLabel } from '@/core/copy';
import { sfx } from '@/core/fx';
import { BasketArt } from '../art/things';
import { useBasket } from '../basket';
import { joinUrl } from '../codes';
import { ConceptLine } from '../concepts';
import { useBusy, useMine, useRaft } from '../hooks';
import { codeText, CodeBoard, Frame, QrCard, TextButton } from './parts';
import { useNudges } from '../nudges';
import { usePairing } from '../pairing';
import { liveCode, shareInvite } from '../ops/pairing';
import { useEnv } from '../ports';
import { t } from '../strings';

/** One card, once: a nudge when they come aboard. Either answer lays the nudges plank. */
function NudgeCard(): ReactElement | null {
  const { device } = useEnv();
  const nudges = useNudges('paired');
  if (nudges.element) return nudges.element;
  if (!nudges.open || !device.standalone()) return null;
  return (
    <Card variant="outline">
      <p className="flex items-center gap-2 font-bold text-ink"><BellRing size={20} aria-hidden="true" />{t('invite.nudge')}</p>
      <div className="mt-3 flex gap-2">
        <Button size="sm" onClick={nudges.ask}>{t('invite.nudge.btn')}</Button>
        <Button size="sm" variant="ghost" onClick={nudges.decline}>Not now</Button>
      </div>
    </Card>
  );
}

export function useShareInvite(): { busy: boolean; send(): Promise<void> } {
  const env = useEnv();
  const { path } = env.nav.useLocation();
  const { busy, run } = useBusy();
  return {
    busy,
    send: async () => {
      const outcome = await run(async () => {
        const code = await liveCode(env);
        return code.ok ? shareInvite(env, code.value.code) : code.reason;
      });
      if (outcome === 'copied') toast(t('invite.copied.message'), { key: 'copy' });
      else if (outcome === 'shared') sfx.play('whoosh');
      else if (outcome === 'full') toast(t('invite.done.title'), { key: 'copy' });
      else if (outcome === 'blocked') {
        // Neither the share sheet nor the clipboard: the code has to be read, so it has to be on the screen.
        toast(t('invite.copy.failed'), { key: 'copy' });
        if (path !== '/welcome/invite') env.nav.go('/welcome/invite');
      } else if (outcome !== 'dismissed') toast(t('invite.stale'), { key: 'copy', tone: 'warn' });
    },
  };
}

export function Invite(): ReactElement {
  const env = useEnv();
  const raft = useRaft();
  const { state, regenerate } = usePairing();
  const ticket = env.identity.useCode();
  const online = env.hooks.useOnline();
  const { basket } = useBasket();
  const { busy: sharing, send } = useShareInvite();
  const { run, busy: minting } = useBusy();
  const { mine, loading } = useMine();
  const [qr, setQr] = useState(false);
  const { search } = env.nav.useLocation();
  const [line, setLine] = useState(() => (/[?&]fresh=1/.test(search) ? t('invite.fresh') : ''));
  const live = ticket && ticket.expiresAt > env.device.now() ? ticket : null;
  const solo = state === 'solo-float';
  // The first look at this screen is the end of the launch: it says so, and explains Shells once.
  const [first, setFirst] = useState<boolean | null>(null);
  if (first === null && !loading) setFirst(!mine.seen?.shells);

  const asked = useRef(false);
  useEffect(() => {
    if (!solo || live || !online || asked.current) return;
    asked.current = true;
    void run(() => liveCode(env)).finally(() => { asked.current = false; });
  }, [solo, live, online, run, env]);

  if (raft && !solo) {
    return (
      <Frame title={t('invite.title')} back={() => env.nav.go('/')} footer={<Button size="lg" block onClick={() => env.nav.go('/')}>{t('invite.btn.raft')}</Button>}>
        <h2 className="mt-8 text-center text-2xl text-ink">{t('invite.done.title')}</h2>
        <p className="mt-2 text-center text-ink-2">{t('invite.done.body')}</p>
      </Frame>
    );
  }
  const code = live?.code ?? ticket?.code;
  const copy = async () => {
    if (code) toast(t((await env.device.copy(codeText(code))) ? 'invite.copied' : 'invite.copy.failed'), { key: 'copy' });
  };
  const renew = async () => {
    const yes = await confirmDialog({ title: t('invite.new.title'), body: t('invite.new.body'), confirmLabel: t('invite.new.btn.yes'), cancelLabel: t('invite.new.btn.no') });
    if (!yes) return;
    const done = await run(regenerate);
    if (done) setLine(t('invite.fresh'));
    else toast(t('invite.stale'), { tone: 'warn', key: 'copy' });
  };
  const starter = env.money.starterShells();
  return (
    <Frame
      title={t('invite.title')} back={() => env.nav.go('/')}
      footer={(
        <div className="flex flex-col gap-1">
          <Button size="lg" block icon={Share2} disabled={!live} loading={sharing} onClick={() => void send()}>{t('invite.btn.share')}</Button>
          <TextButton onClick={() => env.nav.go('/')}>{t('invite.btn.raft')}</TextButton>
        </div>
      )}
    >
      <div className="mx-auto flex max-w-[26rem] flex-col gap-5">
        {first && raft && (
          <div className="flex flex-col items-center gap-1.5 rounded-card bg-shell-soft px-4 py-3 text-center" data-first-shells>
            <p className="max-w-full font-display text-xl text-ink [overflow-wrap:anywhere]">{t('invite.launched', { raft: raft.name })}</p>
            {starter > 0 && <p className="flex items-center gap-2 text-ink-2"><Currency kind="shells" amount={starter} signed /> {t('invite.starter')}</p>}
            <ConceptLine concept="shells" />
          </div>
        )}
        <div className="flex flex-col items-center gap-3 pt-1 text-center" aria-live="polite">
          {code ? <CodeBoard code={code} dim={!live} /> : <div className="grid h-[3.7rem] place-items-center">{online ? <Spinner /> : null}</div>}
          <p className="text-ink-2">{line ? `${line} ` : ''}{live ? t('invite.good', { date: dateLabel(new Date(live.expiresAt), 'short'), time: formatTime(live.expiresAt) }) : !online || (!minting && !code) ? t('invite.stale') : ''}</p>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secondary" icon={Copy} disabled={!live} onClick={() => void copy()}>{t('invite.btn.copy')}</Button>
          <Button variant="secondary" icon={QrCode} disabled={!live} aria-expanded={qr} onClick={() => setQr((v) => !v)}>{t(qr ? 'invite.btn.qr.hide' : 'invite.btn.qr')}</Button>
        </div>
        {qr && live && <QrCard url={joinUrl(env.device.origin(), live.code)} />}
        <p className="text-center text-[0.95rem] text-ink-2">{t('invite.honest')}</p>
        <Card onClick={() => env.nav.go('/welcome/basket')}>
          <span className="flex items-center gap-4">
            <BasketArt size={76} open={false} />
            <span>
              <span className="block font-extrabold text-ink">{t('invite.basket')}</span>
              <span className="block text-ink-2">{t('invite.basket.count', { n: basket.tuckedCount })}</span>
            </span>
          </span>
        </Card>
        <NudgeCard />
        <div className="flex flex-col">
          <Button variant="ghost" icon={RefreshCw} disabled={!online} loading={minting && Boolean(live)} onClick={() => void renew()}>{t('invite.btn.new')}</Button>
          <TextButton small onClick={() => env.nav.go('/join')}>{t('invite.btn.other')}</TextButton>
        </div>
      </div>
    </Frame>
  );
}
