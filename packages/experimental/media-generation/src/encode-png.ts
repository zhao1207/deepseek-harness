/** RGB to PNG encoder used by the local reference still-image path. */
import { deflateSync } from 'node:zlib'
import { crc32 } from './crc32.ts'

const SIGNATURE = Uint8Array.of(0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A)

function u32(value: number): Uint8Array {
  const bytes = new Uint8Array(4)
  new DataView(bytes.buffer).setUint32(0, value)
  return bytes
}

function chunk(type: string, data: Uint8Array): Uint8Array {
  const typeBytes = new TextEncoder().encode(type)
  const body = new Uint8Array(typeBytes.length + data.length)
  body.set(typeBytes)
  body.set(data, typeBytes.length)
  const crc = u32(crc32(body))
  const out = new Uint8Array(4 + body.length + 4)
  out.set(u32(data.length))
  out.set(body, 4)
  out.set(crc, 4 + body.length)
  return out
}

/**
 * Encode packed RGB pixels as an 8-bit truecolor PNG.
 * @param width - pixel width.
 * @param height - pixel height.
 * @param rgb - `width * height * 3` RGB bytes.
 * @returns a complete PNG file.
 */
export function encodePng(width: number, height: number, rgb: Uint8Array): Uint8Array {
  const ihdr = new Uint8Array(13)
  const view = new DataView(ihdr.buffer)
  view.setUint32(0, width)
  view.setUint32(4, height)
  ihdr[8] = 8
  ihdr[9] = 2
  const stride = width * 3
  const raw = new Uint8Array(height * (1 + stride))
  for (let y = 0; y < height; y++) {
    const row = y * (1 + stride)
    raw[row] = 0
    raw.set(rgb.subarray(y * stride, y * stride + stride), row + 1)
  }
  const idat = deflateSync(raw)
  const parts = [SIGNATURE, chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', new Uint8Array(0))]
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
