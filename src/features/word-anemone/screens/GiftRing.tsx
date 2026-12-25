// A ring one of you made for the other, with a word of your own hidden in it.
import { useEffect, useRef, useState } from 'react';
import { link, useNav } from '@/core/nav';
import { useCollection } from '@/core/sdk';
import { Badge, Button, Card, EmptyState, ListRow, Screen, confirmDialog } from '@/core/ui';
import { matchesSealed } from '@/kits/word-kit';
import { usePuzzleMail, wordMoment } from '@/kits/word-duo-kit';
import type { PuzzleMail } from '@/kits/word-duo-kit';
import { MODULE, giftKey } from '../config';
import { copy } from '../data/copy';
import { MiniRing } from '../components/AnemoneRing';
import { DeepShelf, FinderColumns } from '../components/Lists';
import { PlayBoard } from '../components/PlayBoard';
import type { SheetName } from '../components/PlayBoard';
import { DictionaryTrouble, RingFrame, RingSkeleton } from '../components/parts';
import { useBoard } from '../hooks/useBoard';
import { useSharedFound } from '../hooks/useFound';
import { useMine } from '../hooks/useMine';
import { mergeMe, warn } from '../hooks/report';
import { usePeople, useRingPresence } from '../hooks/usePeople';
import type { People } from '../hooks/usePeople';
import { useSolved, useWords } from '../hooks/useWords';
import type { Words } from '../hooks/useWords';
import { probeLetters } from '../logic/gift';
import type { GiftPub, GiftResult, GiftSecret } from '../types';

type Gift = PuzzleMail<GiftPub>;

export function GiftRing({ mailId }: { mailId: string }) {
  const nav = useNav();
  const people = usePeople();
  const words = useWords();
  const mail = usePuzzleMail<GiftPub, GiftSecret>(MODULE);
  const { loading } = useCollection(`${MODULE}.mail`);
  const gift = [...mail.inbox, ...mail.sent].find((m) => m.id === mailId && m.kind === 'ring');
  if (!gift) {
    if (loading) return <RingFrame><RingSkeleton /></RingFrame>;
    return (
      <RingFrame>
        <EmptyState icon="🫧" title={copy.giftGoneTitle} body={copy.giftGoneBody} action={<Button onClick={() => nav.go('/', { replace: true })}>{copy.backToday}</Button>} />
      </RingFrame>
    );
  }
  const secret = mail.secretOf(gift.id);
  if (gift.from === people.me.id) return <MakerView gift={gift} secret={secret} people={people} />;
  if (words.status === 'error') return <RingFrame subtitle={gift.title}><DictionaryTrouble retry={words.retry} /></RingFrame>;
  return <Recipient key={gift.id} gift={gift} secret={secret} people={people} words={words} markOpened={mail.markOpened} finish={mail.finish} />;
}

interface RecipientProps {
  gift: Gift;
  secret: GiftSecret | null;
  people: People;
  words: Words;
  markOpened: (id: string) => Promise<void>;
  finish: (id: string, status: 'solved' | 'gave-up', result?: { words: number; pct: number; helps: number }) => Promise<void>;
}

