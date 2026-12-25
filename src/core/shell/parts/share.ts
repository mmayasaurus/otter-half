// Sharing a link: the phone's share sheet when there is one, the clipboard otherwise.

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Older browsers and plain-http addresses: the selection trick.
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
    document.body.append(area);
    area.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch {
      ok = false;
    }
    area.remove();
    return ok;
  }
}

export type ShareOutcome = 'shared' | 'dismissed' | 'copied' | 'failed';

export async function shareLink(data: { title: string; text: string; url: string }): Promise<ShareOutcome> {
  if (typeof navigator.share === 'function') {
    try {
      await navigator.share(data);
      return 'shared';
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return 'dismissed';
      // Some browsers have the function but no targets: fall through to copying.
    }
  }
  return (await copyText(data.url)) ? 'copied' : 'failed';
}

/** Hand the person a file to save (or share, where downloads from an installed app do not work). */
export async function saveFile(name: string, content: string, type = 'application/json'): Promise<ShareOutcome> {
  const file = new File([content], name, { type });
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
  if (ios && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return 'shared';
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return 'dismissed';
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
  return 'shared';
}
