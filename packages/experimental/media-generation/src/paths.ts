/** Working-directory path checks for source images and generated files. */
import { isAbsolute, normalize, resolve, sep } from 'node:path'
import { MediaGenerationError } from './error.ts'

/**
 * Resolve `candidate` under `cwd` when it is a relative path that does not escape `cwd`.
 * @param cwd - Session working directory.
 * @param candidate - relative path from the caller.
 * @returns the absolute path.
 */
export function resolveUnderCwd(cwd: string, candidate: string): string {
  if (candidate.length === 0 || isAbsolute(candidate)) {
    throw new MediaGenerationError('Media path must be a non-empty relative path', 'MEDIA_SOURCE_INVALID')
  }
  const normalized = normalize(candidate)
  if (normalized.split(sep).includes('..')) {
    throw new MediaGenerationError('Media path must not contain `..` segments', 'MEDIA_SOURCE_INVALID')
  }
  return resolve(cwd, normalized)
}

/**
 * Accept a relative directory of safe path segments.
 * @param directory - Config `outputDirectory`.
 * @returns the directory as written, after a structural check.
 */
export function requireOutputDirectory(directory: string): string {
  if (!/^[A-Za-z0-9_-]+(?:\/[A-Za-z0-9_-]+)*$/.test(directory)) {
    throw new MediaGenerationError(
      'outputDirectory must be a relative path of letters, digits, `_`, and `-`',
      'MEDIA_OUTPUT_PATH_INVALID',
    )
  }
  return directory
}
