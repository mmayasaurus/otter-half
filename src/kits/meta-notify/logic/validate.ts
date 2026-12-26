// Input checks for notices and Wake posts (spec 4.1 steps 2 to 4, 4.11 step 3). Pure apart from the copy lint.
import { lintCopy } from '@/core/copy';
import type { CopyIssue } from '@/core/copy';
import { NOTIFY_CONFIG } from '../config';
import type { FeedPost, MemberId, NoticeClass, NoticeInput } from '../types';

/** The call itself is wrong: an unknown class, a missing link, a title that is too long. Thrown in every build. */
export class NotifyInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'NotifyInputError';
  }
}

/** The words break the no-fault voice. Thrown in dev and test builds only. */
export class NotifyCopyError extends Error {
  readonly issues: readonly CopyIssue[];
  constructor(what: string, issues: readonly CopyIssue[]) {
    super(`${what}: ${issues.map((i) => `${i.key} breaks "${i.rule}" (${i.excerpt})`).join('; ')}`);
    this.name = 'NotifyCopyError';
    this.issues = issues;
  }
}

/** A Wake post is malformed or breaks the voice. Thrown in dev and test; production drops the post. */
export class FeedInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'FeedInputError';
  }
}

const CLASSES: readonly NoticeClass[] = ['partner', 'turn', 'app'];
const KIND = /^[a-z][a-z0-9-]*(\.[a-z0-9-]+){1,3}$/;
const size = (text: string): number => Array.from(text).length;
const isText = (v: unknown): v is string => typeof v === 'string';
const isQuoted = (v: unknown): boolean => v === undefined || (Array.isArray(v) && v.length <= 4 && v.every(isText));
const isPath = (v: unknown): boolean => isText(v) && v.startsWith('/') && !v.startsWith('//');

/** Throws NotifyInputError when the call is malformed. `recipients` are the resolved member ids. */
export function validateNotice(n: NoticeInput, me: MemberId, recipients: readonly MemberId[]): void {
  const { limits } = NOTIFY_CONFIG;
  const fail = (why: string): never => {
    throw new NotifyInputError(`notify.send: ${why}`);
  };
  if (!CLASSES.includes(n.cls)) fail(`cls must be 'partner', 'turn' or 'app', got "${String(n.cls)}"`);
  if (!isText(n.kind) || !KIND.test(n.kind)) fail(`kind must be dotted lower case such as 'match.turn', got "${String(n.kind)}"`);
  if (!isText(n.moduleId) || n.moduleId === '') fail('moduleId is empty');
  if (!isText(n.title) || n.title.trim() === '') fail('title is empty');
  if (size(n.title) > limits.title) fail(`title is over ${limits.title} characters`);
  if (n.titleMany !== undefined && !n.titleMany.includes('{n}')) fail("titleMany must contain '{n}'");
  if (n.titleMany !== undefined && size(n.titleMany) > limits.title) fail(`titleMany is over ${limits.title} characters`);
  if (n.body !== undefined && size(n.body) > limits.body) fail(`body is over ${limits.body} characters`);
  if (!isPath(n.link)) fail("link must be an in-app path that starts with '/'");
  if (n.tag !== undefined && (n.tag.trim() === '' || size(n.tag) > limits.tag)) fail(`tag must have 1 to ${limits.tag} characters`);
  if (n.tag?.startsWith('~')) fail("tag may not start with '~'");
  if (!isQuoted(n.quoted)) fail('quoted must be at most 4 strings');
  if (n.cls === 'partner' && recipients.includes(me)) fail("cls 'partner' is for things one partner does for the other, not for yourself");
}

/** The copy issues in a notice's own words, in nudge mode. What the couple typed is theirs: `raftName` and `quoted` are left out. */
export function lintNotice(n: NoticeInput, names: string[], raftName = ''): CopyIssue[] {
  const strings: Record<string, string> = { title: n.title };
  if (n.titleMany !== undefined) strings.titleMany = n.titleMany;
  if (n.body !== undefined && n.body !== '' && !n.bodyIsUserText) strings.body = n.body;
  return lintCopy(strings, { nudge: true, names, quoted: [raftName, ...(n.quoted ?? [])] });
}

/** Throws FeedInputError when a Wake post is malformed or its words break the voice. */
export function validatePost(p: FeedPost, names: string[], raftName = ''): void {
  const { limits } = NOTIFY_CONFIG;
  const fail = (why: string): never => {
    throw new FeedInputError(`feed.post: ${why}`);
  };
  if (!isText(p.kind) || !KIND.test(p.kind)) fail(`kind must be dotted lower case such as 'match.done', got "${String(p.kind)}"`);
  if (!isText(p.moduleId) || p.moduleId === '') fail('moduleId is empty');
  if (!isText(p.line) || p.line.trim() === '' || size(p.line) > limits.feedLine) fail(`line must have 1 to ${limits.feedLine} characters`);
  if (p.lineMany !== undefined && !p.lineMany.includes('{n}')) fail("lineMany must contain '{n}'");
  if (p.lineMany !== undefined && size(p.lineMany) > limits.feedLine) fail(`lineMany is over ${limits.feedLine} characters`);
  if (p.actors !== 'raft' && (!Array.isArray(p.actors) || p.actors.length === 0)) fail("actors must be 'raft' or at least one member id");
  if (p.dedupeKey !== undefined && (p.dedupeKey === '' || size(p.dedupeKey) > limits.dedupeKey)) {
    fail(`dedupeKey must have 1 to ${limits.dedupeKey} characters`);
  }
  if (p.link !== undefined && !isPath(p.link)) fail("link must be an in-app path that starts with '/'");
  if (p.weight !== undefined && ![1, 2, 3].includes(p.weight)) fail('weight must be 1, 2 or 3');
  if (!isQuoted(p.quoted)) fail('quoted must be at most 4 strings');
  // To the lint an actor is the partner: '{actors} hasn't …' is the same finger pointed.
  const named = (line: string): string => line.replaceAll('{actors}', '{partner}');
  const strings: Record<string, string> = { line: named(p.line) };
  if (p.lineMany !== undefined) strings.lineMany = named(p.lineMany);
  const issues = lintCopy(strings, { names, quoted: [raftName, ...(p.quoted ?? [])] });
  if (issues.length > 0) fail(issues.map((i) => `${i.key} breaks "${i.rule}" (${i.excerpt})`).join('; '));
}
