// Every stored text goes through here: trimmed, single spaces, cut by code points.
export function cutTo(text: string, max: number): string {
  const points = Array.from(text);
  return points.length <= max ? text : points.slice(0, max).join('').trimEnd();
}

/** One line: line breaks become spaces. */
export function cleanLine(text: string, max: number): string {
  return cutTo(text.replace(/\s+/gu, ' ').trim(), max);
}

/** Several lines: runs of spaces collapse, line breaks stay (at most one empty line in a row). */
export function cleanText(text: string, max: number): string {
  const lines = text.replace(/\r\n?/g, '\n').replace(/[^\S\n]+/gu, ' ').split('\n').map((l) => l.trim());
  return cutTo(lines.join('\n').replace(/\n{3,}/g, '\n\n').trim(), max);
}
