// QR codes drawn as SVG paths. The matrix comes from qrcode-generator; drawing is ours so it can be styled
// (round finder eyes, merged runs) and stays crisp at any size.
import qrcode from 'qrcode-generator';

export type QrMatrix = boolean[][];

/** The module matrix for a text, error correction level M (15%), smallest version that fits. */
export function qrMatrix(text: string): QrMatrix {
  const qr = qrcode(0, 'M');
  qr.addData(text);
  qr.make();
  const n = qr.getModuleCount();
  const rows: QrMatrix = [];
  for (let r = 0; r < n; r++) {
    const row: boolean[] = [];
    for (let c = 0; c < n; c++) row.push(qr.isDark(r, c));
    rows.push(row);
  }
  return rows;
}

/** True for the three 7x7 finder patterns (drawn separately as rounded eyes). */
export function inFinder(r: number, c: number, n: number): boolean {
  const top = r < 7;
  const left = c < 7;
  const bottom = r >= n - 7;
  const right = c >= n - 7;
  return (top && left) || (top && right) || (bottom && left);
}

/** One path for every dark module outside the finder eyes; horizontal runs are merged into single rectangles. */
export function qrDataPath(m: QrMatrix): string {
  const n = m.length;
  const parts: string[] = [];
  for (let r = 0; r < n; r++) {
    let c = 0;
    while (c < n) {
      if (!m[r][c] || inFinder(r, c, n)) {
        c++;
        continue;
      }
      let end = c;
      while (end + 1 < n && m[r][end + 1] && !inFinder(r, end + 1, n)) end++;
      parts.push(`M${c} ${r}h${end - c + 1}v1h-${end - c + 1}z`);
      c = end + 1;
    }
  }
  return parts.join('');
}

/** Top-left corners (in modules) of the three finder eyes. */
export function finderOrigins(n: number): Array<[x: number, y: number]> {
  return [
    [0, 0],
    [n - 7, 0],
    [0, n - 7],
  ];
}
