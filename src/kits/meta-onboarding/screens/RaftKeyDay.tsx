// S12 /welcome/raft-key: why, the words, a light check, and a charm.
import { useState, type ReactElement } from 'react';
import { motion } from 'motion/react';
import { Copy, KeyRound } from 'lucide-react';
import { celebrate, sfx, useReducedMotion } from '@/core/fx';
import { Button, toast } from '@/core/ui';
import { Figure } from '../art/scene';
import { KeyCharm } from '../art/things';
import { useBusy, useCrew } from '../hooks';
import { keyCheck, type KeyCheck } from '../logic/keycheck';
import { useEnv } from '../ports';
import { t } from '../strings';
import { Beat, Frame } from './parts';

type Phase = 'why' | 'words' | 'check' | 'saved';

function Words({ words, blanks, filled }: { words: string[]; blanks?: number[]; filled?: Record<number, string> }): ReactElement {
  return (
    <ol className="grid grid-cols-2 gap-2">
      {words.map((word, i) => {
        const hidden = blanks?.includes(i) && filled?.[i] === undefined;
        return (
          <li key={i} className={`flex min-h-[3.4rem] items-center gap-2 rounded-control px-3 text-lg ${hidden ? 'border-2 border-dashed border-line-strong' : 'bg-surface shadow-card'}`}>
            <span className="w-5 text-sm text-ink-2">{i + 1}</span>
            <span className="min-w-0 break-words font-extrabold text-ink">{hidden ? <span aria-label={t('key.check.word', { n: i + 1 })}>…</span> : word}</span>
          </li>
        );
      })}
    </ol>
  );
}

function Check({ check, words, onDone }: { check: KeyCheck; words: string[]; onDone(): void }): ReactElement {
  const reduced = useReducedMotion();
  const [filled, setFilled] = useState<Record<number, string>>({});
  const [wrong, setWrong] = useState<{ word: string; n: number } | null>(null);
  const blank = check.blanks.find((i) => filled[i] === undefined);
  const pick = (word: string) => {
    if (blank === undefined) return;
    if (word !== words[blank]) {
      sfx.play('error', { volume: 0.4 });
      return setWrong((w) => ({ word, n: (w?.n ?? 0) + 1 }));
    }
    sfx.play('match');
    setWrong(null);
    const next = { ...filled, [blank]: word };
    setFilled(next);
    if (check.blanks.every((i) => next[i] !== undefined)) onDone();
  };
  return (
    <div className="flex flex-col gap-5">
      <p className="text-ink-2">{t('key.check')}</p>
      <Words words={words} blanks={check.blanks} filled={filled} />
      {blank !== undefined && (
        <div role="group" aria-label={t('key.check.word', { n: blank + 1 })}>
          <p className="mb-2 font-bold text-ink">{t('key.check.word', { n: blank + 1 })}</p>
          <div className="grid grid-cols-2 gap-2">
            {check.chips.map((word) => (
              <motion.div key={`${word}-${wrong?.word === word ? wrong.n : 0}`} initial={false} animate={wrong?.word === word && !reduced ? { x: [0, -7, 7, -4, 0] } : { x: 0 }} transition={{ duration: 0.3 }}>
                <Button block variant="secondary" disabled={Object.values(filled).includes(word)} onClick={() => pick(word)}>{word}</Button>
              </motion.div>
            ))}
          </div>
          <p aria-live="polite" className="mt-3 min-h-6 text-center text-ink-2">{wrong ? t('key.check.again') : ''}</p>
        </div>
      )}
    </div>
  );
}

