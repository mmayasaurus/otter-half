// Pieces both seals and several screens share.
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { CircleHelp, Flag as FlagIcon, LifeBuoy, WifiOff } from 'lucide-react';
import { useConnection, useMe } from '@/core/sdk';
import { Badge, Button, Card, Currency, IconButton, Menu, OtterAvatar, Sheet, confirmDialog } from '@/core/ui';
import type { MomentResult } from '@/kits/word-duo-kit';
import { HowToSheet } from '@/kits/word-play-kit';
import { HOW_TO, SEAL_NAME, t } from '../copy';
import type { SealKind } from '../types';
import type { Flag } from './Beach';

export function OfflineChip() {
  const { online } = useConnection();
  return online ? null : <Badge icon={WifiOff} tone="warn">{t('offline')}</Badge>;
}

export const flagOf = (member: { name: string; color: string }): Flag => ({ color: member.color, letter: ([...member.name.trim()][0] ?? '?').toUpperCase() });

export function HowTo({ seal, open, onClose }: { seal: SealKind; open: boolean; onClose: () => void }) {
  return <HowToSheet title={`${t('howTo')}: ${SEAL_NAME[seal]}`} steps={HOW_TO[seal].map((text) => ({ text }))} open={open} onClose={onClose} />;
}

/** Letters the otter can still give, and why not when it cannot. */
export interface OtterHelp { left: number; enough: boolean; ask(): void }

export function HelpSheet({ open, onClose, otter, note, onRead }: { open: boolean; onClose: () => void; otter: OtterHelp | null; note?: string; onRead: () => string }) {
  const { otter: look } = useMe();
  const [said, setSaid] = useState('');
  const why = !otter ? note : otter.left <= 0 ? t('otterSpent') : otter.enough ? t('otterEnough') : t('otterLeft', { n: otter.left });
  return (
    <Sheet open={open} onClose={onClose} title={t('help')}>
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-3">
          <OtterAvatar look={look} size={64} mood={otter && otter.left > 0 ? 'excited' : 'calm'} />
          <p className="min-w-0 flex-1 text-ink">{why}</p>
        </div>
        {otter && (
          <Button block disabled={otter.left <= 0 || otter.enough} onClick={() => { otter.ask(); onClose(); }}>{t('askOtter')}</Button>
        )}
        <Button block variant="secondary" onClick={() => setSaid(onRead())}>{t('readSoFar')}</Button>
        <p role="status" className="text-sm text-ink-2 empty:hidden">{said}</p>
      </div>
    </Sheet>
  );
}

export function PlayMenu({ onHelp, onHowTo, letGo }: { onHelp: () => void; onHowTo: () => void; letGo: LetGo }) {
  const ask = async () => {
    if (await confirmDialog({ title: t('letGoAsk'), body: letGo.body, confirmLabel: t('letGo') })) letGo.run();
  };
  return (
    <>
      <IconButton label={t('help')} icon={LifeBuoy} onClick={onHelp} />
      <Menu label={t('menu')} items={[
        { label: t('howTo'), icon: CircleHelp, onSelect: onHowTo },
        { label: t('letGo'), icon: FlagIcon, onSelect: () => void ask() },
      ]} />
    </>
  );
}
export interface LetGo { body: string; run(): void }

/** True when there is no room for the drawing: short phones held sideways, or large text. */
export function useCompact(): boolean {
  const measure = () => window.innerHeight / (parseFloat(getComputedStyle(document.documentElement).fontSize) || 16) < 34;
  const [compact, setCompact] = useState(measure);
  useEffect(() => {
    const watch = new ResizeObserver(() => setCompact(measure()));
    watch.observe(document.documentElement);
    return () => watch.disconnect();
  }, []);
  return compact;
}

/** A line that stays for a moment and then makes room for the usual one. */
export function useMoment(ms = 2600): [string | null, (text: string) => void] {
  const [line, setLine] = useState<{ text: string } | null>(null);
  useEffect(() => {
    if (!line) return;
    const timer = setTimeout(() => setLine(null), ms);
    return () => clearTimeout(timer);
  }, [line, ms]);
  return [line?.text ?? null, (text) => setLine({ text })];
}

export function RewardChips({ moment }: { moment: MomentResult | null }) {
  if (!moment || moment.shells + moment.pearls <= 0) return null;
  return (
    <p className="flex flex-wrap justify-center gap-2">
      {moment.shells > 0 && <Currency kind="shells" amount={moment.shells} signed pill />}
      {moment.pearls > 0 && <Currency kind="pearls" amount={moment.pearls} signed pill />}
    </p>
  );
}

export function Clam({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex min-h-11 w-full items-center gap-3 rounded-control border-2 border-shell bg-shell-soft px-3 py-1.5 text-left font-bold text-ink">
      <span className="sq-clam text-2xl" aria-hidden="true">🐚</span>
      <span className="min-w-0 flex-1">{label}</span>
    </button>
  );
}

/** A finished note, big enough to read twice. */
export function PaperText({ children, wavy }: { children: ReactNode; wavy?: boolean }) {
  return (
    <Card padded={false} className={wavy ? 'sq-wavy overflow-hidden' : 'overflow-hidden'}>
      <div className="sq-paper px-5 py-6 pb-7">{children}</div>
    </Card>
  );
}