function Recipient({ gift, secret, people, words, markOpened, finish }: RecipientProps) {
  const nav = useNav();
  const { id, pub, status } = gift;
  const ringKey = giftKey(id);
  const from = people.nameOf(gift.from);
  const [sheet, setSheet] = useState<SheetName>(null);
  const store = useSharedFound(ringKey, pub.letters);
  const solved = useSolved(words.core, pub.letters);
  const { mine, tookSoundings } = useMine(ringKey);
  useRingPresence(ringKey);
  const isSecret = (word: string): boolean => matchesSealed(pub.sealed, word);
  const board = useBoard({
    ringKey, letters: pub.letters, max: pub.maxScore, joint: null, store, words, solved, people,
    sealed: isSecret,
    praiseFor: (find) => (isSecret(find.w) ? copy.secretWas(from, find.w) : null),
  });

  useEffect(() => {
    if (status === 'sent') markOpened(id).catch(warn('the ring was not marked as opened'));
  }, [status, id, markOpened]);

  // Found and confirmed: tell the maker, once. Asking for the word first gives up the hunt, not the ring.
  const helps = mine?.helps ?? 0;
  const secretFind = store.finds.find((f) => isSecret(f.w)) ?? null;
  const telling = useRef(false);
  const { total, pct } = board.confirmed;
  const open = status === 'sent' || status === 'opened';
  const found = secretFind !== null;
  useEffect(() => {
    if (!found || !open || telling.current) return;
    telling.current = true;
    const tell = async (): Promise<void> => {
      await finish(id, 'solved', { words: total, pct, helps });
      await wordMoment(MODULE, { type: 'finished', ref: giftKey(id), mode: 'coop' });
      await wordMoment(MODULE, { type: 'together', ref: giftKey(id), reason: 'gift-ring' });
      await wordMoment(MODULE, { type: 'milestone', key: `gift:${id}`, feedText: copy.feedGift(from), icon: '🌺', together: true, link: link(MODULE, `/ring/${id}`) });
    };
    tell()
      .catch(warn('the solved ring was not reported; it will be on the next visit'))
      .finally(() => {
        telling.current = false;
      });
  }, [found, open, finish, id, total, pct, helps, from]);

  const help = async (): Promise<void> => {
    if (!(await confirmDialog({ title: helps === 0 ? copy.helpFirst : copy.helpSecond, body: copy.helpBody, confirmLabel: copy.helpShow, cancelLabel: copy.notNow }))) return;
    await mergeMe(ringKey, { helps: helps === 0 ? 1 : 2 }).catch(warn('the help was not noted'));
  };
  const giveUp = async (): Promise<void> => {
    if (!(await confirmDialog({ title: `${copy.giveUp}?`, body: copy.giveUpBody(from), confirmLabel: copy.giveUpConfirm, cancelLabel: copy.notNow }))) return;
    await finish(id, 'gave-up').catch(warn('giving up did not go through'));
  };

  return (
    <PlayBoard
      board={board}
      subtitle={gift.title}
      solo
      sheet={sheet}
      onSheet={setSheet}
      onSoundings={tookSoundings}
      crownLine={copy.giftFull}
      menu={[
        open && !found && helps < 2 && { label: copy.help, onSelect: () => void help() },
        open && !found && { label: copy.giveUp, onSelect: () => void giveUp() },
        { label: copy.archiveTitle, onSelect: () => nav.go('/archive?tab=gifts') },
      ]}
      top={
        <>
          <Card padded="sm" tone="accent" data-testid="gift-ribbon">
            <p className="font-bold text-ink">{copy.giftRibbon(from, pub.len)}</p>
            {helps > 0 && !found && open && <p className="text-sm text-ink-2">{copy.helpShown(probeLetters(pub.sealed, pub.letters, helps))} {helps === 2 && copy.helpNoMore}</p>}
            {status === 'gave-up' && !found && <p className="text-sm text-ink-2">{secret ? copy.secretWas(from, secret.word) : copy.gaveUp(from)}</p>}
          </Card>
          {(secretFind || (status === 'gave-up' && secret?.note)) && (
            <Card className="wan-pop" data-testid="gift-note">
              {secretFind && <p className="font-display text-xl text-ink">{copy.secretWas(from, secretFind.w)}</p>}
              {secret ? secret.note && <p className="mt-1 whitespace-pre-wrap wrap-anywhere text-ink">{secret.note}</p> : <p className="mt-1 text-ink-2">{copy.notePending(from)}</p>}
              {secretFind && status === 'solved' && <p className="mt-1 text-sm text-ink-3">{copy.helpsUsed(helps)}</p>}
            </Card>
          )}
        </>
      }
    />
  );
}

/** For the one who made it: watch, don't touch. */
function MakerView({ gift, secret, people }: { gift: Gift; secret: GiftSecret | null; people: People }) {
  const nav = useNav();
  const { finds } = useSharedFound(giftKey(gift.id), gift.pub.letters);
  const to = people.nameOf(gift.to);
  const result = gift.result as Partial<GiftResult> | undefined;
  return (
    <Screen title={copy.title} subtitle={gift.title} footer={<Button block onClick={() => nav.go('/')}>{copy.backToday}</Button>}>
      <div className="flex flex-col gap-5">
        <Card className="flex flex-col items-center gap-3 text-center" padded="lg">
          <MiniRing letters={gift.pub.letters} size={190} crown={gift.status === 'solved'} />
          <p className="font-display text-xl text-ink" role="status">
            {gift.status === 'solved' ? copy.makerSolved(to) : gift.status === 'gave-up' ? copy.makerGaveUp(to) : copy.makerWaiting(to, finds.length)}
          </p>
          {gift.status === 'solved' && typeof result?.helps === 'number' && <Badge>{copy.helpsUsed(result.helps)}</Badge>}
        </Card>
        {secret && (
          <Card padded={false}><ListRow leading="🤫" title={copy.makerSecret(secret.word)} subtitle={secret.note} clamp={false} /></Card>
        )}
        {finds.length > 0 && people.partner && (
          <Card><FinderColumns finds={finds} people={{ ...people, me: people.partner, partner: null }} /></Card>
        )}
        <DeepShelf finds={finds} secret={secret?.word} />
      </div>
    </Screen>
  );
}
