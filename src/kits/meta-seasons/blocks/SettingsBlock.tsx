// Shell slot `settings.sections`.
import { Section } from '@/core/ui';
import { almanacSlots } from '../slots';

export default function SettingsBlock() {
  const useSection = almanacSlots.settingsSection;
  const section = useSection();
  return section && <Section id="almanac" title={section.title}>{section.render()}</Section>;
}
