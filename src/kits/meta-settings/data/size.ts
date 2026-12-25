import { str } from '../strings';

const MB = 1_000_000;

/** '12 MB': whole megabytes below 100, tens above; 'under 1 MB' for less. */
export function sizeLabel(bytes: number): string {
  if (bytes < MB) return str('pool.under');
  const mb = bytes / MB;
  const shown = mb < 100 ? Math.round(mb) : Math.round(mb / 10) * 10;
  return shown >= 1000 ? `${(shown / 1000).toFixed(1)} GB` : `${shown} MB`;
}

/** 'about 12 MB', or 'under 1 MB' on its own. */
export function aboutSize(bytes: number): string {
  return bytes < MB ? sizeLabel(bytes) : str('pool.about', { size: sizeLabel(bytes) });
}
