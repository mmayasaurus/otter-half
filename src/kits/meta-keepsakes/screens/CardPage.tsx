// One page, full size, with the cover pin and the drawer (spec 4.13, 4.16).
import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { sfx, useReducedMotion } from '@/core/fx';
import { go } from '@/core/nav';
import { Button, Card, ListRow, Screen, Sheet, Stack, Switch, toast } from '@/core/ui';
import { storedCard } from '../cards';
import { KeepsakeCardView } from '../components';
import { useLogbook, useWorld } from '../context';
import { useCards } from '../hooks';
import { t } from '../strings';
import { MissingPage } from './bits';

export function CardPage({ docId }: { docId: string }) {
  const world = useWorld();
  const { cards, keepsakes } = useLogbook();
  const still = useReducedMotion();
  const [full, setFull] = useState(false);
  const pinned = useCards().filter((card) => card.pinned);
  const doc = world?.card(docId);
  const exists = doc !== undefined;
  useEffect(() => {
    if (exists) sfx.play('flip');
  }, [exists]);
  if (!world) return null;
  if (!doc) return <MissingPage />;
  const card = storedCard(world, docId, doc);

  const pin = async (on: boolean): Promise<void> => {
    if (await keepsakes.pinCard(docId, on)) {
      if (on) toast(t('cards.saved.pinned'), { tone: 'good' });
    } else setFull(true);
  };
  const swap = async (other: string): Promise<void> => {
    setFull(false);
    if (await cards.swapPin(other, docId)) toast(t('cards.saved.pinned'), { tone: 'good' });
  };
  const tuck = async (away: boolean): Promise<void> => {
    await keepsakes.tuckCard(docId, away);
    toast(t(away ? 'cards.saved.tucked' : 'cards.saved.back'), {
      ...(away ? { action: { label: t('btn.undo'), onClick: () => void keepsakes.tuckCard(docId, false) } } : {}),
    });
  };
  return (
    <Screen title={t('cards.title')}>
      <Stack gap={5}>
        <motion.div
          initial={still ? { opacity: 0 } : { opacity: 0, rotateY: -55 }}
          animate={still ? { opacity: 1 } : { opacity: 1, rotateY: 0 }}
          transition={{ duration: still ? 0.15 : 0.42, ease: [0.22, 1, 0.36, 1] }}
          style={{ transformPerspective: 900, originX: 0 }}
        >
          <KeepsakeCardView card={card} />
        </motion.div>
        {card.link && <Button block onClick={() => go(card.link!)}>{t('cards.open')}</Button>}
        <Card>
          <Switch label={t('cards.pin')} description={t('cards.pin.sub')} value={card.pinned} onChange={(on) => void pin(on)} />
        </Card>
        <Button variant="ghost" onClick={() => void tuck(!card.tucked)}>{t(card.tucked ? 'cards.back' : 'cards.tuck')}</Button>
      </Stack>
      <Sheet open={full} onClose={() => setFull(false)} title={t('cards.swap.title')} description={t('cards.swap.body')}>
        <Card padded={false} variant="flat">
          {pinned.map((other) => <ListRow key={other.docId} title={other.title} leading={other.art} clamp={false} onClick={() => void swap(other.docId)} />)}
        </Card>
      </Sheet>
    </Screen>
  );
}
