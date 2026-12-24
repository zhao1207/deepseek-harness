/** Deterministic RGB raster derived from a seed; not a diffusion model. */

/**
 * Fill an RGB buffer whose colors come from `seed` and pixel coordinates.
 * @param width - pixel width.
 * @param height - pixel height.
 * @param seed - digest bytes; missing indexes read as 0.
 * @param frame - frame index mixed into video rasters; 0 for stills.
 * @returns packed RGB bytes, length `width * height * 3`.
 */
export function fillRaster(width: number, height: number, seed: Uint8Array, frame = 0): Uint8Array {
  const pixels = new Uint8Array(width * height * 3)
  const s0 = seed[0] ?? 0
  const s1 = seed[1] ?? 0
  const s2 = seed[2] ?? 0
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 3
      const t = (seed[x & 31] ?? 0) + (seed[y & 31] ?? 0) + x * 3 + y * 5 + frame * 17
      const check = ((x >> 3) + (y >> 3) + frame) & 1
      pixels[i] = (s0 ^ t ^ (check * 40)) & 255
      pixels[i + 1] = (s1 ^ (t * 3) ^ (check * 20)) & 255
      pixels[i + 2] = (s2 ^ (t * 7) ^ (frame * 9)) & 255
    }
  }
  return pixels
}

/**
 * Quantize RGB pixels into four palette indices for GIF.
 * @param rgb - packed RGB bytes.
 * @returns one index per pixel in `0..3`.
 */
export function quantizeToFour(rgb: Uint8Array): Uint8Array {
  const count = rgb.length / 3
  const indices = new Uint8Array(count)
  for (let i = 0; i < count; i++) {
    const base = i * 3
    const r = rgb[base] as number
    const g = rgb[base + 1] as number
    const b = rgb[base + 2] as number
    indices[i] = ((r + g + b) / 3 >> 6) & 3
  }
  return indices
}

/**
 * Build a four-color palette from a seed.
 * @param seed - digest bytes.
 * @param frame - frame index.
 * @returns 12 bytes of RGB triples.
 */
export function fourColorPalette(seed: Uint8Array, frame: number): Uint8Array {
  const palette = new Uint8Array(12)
  for (let i = 0; i < 4; i++) {
    palette[i * 3] = (seed[i] ?? 0) ^ (frame * 13 + i * 40)
    palette[i * 3 + 1] = (seed[i + 4] ?? 0) ^ (frame * 7 + i * 70)
    palette[i * 3 + 2] = (seed[i + 8] ?? 0) ^ (frame * 3 + i * 110)
  }
  return palette
}
