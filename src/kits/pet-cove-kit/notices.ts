// Small one-line messages from the engine to whatever screen is open (shown as a toast by the kit's components).
type Listener = (text: string) => void;
const listeners = new Set<Listener>();
export function onNotice(fn: Listener): () => void {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}
/** Only the most recently mounted listener shows it, so two open components do not say it twice. */
export function notice(text: string): void {
  [...listeners].pop()?.(text);
}
