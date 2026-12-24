/** Local-reference still and looping rasters for the three catalog modes. */
import { createHash } from 'node:crypto'
import { encodeGif } from './encode-gif.ts'
import { encodePng } from './encode-png.ts'
import { MediaGenerationError } from './error.ts'
import { requireMode } from './modes.ts'
import { fillRaster, fourColorPalette, quantizeToFour } from './raster.ts'
import type { MediaGenerationArtifact, MediaModeId } from './types.ts'

/** Size and timing choices captured from Config. */
export interface GenerationBounds {
  readonly maxPromptChars: number
  readonly imageWidth: number
  readonly imageHeight: number
  readonly videoWidth: number
  readonly videoHeight: number
  readonly videoFrameCount: number
  readonly videoDelayCs: number
}

function hex8(bytes: Uint8Array): string {
  return [...bytes.subarray(0, 8)].map(byte => byte.toString(16).padStart(2, '0')).join('')
}

function digest(parts: readonly Uint8Array[]): Uint8Array {
  const hash = createHash('sha256')
  for (const part of parts) hash.update(part)
  return hash.digest()
}

function assertPrompt(prompt: string, maxPromptChars: number): string {
  const trimmed = prompt.trim()
  if (trimmed.length === 0) {
    throw new MediaGenerationError('Media generation prompt is empty', 'MEDIA_PROMPT_EMPTY')
  }
  if (trimmed.length > maxPromptChars) {
    throw new MediaGenerationError(
      `Media generation prompt exceeds ${String(maxPromptChars)} UTF-16 code units`,
      'MEDIA_PROMPT_LIMIT',
    )
  }
  return trimmed
}

/**
 * Render one PNG or GIF from a prompt, optional source bytes, and a catalog mode.
 * @param modeId - catalog mode.
 * @param prompt - caller prompt.
 * @param sourceBytes - source image bytes for `image-to-video`; ignored otherwise.
 * @param bounds - pixel and frame limits from Config.
 * @param signal - caller cancellation.
 * @returns encoded bytes and the suggested filename.
 */
export function renderArtifact(
  modeId: MediaModeId,
  prompt: string,
  sourceBytes: Uint8Array | undefined,
  bounds: GenerationBounds,
  signal: AbortSignal,
): MediaGenerationArtifact {
  signal.throwIfAborted()
  const mode = requireMode(modeId)
  const text = assertPrompt(prompt, bounds.maxPromptChars)
  if (mode.requiresSourceImage && sourceBytes === undefined) {
    throw new MediaGenerationError('image-to-video requires source_image', 'MEDIA_SOURCE_REQUIRED')
  }
  const seed = digest([
    new TextEncoder().encode(mode.id),
    new TextEncoder().encode('\0'),
    new TextEncoder().encode(text),
    sourceBytes ?? new Uint8Array(),
  ])
  const name = `${mode.id}-${hex8(seed)}.${mode.container}`
  if (mode.container === 'png') {
    const rgb = fillRaster(bounds.imageWidth, bounds.imageHeight, seed, 0)
    signal.throwIfAborted()
    return {
      mode: mode.id,
      kind: mode.kind,
      container: mode.container,
      mimeType: mode.mimeType,
      filename: name,
      bytes: encodePng(bounds.imageWidth, bounds.imageHeight, rgb),
      renderer: 'local-reference',
    }
  }
  const frames: Uint8Array[] = []
  for (let frame = 0; frame < bounds.videoFrameCount; frame++) {
    signal.throwIfAborted()
    const rgb = fillRaster(bounds.videoWidth, bounds.videoHeight, seed, frame)
    frames.push(quantizeToFour(rgb))
  }
  const palette = fourColorPalette(seed, 0)
  return {
    mode: mode.id,
    kind: mode.kind,
    container: mode.container,
    mimeType: mode.mimeType,
    filename: name,
    bytes: encodeGif(bounds.videoWidth, bounds.videoHeight, palette, frames, bounds.videoDelayCs),
    renderer: 'local-reference',
  }
}
