import { useMySetting } from '@/core/services';
import { MODULE } from '../config';

export type BoardValues = 'auto' | 'on' | 'off';
/** Below this the values on the board are too small to read. */
const VALUES_FROM = 34;

export function useRaftSettings() {
  const [liveCheck, setLiveCheck] = useMySetting<boolean>(`${MODULE}.liveCheck`, true);
  const [confirmPlay, setConfirmPlay] = useMySetting<boolean>(`${MODULE}.confirmPlay`, false);
  const [boardValues, setBoardValues] = useMySetting<BoardValues>(`${MODULE}.boardValues`, 'auto');
  const [premiumLabels, setPremiumLabels] = useMySetting<boolean>(`${MODULE}.premiumLabels`, false);
  const [leftHanded, setLeftHanded] = useMySetting<boolean>(`${MODULE}.leftHanded`, false);
  return {
    liveCheck, setLiveCheck, confirmPlay, setConfirmPlay, boardValues, setBoardValues, premiumLabels, setPremiumLabels, leftHanded, setLeftHanded,
    showValues: (cell: number) => boardValues === 'on' || (boardValues === 'auto' && cell >= VALUES_FROM),
  };
}
export type RaftSettings = ReturnType<typeof useRaftSettings>;
