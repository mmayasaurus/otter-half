// The ref route rule (spec 4.4): every us- feature serves /f/<module>/<kind>/<encoded id>.
import { link } from '@/core/nav';
import type { UsRef } from './types';

export function refLink(ref: UsRef): string {
  return link(ref.module, `/${ref.kind}/${encodeURIComponent(ref.id)}`);
}
