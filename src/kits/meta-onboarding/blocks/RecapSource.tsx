// Tells the weekly recap when the two of you were paired, and which crate still waits for one of you.
import '../live/install';
import { useEffect } from 'react';
import { useCrew, useJourneyDoc } from '../hooks';
import { useJourneyInternal } from '../journey';

interface Candidate { cls: 'crate'; ref: string; vars: { title: string }; link: string }
interface SourceProps {
  offerSuggestions(providerId: string, candidates: readonly Candidate[]): void;
  offerPairedAt(ms: number | null): void;
}

export default function RecapSource({ offerSuggestions, offerPairedAt }: SourceProps): null {
  const crew = useCrew();
  const { crates, loading } = useJourneyInternal();
  const { journey } = useJourneyDoc();
  const pairedAt = journey?.pairedAt ?? null;
  const next = crew?.partner && !loading ? crates.find((c) => c.ready && c.openedBy.length < 2) : undefined;
  const { id, title } = next ?? {};
  useEffect(() => offerPairedAt(pairedAt), [pairedAt, offerPairedAt]);
  useEffect(() => {
    offerSuggestions('meta-onboarding', id && title ? [{ cls: 'crate', ref: `crate:${id}`, vars: { title }, link: `/welcome/crates?open=${id}` }] : []);
  }, [id, title, offerSuggestions]);
  return null;
}
