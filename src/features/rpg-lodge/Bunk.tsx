// Who gets the spare bunk: two sealed picks, one lodger.
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Check } from 'lucide-react';
import { sfx } from '@/core/fx';
import { useNav } from '@/core/nav';
import { now, usePartner } from '@/core/sdk';
import { Button, Card, cx, toast } from '@/core/ui';
import { RpgError, rpg, rpgErrorLine, rpgLinks, rpgMoments, sealCtx, useSealedPair } from '@/kits/rpg-save';
import { RpgNotice, SealedPairPanel, sealStateOf } from '@/kits/rpg-ui';
import { LodgerPortrait } from './bits';
import { settleBunk } from './deeds';
import { useLodge } from './lodge';
import { SOLO_RELEASE_MS, resolveBunk } from './model';
import type { Candidate, Lodger, PickList } from './model';
import { T, say } from './strings';

interface Vote { option: number; at: number }

function MovedIn({ lodger, note }: { lodger: Lodger | Candidate; note?: string }): ReactNode {
  const nav = useNav();
  const { index } = useLodge();
  return (
    <div className="flex flex-col items-center gap-3 text-center transition duration-500 ease-squish starting:scale-90 starting:opacity-0">
      <LodgerPortrait who={lodger} index={index} size={112} />
      <p className="font-display text-xl leading-tight font-semibold" role="status">{say(T.movesIn, { lodger: lodger.name })}</p>
      {note && <p className="leading-snug text-ink-2">{note}</p>}
      <Button block size="lg" onClick={() => nav.go('/', { replace: true })}>{say(T.makeUp)}</Button>
    </div>
  );
}

