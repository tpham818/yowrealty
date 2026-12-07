import sharp from "sharp";

/**
 * 64-bit difference hash (dHash) for a downloaded post image.
 *
 * Facebook recompresses/resizes images, but dHash is stable enough for
 * near-duplicate matching at Hamming distance ≤ 6. Returns 16 hex characters.
 */
export async function imageDhash(bytes: Uint8Array): Promise<string> {
  const { data } = await sharp(bytes, { failOn: "error" })
    .rotate()
    .resize(9, 8, { fit: "fill" })
    .grayscale()
    .raw()
    .toBuffer({ resolveWithObject: true });

  let bits = "";
  for (let row = 0; row < 8; row += 1) {
    for (let column = 0; column < 8; column += 1) {
      const index = row * 9 + column;
      bits += (data[index] ?? 0) > (data[index + 1] ?? 0) ? "1" : "0";
    }
  }

  return BigInt(`0b${bits}`).toString(16).padStart(16, "0");
}

export function hammingDistance(a: string, b: string): number {
  if (!/^[0-9a-f]{16}$/i.test(a) || !/^[0-9a-f]{16}$/i.test(b)) {
    return Number.POSITIVE_INFINITY;
  }

  let value = BigInt(`0x${a}`) ^ BigInt(`0x${b}`);
  let distance = 0;

  while (value > BigInt(0)) {
    distance += Number(value & BigInt(1));
    value >>= BigInt(1);
  }

  return distance;
}

export function hashesMatch(
  a: string,
  b: string,
  threshold = 6,
): boolean {
  return hammingDistance(a, b) <= threshold;
}
