// Cutting text by code points, so an emoji or an accent never breaks in half.
export function clip(text: string, max: number): string {
  const chars = Array.from(text);
  return chars.length <= max ? text : `${chars.slice(0, max - 1).join('').trimEnd()}…`;
}
export const len = (text: string): number => Array.from(text).length;
export const many = (n: number, one: string, more: string): string => `${n} ${n === 1 ? one : more}`;
