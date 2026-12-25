/** Something small did not work and the person need not hear about it; a developer should. */
export function warn(what: string, error: unknown): void {
  console.warn(`[pet-rituals] ${what}:`, error);
}