export function RaftKeyDay(): ReactElement {
  const env = useEnv();
  const crew = useCrew();
  const key = env.hooks.useRaftKey();
  const reduced = useReducedMotion();
  const { busy, failed, run } = useBusy();
  const [phase, setPhase] = useState<Phase>('why');
  const [words, setWords] = useState<string[] | null>(null);
  const [check, setCheck] = useState<KeyCheck | null>(null);
  const [note, setNote] = useState('');
  const home = () => env.nav.go('/');
  const back = phase === 'words' ? () => setPhase('why') : phase === 'check' ? () => setPhase('words') : home;

  const make = () => run(async () => {
    setNote('');
    const made = await key.make();
    if (!made) return setNote(t('key.offline'));
    setWords(made);
    setPhase('words');
  });
  const show = () => {
    if (!key.words) return void make();
    setWords(key.words);
    setPhase('words');
  };
  const saved = () => {
    sfx.play('success');
    if (key.theirs) sfx.play('match', { delay: 0.45 });
    celebrate('stars', { count: 18, sound: false });
    setPhase('saved');
  };
  const made = key.mine && !key.words;
  const footer = !key.available ? <Button size="lg" block onClick={home}>{t('invite.btn.raft')}</Button>
    : phase === 'why' ? <Button size="lg" block icon={KeyRound} loading={busy} onClick={made ? () => void make() : show}>{t(made ? 'key.btn.new' : 'key.btn.show')}</Button>
      : phase === 'words' && words ? <Button size="lg" block onClick={() => { setCheck(keyCheck(words, env.device.newId())); setPhase('check'); }}>{t('key.btn.written')}</Button>
        : phase === 'saved' ? <Button size="lg" block onClick={home}>{t('invite.btn.raft')}</Button> : undefined;

  return (
    <Frame title={t(phase === 'saved' ? 'key.saved.title' : phase === 'words' ? 'key.words' : 'key.title')} back={back} footer={footer}>
      <Beat id={phase}>
        <div className="mx-auto w-full max-w-[26rem] pt-2" data-key-phase={phase}>
          {phase === 'why' && (
            <div className="flex flex-col gap-5">
              <div className="flex justify-center rounded-card bg-shell-soft py-5"><KeyCharm color={crew?.me.color ?? '#0f8f8a'} size={92} /></div>
              {key.available ? (
                <>{(['key.why.1', 'key.why.2', 'key.why.3'] as const).map((k) => <p key={k} className="text-[1.06rem] leading-relaxed text-ink">{t(k)}</p>)}
                  {made && <p className="rounded-card bg-surface-2 p-4 text-ink-2">{t('key.have')}</p>}</>
              ) : <p className="text-[1.06rem] text-ink">{t('key.none')}</p>}
              <p aria-live="polite" className="text-ink-2 empty:hidden">{note || (failed ? t('error.retry') : '')}</p>
            </div>
          )}
          {phase === 'words' && words && (
            <div className="flex flex-col gap-4">
              <p className="text-ink-2">{t('key.words.help')}</p>
              <Words words={words} />
              <Button variant="ghost" icon={Copy} className="self-center" onClick={() => void env.device.copy(words.join(' ')).then((ok) => toast(t(ok ? 'invite.copied' : 'invite.copy.failed'), { key: 'copy' }))}>{t('key.btn.copy')}</Button>
            </div>
          )}
          {phase === 'check' && words && check && <Check check={check} words={words} onDone={saved} />}
          {phase === 'saved' && crew && (
            <div className="flex flex-col items-center gap-6 pt-4 text-center" role="status">
              <div className="relative"><Figure look={crew.me.otter} memberId={crew.me.id} pose="cheer" mood="excited" size={150} /></div>
              <div className="flex h-24 items-start justify-center" aria-hidden="true">
                <motion.div initial={reduced ? { opacity: 0 } : { rotate: 38, x: -40 }} animate={{ opacity: 1, rotate: 0, x: key.theirs ? 9 : 0 }} transition={reduced ? { duration: 0.15 } : { type: 'spring', stiffness: 120, damping: 7 }} style={{ originY: 0 }}><KeyCharm color={crew.me.color} /></motion.div>
                {key.theirs && crew.partner && <motion.div initial={reduced ? { opacity: 0 } : { rotate: -38, x: 40 }} animate={{ opacity: 1, rotate: 0, x: -9 }} transition={reduced ? { duration: 0.15 } : { type: 'spring', stiffness: 120, damping: 7 }} style={{ originY: 0 }}><KeyCharm color={crew.partner.color} flip /></motion.div>}
              </div>
              <p className="text-lg text-ink">{t(key.theirs ? 'key.saved.both' : 'key.saved.body')}</p>
            </div>
          )}
        </div>
      </Beat>
    </Frame>
  );
}
