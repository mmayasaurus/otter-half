// Tells the weekly recap which crate still waits for one of you.
import '../live/install';
import { useEffect } from 'react';
import { useCrew } from '../hooks';
import { useJourneyInternal } from '../journey';

interface Candidate { cls: 'crate'; ref: string; vars: { title: string }; link: string }
interface SourceProps {
  offerSuggestions(providerId: string, candidates: readonly Candidate[]): void;
}

export default function RecapSource({ offerSuggestions }: SourceProps): null {
  const crew = useCrew();
  const { crates, loading } = useJourneyInternal();
  const next = crew?.partner && !loading ? crates.find((c) => c.ready && c.openedBy.length < 2) : undefined;
  const { id, title } = next ?? {};
  useEffect(() => {
    offerSuggestions('meta-onboarding', id && title ? [{ cls: 'crate', ref: `crate:${id}`, vars: { title }, link: `/welcome/crates?open=${id}` }] : []);
  }, [id, title, offerSuggestions]);
  return null;
}
