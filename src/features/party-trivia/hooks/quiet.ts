// For work that is a courtesy or runs again later anyway: say so in the log instead of on the screen.
import { MODULE_ID } from '../config';

export const later = (what: string) => (error: unknown): void => console.warn(`[${MODULE_ID}] ${what} did not go through`, error);
