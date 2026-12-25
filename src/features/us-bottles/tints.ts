// Six glass colours for bottles. Which one a bottle gets is derived from its id (logic.tintOf), never stored.
export interface Tint { id: string; glass: string; deep: string; shine: string }
export const TINTS: readonly Tint[] = [
  { id: 'sea-green', glass: '#7fc7ac', deep: '#2f7f69', shine: '#e2f8ee' },
  { id: 'amber', glass: '#e5ae5c', deep: '#99611b', shine: '#fdefcd' },
  { id: 'sky', glass: '#8fc3e2', deep: '#37749c', shine: '#e8f6fd' },
  { id: 'rose', glass: '#e8a3ad', deep: '#a04d62', shine: '#fdeaec' },
  { id: 'lilac', glass: '#bcaae0', deep: '#6b559f', shine: '#f2ecfd' },
  { id: 'clear', glass: '#d3dfdd', deep: '#6d8785', shine: '#ffffff' },
];
