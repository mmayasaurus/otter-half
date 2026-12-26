// One route, five faces, chosen by where the round stands (spec 3.4).
import { haptics, sfx } from '@/core/fx';
import { useNav } from '@/core/nav';
import { Button, Card, Screen } from '@/core/ui';
import { SealedWaiting } from '@/kits/word-duo-kit';
import { useCalmMode, useWordToast } from '@/kits/word-play-kit';
import { MODULE_ID } from '../config';
import { t } from '../data/strings';
import { allLetter, present } from '../logic/answers';
import { CastOutOfReach, LetterPebble, StyleBadge } from '../parts/bits';
import { mySecs, reelIn, saveDraft, startRound, useCast } from '../store';
import type { CastView, RoundView } from '../store';
import type { RoundNo } from '../types';
import { Play } from './Play';
import { Reveal } from './Reveal';
import { RoundSheet } from './RoundSheet';

function PreStart({ cast, view }: { cast: CastView; view: RoundView }) {
  const nav = useNav();
  const [calm] = useCalmMode();
  const { game, partner, rounds, id } = cast;
  const p = partner.name;
  const first = rounds.find((r) => r.phase === 'ready' || r.phase === 'running')?.n ?? 1;
  const locked = view.phase === 'locked';
  const secs = mySecs(game, calm);
  return (
    <Screen
      title={`Round ${view.n}`} subtitle={t(`style.${game.style}.with`, { p })} back={() => nav.go(`/g/${id}`)}
      footer={locked
        ? <Button block size="lg" onClick={() => nav.go(`/g/${id}/r/${first}`, { replace: true })}>{t('btn.play', { n: first })}</Button>
        : (
          <Button
            block size="lg" icon="🎣"
            onClick={() => {
              sfx.play('flip');
              haptics.medium();
              startRound(cast, view.n, secs);
            }}
          >
            {t('btn.start')}
          </Button>
        )}
    >
      <div className="mx-auto flex max-w-lg flex-col gap-4 pt-4">
        <Card className="flex flex-col items-center gap-3 text-center">
          <p className="font-bold text-ink-2">{t('pre.round', { n: view.n })}</p>
          <LetterPebble letter={view.def.letter} faceUp={false} px={112} />
          {locked ? <p className="font-display text-xl font-bold text-ink">{t('pre.locked', { n: first })}</p> : (
            <>
              <p className="text-ink-2">{t('pre.letter')}</p>
              <p className="font-bold text-balance text-ink">
                {secs > 0 ? t('pre.clock', { secs }) : t(game.secs === 0 ? 'pre.noClock' : 'pre.calm')}
              </p>
              {calm && game.style === 'clash' && secs > 0 && <p className="text-sm text-ink-2">{t('pre.clashCalm')}</p>}
            </>
          )}
        </Card>
        <Card variant="flat" className="flex flex-col items-start gap-2">
          <StyleBadge style={game.style} />
          <p className="text-ink-2">{t(`style.${game.style}.explain`)}</p>
          {view.facts.sides[partner.id]!.played && <p className="font-bold text-ink">🪨 {t('pre.netIn', { p })}</p>}
        </Card>
      </div>
    </Screen>
  );
}

function Playing({ cast, view }: { cast: CastView; view: RoundView }) {
  const toast = useWordToast();
  const run = view.run!;
  return (
    <Play
      title={t('pre.round', { n: view.n })} letter={view.def.letter} cats={view.def.cats.map((c) => c.text)}
      endsAt={run.endsAt} totalMs={run.endsAt - run.startedAt} draft={run.draft}
      onDraft={(draft) => saveDraft(cast, view.n, draft)}
      onReel={async (draft) => {
        await reelIn(cast, view, draft);
        sfx.play('place');
        toast.say('nice', t('play.sealed'), { silent: true });
      }}
    />
  );
}

function Sealed({ cast, view }: { cast: CastView; view: RoundView }) {
  const nav = useNav();
  const { id, rounds, me } = cast;
  const next = rounds.find((r) => !r.facts.sides[me.id]!.played);
  const { letter, cats } = view.def;
  const mine = view.facts.sides[me.id]!.net;
  return (
    <Screen title={`Round ${view.n}`} subtitle={t(`style.${cast.game.style}.with`, { p: cast.partner.name })} back={() => nav.go(`/g/${id}`)}>
      <div className="mx-auto max-w-lg">
        <SealedWaiting
          round={view.handle.round} moduleId={MODULE_ID}
          mine={mine && (
            <ul className="divide-y divide-line">
              {cats.map((cat, i) => {
                const text = mine[i] ?? '';
                const on = present(text, letter);
                return (
                  <li key={cat.id} className="py-2">
                    <span className="block text-sm text-ink-2">{cat.text}</span>
                    <span className="flex flex-wrap items-baseline justify-between gap-x-3">
                      <span className={text === '' ? 'text-ink-3' : on ? 'font-bold wrap-anywhere text-ink' : 'wrap-anywhere text-ink-2 line-through'}>{text || t('verdict.blank')}</span>
                      {text !== '' && !on && <span className="text-sm text-ink-2">{t('verdict.off', { L: letter.toUpperCase() })}</span>}
                      {on && allLetter(text, letter) && <span className="text-sm font-bold text-good">{t('verdict.bonus', { L: letter.toUpperCase() })}</span>}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
          actions={[
            next
              ? { label: `${t(next.phase === 'running' ? 'btn.running' : 'btn.play', { n: next.n })} now`, icon: '🎣', onPress: () => nav.go(`/g/${id}/r/${next.n}`) }
              : { label: t('btn.practice'), hint: t('lobby.practice'), icon: '⏱️', onPress: () => nav.go('/practice') },
            { label: 'Write a category of your own', icon: '✍️', onPress: () => nav.go('/cats') },
          ]}
        />
      </div>
    </Screen>
  );
}

export function Round({ id, n }: { id: string; n: RoundNo }) {
  const state = useCast(id);
  if (state.status !== 'ready') return <CastOutOfReach status={state.status} />;
  const { cast } = state;
  const view = cast.rounds[n - 1]!;
  switch (view.phase) {
    case 'locked':
    case 'ready': return <PreStart cast={cast} view={view} />;
    case 'running': return <Playing cast={cast} view={view} />;
    case 'sealed': return <Sealed cast={cast} view={view} />;
    case 'opening':
    case 'reveal': return <Reveal cast={cast} view={view} />;
    default: return <RoundSheet cast={cast} view={view} />;
  }
}
