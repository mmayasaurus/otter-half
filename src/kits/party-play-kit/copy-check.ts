// The copy law as code: phrases that never reach a partner through a party notice or feed line (spec 4.12). Pure.
import { BANNED_PHRASES } from './strings';

export function checkCopy(text: string): string[] {
  const t = String(text ?? '').toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, ' ');
  return BANNED_PHRASES.filter((phrase) => t.includes(phrase));
}
