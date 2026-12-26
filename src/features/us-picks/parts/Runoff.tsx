// Down to a few: tap them in order, in secret (spec 3.3, 4.6).
import { useEffect, useState, type ReactElement } from 'react';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { haptics, sfx } from '@/core/fx';
import { Button, IconButton, OtterAvatar, Skeleton, Stack, cx, toast } from '@/core/ui';
import { sealErrorMessage, useSealedPair } from '@/kits/us-seal-kit';
import { capital, inWords } from '../copy';
import { sealOrder, type Order } from '../data';
import { useWorld } from '../hooks';
import { hasHalf } from '../logic/moves';
import { fullOrder } from '../logic/pick';
import { RANKS, type OptId, type Pick } from '../types';
import { useAct } from '../useAct';
import { Counting, HalfClams } from './SwipeHalf';

const ORDINAL = ['First', 'Second', 'Third'];

export function RunoffStage({ pick }: { pick: Pick }): ReactElement {
  const { me, partner } = useWorld();
  const { busy, run } = useAct(pick.id);
  const pair = useSealedPair<Order>(RANKS, `${pick.id}-r`, { lapseHours: null });
  const [order, setOrder] = useState<OptId[]>([]);
  const [sealing, setSealing] = useState(false);
  const [said, setSaid] = useState('');
  const finalists = pick.finalists ?? [];
  const title = (id: OptId): string => pick.options[id]?.title ?? '';
  const mineIn = hasHalf(pick, 'runoff', me.id);
  const sealed = pair.state.mine !== undefined;

  // Sealed, but the app was closed before the mark was made: make it now.
  const { ready } = pair.state;
  useEffect(() => {
    if (ready && sealed && !mineIn) void sealOrder(pick.id, me.id, pair, []);
    // `pair` is new on every render and only its state decides
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, sealed, mineIn, pick.id, me.id]);

  if (!ready) return <Skeleton variant="card" height={320} />;

  const only = finalists.length === 1 ? finalists[0]! : null;
  if (only) {
    return (
      <Stack gap={5}>
        <div className="grid justify-items-center gap-2 pt-4 text-center">
          <span className="flex -space-x-3" aria-hidden="true"><OtterAvatar look={me.otter} size={72} mood="happy" /><OtterAvatar look={partner?.otter} size={72} mood="happy" /></span>
          <p className="text-ink-2">No matching yeses, but you're both open to this one.</p>
          <span className="pt-2 text-6xl" aria-hidden="true">{pick.options[only]?.emoji}</span>
          <h2 className="font-display text-3xl font-semibold text-balance">{title(only)}</h2>
          {pick.options[only]?.hint && <p className="text-ink-2">{pick.options[only].hint}</p>}
        </div>
        <Stack gap={2}>
          <Button block size="lg" loading={busy} onClick={() => void run({ type: 'near', id: only })}>Go with {title(only)}</Button>
          <Button block variant="ghost" disabled={busy} onClick={() => void run({ type: 'not-tonight' })}>Not tonight</Button>
        </Stack>
      </Stack>
    );
  }

  const tide = <Button block variant="ghost" disabled={busy} onClick={() => void run({ type: 'tide-pick' })}>Any of these is fine: let the tide pick</Button>;
  if (mineIn || sealed) {
    if (hasHalf(pick, 'runoff', partner?.id)) return <Counting />;
    const own = pair.state.mine?.body?.order ?? order;
    return (
      <Stack gap={5}>
        <HalfClams line="Your order's in. It'll keep." live="Your order is sealed." />
        <ol className="mx-auto grid w-full max-w-72 gap-2" aria-label="Your order">
          {own.map((id, i) => <li key={id} className="flex items-center gap-3 rounded-card border border-line bg-surface px-3 py-2"><Stamp n={i + 1} /><span className="min-w-0 font-bold [overflow-wrap:anywhere]">{pick.options[id]?.emoji} {title(id)}</span></li>)}
        </ol>
        {tide}
      </Stack>
    );
  }

  const tap = (id: OptId): void => {
    const at = order.indexOf(id);
    if (at < 0 && order.length >= 3) return void toast('Three is all it takes. Tap one again to take it back.', { icon: '🦦', key: 'us-picks.three' });
    const next = at < 0 ? [...order, id] : order.filter((x) => x !== id);
    sfx.play(at < 0 ? 'pop' : 'tap', { pitch: at < 0 ? 1 + order.length * 0.12 : 1 });
    haptics.tap();
    setOrder(next);
    setSaid(at < 0 ? `${ORDINAL[next.length - 1]} of ${inWords(finalists.length)}: ${title(id)}` : `Taken back: ${title(id)}`);
  };
  const move = (id: OptId, by: -1 | 1): void => {
    const at = order.indexOf(id);
    const next = [...order];
    next.splice(at, 1);
    next.splice(at + by, 0, id);
    haptics.tap();
    setOrder(next);
    setSaid(`${ORDINAL[at + by]} of ${inWords(finalists.length)}: ${title(id)}`);
  };
  const seal = async (): Promise<void> => {
    setSealing(true);
    try {
      await sealOrder(pick.id, me.id, pair, fullOrder(finalists, order));
      sfx.play('place');
      haptics.light();
    } catch (e) {
      toast(sealErrorMessage(e), { icon: '🌊' });
    } finally {
      setSealing(false);
    }
  };

  return (
    <Stack gap={4}>
      <div className="text-center">
        <h2 className="font-display text-3xl font-semibold text-balance">{pick.near ? "No matching yeses, but you're both open to these" : `Down to ${finalists.length}`}</h2>
        <p className="mt-1 text-ink-2">{finalists.length === 2 ? 'Tap the one you like best. Nobody sees your order.' : 'Tap your favourites in order, up to three. Nobody sees it.'}</p>
      </div>
      <p className="sr-only" role="status">{said}</p>
      <ul className="grid gap-3" aria-label="Finalists">
        {finalists.map((id) => {
          const at = order.indexOf(id);
          const on = at >= 0;
          return (
            <li key={id} className={cx('flex items-stretch rounded-card border-2 bg-surface shadow-card transition-transform', on ? '-rotate-[0.4deg] border-primary' : 'border-line')}>
              <button type="button" aria-pressed={on} onClick={() => tap(id)} className="flex min-h-20 min-w-0 flex-1 items-center gap-3 rounded-card px-4 py-3 text-left"
                aria-label={on ? `${capital(ORDINAL[at]!)}: ${title(id)}` : title(id)}>
                <span className="text-4xl leading-none" aria-hidden="true">{pick.options[id]?.emoji ?? pick.emoji}</span>
                <span className="min-w-0 flex-1"><span className="block font-display text-xl font-semibold leading-tight [overflow-wrap:anywhere]">{title(id)}</span>
                  {pick.options[id]?.hint && <span className="block text-sm text-ink-2">{pick.options[id].hint}</span>}</span>
                {on ? <span className="up-pop"><Stamp n={at + 1} /></span> : <span aria-hidden="true" className="size-9 shrink-0 rounded-pill border-2 border-dashed border-line-strong" />}
              </button>
              {on && order.length > 1 && (
                <span className="flex flex-col justify-center pr-1">
                  <IconButton size="md" label={`Move up ${title(id)}`} icon={ArrowUp} disabled={at === 0} onClick={() => move(id, -1)} />
                  <IconButton size="md" label={`Move down ${title(id)}`} icon={ArrowDown} disabled={at === order.length - 1} onClick={() => move(id, 1)} />
                </span>
              )}
            </li>
          );
        })}
      </ul>
      <Stack gap={1}>
        <Button block size="lg" disabled={order.length === 0} loading={sealing} onClick={() => void seal()}>Seal my order</Button>
        {tide}
      </Stack>
    </Stack>
  );
}

const Stamp = ({ n }: { n: number }): ReactElement => <span aria-hidden="true" className="nums grid size-9 shrink-0 -rotate-6 place-items-center rounded-pill bg-primary font-display text-xl font-bold text-primary-ink">{n}</span>;
