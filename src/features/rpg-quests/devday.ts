// Development builds only: another day for this tab, and the practice shoal within reach. Always empty in the real app.
const KEY = 'rpg-quests.dev';
export interface DevState { shift: number; practice: boolean }
const NONE: DevState = { shift: 0, practice: false };

export function devState(): DevState {
  if (!import.meta.env.DEV || typeof sessionStorage === 'undefined') return NONE;
  try {
    return { ...NONE, ...JSON.parse(sessionStorage.getItem(KEY) ?? '{}') as Partial<DevState> };
  } catch {
    return NONE;
  }
}
export function setDevState(p: Partial<DevState>): void {
  if (import.meta.env.DEV) sessionStorage.setItem(KEY, JSON.stringify({ ...devState(), ...p }));
}
