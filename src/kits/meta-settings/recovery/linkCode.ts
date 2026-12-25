// Link codes as people read and type them. Codes ignore case, spaces and dashes (docs/api/sdk.md).

/** 'K7QM2XWD' → 'K7QM · 2XWD' */
export function showLinkCode(code: string): string {
  return cleanLinkCode(code).replace(/(.{4})(?=.)/g, '$1 · ');
}

/** Letters and digits only, upper case, whatever was typed, pasted or scanned (a whole link works too). */
export function cleanLinkCode(input: string): string {
  const fromLink = /\/link\/([^/?#\s]+)/i.exec(input)?.[1];
  return (fromLink ?? input).normalize('NFKC').toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export const linkAddress = (origin: string, code: string): string => `${origin}/link/${cleanLinkCode(code)}`;
