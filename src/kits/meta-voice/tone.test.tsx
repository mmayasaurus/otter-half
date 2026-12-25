// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Session } from '@/core/sdk';
import { getPref, setPref } from '@/core/prefs';
import { namesFrom, useNames } from './names';
import { PLAIN_WORDS_PREF, ToneScope, usePlainWords, useSay, useTerm, useTone } from './tone';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let session: Session;
vi.mock('@/core/sdk', () => ({ useSession: () => session }));

const member = (id: string, name: string) => ({ id, name, color: 'x', otter: { fur: 'x', belly: 'x' }, joinedAt: 0 });
const raft = (name: string, ...members: ReturnType<typeof member>[]): Session => ({
  status: 'ready',
  space: { id: 's', name, createdAt: 0, members },
  me: members[0] ?? null,
  partner: members[1] ?? null,
});

afterEach(() => setPref(PLAIN_WORDS_PREF, false));

function Tone() {
  return <i>{useTone()}</i>;
}
function Lines() {
  const say = useSay();
  return (
    <>
      <p>{say('toast.sentFor')}</p>
      <p>{say('empty.feed.body')}</p>
      <p>{say('offline.live')}</p>
    </>
  );
}
function Line({ tone }: { tone?: 'warm' }) {
  return <>{useSay()('toast.saved', undefined, { tone, seed: 'b' })}</>;
}
function Term() {
  return <>{useTerm()('wake')}</>;
}
function Toggle() {
  const [on, setOn] = usePlainWords();
  return <button onClick={() => setOn(!on)}>{on ? 'on' : 'off'}</button>;
}
function Names() {
  return <>{JSON.stringify(useNames()).replaceAll('"', '')}</>;
}

describe('namesFrom', () => {
  it('finds me and the other one, trimmed', () => {
    const members = [{ id: '2', name: ' Alex ' }, { id: '1', name: ' Sam' }];
    expect(namesFrom(members, '1', ' Driftwood ')).toEqual({ me: 'Sam', partner: 'Alex', raft: 'Driftwood' });
  });
  it('falls back for empty names, one member and no members', () => {
    expect(namesFrom([{ id: '1', name: '  ' }, { id: '2', name: ' ' }], '1')).toEqual({ me: 'friend', partner: null, raft: 'the Raft' });
    expect(namesFrom([{ id: '1', name: 'Sam' }], '1', '')).toEqual({ me: 'Sam', partner: null, raft: 'the Raft' });
    expect(namesFrom([], '1')).toEqual({ me: 'friend', partner: null, raft: 'the Raft' });
  });
});

describe('useNames', () => {
  it('reads the session, and is safe before there is one', () => {
    session = raft('', member('1', 'Sam'), member('2', 'Alex'));
    expect(renderToStaticMarkup(<Names />)).toBe('{me:Sam,partner:Alex,raft:the Raft}');
    session = { status: 'loading', space: null, me: null, partner: null };
    expect(renderToStaticMarkup(<Names />)).toBe('{me:friend,partner:null,raft:the Raft}');
  });
});

describe('ToneScope', () => {
  it('is warm outside, takes the innermost scope, and never leaves calm', () => {
    expect(renderToStaticMarkup(<Tone />)).toBe('<i>warm</i>');
    expect(renderToStaticMarkup(<ToneScope tone="plain"><ToneScope tone="playful"><Tone /></ToneScope></ToneScope>)).toBe('<i>playful</i>');
    expect(renderToStaticMarkup(<ToneScope tone="calm"><ToneScope tone="playful"><Tone /></ToneScope></ToneScope>)).toBe('<i>calm</i>');
  });
});

describe('useSay', () => {
  it('fills the partner, and shows the three solo lines without one', () => {
    session = raft('', member('1', 'Sam'), member('2', 'Alex'));
    expect(renderToStaticMarkup(<Lines />)).toContain('Saved for when Alex surfaces.');
    session = raft('', member('1', 'Sam'));
    const solo = renderToStaticMarkup(<Lines />);
    expect(solo).toBe(
      '<p>Saved for later.</p><p>Things you do on the Raft leave a trail. One small thing starts it.</p>' +
        '<p>Live play needs two. You can still set the table.</p>',
    );
    expect(solo).not.toContain('your partner');
  });

  it('takes its tone from the scope unless the caller sets one', () => {
    session = raft('', member('1', 'Sam'));
    const warm = renderToStaticMarkup(<Line />);
    expect(warm).toBe('Tucked away.');
    expect(renderToStaticMarkup(<ToneScope tone="calm"><Line /></ToneScope>)).toBe('Saved.');
    expect(renderToStaticMarkup(<ToneScope tone="calm"><Line tone="warm" /></ToneScope>)).toBe(warm);
  });
});

describe('Plain words', () => {
  it('switches mounted lines and terms at once', async () => {
    session = raft('', member('1', 'Sam'));
    const box = document.createElement('div');
    const root = createRoot(box);
    await act(async () => root.render(<><Line /> <Term /> <Toggle /></>));
    expect(box.textContent).toBe('Tucked away. the Wake off');
    await act(async () => box.querySelector('button')!.click());
    expect(getPref(PLAIN_WORDS_PREF, false)).toBe(true);
    expect(box.textContent).toBe('Saved. activity feed on');
    await act(async () => root.unmount());
  });
});
