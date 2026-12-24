import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { renderArtifact } from '../src/generate.ts'
import { MEDIA_MODES, requireMode } from '../src/modes.ts'
import { requireOutputDirectory, resolveUnderCwd } from '../src/paths.ts'

const bounds = {
  maxPromptChars: 32,
  imageWidth: 16,
  imageHeight: 16,
  videoWidth: 16,
  videoHeight: 12,
  videoFrameCount: 2,
  videoDelayCs: 8,
}

const live = new AbortController().signal

function abortAfter(n: number): AbortSignal {
  let calls = 0
  return {
    get aborted() { return calls >= n },
    throwIfAborted() {
      calls += 1
      if (calls >= n) throw new DOMException('The operation was aborted.', 'AbortError')
    },
  } as AbortSignal
}

describe('mode catalog', () => {
  it('lists text-to-image, text-to-video, and image-to-video', () => {
    expect(MEDIA_MODES.map(mode => mode.id)).toEqual(['text-to-image', 'text-to-video', 'image-to-video'])
    expect(requireMode('text-to-image').container).toBe('png')
    expect(requireMode('image-to-video').requiresSourceImage).toBe(true)
    expect(() => requireMode('speech-to-image')).toThrow(
      expect.objectContaining({ code: 'MEDIA_UNKNOWN_MODE', name: 'MediaGenerationError' }),
    )
  })
})

describe('renderArtifact', () => {
  it('returns identical PNG bytes for the same prompt', () => {
    const a = renderArtifact('text-to-image', '  red cube  ', undefined, bounds, live)
    const b = renderArtifact('text-to-image', 'red cube', undefined, bounds, live)
    expect(a.filename).toMatch(/^text-to-image-[0-9a-f]{16}\.png$/)
    expect(a.bytes).toEqual(b.bytes)
    expect(a.renderer).toBe('local-reference')
    expect(a.mimeType).toBe('image/png')
  })

  it('changes GIF bytes when the prompt changes', () => {
    const a = renderArtifact('text-to-video', 'walk', undefined, bounds, live)
    const b = renderArtifact('text-to-video', 'run', undefined, bounds, live)
    expect(a.container).toBe('gif')
    expect(a.bytes).not.toEqual(b.bytes)
    expect(Buffer.from(a.bytes.subarray(0, 6)).toString('ascii')).toBe('GIF89a')
  })

  it('mixes source bytes into image-to-video and refuses a missing source', () => {
    const one = renderArtifact('image-to-video', 'pan', Uint8Array.of(1, 2, 3), bounds, live)
    const two = renderArtifact('image-to-video', 'pan', Uint8Array.of(9, 8, 7), bounds, live)
    expect(one.bytes).not.toEqual(two.bytes)
    expect(() => renderArtifact('image-to-video', 'pan', undefined, bounds, live)).toThrow(
      expect.objectContaining({ code: 'MEDIA_SOURCE_REQUIRED' }),
    )
  })

  it('refuses an empty or over-limit prompt and an already-aborted signal', () => {
    expect(() => renderArtifact('text-to-image', '   ', undefined, bounds, live)).toThrow(
      expect.objectContaining({ code: 'MEDIA_PROMPT_EMPTY' }),
    )
    expect(() => renderArtifact('text-to-image', 'x'.repeat(33), undefined, bounds, live)).toThrow(
      expect.objectContaining({ code: 'MEDIA_PROMPT_LIMIT' }),
    )
    expect(() => renderArtifact('text-to-image', 'ok', undefined, bounds, AbortSignal.abort())).toThrow()
    expect(() => renderArtifact('text-to-image', 'ok', undefined, bounds, abortAfter(2))).toThrow()
    expect(() => renderArtifact('text-to-video', 'ok', undefined, bounds, abortAfter(2))).toThrow()
  })
})

describe('paths', () => {
  const dirs: string[] = []

  afterEach(async () => {
    await Promise.all(dirs.splice(0).map(dir => rm(dir, { recursive: true, force: true })))
  })

  it('resolves a relative file and refuses escapes', async () => {
    const cwd = await mkdtemp(join(tmpdir(), 'dsh-media-path-'))
    dirs.push(cwd)
    await writeFile(join(cwd, 'in.png'), 'x')
    expect(resolveUnderCwd(cwd, 'in.png')).toBe(join(cwd, 'in.png'))
    expect(() => resolveUnderCwd(cwd, '')).toThrow(expect.objectContaining({ code: 'MEDIA_SOURCE_INVALID' }))
    expect(() => resolveUnderCwd(cwd, '/tmp/x')).toThrow(expect.objectContaining({ code: 'MEDIA_SOURCE_INVALID' }))
    expect(() => resolveUnderCwd(cwd, '../x')).toThrow(expect.objectContaining({ code: 'MEDIA_SOURCE_INVALID' }))
    expect(() => resolveUnderCwd(cwd, 'in.png/../../secret')).toThrow(
      expect.objectContaining({ code: 'MEDIA_SOURCE_INVALID' }),
    )
    expect(requireOutputDirectory('media-generation/out')).toBe('media-generation/out')
    expect(() => requireOutputDirectory('../out')).toThrow(
      expect.objectContaining({ code: 'MEDIA_OUTPUT_PATH_INVALID' }),
    )
    expect(() => requireOutputDirectory('/abs')).toThrow(
      expect.objectContaining({ code: 'MEDIA_OUTPUT_PATH_INVALID' }),
    )
  })
})
