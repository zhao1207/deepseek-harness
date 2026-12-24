/** Machine-routable media generation failures. */
import { HarnessError } from '@deepseek-ai/dsh-error'
import type { MediaGenerationErrorCode } from './types.ts'

/**
 * Every {@link MediaGenerationError} code:
 * - `MEDIA_UNKNOWN_MODE` — the requested mode is not in the catalog.
 * - `MEDIA_PROMPT_LIMIT` — the prompt exceeds `maxPromptChars`.
 * - `MEDIA_PROMPT_EMPTY` — the prompt is empty after trim.
 * - `MEDIA_SOURCE_REQUIRED` — `image-to-video` was called without `sourceImage`.
 * - `MEDIA_SOURCE_NOT_FOUND` — the source image path does not exist.
 * - `MEDIA_SOURCE_INVALID` — the source path is absolute, escapes the working directory, or is not a file.
 * - `MEDIA_OUTPUT_PATH_INVALID` — `outputDirectory` is not a relative path of safe segments.
 */
export const MEDIA_GENERATION_ERROR_CODES = [
  'MEDIA_UNKNOWN_MODE',
  'MEDIA_PROMPT_LIMIT',
  'MEDIA_PROMPT_EMPTY',
  'MEDIA_SOURCE_REQUIRED',
  'MEDIA_SOURCE_NOT_FOUND',
  'MEDIA_SOURCE_INVALID',
  'MEDIA_OUTPUT_PATH_INVALID',
] as const

/** One code from {@link MEDIA_GENERATION_ERROR_CODES}. */
export type { MediaGenerationErrorCode }

/** Generation or write failure carrying a stable {@link MediaGenerationErrorCode}. */
export class MediaGenerationError extends HarnessError {
  override readonly code: MediaGenerationErrorCode

  /**
   * @param message - caller-facing failure text without prompt contents.
   * @param code - failure class.
   * @param options - standard `cause` chaining.
   */
  constructor(message: string, code: MediaGenerationErrorCode, options?: ErrorOptions) {
    super(message, code, options)
    this.name = 'MediaGenerationError'
    this.code = code
  }
}
