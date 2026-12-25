// The occasional cards on Home: invite your partner, put the app on the home screen.
import { useState } from 'react';
import { MoreVertical, Plus, Share, X } from 'lucide-react';
import { Button, IconButton, OtterAvatar, Sheet, toast } from '@/core/ui';
import { useMe } from '@/core/sdk';
import { go } from '@/core/nav';
import { useInstallHint } from '../pwa/install';

export function InviteCard() {
  const me = useMe();
  return (
    <section className="flex items-center gap-3 rounded-card border border-line bg-accent-soft p-3.5 shadow-card">
      <div className="flex shrink-0 items-end">
        <OtterAvatar look={me.otter} size={60} mood="happy" />
        <span aria-hidden="true" className="mb-1 -ml-2 grid h-11 w-11 place-items-center rounded-full border-2 border-dashed border-accent bg-surface font-display text-xl font-semibold text-accent">?</span>
      </div>
      <div className="min-w-0 flex-1">
        <h2 className="font-display text-[1.12rem] font-semibold leading-tight text-ink">There is room for one more</h2>
        <p className="mt-0.5 text-sm text-ink-2">Have a look around. Your partner can join whenever they are ready.</p>
        <div className="mt-2.5">
          <Button size="sm" onClick={() => go('/invite')}>Invite your partner</Button>
        </div>
      </div>
    </section>
  );
}

export function InstallSteps({ kind }: { kind: 'ios-steps' | 'ios-open-safari' }) {
  if (kind === 'ios-open-safari') {
    return (
      <p className="pb-3 text-ink-2">
        On an iPhone, apps are added from Safari. Open this same address there, then come back to this step. Your Raft stays safe: use "Link another device" in Settings to sign in there.
      </p>
    );
  }
  const steps = [
    { icon: <Share size={20} />, text: 'Tap the Share button in Safari. It may be behind the ⋯ menu.' },
    { icon: <Plus size={20} />, text: 'Scroll down and choose Add to Home Screen.' },
    { icon: <MoreVertical size={20} />, text: 'Tap Add, then open Otter Half from its new icon. If it asks who you are, use "Link another device" from Settings here.' },
  ];
  return (
    <ol className="flex flex-col gap-3 pb-3">
      {steps.map((s, i) => (
        <li key={i} className="flex items-start gap-3">
          <span aria-hidden="true" className="grid h-11 w-11 shrink-0 place-items-center rounded-control bg-primary-soft text-primary">{s.icon}</span>
          <span className="pt-2 text-ink">{s.text}</span>
        </li>
      ))}
    </ol>
  );
}

export function InstallCard() {
  const hint = useInstallHint();
  const [open, setOpen] = useState(false);
  if (!hint.visible || hint.offer.kind === 'none') return null;
  const kind = hint.offer.kind;
  return (
    <section className="relative flex items-center gap-3 rounded-card border border-line bg-surface p-3.5 shadow-card">
      <img src="/favicon.svg" alt="" width={52} height={52} className="shrink-0 rounded-[1rem]" />
      <div className="min-w-0 flex-1 pr-8">
        <h2 className="font-display text-[1.08rem] font-semibold leading-tight text-ink">Keep Otter Half on your phone</h2>
        <p className="mt-0.5 text-sm text-ink-2">It opens full screen from its own icon, and works offline.</p>
        <div className="mt-2.5">
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              if (kind !== 'prompt') setOpen(true);
              else void hint.install().then((ok) => ok && toast('Otter Half is on your home screen', { icon: '🦦' }));
            }}
          >
            {kind === 'prompt' ? 'Add to home screen' : 'Show me how'}
          </Button>
        </div>
      </div>
      <div className="absolute top-1 right-1">
        <IconButton label="Not now" icon={<X size={18} />} onClick={hint.dismiss} />
      </div>
      {kind !== 'prompt' && (
        <Sheet open={open} onClose={() => setOpen(false)} title="Add to your home screen">
          <InstallSteps kind={kind} />
        </Sheet>
      )}
    </section>
  );
}
