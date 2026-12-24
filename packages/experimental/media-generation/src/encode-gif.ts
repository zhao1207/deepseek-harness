/** Indexed-color animated GIF encoder used by the local reference video path. */

const MAX_LZW_CODE = 4095

class LsbBitWriter {
  private readonly bytes: number[] = []
  private current = 0
  private filled = 0

  /**
   * Append the low `width` bits of `value`, GIF LSB-first packing.
   * @param value - code to emit.
   * @param width - bit width of that code.
   */
  write(value: number, width: number): void {
    this.current |= (value & ((1 << width) - 1)) << this.filled
    this.filled += width
    while (this.filled >= 8) {
      this.bytes.push(this.current & 0xFF)
      this.current >>= 8
      this.filled -= 8
    }
  }

  /** Flush a partial trailing byte. */
  finish(): Uint8Array {
    if (this.filled > 0) this.bytes.push(this.current & 0xFF)
    return Uint8Array.from(this.bytes)
  }
}

/**
 * GIF LZW-compress one frame of 2-bit indices (`minCodeSize` 2).
 * @param indices - one palette index 0..3 per pixel, row-major.
 * @returns image-data sub-blocks including the min-code-size byte and the terminator.
 */
export function encodeGifLzw(indices: Uint8Array): Uint8Array {
  const minCodeSize = 2
  const clear = 1 << minCodeSize
  const eoi = clear + 1
  const bits = new LsbBitWriter()
  let codeSize = minCodeSize + 1
  let nextCode = eoi + 1
  const dictionary = new Map<string, number>()

  const reset = (): void => {
    dictionary.clear()
    codeSize = minCodeSize + 1
    nextCode = eoi + 1
  }

  const emit = (code: number): void => {
    bits.write(code, codeSize)
    if (nextCode === 1 << codeSize && codeSize < 12) codeSize += 1
  }

  reset()
  emit(clear)
  let w: string | undefined
  for (const index of indices) {
    const k = String(index)
    if (w === undefined) {
      w = k
      continue
    }
    const wk = `${w},${k}`
    if (dictionary.has(wk)) {
      w = wk
      continue
    }
    emit(dictionary.get(w) ?? Number(w))
    if (nextCode < MAX_LZW_CODE) {
      dictionary.set(wk, nextCode)
      nextCode += 1
    } else {
      emit(clear)
      reset()
    }
    w = k
  }
  emit(dictionary.get(w ?? '0') ?? Number(w ?? '0'))
  emit(eoi)
  const compressed = bits.finish()
  const blocks: number[] = [minCodeSize]
  for (let offset = 0; offset < compressed.length; offset += 255) {
    const slice = compressed.subarray(offset, offset + 255)
    blocks.push(slice.length, ...slice)
  }
  blocks.push(0)
  return Uint8Array.from(blocks)
}

function u16le(value: number): Uint8Array {
  const bytes = new Uint8Array(2)
  new DataView(bytes.buffer).setUint16(0, value, true)
  return bytes
}

/**
 * Encode one looping GIF from per-frame 4-color indices sharing `palette`.
 * @param width - pixel width.
 * @param height - pixel height.
 * @param palette - 12-byte global RGB palette.
 * @param frames - one index buffer per frame, each `width * height` long.
 * @param delayCs - hundredths of a second between frames.
 * @returns a complete GIF89a file.
 */
export function encodeGif(
  width: number,
  height: number,
  palette: Uint8Array,
  frames: readonly Uint8Array[],
  delayCs: number,
): Uint8Array {
  const header = new TextEncoder().encode('GIF89a')
  const screen = new Uint8Array(7)
  screen.set(u16le(width), 0)
  screen.set(u16le(height), 2)
  screen[4] = 0x81
  const netscape = Uint8Array.of(
    0x21, 0xFF, 0x0B, 0x4E, 0x45, 0x54, 0x53, 0x43, 0x41, 0x50, 0x45, 0x32, 0x2E, 0x30,
    0x03, 0x01, 0x00, 0x00, 0x00,
  )
  const parts: Uint8Array[] = [header, screen, palette, netscape]
  for (const indices of frames) {
    const gce = Uint8Array.of(0x21, 0xF9, 0x04, 0x04, delayCs & 0xFF, (delayCs >> 8) & 0xFF, 0x00, 0x00)
    const image = new Uint8Array(10)
    image[0] = 0x2C
    image.set(u16le(width), 5)
    image.set(u16le(height), 7)
    parts.push(gce, image, encodeGifLzw(indices))
  }
  parts.push(Uint8Array.of(0x3B))
  let total = 0
  for (const part of parts) total += part.length
  const out = new Uint8Array(total)
  let offset = 0
  for (const part of parts) {
    out.set(part, offset)
    offset += part.length
  }
  return out
}
