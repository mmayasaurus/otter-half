// How cards look and behave on this phone: the member's comfort settings, unless a provider overrides them.
import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useComfort } from '@/kits/table-core-kit';
import { backId } from './art/backs';
import type { CardStyle, Comfort } from './types';

/** Which comfort toggles this build honours. */
export const CARD_OPTIONS: { fourColour: boolean; largeIndex: boolean } = { fourColour: true, largeIndex: true };

const StyleContext = createContext<CardStyle | null>(null);

function fromComfort(c: Comfort): CardStyle {
  return {
    back: backId(c.cardBack),
    fourColour: c.fourColourSuits,
    largeIndex: c.largeIndex,
    leftHanded: c.leftHanded,
    drag: c.drag,
    speed: c.speed,
  };
}

function useComfortStyle(): CardStyle {
  const [comfort] = useComfort();
  return useMemo(() => fromComfort(comfort), [comfort]);
}

/**
 * The style in force here. A provider, once above a component, stays above it for as long as the component is
 * mounted (moving it would remount), so this branch never changes the order of hooks. It keeps sixty cards from
 * each opening their own subscription to the comfort document.
 */
export function useCardStyle(): CardStyle {
  const given = useContext(StyleContext);
  // eslint-disable-next-line react-hooks/rules-of-hooks
  return given ?? useComfortStyle();
}

const FIELDS: readonly (keyof CardStyle)[] = ['back', 'fourColour', 'largeIndex', 'leftHanded', 'drag', 'speed'];

function isComplete(v: Partial<CardStyle>): v is CardStyle {
  return FIELDS.every((k) => v[k] !== undefined);
}

function Patched({ value, children }: { value: Partial<CardStyle>; children: ReactNode }) {
  const base = useCardStyle();
  const set = Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined)) as Partial<CardStyle>;
  return <StyleContext.Provider value={{ ...base, ...set }}>{children}</StyleContext.Provider>;
}

/** Overrides parts of the style for demos, previews and tests. A complete value needs no session at all. */
export function CardStyleProvider({ value, children }: { value: Partial<CardStyle>; children: ReactNode }) {
  if (isComplete(value)) return <StyleContext.Provider value={value}>{children}</StyleContext.Provider>;
  return <Patched value={value}>{children}</Patched>;
}

/** Hands an already resolved style to the cards inside a kit component. */
export function StyleScope({ style, children }: { style: CardStyle; children: ReactNode }) {
  return <StyleContext.Provider value={style}>{children}</StyleContext.Provider>;
}
