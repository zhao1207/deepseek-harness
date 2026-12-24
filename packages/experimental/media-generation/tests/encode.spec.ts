import { inflateSync } from 'node:zlib'
import { describe, expect, it } from 'vitest'
import { crc32 } from '../src/crc32.ts'
import { encodeGif, encodeGifLzw } from '../src/encode-gif.ts'
import { encodePng } from '../src/encode-png.ts'
import { fillRaster, fourColorPalette, quantizeToFour } from '../src/raster.ts'

function pngSize(bytes: Uint8Array): { width: number; height: number } {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  return { width: view.getUint32(16), height: view.getUint32(20) }
}

function gifSize(bytes: Uint8Array): { width: number; height: number } {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  return { width: view.getUint16(6, true), height: view.getUint16(8, true) }
}

describe('crc32', () => {
  it('matches the ISO 3309 check value for 123456789', () => {
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xCBF43926)
  })
})

describe('raster', () => {
  it('fills pixels when the seed is empty', () => {
    const rgb = fillRaster(2, 2, new Uint8Array())
    expect(rgb).toHaveLength(12)
    expect(fourColorPalette(new Uint8Array(), 1)).toHaveLength(12)
    expect(quantizeToFour(rgb)).toHaveLength(4)
  })
})

describe('PNG', () => {
  it('writes a signature, IHDR size, inflatable IDAT, and IEND', () => {
    const rgb = fillRaster(8, 8, Uint8Array.from({ length: 32 }, (_, i) => i + 1))
    const png = encodePng(8, 8, rgb)
    expect([...png.subarray(0, 8)]).toEqual([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A])
    expect(pngSize(png)).toEqual({ width: 8, height: 8 })
    expect(String.fromCharCode(png[12]!, png[13]!, png[14]!, png[15]!)).toBe('IHDR')
    const idatAt = [...png].findIndex((_, i) => String.fromCharCode(png[i]!, png[i + 1]!, png[i + 2]!, png[i + 3]!) === 'IDAT')
    expect(idatAt).toBeGreaterThan(0)
    const idatLen = new DataView(png.buffer, png.byteOffset + idatAt - 4, 4).getUint32(0)
    inflateSync(png.subarray(idatAt + 4, idatAt + 4 + idatLen))
    expect(String.fromCharCode(...png.subarray(png.length - 8, png.length - 4))).toBe('IEND')
  })
})

describe('GIF', () => {
  it('writes GIF89a, looping netscape, two frames, and a trailer', () => {
    const seed = Uint8Array.from({ length: 32 }, (_, i) => 200 - i)
    const frames = [0, 1].map(frame => quantizeToFour(fillRaster(12, 10, seed, frame)))
    const gif = encodeGif(12, 10, fourColorPalette(seed, 0), frames, 8)
    expect(Buffer.from(gif.subarray(0, 6)).toString('ascii')).toBe('GIF89a')
    expect(gifSize(gif)).toEqual({ width: 12, height: 10 })
    expect(Buffer.from(gif).includes(Buffer.from('NETSCAPE2.0'))).toBe(true)
    expect([...gif].filter(byte => byte === 0x2C)).toHaveLength(2)
    expect(gif[gif.length - 1]).toBe(0x3B)
  })

  it('emits a clear code when the LZW dictionary fills', () => {
    const chunks: number[] = []
    for (let len = 2; len <= 7; len++) {
      const total = 4 ** len
      for (let n = 0; n < total; n++) {
        let x = n
        for (let i = 0; i < len; i++) {
          chunks.push(x & 3)
          x >>= 2
        }
      }
    }
    const data = encodeGifLzw(Uint8Array.from(chunks))
    expect(data[0]).toBe(2)
    expect(data[data.length - 1]).toBe(0)
    expect(data.length).toBeGreaterThan(255)
  })

  it('encodes an empty index buffer', () => {
    const data = encodeGifLzw(new Uint8Array())
    expect(data[0]).toBe(2)
    expect(data[data.length - 1]).toBe(0)
  })
})
