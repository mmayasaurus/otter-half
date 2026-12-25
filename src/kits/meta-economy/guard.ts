// Wrong arguments are loud in development and harmless in production (spec 3.3).
function isDev(): boolean {
  const env = (import.meta as { env?: { DEV?: boolean } }).env;
  return env?.DEV ?? true;
}

let strict = isDev();

/** Throws while developing; returns false (the call then does nothing) in a production build. */
export function check(ok: boolean, message: string): boolean {
  if (ok) return true;
  if (strict) throw new Error(`rewards: ${message}`);
  console.warn(`[rewards] ${message}`);
  return false;
}

const warned = new Set<string>();
export function warnOnce(message: string): void {
  if (!strict || warned.has(message)) return;
  warned.add(message);
  console.warn(`[rewards] ${message}`);
}

/** Test seam: behave like a production build. */
export function _setStrictForTests(value: boolean): void {
  strict = value;
}