function Pick({ list, chosenFlag }: { list: PickList; chosenFlag: number | undefined }): ReactNode {
  const { campaign, party, index, online, at, nameOf, meId } = useLodge();
  const partner = usePartner();
  const { chapterId } = list;
  const pair = useSealedPair<Vote>(sealCtx('pick', 'bunk', chapterId));
  const [draft, setDraft] = useState<number | undefined>(undefined);
  // a page that opens on a settled pick has nothing left to unfold
  const [revealed, setRevealed] = useState(() => pair.bothLocked);
  const [busy, setBusy] = useState(false);
  const option = draft ?? pair.mine?.payload.option;
  const chosen = list.options.find((o) => o.index === option);
  const nameFor = (n: number | undefined): string => list.options.find((o) => o.index === n)?.name ?? '';
  const solo = party.fray || !party.partner || list.options.length === 1;

  const settle = async (index_: number): Promise<void> => {
    setBusy(true);
    try {
      await settleBunk({ rpg, moments: rpgMoments, links: rpgLinks }, { chapterId, index: index_, lodger: nameFor(index_) });
      sfx.play('success');
    } catch (err) {
      if (!(err instanceof RpgError)) throw err;
      toast(rpgErrorLine(err.reason), { key: 'rpg-lodge.bunk' });
    } finally { setBusy(false); }
  };

  // both seals are in: every phone comes to the same number, so it does not matter who writes it
  const mine = pair.mine?.payload.option;
  const theirs = pair.theirs?.option;
  const partnerId = party.partner?.memberId ?? '';
  const [first, second] = meId < partnerId ? [mine, theirs] : [theirs, mine];
  const result = pair.bothLocked && first !== undefined && second !== undefined ? resolveBunk(first, second, campaign.seed, chapterId) : undefined;
  const written = useRef(false);
  useEffect(() => {
    if (result === undefined || chosenFlag !== undefined || written.current) return;
    written.current = true;
    void settle(result);
  });

  const winner = list.options.find((o) => o.index === (chosenFlag ?? result));
  const note = mine !== undefined && theirs !== undefined ? say(mine === theirs ? T.agreed : T.split) : undefined;
  if (winner && (!pair.bothLocked || (revealed && chosenFlag !== undefined && !busy && solo))) return <MovedIn lodger={winner} />;

  const locked = Boolean(pair.mine?.locked);
  const cards = (
    <div role="radiogroup" aria-label={say(T.bunkTitle)} className="flex flex-col gap-2.5">
      {list.options.map((o) => {
        const on = o.index === option;
        return (
          <button
            key={o.id} type="button" role="radio" aria-checked={on} aria-label={say(T.bunkPick, { name: o.name })} aria-describedby={`bunk-${o.id}`} disabled={locked}
            onClick={() => { sfx.play('tap'); setDraft(o.index); if (!solo) pair.draft({ option: o.index, at: now() }); }}
            className={cx('flex w-full items-center gap-3 rounded-card border-2 bg-surface p-3 text-left transition-colors', on ? 'border-together bg-together-soft' : 'border-line', locked && !on && 'opacity-60')}
          >
            <LodgerPortrait who={o} index={index} size={64} />
            <span className="min-w-0 flex-1">
              <span className="block font-display text-base leading-tight font-semibold">{o.name}</span>
              <span id={`bunk-${o.id}`} className="mt-0.5 block text-sm leading-snug text-ink-2">{o.blurb}</span>
            </span>
            {on && <Check size={22} strokeWidth={3} className="flex-none text-together-ink" aria-hidden="true" />}
          </button>
        );
      })}
    </div>
  );

  if (solo) {
    const only = list.options.length === 1 ? list.options[0] : chosen;
    return (
      <>
        <p className="leading-snug">{say(list.options.length === 1 ? T.bunkLeadOne : T.bunkLead)}</p>
        {cards}
        <Button block size="lg" loading={busy} disabled={!only} onClick={() => only && void settle(only.index)}>{say(T.makeUp)}</Button>
      </>
    );
  }
  const partnerName = nameOf(partnerId) || partner?.name || '';
  const sealedAt = pair.mine?.payload.at ?? Infinity;
  const release = locked && !pair.theirsLocked && (!party.waitsForPartner || at - sealedAt >= SOLO_RELEASE_MS);
  return (
    <>
      <p className="leading-snug">{say(T.bunkLead)}</p>
      {!pair.bothLocked && cards}
      <SealedPairPanel
        state={sealStateOf(pair)} what="pick" revealStyle="envelope" partnerName={partnerName} revealKey={chapterId} revealed={revealed} onRevealed={() => setRevealed(true)}
        mine={<p>{chosen ? say(T.bunkMine, { name: chosen.name }) : say(T.bunkNothing)}</p>} theirs={<p>{say(T.bunkTheirs, { partner: partnerName, name: nameFor(theirs) })}</p>}
        canSeal={chosen !== undefined} sealHint={say(T.bunkSealHint)} offline={!online} partnerActive={party.partnerHere} theirsBy={pair.theirsByFray ? 'fray' : 'partner'}
        onSeal={() => { if (option !== undefined) void pair.lock({ option, at: now() }); }}
        onUnseal={() => { void pair.unlock().catch((err: unknown) => { if (!(err instanceof RpgError)) throw err; toast(rpgErrorLine(err.reason)); }); }}
        footer={pair.bothLocked && winner ? <MovedIn lodger={winner} {...(note ? { note } : {})} /> : undefined}
      />
      {release && mine !== undefined && (
        <Card variant="inset">
          <p className="mb-2 text-sm text-ink-2">{say(T.settleHint)}</p>
          <Button block variant="secondary" loading={busy} onClick={() => void settle(mine)}>{say(T.settleNow)}</Button>
        </Card>
      )}
    </>
  );
}

export function Bunk({ chapterId }: { chapterId: string }): ReactNode {
  const nav = useNav();
  const { pick, flags, lodgers, packs } = useLodge();
  // whoever is asked stays on the page while the answer arrives, also after the flag is set
  const [list, setList] = useState<PickList | null>(pick?.chapterId === chapterId ? pick : null);
  const mine = pick?.chapterId === chapterId ? pick : null;
  useEffect(() => { if (mine && !list) setList(mine); }, [mine, list]);
  const flag = flags[chapterId]?.bunk;
  const settled = lodgers.find((l) => l.chapterId === chapterId);
  const nobody = !list && !settled && packs.status === 'ready';
  const { go: goIn } = nav;
  useEffect(() => { if (nobody) goIn('/', { replace: true }); }, [nobody, goIn]);
  return (
    <div className="flex flex-col gap-4 pb-6">
      {list ? <Pick list={list} chosenFlag={flag} /> : settled ? <MovedIn lodger={settled} note={say(T.bunkGone)} />
        : packs.status === 'missing' ? <RpgNotice kind={packs.reason === 'offline' ? 'offline' : 'error'} onRetry={packs.retry} /> : <RpgNotice kind="loading" />}
    </div>
  );
}
