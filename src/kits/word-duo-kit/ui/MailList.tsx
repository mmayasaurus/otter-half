import { motion } from 'motion/react';
import { BadgeCheck, MailOpen, Send, Wind } from 'lucide-react';
import { sfx, useReducedMotion } from '@/core/fx';
import { Badge, Card, ListRow, TimeAgo, type IconLike, type Tone } from '@/core/ui';
import { secretIsDue } from '../mail';
import { duoLine, S } from '../strings';
import type { MailListProps, MailStatus } from '../types';
import { Bottle } from './art';
import { useDuoMembers } from './members';
import { useLargeText } from './text';

const LOOK: Record<MailStatus, { icon: IconLike; tone: Tone }> = {
  sent: { icon: Send, tone: 'accent' },
  opened: { icon: MailOpen, tone: 'neutral' },
  solved: { icon: BadgeCheck, tone: 'good' },
  'gave-up': { icon: Wind, tone: 'neutral' },
};
const WORD: Record<MailStatus, string> = { sent: S.mailNew, opened: S.mailOpened, solved: S.mailSolved, 'gave-up': S.mailGaveUp };

export function MailList({ items, perspective, onOpen, empty, kindLabel }: MailListProps) {
  const still = useReducedMotion();
  const { partner } = useDuoMembers();
  const { large, ref } = useLargeText();
  if (items.length === 0) return <>{empty}</>;
  return (
    <Card padded={false}>
      <ul ref={ref} className="divide-y divide-line">
        {items.map((mail) => {
          const isNew = perspective === 'inbox' && mail.status === 'sent';
          const kind = kindLabel?.(mail.kind);
          const secretWaits = perspective === 'inbox' && secretIsDue(mail) && !mail.secretOpen;
          const status = (
            <Badge tone={LOOK[mail.status].tone} icon={LOOK[mail.status].icon}>
              {perspective === 'sent' && mail.status === 'sent' ? S.mailDelivered : WORD[mail.status]}
            </Badge>
          );
          return (
            <li key={mail.id}>
              <ListRow
                clamp={false} chevron={false}
                leading={
                  <motion.span
                    className="grid w-[40px] shrink-0 place-items-center"
                    animate={isNew && !still ? { y: [0, -3, 0], rotate: [0, -6, 0] } : { y: 0, rotate: 0 }}
                    transition={isNew && !still ? { duration: 1.8, repeat: Infinity, ease: 'easeInOut' } : { duration: 0 }}
                  >
                    <Bottle className={isNew ? 'w-[40px]' : 'w-[36px] opacity-60'} />
                  </motion.span>
                }
                title={<span className="wrap-anywhere">{mail.title ?? kind ?? S.mailUntitled}</span>}
                subtitle={
                  <>
                    {large && <span className="block">{status}</span>}
                    {mail.title && kind ? <>{kind} · </> : null}<TimeAgo ts={mail.finishedAt ?? mail.sentAt} />
                    {secretWaits && <span className="block">{duoLine('mail.secret.pending', mail.id, { p: partner?.name ?? '' })}</span>}
                  </>
                }
                trailing={large ? undefined : status}
                onClick={() => {
                  sfx.play('tap');
                  onOpen(mail.id);
                }}
              />
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
