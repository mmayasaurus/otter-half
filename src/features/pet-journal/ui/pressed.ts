// Which page was pressed just now, so the small ceremony happens once and not after a reload.
const fresh = new Set<string>();
export const markPressed = (id: string): void => void fresh.add(id);
export const wasPressed = (id: string): boolean => fresh.has(id);
export const pressedSeen = (id: string): void => void fresh.delete(id);
