// Invite and device-link codes: tidy what people type or paste, and build the links we share.

/** Uppercase letters and digits only — spaces, dashes and stray punctuation are dropped. */
export function normalizeCode(input: string): string {
  return input.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

/** Show a code in two or three easy-to-read groups: 'K7MQ2X' → 'K7M Q2X'. */
export function formatCode(code: string): string {
  const clean = normalizeCode(code);
  if (clean.length <= 4) return clean;
  const size = clean.length % 3 === 0 ? 3 : 4;
  const groups: string[] = [];
  for (let i = 0; i < clean.length; i += size) groups.push(clean.slice(i, i + size));
  return groups.join(' ');
}

/** The code inside whatever was pasted: a bare code, or a /join/<code> or /link/<code> address. */
export function extractCode(text: string): string {
  const trimmed = text.trim();
  const m = trimmed.match(/\/(?:join|link)\/([A-Za-z0-9][A-Za-z0-9 -]*)/);
  return normalizeCode(m ? m[1] : trimmed);
}

export type CodeKind = 'join' | 'link';

/** The address a partner (or a second device) can open: https://<origin>/join/<code>. */
export function codeLink(origin: string, kind: CodeKind, code: string): string {
  return `${origin.replace(/\/+$/, '')}/${kind}/${normalizeCode(code)}`;
}

/** Codes are short; anything outside this range cannot be a real one, so we do not bother the server. */
export function looksLikeCode(code: string): boolean {
  const clean = normalizeCode(code);
  return clean.length >= 4 && clean.length <= 12;
}

export type CodeProblem = 'unknown' | 'expired' | 'full' | 'offline' | 'busy' | 'other';

/** Sort a failed join or claim into something we can explain. `status` is the HTTP status when known. */
export function classifyCodeError(err: unknown): CodeProblem {
  const e = err as { name?: unknown; status?: unknown; code?: unknown; message?: unknown } | null;
  const name = typeof e?.name === 'string' ? e.name : '';
  const status = typeof e?.status === 'number' ? e.status : 0;
  const text = `${typeof e?.code === 'string' ? e.code : ''} ${typeof e?.message === 'string' ? e.message : ''}`.toLowerCase();
  if (name === 'OfflineError' || /offline|failed to fetch|networkerror|load failed/.test(text)) return 'offline';
  if (status === 429 || /rate_limited|rate limit|too many|slow down/.test(text)) return 'busy';
  if (status === 410 || /expired|used/.test(text)) return 'expired';
  if (status === 409 || /raft_full|is full|already has two|two members/.test(text)) return 'full';
  if (status === 404 || status === 400 || /not found|not_found|bad_code|unknown|invalid|no such/.test(text)) return 'unknown';
  return 'other';
}

/** What to tell the person, in the app's voice: what happened and what to do next. */
export function codeProblemCopy(problem: CodeProblem, kind: CodeKind): { title: string; body: string } {
  const who = kind === 'join' ? 'your partner' : 'your other device';
  switch (problem) {
    case 'unknown':
      return { title: 'That code does not match', body: `Check it against ${who}'s screen and type it again.` };
    case 'expired':
      return { title: 'That code has run out', body: `Codes work once and only for a little while. Ask ${who} for a fresh one.` };
    case 'full':
      return { title: 'This Raft already has two', body: 'A Raft holds exactly two partners. To add another phone of yours, use "Link another device" in Settings on the first one.' };
    case 'offline':
      return { title: 'No connection right now', body: 'Joining needs the internet for a moment. Try again when you are back online.' };
    case 'busy':
      return { title: 'Too many tries', body: 'Wait a minute, then try the code again.' };
    default:
      return { title: 'That did not work', body: 'Nothing was changed. Try again in a moment.' };
  }
}

/** How long a code is still good, in the unit a person would use. Invites last days, device codes minutes. */
export function timeLeft(ms: number): string {
  if (ms <= 0) return 'This code has run out.';
  const minutes = Math.max(1, Math.round(ms / 60_000));
  const hours = Math.round(minutes / 60);
  const days = Math.round(hours / 24);
  const [n, unit] = minutes < 60 ? [minutes, 'minute'] : hours <= 48 ? [hours, 'hour'] : [days, 'day'];
  return `Works once, for the next ${n} ${n === 1 ? unit : `${unit}s`}.`;
}
