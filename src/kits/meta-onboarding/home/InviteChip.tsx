// The small pill on home while floating solo. Once, after three days, it offers to send the invite again.
import { useEffect, useRef, type ReactElement } from 'react';
import { Send } from 'lucide-react';
import { Button } from '@/core/ui';
import { RESEND_AFTER_MS } from '../docs';
import { useMine, useRaft } from '../hooks';
import { pairStateOf } from '../logic/pairing';
import { useEnv } from '../ports';
import { useShareInvite } from '../screens/Invite';
import { t } from '../strings';

const SEEN_MS = 5000;

function Resend({ onAnswer }: { onAnswer(): void }): ReactElement {
  const { busy, send } = useShareInvite();
  const answer = useRef(onAnswer);
  useEffect(() => { answer.current = onAnswer; });
  // Having had it on screen for a while and leaving is an answer too.
  useEffect(() => {
    let seen = false;
    const timer = setTimeout(() => { seen = true; }, SEEN_MS);
    return () => {
      clearTimeout(timer);
      if (seen) answer.current();
    };
  }, []);
  return (
    <div className="rounded-card bg-surface p-4 shadow-card" data-resend>
      <p className="text-ink">{t('resend.line')}</p>
      <div className="mt-3 flex gap-2">
        <Button size="sm" icon={Send} loading={busy} onClick={() => void send().then(onAnswer)}>{t('resend.btn')}</Button>
        <Button size="sm" variant="ghost" onClick={onAnswer}>Not now</Button>
      </div>
    </div>
  );
}

export function InviteChip(): ReactElement | null {
  const env = useEnv();
  const raft = useRaft();
  const ashore = env.hooks.useAshore();
  const { mine, loading, patch } = useMine();
  if (!raft || loading || pairStateOf(raft) !== 'solo-float') return null;
  if (!mine.resendSuggested && !ashore && env.device.now() - raft.createdAt >= RESEND_AFTER_MS) {
    return <Resend onAnswer={() => void patch({ resendSuggested: true })} />;
  }
  return (
    <button
      type="button" data-invite-chip onClick={() => env.nav.go('/welcome/invite')}
      className="inline-flex min-h-11 items-center gap-2 rounded-pill bg-surface px-4 font-bold text-ink shadow-card active:scale-95"
    >
      <Send size={17} className="text-primary" aria-hidden="true" />
      {t(mine.inviteShares ? 'chip.sent' : 'chip.first')}
    </button>
  );
}
