import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Context } from '@deepseek-ai/cordis'
import { brandString } from '@deepseek-ai/dsh-brand'
import type { Agent } from '@deepseek-ai/dsh-agent'
import type { ToolDefinition, ToolRunContext } from '@deepseek-ai/dsh-tools'
import { afterEach, describe, expect, it, onTestFinished } from 'vitest'
import MediaGeneration from '../src/index.ts'

const signal = new AbortController().signal

async function setup() {
  const cwd = await mkdtemp(join(tmpdir(), 'dsh-media-tool-'))
  const ctx = new Context()
  onTestFinished(() => ctx.fiber.dispose())
  let tool: ToolDefinition | undefined
  ctx.provide('tools', {
    register: (definition: ToolDefinition) => {
      tool = definition
      return () => {
        tool = undefined
      }
    },
  } as never)
  ctx.provide('workingDirectory', { ensure: async () => cwd } as never)
  const fiber = ctx.plugin(MediaGeneration, {
    imageWidth: 16, imageHeight: 16, videoWidth: 16, videoHeight: 12, videoFrameCount: 2,
  })
  await fiber
  if (tool === undefined) throw new Error('generate_media was not registered')
  return { ctx, cwd, fiber, tool }
}

function exec(agent?: Agent): ToolRunContext {
  return { signal, ...agent === undefined ? {} : { agent } } as ToolRunContext
}

describe('generate_media tool', () => {
  const dirs: string[] = []

  afterEach(async () => {
    await Promise.all(dirs.splice(0).map(dir => rm(dir, { recursive: true, force: true })))
  })

  it('registers generate_media, writes a PNG, and unregisters on dispose', async () => {
    const { cwd, fiber, tool } = await setup()
    dirs.push(cwd)
    expect(tool.name).toBe('generate_media')
    expect(tool.description).toContain('local reference')
    expect(tool.description).toContain('text-to-image')
    expect(tool.presentCall?.({ prompt: 'a blue square' })).toEqual({
      card: 'generic', title: 'generate_media', rawInput: { prompt: 'a blue square' },
    })
    expect(tool.output.render({ prompt: 'a blue square' }, { mode: 'text-to-image' })).toEqual([
      { type: 'text', text: '{"mode":"text-to-image"}' },
    ])
    const agent = { id: brandString('agent-1') } as Agent
    const value = await tool.execute({ prompt: 'a blue square', mode: 'text-to-image' }, exec(agent))
    expect(value).toMatchObject({ mode: 'text-to-image', renderer: 'local-reference' })
    expect([...await readFile((value as { path: string }).path)].slice(0, 4)).toEqual([0x89, 0x50, 0x4E, 0x47])
    await fiber.dispose()
  })

  it('rejects a missing agent and an empty prompt', async () => {
    const { cwd, tool } = await setup()
    dirs.push(cwd)
    await expect(tool.execute({ prompt: 'ok' }, exec())).rejects.toMatchObject({
      name: 'ToolContextUnavailableError',
    })
    await expect(tool.execute({ prompt: '   ' }, exec({ id: brandString('agent-2') } as Agent)))
      .rejects.toMatchObject({ name: 'ToolArgsError' })
  })

  it('uses the default mode and writes image-to-video from a source path', async () => {
    const { cwd, tool } = await setup()
    dirs.push(cwd)
    const agent = { id: brandString('agent-3') } as Agent
    const png = await tool.execute({ prompt: 'default lantern' }, exec(agent))
    expect((png as { mode: string }).mode).toBe('text-to-image')
    await writeFile(join(cwd, 'still.png'), 'source-bytes')
    const gif = await tool.execute(
      { prompt: 'pan', mode: 'image-to-video', source_image: 'still.png' },
      exec(agent),
    )
    expect(gif).toMatchObject({ mode: 'image-to-video', container: 'gif' })
  })
})
