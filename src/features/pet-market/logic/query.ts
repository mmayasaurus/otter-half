/** '/item/x?variant=moss' without empty parameters. */
export function withQuery(path: string, params: Record<string, string | undefined>): string {
  const q = new URLSearchParams(Object.entries(params).filter((e): e is [string, string] => Boolean(e[1])));
  const text = q.toString();
  return text ? `${path}?${text}` : path;
}
