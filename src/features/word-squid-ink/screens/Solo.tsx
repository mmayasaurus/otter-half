// Lines from the shore: the picker, one line, and its finish card (spec 3.9).
import { useEffect, useMemo, useState } from 'react';
import { ChevronDown, Send } from 'lucide-react';
import { celebrate, haptics, sfx } from '@/core/fx';
import { useNav } from '@/core/nav';
import { useMe, usePartner } from '@/core/sdk';
import { useMySetting } from '@/core/services';
import { Badge, Button, Card, EmptyState, ProgressBar, Screen, SegmentedControl, Skeleton, confirmDialog, cx } from '@/core/ui';
import { useCalmMode } from '@/kits/word-play-kit';
import { PACK_INFO, SEAL_NAME, marksPhrase, t, timePhrase } from '../copy';
import { MODULE_ID, TIDE_MARKS } from '../rules';
import { Rescue } from '../parts/Beach';
import { CipherPlay } from '../parts/CipherPlay';
import { OfflineChip, PaperText, RewardChips, flagOf } from '../parts/common';
import { Squid } from '../parts/Squid';
import { TidePlay } from '../parts/TidePlay';
import { LINE_COUNT, PACKS, doneCount, doneKey, myOrder, nextLine } from '../solo';
import type { Line, Pack, SealKind } from '../types';
import { useActiveTime } from '../useActiveTime';
import { draftId, hasDraft, saveDraft } from '../useDraft';
import { useLinger, useStable } from '../useNote';
import { useLines, useSoloDoc, useSoloPlay } from '../useSolo';
import type { SoloPlay } from '../useSolo';

const SEALS = [{ value: 'tide', label: SEAL_NAME.tide }, { value: 'cipher', label: SEAL_NAME.cipher }] as const;
export const IDEAS_SETTING = `${MODULE_ID}.ideas`;

/** `lines` is the shipped order; mine is shuffled, the same on all my devices. */
function useNext(seal: SealKind, lines: readonly Line[] | null, except?: string): string | null {
  const me = useMe();
  const { doc } = useSoloDoc();
  return useMemo(() => (lines ? nextLine(myOrder(lines.map((l) => l.id), me.id), seal, doc, except) : null), [lines, me.id, seal, doc, except]);
}

export function SoloPicker() {
  const nav = useNav();
  const [seal, setSeal] = useMySetting<SealKind>(`${MODULE_ID}.solo-seal`, 'tide');
  const { lines, status, retry } = useLines();
  const { doc, loading } = useSoloDoc();
  const next = useNext(seal, lines);
  const [open, setOpen] = useState<Pack | null>(null);
  const done = doneCount(doc, seal);
  if (status === 'error') {
    return (
      <Screen title={t('solo')}>
        <EmptyState icon="🌫️" title={t('failed')} action={<Button onClick={retry}>{t('retry')}</Button>} />
      </Screen>
    );
  }
  return (
    <Screen
      title={t('solo')} actions={<OfflineChip />}
      footer={<Button block size="lg" disabled={!next || loading} onClick={() => next && nav.go(`/solo/${seal}/${next}`)}>{t('nextLine')}</Button>}
    >
      <div className="flex flex-col gap-4">
        <p className="text-ink-2">{done >= LINE_COUNT ? t('allDone') : t('soloIntro')}</p>
        <SegmentedControl label={t('sealLabel')} options={[...SEALS]} value={seal} onChange={(s) => void setSeal(s)} />
        {!lines || loading ? <Skeleton lines={6} /> : PACKS.map((pack) => {
          const mine = lines.filter((l) => l.pack === pack.id);
          const solved = mine.filter((l) => doc?.done?.[doneKey(seal, l.id)]).length;
          const info = PACK_INFO[pack.id];
          const unfolded = open === pack.id;
          return (
            <Card key={pack.id} padded={false}>
              <button type="button" aria-expanded={unfolded} onClick={() => setOpen(unfolded ? null : pack.id)} className="flex w-full items-center gap-3 p-4 text-left">
                <span className="text-3xl" aria-hidden="true">{info.icon}</span>
                <span className="min-w-0 flex-1">
                  <span className="block font-display text-lg font-bold text-ink">{info.title}</span>
                  <span className="block text-sm text-ink-2">{info.blurb}</span>
                  <ProgressBar className="mt-2" label={info.title} value={solved} max={pack.count} showValue={t('packDone', { n: solved, total: pack.count })} />
                </span>
                <ChevronDown className={cx('size-5 flex-none text-ink-2 transition-transform', unfolded && 'rotate-180')} aria-hidden="true" />
              </button>
              {unfolded && (
                <ol className="flex flex-col gap-1 border-t border-line p-2">
                  {mine.map((l, i) => {
                    const was = doc?.done?.[doneKey(seal, l.id)];
                    return (
                      <li key={l.id}>
                        <button type="button" onClick={() => nav.go(`/solo/${seal}/${l.id}`)} className="flex min-h-11 w-full items-center gap-3 rounded-control px-2 py-1.5 text-left">
                          <span className={cx('nums grid size-8 flex-none place-items-center rounded-full text-sm font-bold', was ? 'bg-good-soft text-ink' : 'bg-surface-2 text-ink')}>{i + 1}</span>
                          <span className={cx('min-w-0 flex-1', was ? 'text-ink' : 'text-ink-2')}>{was ? l.text : t('lineNo', { n: i + 1 })}</span>
                          {was && <span className="nums flex-none text-sm text-ink-2">{seal === 'tide' ? marksPhrase(was.n) : timePhrase(was.n * 1000)}</span>}
                        </button>
                      </li>
                    );
                  })}
                </ol>
              )}
            </Card>
          );
        })}
      </div>
    </Screen>
  );
}

