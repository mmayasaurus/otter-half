// The one toast for Pearls that rolled in while nobody was looking at a chip (spec 3.6). Pure.
import type { LateNews } from '../bus';
import { lineOf, t } from '../strings';

const NAMED = 3;

export function lateText(news: readonly LateNews[]): string {
  const paid = news.filter((item) => item.receipt.pearls > 0);
  if (paid.length === 0) return '';
  const nouns: string[] = [];
  for (const item of paid) {
    const noun = lineOf(`noun.${item.pair}`);
    if (!nouns.includes(noun)) nouns.push(noun);
  }
  const list = nouns.slice(0, NAMED).join(', ') + (nouns.length > NAMED ? `, ${t('ceremony.more', { n: nouns.length - NAMED })}` : '');
  const n = paid.reduce((sum, item) => sum + item.receipt.pearls, 0);
  if (n === 1) return t('late.pearl.one', { list });
  return n === 2 ? t('late.pearl.two', { list }) : t('late.pearl.many', { n, list });
}
