// The README's reference copy is what feature authors start from, so it has to pass the gates it is written for.
import { describe, expect, it } from 'vitest';
import readme from '../README.md?raw';
import { lintNotice, validateNotice, validatePost } from '../logic/validate';
import type { NoticeClass, NoticeInput } from '../types';

const text = readme.split('## Copy to start from')[1]!.split('\n## ')[0]!;
const rows = [...text.matchAll(/^\| (partner|turn|app) \| `([^`]+)` \| (.+) \|$/gm)];
const lines = [...text.matchAll(/^- (.+)$/gm)].map((m) => m[1]!);

describe('the README', () => {
  it('has ten notices, all sendable', () => {
    expect(rows).toHaveLength(10);
    for (const [, cls, kind, title] of rows) {
      const n: NoticeInput = { to: 'partner', cls: cls as NoticeClass, kind: kind!, moduleId: 'word-dive', title: title!, link: '/f/word-dive' };
      expect(lintNotice(n, ['Sam', 'Alex']), title).toEqual([]);
      expect(() => validateNotice(n, 'me', ['them'])).not.toThrow();
    }
  });
  it('has ten Wake lines, all postable', () => {
    expect(lines).toHaveLength(10);
    for (const line of lines) expect(() => validatePost({ kind: 'match.done', moduleId: 'word-dive', line, actors: 'raft' }, ['Sam', 'Alex']), line).not.toThrow();
  });
});
