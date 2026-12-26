// One round on my own (spec 3.8 and 4.13). Nothing is stored but my best.
import { useState } from 'react';
import { celebrate, haptics, sfx, useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import { now, useMe } from '@/core/sdk';
import { Badge, Button, Card, OtterAvatar, Screen, SegmentedControl, Switch, cx, toast } from '@/core/ui';
import { LetterTile, useCalmMode } from '@/kits/word-play-kit';
import { t } from '../data/strings';
import { tidy } from '../logic/answers';
import { practiceRows, practiceScore } from '../logic/score';
import { LetterPebble, clockLabel } from '../parts/bits';
import { drawPractice, usePackSettings, usePracticeBest } from '../store';
import type { RoundDef } from '../types';
import { Play } from './Play';

type Stage =
  | { kind: 'ready' }
  | { kind: 'playing'; def: RoundDef; startedAt: number; endsAt: number }
  | { kind: 'marking'; def: RoundDef; answers: string[] };

function Marking({ def, answers, onAgain }: { def: RoundDef; answers: string[]; onAgain: () => void }) {
  const nav = useNav();
  const still = useReducedMotion();
  const [best, saveBest] = usePracticeBest();
  const rows = practiceRows(answers, def.letter);
  const [kept, setKept] = useState<readonly boolean[]>(() => rows.map((r) => r.present));
  const [record, setRecord] = useState<number | null>(null);
  const score = practiceScore(rows, kept);
  const L = def.letter.toUpperCase();
  /** The total counts once I have finished being my own judge. */
  const settle = () => {
    if (score <= best) return false;
    saveBest(score);
    setRecord(score);
    sfx.play('win');
    haptics.success();
    if (!still) celebrate('stars');
    return true;
  };
  const leave = (then: () => void) => {
    if (settle()) toast(t('practice.newBest', { n: score }), { icon: '⭐' });
    then();
  };
  return (
    <Screen
      title="Practice round" subtitle={t('practice.mark')} back={() => leave(nav.back)}
      footer={<Button block size="lg" onClick={() => leave(onAgain)}>{t('btn.another')}</Button>}
    >
      <div className="mx-auto flex max-w-lg flex-col gap-4">
        <Card tone="good" className="flex items-center gap-4">
          <LetterTile letter={def.letter} size="lg" />
          <div className="flex-1">
            <p className="nums font-display text-4xl leading-none font-bold text-ink">{score}</p>
            <p className="nums mt-1 text-sm font-bold text-ink-2">{t('practice.best', { n: Math.max(best, record ?? 0) })}</p>
          </div>
        </Card>
        <Card padded={false}>
          <ul className="divide-y divide-line">
            {rows.map((row, i) => (
              <li key={i} className="flex items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-ink-2">{def.cats[i]!.text}</p>
                  <p className={cx('font-bold wrap-anywhere', row.present ? 'text-ink' : 'text-ink-3', row.text !== '' && !row.present && 'line-through')}>{row.text || t('verdict.blank')}</p>
                  {row.text !== '' && !row.present && <p className="text-sm text-ink-2">{t('verdict.off', { L })}</p>}
                  {row.bonus && <Badge tone="good" className="mt-1">{t('verdict.bonus', { L })}</Badge>}
                </div>
                <Switch
                  label={`Keep ${row.text || def.cats[i]!.text}`} hideLabel value={kept[i]!} disabled={!row.present}
                  onChange={(on) => {
                    sfx.play(on ? 'pop' : 'tap');
                    setKept(kept.map((k, j) => (j === i ? on : k)));
                  }}
                />
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </Screen>
  );
}

export function Practice() {
  const me = useMe();
  const settings = usePackSettings();
  const [calm] = useCalmMode();
  const [best] = usePracticeBest();
  const [secs, setSecs] = useState<75 | 120>(75);
  const [stage, setStage] = useState<Stage>({ kind: 'ready' });
  const [busy, setBusy] = useState(false);

  const start = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const def = await drawPractice(settings);
      sfx.play('flip');
      haptics.medium();
      const at = now();
      setStage({ kind: 'playing', def, startedAt: at, endsAt: calm ? 0 : at + secs * 1000 });
    } catch (error) {
      console.warn('word-quick-catch: no practice round', error);
      toast(t('packs.error'), { tone: 'warn' });
    } finally {
      setBusy(false);
    }
  };

  if (stage.kind === 'playing') {
    const { def, startedAt, endsAt } = stage;
    return (
      <Play
        title="Practice round" letter={def.letter} cats={def.cats.map((c) => c.text)} endsAt={endsAt} totalMs={endsAt - startedAt} draft={[]}
        onReel={(answers) => {
          sfx.play('place');
          setStage({ kind: 'marking', def, answers: answers.map((a) => tidy(a)) });
        }}
      />
    );
  }
  if (stage.kind === 'marking') return <Marking def={stage.def} answers={stage.answers} onAgain={() => setStage({ kind: 'ready' })} />;
  return (
    <Screen
      title="Practice round" subtitle={t('lobby.practice')}
      footer={<Button block size="lg" icon="🎣" loading={busy} onClick={() => void start()}>{t('btn.start')}</Button>}
    >
      <div className="mx-auto flex max-w-lg flex-col gap-4 pt-4">
        <Card className="flex flex-col items-center gap-3 text-center">
          <LetterPebble letter="o" faceUp={false} px={112} />
          <p className="text-balance text-ink-2">{t('pre.letter')}</p>
          {best > 0 && <p className="nums font-bold text-ink">{t('practice.best', { n: best })}</p>}
        </Card>
        {calm ? <p className="text-center font-bold text-ink-2">{t('pre.calm')}</p> : (
          <SegmentedControl label="Clock" value={secs} onChange={setSecs} options={[{ value: 75, label: clockLabel(75) }, { value: 120, label: clockLabel(120) }]} />
        )}
        <div className="mt-2 flex items-center gap-3">
          <OtterAvatar look={me.otter} size={84} mood="happy" />
          <p className="min-w-0 flex-1 text-balance text-ink-2">{t('practice.rules')}</p>
        </div>
      </div>
    </Screen>
  );
}
