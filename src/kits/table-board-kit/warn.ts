const said = new Set<string>();
/** Development only, each message once. */
export function warn(message: string): void {
  if (!import.meta.env.DEV || said.has(message)) return;
  said.add(message);
  console.warn(`[table-board-kit] ${message}`);
}
