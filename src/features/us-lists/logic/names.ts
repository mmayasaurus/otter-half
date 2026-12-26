import { normalizeName } from '@/kits/us-plan-kit';

/** What a title is matched by. Names without a letter or digit ("🍕") have no normal form and match on themselves. */
export const normOf = (title: string): string =>
  normalizeName(title) || title.normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim();
