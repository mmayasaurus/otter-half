/** True when text is set so large that a row of equal parts no longer holds its words. Read when a screen opens. */
export function isLargeText(): boolean {
  return Number.parseFloat(getComputedStyle(document.documentElement).fontSize) >= 22;
}
