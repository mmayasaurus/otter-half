// "Something may need doing": a one-line seam so that actions can ask for a reconcile run without importing it.
let handler: () => void = () => {};
export function onWake(fn: () => void): void {
  handler = fn;
}
export const wake = (): void => handler();
