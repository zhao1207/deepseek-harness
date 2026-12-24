/** CRC-32 (ISO 3309) used by PNG chunks. */

const TABLE = new Uint32Array(256)
for (let i = 0; i < 256; i++) {
  let crc = i
  for (let bit = 0; bit < 8; bit++) crc = crc & 1 ? 0xEDB88320 ^ (crc >>> 1) : crc >>> 1
  TABLE[i] = crc
}

/**
 * CRC-32 of `data`, matching the PNG chunk checksum.
 * @param data - chunk type bytes followed by chunk payload.
 * @returns unsigned 32-bit checksum.
 */
export function crc32(data: Uint8Array): number {
  let crc = 0xFFFFFFFF
  for (const byte of data) crc = (TABLE[(crc ^ byte) & 0xFF] as number) ^ (crc >>> 8)
  return (crc ^ 0xFFFFFFFF) >>> 0
}
