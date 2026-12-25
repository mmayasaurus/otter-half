// Split text into plain and URL tokens. No previews are ever fetched.
export interface Token { t: 'text' | 'url'; v: string }

const URL_RE = /https?:\/\/[^\s<>"']+/gi;
const TRAILING = /[.,!?)]+$/;

export function linkify(text: string): Token[] {
  const out: Token[] = [];
  let last = 0;
  const push = (t: Token['t'], v: string): void => {
    if (!v) return;
    const prev = out[out.length - 1];
    if (t === 'text' && prev && prev.t === 'text') prev.v += v;
    else out.push({ t, v });
  };
  for (const match of text.matchAll(URL_RE)) {
    const start = match.index ?? 0;
    let url = match[0];
    const trail = url.match(TRAILING);
    if (trail) url = url.slice(0, url.length - trail[0].length);
    // "http://" on its own is not a link
    if (!/^https?:\/\/[^/?#]/i.test(url)) continue;
    push('text', text.slice(last, start));
    push('url', url);
    last = start + url.length;
  }
  push('text', text.slice(last));
  return out;
}
