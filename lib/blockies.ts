/**
 * Ethereum ウォレットアドレスから決定論的な Blockies アイコンを生成する。
 * ブラウザ Canvas API を使用するためクライアント側のみで動作する。
 * 同一アドレスは常に同じ画像を返す（シード固定）。
 */
export function generateBlockies(
  address: string,
  size = 8,
  scale = 8,
): string {
  if (typeof document === "undefined") return "";

  // LCG シードの初期化（Java の String.hashCode を 4 要素に拡張）
  const randseed = [0, 0, 0, 0];
  const seed = address.toLowerCase();
  for (let i = 0; i < seed.length; i++) {
    randseed[i % 4] =
      (randseed[i % 4] << 5) - randseed[i % 4] + seed.charCodeAt(i);
    randseed[i % 4] |= 0;
  }

  function rand(): number {
    const t = randseed[0] ^ (randseed[0] << 11);
    randseed[0] = randseed[1];
    randseed[1] = randseed[2];
    randseed[2] = randseed[3];
    randseed[3] = randseed[3] ^ (randseed[3] >> 19) ^ t ^ (t >> 8);
    return (randseed[3] >>> 0) / 2147483648;
  }

  function hsl(h: number, s: number, l: number): string {
    return `hsl(${Math.floor(h)},${s.toFixed(0)}%,${l.toFixed(0)}%)`;
  }

  // 前景色・背景色・スポット色を生成
  const color    = hsl(rand() * 360, rand() * 60 + 40, (rand() + rand() + rand() + rand()) * 25);
  const bgcolor  = hsl(rand() * 360, rand() * 60 + 40, (rand() + rand() + rand() + rand()) * 25);
  const spotcolor = hsl(rand() * 360, rand() * 60 + 40, (rand() + rand() + rand() + rand()) * 25);

  // 左半分を生成して左右対称にミラー
  const dataWidth = Math.ceil(size / 2);
  const mirrorWidth = size - dataWidth;
  const data: number[] = [];
  for (let y = 0; y < size; y++) {
    const row: number[] = [];
    for (let x = 0; x < dataWidth; x++) {
      row.push(Math.floor(rand() * 2.3));
    }
    data.push(...row, ...row.slice(0, mirrorWidth).reverse());
  }

  // Canvas に描画
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size * scale;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = bgcolor;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  for (let i = 0; i < data.length; i++) {
    if (!data[i]) continue;
    ctx.fillStyle = data[i] === 1 ? color : spotcolor;
    ctx.fillRect((i % size) * scale, Math.floor(i / size) * scale, scale, scale);
  }

  return canvas.toDataURL();
}
