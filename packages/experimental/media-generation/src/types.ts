/** Mode catalog, generation requests, and written-file results for local reference media. */

/** Named generation mode a caller selects. */
export type MediaModeId = 'text-to-image' | 'text-to-video' | 'image-to-video'

/** Kind of file one mode writes. */
export type MediaKind = 'image' | 'video'

/** Container written by the local reference renderer. */
export type MediaContainer = 'png' | 'gif'

/** One selectable mode: inputs it requires and the file it writes. */
export interface MediaMode {
  readonly id: MediaModeId
  readonly kind: MediaKind
  readonly container: MediaContainer
  readonly mimeType: string
  /** Whether `sourceImage` is required. */
  readonly requiresSourceImage: boolean
}

/** Caller input before defaults and mode checks. */
export interface MediaGenerationRequest {
  readonly prompt: string
  readonly mode?: MediaModeId
  /** Workspace-relative path of a source image; required for `image-to-video`. */
  readonly sourceImage?: string
}

/** Bytes of one generated file before it is written. */
export interface MediaGenerationArtifact {
  readonly mode: MediaModeId
  readonly kind: MediaKind
  readonly container: MediaContainer
  readonly mimeType: string
  readonly filename: string
  readonly bytes: Uint8Array
  /** Renderer that produced the bytes; this package ships `local-reference` only. */
  readonly renderer: 'local-reference'
}

/** Artifact after it is stored under the Session working directory. */
export interface MediaGenerationResult extends Omit<MediaGenerationArtifact, 'bytes'> {
  readonly path: string
  readonly byteLength: number
}

/** Stable failure classes for generation and write refusals. */
export type MediaGenerationErrorCode =
  | 'MEDIA_UNKNOWN_MODE'
  | 'MEDIA_PROMPT_LIMIT'
  | 'MEDIA_PROMPT_EMPTY'
  | 'MEDIA_SOURCE_REQUIRED'
  | 'MEDIA_SOURCE_NOT_FOUND'
  | 'MEDIA_SOURCE_INVALID'
  | 'MEDIA_OUTPUT_PATH_INVALID'
