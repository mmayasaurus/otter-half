// Typing or pasting an invite or device code, with clear words when it does not work.
import { useState } from 'react';
import { Button, TextField } from '@/core/ui';
import { codeProblemCopy, extractCode, formatCode, looksLikeCode, type CodeKind, type CodeProblem } from '../logic/codes';

export function CodeProblemNote({ problem, kind }: { problem: CodeProblem; kind: CodeKind }) {
  const copy = codeProblemCopy(problem, kind);
  return (
    <div role="alert" className="rounded-card bg-warn-soft px-4 py-3">
      <p className="font-extrabold text-ink">{copy.title}</p>
      <p className="mt-0.5 text-sm text-ink-2">{copy.body}</p>
    </div>
  );
}

export function CodeEntry({ kind, initial, problem, busy, cta, onSubmit, onEdit }: { kind: CodeKind; initial: string; problem: CodeProblem | null; busy: boolean; cta: string; onSubmit: (code: string) => void; onEdit: () => void }) {
  const [text, setText] = useState(formatCode(initial));
  const [short, setShort] = useState(false);
  const code = extractCode(text);
  const submit = () => {
    if (!looksLikeCode(code)) {
      setShort(true);
      return;
    }
    onSubmit(code);
  };
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <TextField
        label={kind === 'join' ? 'Invite code' : 'Device code'}
        value={text}
        onChange={(value) => {
          // A pasted link shrinks to its code at once.
          setText(/\/(join|link)\//.test(value) ? formatCode(extractCode(value)) : value.toUpperCase());
          setShort(false);
          onEdit();
        }}
        placeholder="ABCD EFGH"
        autoCapitalize="characters"
        autoCorrect="off"
        autoComplete="one-time-code"
        spellCheck={false}
        enterKeyHint="go"
        error={short ? 'That looks too short. Codes have eight letters and numbers.' : undefined}
        hint={kind === 'join' ? 'You can paste the whole link too.' : 'It is on your other device, under Settings, Link another device.'}
      />
      {problem && <CodeProblemNote problem={problem} kind={kind} />}
      <Button type="submit" size="lg" block loading={busy}>{cta}</Button>
    </form>
  );
}
