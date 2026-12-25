// Quiet first-landing bodies for exports whose real module has not replaced them yet. index.ts points each name
// at its real implementation as soon as that lands; this file shrinks to nothing and is then removed.
import type { ReactElement, ReactNode } from 'react';
import type {
  Bead, CareEntry, CareItem, CareItemFilter, CareItemInput, CareResult, CareToastProps, CoveSettings, CovePeekProps,
  LocalDay, LogCareInput, LowTideOpts, LowTideSheetProps, LowTideView, MemberId, PawHoldProps, PearlHalfView,
  RaftUpResult, RaftUpView, RhythmStringProps, Ripple, RippleEvent, ServerTime, ShareCategory, ShareDialProps,
  ShareLevel, SkyIcon, SqueezeButtonProps, TidePoolMeterProps, TidePoolView, TidesView, TodayListProps, TodayRow,
  CoveTotals, WarmthMeterProps, WarmthView, Whereabouts, WishChip,
} from './types';

const notYet = (name: string) => Promise.reject(new Error(`pet-cove-kit: ${name} is still being built`));

export const logCare = (_input: LogCareInput): Promise<CareResult> => notYet('logCare');
export const undoCare = (_entryId: string): Promise<boolean> => Promise.resolve(false);
export const setCareShare = (_entryId: string, _level: ShareLevel, _label?: string): Promise<void> => notYet('setCareShare');
export const useCareToday = (): CareEntry[] => [];
export const useCareRange = (_from: LocalDay, _to: LocalDay): CareEntry[] => [];
export const useGlints = (_day?: LocalDay): { by: MemberId; at: ServerTime }[] => [];
export const CareToast = (_props: CareToastProps): ReactElement => <></>;
export const useCareToast = (): { toastNode: ReactNode; show(result: CareResult): void } => ({ toastNode: null, show() {} });

export const saveCareItem = (_item: CareItemInput): Promise<CareItem> => notYet('saveCareItem');
export const archiveCareItem = (_id: string): Promise<void> => notYet('archiveCareItem');
export const joinCareItem = (_id: string): Promise<void> => notYet('joinCareItem');
export const leaveCareItem = (_id: string): Promise<void> => notYet('leaveCareItem');
export const useCareItems = (_filter?: CareItemFilter): CareItem[] => [];
export const completeCareItem = (_itemId: string, _opts?: { tiny?: boolean; minutes?: number }): Promise<CareResult> =>
  notYet('completeCareItem');
export const rhythmBeads = (_itemId: string, _days?: number): Bead[] => [];
export const useRhythm = (_itemId: string): { score: number; label: string; beads: Bead[] } => ({ score: 0, label: '', beads: [] });
export const RhythmString = (_props: RhythmStringProps): ReactElement => <></>;
export const useToday = (_opts?: { evenIfResting?: boolean }): TodayRow[] => [];
export const TodayList = (_props: TodayListProps): ReactElement => <></>;

export const useWarmth = (_memberId?: MemberId): WarmthView => ({ now: 0, bank: 90, gentleDay: false, gainedToday: 0 });
export const spendWarmth = (_amount: number, _reason: string): Promise<boolean> => Promise.resolve(false);
export const WarmthMeter = (_props: WarmthMeterProps): ReactElement => <></>;
export const markGentleDay = (): Promise<void> => Promise.resolve();
export const useTides = (): TidesView => ({ mine: 0, together: 0, todayMine: false });
export const useCoveTotals = (): CoveTotals => ({ tidesTogether: 0, pearlsFromHalves: 0, nightsRafted: 0 });
export const usePearlHalf = (): PearlHalfView => ({ waiting: null, fresh: false });
export const useTidePool = (): TidePoolView => ({ week: '', level: 0, tiers: [10, 25, 45], reached: 0, carried: 0, sparkle: 0 });
export const TidePoolMeter = (_props: TidePoolMeterProps): ReactElement => <></>;
export const useRipples = (_day?: LocalDay): Ripple[] => [];
export const noteRippleEvent = (_event: RippleEvent): Promise<string[]> => Promise.resolve([]);
export const attachCheer = (_itemId: string, _text: string): Promise<boolean> => Promise.resolve(false);

export const useLowTide = (_memberId?: MemberId): LowTideView => ({ on: false, visibleToPartner: false });
export const setLowTide = (_opts: LowTideOpts): Promise<void> => notYet('setLowTide');
export const squeeze = (): Promise<CareResult> => notYet('squeeze');
export const LowTideSheet = (_props: LowTideSheetProps): ReactElement => <></>;
export const SqueezeButton = (_props: SqueezeButtonProps): ReactElement => <></>;
export const useSheltering = (_memberId?: MemberId): { on: boolean; wish?: WishChip } | null => null;
export const setSheltering = (_on: boolean, _opts?: { share?: boolean; wish?: WishChip }): Promise<void> => notYet('setSheltering');
export const useShareDefault = (_cat: ShareCategory): [ShareLevel, (l: ShareLevel) => Promise<void>] => ['me', () => Promise.resolve()];
export const ShareDial = (_props: ShareDialProps): ReactElement => <></>;
export const setSky = (_icon: SkyIcon | null): Promise<void> => Promise.resolve();
export const useSky = (_memberId: MemberId): SkyIcon | undefined => undefined;
export const useWhereabouts = (_memberId: MemberId): Whereabouts => ({ state: 'home' });
export const setWhereabouts = (_w: Whereabouts): Promise<void> => notYet('setWhereabouts');
export const useCovePresence = (): void => {};
export const usePartnerInCove = (): boolean => false;

export const useRaftUp = (_night?: LocalDay): RaftUpView => ({ state: 'open', mine: false, bothHoldingNow: false, night: '', inWindow: false });
export const raftUp = (): Promise<RaftUpResult> => notYet('raftUp');
export const PawHold = (_props: PawHoldProps): ReactElement => <></>;

export const CovePeek = (_props: CovePeekProps): ReactElement => <></>;
export const useCoveSettings = (): [CoveSettings, (patch: Partial<CoveSettings>) => Promise<void>] => [
  {
    hemisphere: 'north', seasonsOn: true, pearlSpending: 'ask-first', feedOptIn: {}, showOurColors: false,
    quietCalls: false, myPearlVote: 'ask-first', myShowColors: false, eveningHour: 20, tapToHold: false,
  },
  () => Promise.resolve(),
];
export const settle = (): Promise<void> => Promise.resolve();