function Finish({ line, seal, play, onNext }: { line: Line; seal: SealKind; play: SoloPlay; onNext: (() => void) | null }) {
  const nav = useNav();
  const me = useMe();
  const partner = usePartner();
  const [calm] = useCalmMode();
  const solved = play.ended === 'solved';
  const helped = play.now.otter.length + play.now.ideas > 0;
  const marks = Object.keys(play.now.tries ?? {}).filter((ch) => !line.text.toLowerCase().includes(ch)).length;
  const send = async () => {
    const id = draftId(me.id);
    if (await hasDraft(id) && !(await confirmDialog({ title: t('replaceAsk'), body: t('replaceBody'), confirmLabel: t('replaceYes') }))) return;
    await saveDraft(id, { text: line.text });
    nav.go('/write');
  };
  const result = seal === 'tide' ? t('developedTide', { n: marks, max: TIDE_MARKS }) : calm ? t('developed') : t('developedTime', { t: timePhrase(play.now.ms) });
  return (
    <Screen
      title={PACK_INFO[line.pack].title} subtitle={line.hint} actions={<OfflineChip />}
      footer={onNext && <Button block size="lg" onClick={onNext}>{t('nextLine')}</Button>}
    >
      <div className="flex flex-col gap-5">
        <div className="flex justify-center pt-1">{solved ? <Squid mood="sheepish" size={92} /> : <Rescue flag={flagOf(me)} />}</div>
        {!solved && <p className="text-center font-bold text-ink">{t(play.ended === 'lost' ? 'soloLost' : 'soloLetGo')}</p>}
        <PaperText><p className="sq-develop font-display text-2xl sq-ruled text-ink select-text">{line.text}</p></PaperText>
        {solved && (
          <div className="flex flex-col items-center gap-2 text-center">
            <p className="font-bold text-ink">{result}</p>
            {seal === 'tide' && marks === 0 && <Badge tone="good" icon="🏖️">{t('dryFeet')}</Badge>}
            {helped && <Badge icon="🦦">{t('withHelp')}</Badge>}
          </div>
        )}
        <RewardChips moment={play.moment} />
        <div className="flex flex-col gap-2">
          <Button block variant="secondary" icon={Send} onClick={() => void send()}>{partner ? t('sendThis', { p: partner.name }) : t('sendThisAlone')}</Button>
          <Button block variant="ghost" onClick={play.again}>{t('playAgain')}</Button>
        </div>
      </div>
    </Screen>
  );
}

function Board({ line, seal, play }: { line: Line; seal: SealKind; play: SoloPlay }) {
  const me = useMe();
  const [ideas] = useMySetting(IDEAS_SETTING, true);
  const clock = useActiveTime(play.now.ms, play.ended === null, play.saveTime);
  const { setClock } = play;
  const bind = useStable(setClock);
  useEffect(() => bind(clock.total), [bind, clock]);
  const common = {
    title: PACK_INFO[line.pack].title, subtitle: SEAL_NAME[seal], hint: line.hint, letGo: { body: t('letGoSolo'), run: play.letGo },
  };
  return seal === 'tide' ? (
    <TidePlay
      {...common} input={play.tide.input} caps={play.tide.caps} seed={line.id} flag={flagOf(me)} otter={play.tide.otter}
      onGuess={(ch) => { clock.touch(); play.tide.guess(ch); }}
    />
  ) : (
    <CipherPlay
      {...common} puzzle={play.cipher.puzzle} map={play.cipher.map} locked={play.cipher.locked} otter={play.cipher.otter} ideas={ideas}
      onIdeas={play.cipher.idea} onPatch={(p) => { clock.touch(); play.cipher.patch(p); }}
    />
  );
}

export const LINGER_MS = 1100;

function OneLine({ line, seal, lines }: { line: Line; seal: SealKind; lines: readonly Line[] }) {
  const nav = useNav();
  const play = useSoloPlay(line, seal);
  const next = useNext(seal, lines, line.id);
  const playing = !play.loading && play.ended === null;
  const lingering = useLinger(playing, LINGER_MS);
  useEffect(() => {
    if (!lingering) return;
    if (play.ended === 'solved') {
      sfx.play('success');
      haptics.success();
      celebrate('stars', { count: 24, power: 0.8 });
    } else {
      sfx.play('splash');
      haptics.light();
    }
    // The end is played once, when it happens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lingering]);
  if (play.loading) return <Screen title={t('solo')}><Skeleton lines={5} /></Screen>;
  if (playing || (lingering && play.ended !== 'gone')) return <Board line={line} seal={seal} play={play} />;
  return <Finish line={line} seal={seal} play={play} onNext={next ? () => nav.go(`/solo/${seal}/${next}`, { replace: true }) : null} />;
}

export function SoloLine({ seal, lineId }: { seal: SealKind; lineId: string }) {
  const nav = useNav();
  const { lines, status, retry } = useLines();
  const line = lines?.find((l) => l.id === lineId);
  if (lines && line) return <OneLine key={`${seal}.${lineId}`} line={line} seal={seal} lines={lines} />;
  return (
    <Screen title={t('solo')}>
      {status === 'loading' ? <Skeleton lines={5} /> : status === 'error'
        ? <EmptyState icon="🌫️" title={t('failed')} action={<Button onClick={retry}>{t('retry')}</Button>} />
        : <EmptyState icon="🫧" title={t('noLine')} action={<Button onClick={() => nav.go('/solo', { replace: true })}>{t('solo')}</Button>} />}
    </Screen>
  );
}
