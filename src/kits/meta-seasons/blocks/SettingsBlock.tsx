// Shell slot `settings.sections`. The gear in the Almanac opens the settings at this section ('?at=almanac').
import { useEffect, useRef } from 'react';
import { useNav } from '@/core/nav';
import { Section } from '@/core/ui';
import { almanacSlots } from '../slots';

export default function SettingsBlock() {
  const useSection = almanacSlots.settingsSection;
  const section = useSection();
  const asked = useNav().query.get('at') === 'almanac';
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!asked) return;
    // the sections above arrive one by one, so look again once they have settled
    const show = () => root.current?.scrollIntoView({ block: 'start' });
    show();
    const timer = setTimeout(show, 400);
    return () => clearTimeout(timer);
  }, [asked]);
  return section && <div ref={root} className="scroll-mt-24"><Section id="almanac" title={section.title}>{section.render()}</Section></div>;
}
