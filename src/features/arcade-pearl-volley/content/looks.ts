// Pearl looks (spec 6.2): each differs by its pattern as well as its colour. Opened for both of you by a long rally.
export type LookId = 'moon' | 'blush' | 'sundown' | 'squall' | 'star-tide';
export interface Look { id: LookId; name: string; opensAt: number; fill: string; mark: string; pattern: 'plain' | 'swirl' | 'bands' | 'zigzag' | 'stars' }

export const LOOKS: readonly Look[] = [
  { id: 'moon', name: 'Moon', opensAt: 0, fill: '#FFF7E3', mark: '#D9C9A3', pattern: 'plain' },
  { id: 'blush', name: 'Blush', opensAt: 10, fill: '#FFC9D2', mark: '#A93D5B', pattern: 'swirl' },
  { id: 'sundown', name: 'Sundown', opensAt: 25, fill: '#FFC766', mark: '#9A4A10', pattern: 'bands' },
  { id: 'squall', name: 'Squall', opensAt: 50, fill: '#D3DCE3', mark: '#3C4B58', pattern: 'zigzag' },
  { id: 'star-tide', name: 'Star Tide', opensAt: 100, fill: '#2B3F8F', mark: '#FFE9A8', pattern: 'stars' },
];
export const DEFAULT_LOOK: LookId = 'moon';

export const isOpen = (look: Look, best: number): boolean => best >= look.opensAt;
/** The chosen look, or Moon while the choice is unknown or not open. */
export function lookFor(id: string | null | undefined, best: number): Look {
  const look = LOOKS.find((l) => l.id === id);
  return look && isOpen(look, best) ? look : LOOKS[0];
}
