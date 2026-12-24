import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Context } from '@deepseek-ai/cordis'
import { afterEach, describe, expect, it, onTestFinished } from 'vitest'
import MediaGeneration, { MediaGenerationError } from '../src/index.ts'
import { MEDIA_GENERATION_ERROR_CODES } from '../src/error.ts'

const live = new AbortController().signal

async function mounted(config: object = {}) {
  const cwd = await mkdtemp(join(tmpdir(), 'dsh-media-gen-'))
  const ctx = new Context()
  onTestFinished(() => ctx.fiber.dispose())
  ctx.provide('tools', { register: () => () => {} } as never)
  ctx.provide('workingDirectory', { ensure: async () => cwd } as never)
  await ctx.plugin(MediaGeneration, {
    imageWidth: 16,
    imageHeight: 16,
    videoWidth: 16,
    videoHeight: 12,
    videoFrameCount: 2,
    videoDelayCs: 8,
    ...config,
  })
  return { ctx, cwd, media: ctx.get('mediaGeneration')! }
}

describe('MediaGeneration service', () => {
  const dirs: string[] = []

  afterEach(async () => {
    await Promise.all(dirs.splice(0).map(dir => rm(dir, { recursive: true, force: true })))
  })

  it('lists the three catalog modes', async () => {
    const { media, cwd } = await mounted()
    dirs.push(cwd)
    expect(media.listModes().map(mode => mode.id)).toEqual(['text-to-image', 'text-to-video', 'image-to-video'])
    expect(MEDIA_GENERATION_ERROR_CODES).toContain('MEDIA_PROMPT_EMPTY')
  })

  it('writes a PNG for the default mode and a GIF for text-to-video', async () => {
    const { media, cwd } = await mounted()
    dirs.push(cwd)
    const image = await media.generate({ prompt: 'lantern' }, cwd, live)
    expect(image.mode).toBe('text-to-image')
    expect(image.path).toBe(join(cwd, 'media-generation', image.filename))
    expect([...await readFile(image.path)].slice(0, 4)).toEqual([0x89, 0x50, 0x4E, 0x47])
    const video = await media.generate({ prompt: 'lantern', mode: 'text-to-video' }, cwd, live)
    expect(video.kind).toBe('video')
    expect(Buffer.from(await readFile(video.path)).subarray(0, 6).toString('ascii')).toBe('GIF89a')
  })

  it('writes image-to-video from a source file and refuses a directory source', async () => {
    const { media, cwd } = await mounted()
    dirs.push(cwd)
    await writeFile(join(cwd, 'still.png'), 'not-a-real-png')
    const video = await media.generate(
      { prompt: 'zoom', mode: 'image-to-video', sourceImage: 'still.png' },
      cwd,
      live,
    )
    expect(video.mode).toBe('image-to-video')
    await mkdir(join(cwd, 'folder'))
    await expect(media.generate(
      { prompt: 'zoom', mode: 'image-to-video', sourceImage: 'folder' },
      cwd,
      live,
    )).rejects.toMatchObject({ code: 'MEDIA_SOURCE_INVALID' })
    await expect(media.generate(
      { prompt: 'zoom', mode: 'image-to-video', sourceImage: 'missing.png' },
      cwd,
      live,
    )).rejects.toMatchObject({ code: 'MEDIA_SOURCE_NOT_FOUND' })
    await expect(media.generate({ prompt: 'zoom', mode: 'image-to-video' }, cwd, live))
      .rejects.toMatchObject({ code: 'MEDIA_SOURCE_REQUIRED' })
  })

  it('uses the configured default mode and rejects a bad output directory at load', async () => {
    const { media, cwd } = await mounted({ defaultMode: 'text-to-video' })
    dirs.push(cwd)
    const video = await media.generate({ prompt: 'drift' }, cwd, live)
    expect(video.mode).toBe('text-to-video')
    expect(() => MediaGeneration.Config({ outputDirectory: '../out' })).toThrow(MediaGenerationError)
    await expect(media.generate({ prompt: 'drift' }, cwd, AbortSignal.abort())).rejects.toThrow()
  })

  it('stops before writing when cancelled after raster encoding', async () => {
    const { media, cwd } = await mounted()
    dirs.push(cwd)
    let calls = 0
    const signal = {
      get aborted() { return calls >= 4 },
      throwIfAborted() {
        calls += 1
        if (calls >= 4) throw new DOMException('The operation was aborted.', 'AbortError')
      },
    } as AbortSignal
    await expect(media.generate({ prompt: 'halt' }, cwd, signal)).rejects.toThrow()
  })
})
