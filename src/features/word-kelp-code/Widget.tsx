// The home card (spec 3.7): the first thing that applies, in one line. It never loads the dictionary.
import { useNav } from '@/core/nav';
import { usePartner } from '@/core/sdk';
import { t } from './copy';
import { MODULE_ID } from './game';
import { useShore } from './store';

export default function Widget() {
  const nav = useNav();
  const partner = usePartner();
  const { duels, invitesToMe, plateFull } = useShore();
  const ready = duels.find((d) => !d.live && !d.seen);
  const toCrack = duels.filter((d) => d.live && d.mine.status === 'open');
  const [icon, text, path] = !partner
    ? ['🌿', t('tagline'), '/']
    : ready
      ? ['🐚', t('revealReady'), `/m/${ready.id}`]
      : invitesToMe[0]
        ? ['🎁', t('widgetInvite', { p: partner.name }), `/i/${invitesToMe[0].id}`]
        : toCrack.length > 0
          ? ['🌿', t('widgetCrack', { n: toCrack.length === 1 ? '1 word' : `${toCrack.length} words` }), toCrack.length === 1 ? `/m/${toCrack[0].id}` : '/']
          : plateFull
            ? ['🍃', t('widgetWaiting', { p: partner.name }), '/']
            : ['🌿', t('newTitle', { p: partner.name }), '/new'];
  return (
    <button type="button" onClick={() => nav.open(MODULE_ID, path)} className="flex min-h-11 w-full items-center gap-3 text-left">
      <span aria-hidden="true" className="grid size-10 flex-none place-items-center rounded-control bg-tone-soft text-xl">{icon}</span>
      <span className="min-w-0 flex-1 leading-snug font-bold text-ink">{text}</span>
    </button>
  );
}
