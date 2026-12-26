// Who I am talking to and what they are up to right now. Never when they were last here (spec 3.1).
import type { ReactElement } from 'react';
import { BookOpen, Ear, Image as ImageIcon, Search, Settings } from 'lucide-react';
import { now } from '@/core/sdk';
import type { Member } from '@/core/sdk';
import { useNav } from '@/core/nav';
import { Avatar, IconButton, Menu } from '@/core/ui';
import { SkyBadge, timeForBoth } from '@/kits/us-common-kit';
import { t } from '../content/copy';
import { useNow } from '../data/ear';

export function HeaderTitle({ partner, online, here, typing, apart }: { partner: Member | null; online: boolean; here: boolean; typing: boolean; apart: boolean }): ReactElement {
  useNow(30_000);
  if (!partner) {
    return (
      <span className="flex items-center gap-2.5">
        <Avatar member={null} size={36} decorative />
        <span className="min-w-0"><span className="block leading-tight">Chat</span><span className="block truncate font-body text-xs font-bold tracking-normal text-ink-2">{t('header.solo')}</span></span>
      </span>
    );
  }
  const line = typing ? t('header.typing') : here ? t('header.here') : online ? t('header.around')
    : apart ? t('header.timeFor', { time: timeForBoth(now()).theirs, name: partner.name }) : null;
  return (
    <span className="flex min-w-0 items-center gap-2.5">
      <span className="us-chat-face shrink-0"><Avatar member={partner} size={36} presence={online ? 'online' : false} decorative /></span>
      <span className="min-w-0 flex-1">
        <span className="flex min-w-0 items-center gap-1.5"><span className="truncate leading-tight">{partner.name}</span><SkyBadge member={partner.id} size="sm" /></span>
        {line ? <span className="nums block truncate font-body text-xs font-bold tracking-normal text-ink-2" data-testid="partner-line">{line}</span> : null}
      </span>
    </span>
  );
}

export function HeaderActions({ paired, onEar }: { paired: boolean; onEar(): void }): ReactElement {
  const nav = useNav();
  return (
    <>
      <IconButton label="Search" icon={Search} onClick={() => nav.go('/search')} />
      <Menu
        label="Chat menu"
        items={[
          { label: 'Starred and For later', icon: BookOpen, onSelect: () => nav.go('/saved') },
          { label: 'Photos', icon: ImageIcon, onSelect: () => nav.go('/photos') },
          paired && { label: 'Ear Mode', icon: Ear, onSelect: onEar },
          { label: 'Settings', icon: Settings, onSelect: () => nav.go('/settings') },
        ]}
      />
    </>
  );
}
