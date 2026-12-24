/** Closed catalog of generation modes this plugin implements. */
import { MediaGenerationError } from './error.ts'
import type { MediaMode, MediaModeId } from './types.ts'

/** Modes the local reference renderer implements; ids are the switchable catalog. */
export const MEDIA_MODES: readonly MediaMode[] = Object.freeze([
  {
    id: 'text-to-image',
    kind: 'image',
    container: 'png',
    mimeType: 'image/png',
    requiresSourceImage: false,
  },
  {
    id: 'text-to-video',
    kind: 'video',
    container: 'gif',
    mimeType: 'image/gif',
    requiresSourceImage: false,
  },
  {
    id: 'image-to-video',
    kind: 'video',
    container: 'gif',
    mimeType: 'image/gif',
    requiresSourceImage: true,
  },
])

const BY_ID = new Map(MEDIA_MODES.map(mode => [mode.id, mode]))

/**
 * Look up one catalog row.
 * @param id - mode id from config or a tool argument.
 * @returns the matching mode.
 */
export function requireMode(id: string): MediaMode {
  const mode = BY_ID.get(id as MediaModeId)
  if (mode === undefined) {
    throw new MediaGenerationError(`Unknown media generation mode: ${id}`, 'MEDIA_UNKNOWN_MODE')
  }
  return mode
}

/** Mode ids accepted by Config and the tool enum, in catalog order. */
export const MEDIA_MODE_IDS: readonly MediaModeId[] = MEDIA_MODES.map(mode => mode.id)
