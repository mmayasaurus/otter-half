// Handing a finished file to the person (spec 4.7, step 7). Must be called from a tap.
import type { DeliverResult } from '../types';

const REVOKE_AFTER_MS = 60_000;

export async function deliverFile(file: Blob, name: string): Promise<DeliverResult> {
  const shareable = new File([file], name, { type: file.type || 'application/octet-stream' });
  if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [shareable] })) {
    try {
      await navigator.share({ files: [shareable], title: name });
      return 'shared';
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return 'cancelled';
      // Anything else (no share target, the tap window has passed): a plain download still gets the file out.
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.rel = 'noopener';
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), REVOKE_AFTER_MS);
  return 'downloaded';
}
