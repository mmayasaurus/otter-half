// Small shared pieces: who is who, tiny drawings, and what to say when an action did not go through.
import { useCallback, useEffect } from 'react';
import type { ReactNode } from 'react';
import { go, useNav } from '@/core/nav';
import { OfflineError, useSession } from '@/core/sdk';
import type { Member } from '@/core/sdk';
import { toast } from '@/core/ui';
import { useMyOtter, usePartnerOtter } from '@/kits/pet-otter-kit';
import { TODAY } from '../content/copy';
import { CoveError } from '../errors';
import { launchWith } from '../logic/today';
import { onNotice } from '../notices';
import { rememberOtter } from '../store';
import type { CareItem } from '../types';
import './cove.css';

export interface Names { me: Member | null; partner: Member | null; myOtter: string; partnerOtter: string; partnerName: string }
/** Names for copy. Also hands my otter's name and growth to the engine, which has no hooks of its own. */
export function useNames(): Names {
  const { me, partner } = useSession();
  const mine = useMyOtter();
  const theirs = usePartnerOtter();
  useEffect(() => {
    if (me) rememberOtter(me.id, mine?.name, mine?.tideDays);
  }, [me, mine?.name, mine?.tideDays]);
  return {
    me, partner,
    myOtter: mine?.name || me?.name || 'Your otter',
    partnerOtter: theirs?.name || partner?.name || 'Their otter',
    partnerName: partner?.name ?? 'Your partner',
  };
}

/** Lines the engine wants to say while this component is on screen. */
export function useNotices(): void {
  useEffect(() => onNotice((text) => { toast(text); }), []);
}

/** Open the activity behind an item, told where to come back to. `launch` is a full address, wherever this list is shown. */
export function useLaunch(): (item: Pick<CareItem, 'id' | 'launch'>) => void {
  const nav = useNav();
  const query = nav.query.toString();
  const here = query ? `${nav.full}?${query}` : nav.full;
  return useCallback((item) => { if (item.launch) go(launchWith(item.launch, item.id, here)); }, [here]);
}

export function explain(error: unknown): string {
  if (error instanceof CoveError && error.code === 'done-for-today') return TODAY.alreadyDone;
  if (error instanceof CoveError && error.code === 'not-yours') return TODAY.notYours;
  if (error instanceof OfflineError) return TODAY.offline;
  if (!(error instanceof CoveError)) console.warn('[pet-cove-kit] an action did not go through', error);
  return TODAY.hiccup;
}

const SCALLOP = 'M9.5 20.6h5l.7-2.3c3.6-1.5 6-4.4 6-7.7C21.2 6.3 17.1 3.3 12 3.3S2.8 6.3 2.8 10.6c0 3.3 2.4 6.2 6 7.7z';
const RIBS = 'M12 18V6.2M10.7 18 7.2 7.4M13.3 18l3.5-10.6M9.8 17.6 4.8 11.2M14.2 17.6l5-6.4';
/** A scallop in the shell colours of the theme. `flat` draws only the outline. */
export function Scallop({ size = 24, flat = false, className }: { size?: number; flat?: boolean; className?: string }): ReactNode {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d={SCALLOP} fill={flat ? 'none' : 'var(--oh-shell-soft)'} stroke={flat ? 'var(--oh-line-strong)' : 'var(--oh-shell)'} strokeWidth={1.7} strokeLinejoin="round" strokeDasharray={flat ? '2.6 2.6' : undefined} />
      {!flat && <path d={RIBS} fill="none" stroke="var(--oh-shell)" strokeWidth={1.2} strokeLinecap="round" opacity={0.75} />}
    </svg>
  );
}

/** One half of a Pearl in its half shell. */
export function HalfPearl({ size = 28, className }: { size?: number; className?: string }): ReactNode {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 28 28" aria-hidden="true" focusable="false">
      <path d="M3 13.5C3 20.5 8 25 14 25s11-4.5 11-11.5c-3 2.2-6.7 3.2-11 3.2S6 15.7 3 13.5Z" fill="var(--oh-shell-soft)" stroke="var(--oh-shell)" strokeWidth={1.8} strokeLinejoin="round" />
      <path d="M8 21.5 9.7 17M14 23v-6M20 21.5 18.3 17" stroke="var(--oh-shell)" strokeWidth={1.3} strokeLinecap="round" opacity={0.7} />
      <path d="M7.5 13a6.5 6.5 0 0 1 13 0Z" fill="var(--oh-pearl-soft)" stroke="var(--oh-pearl)" strokeWidth={1.8} strokeLinejoin="round" />
      <path d="M10.5 10.6q.8-1.7 2.5-2.2" stroke="var(--oh-surface)" strokeWidth={1.6} strokeLinecap="round" fill="none" />
    </svg>
  );
}
