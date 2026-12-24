/**
 * Optional experimental media generation: catalog modes, a local reference
 * renderer, and the `generate_media` tool. No cloud image or video vendor is wired.
 */
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { Context, Service } from '@deepseek-ai/cordis'
import z from '@deepseek-ai/schemastery'
import { defineTool, ToolArgsError, ToolContextUnavailableError } from '@deepseek-ai/dsh-tools'
import type {} from '@deepseek-ai/dsh-working-directory'
import { MediaGenerationError } from './error.ts'
import { renderArtifact, type GenerationBounds } from './generate.ts'
import { MEDIA_MODE_IDS, MEDIA_MODES, requireMode } from './modes.ts'
import { requireOutputDirectory, resolveUnderCwd } from './paths.ts'
import type {
  MediaGenerationRequest, MediaGenerationResult, MediaMode, MediaModeId,
} from './types.ts'

export type * from './types.ts'
export { MediaGenerationError } from './error.ts'

declare module '@deepseek-ai/cordis' {
  interface Context {
    /** Experimental media generation with a closed mode catalog. */
    mediaGeneration: MediaGeneration
  }
}

/** Deployment sizes, prompt limit, default mode, and output directory. */
export interface Config {
  /** Mode used when the tool omits `mode`. */
  defaultMode: MediaModeId
  /** Directory under the Session working directory that receives generated files. */
  outputDirectory: string
  /** Maximum UTF-16 code units in one prompt. */
  maxPromptChars: number
  /** PNG width in pixels. */
  imageWidth: number
  /** PNG height in pixels. */
  imageHeight: number
  /** GIF width in pixels. */
  videoWidth: number
  /** GIF height in pixels. */
  videoHeight: number
  /** Number of GIF frames. */
  videoFrameCount: number
  /** Hundredths of a second between GIF frames. */
  videoDelayCs: number
}

const MODE_LIST = MEDIA_MODES
  .map(mode => `${mode.id} (${mode.kind}, ${mode.container}${mode.requiresSourceImage ? ', needs source_image' : ''})`)
  .join('; ')

/** Model-facing `generate_media` description; keep the README verbatim block in lockstep. */
const GENERATE_MEDIA_DESCRIPTION =
  'Generate a still image or a short looping video from a prompt using a named mode. '
  + `Available modes: ${MODE_LIST}. `
  + 'Writes a local reference PNG or animated GIF into this session working directory. '
  + 'This is a deterministic local renderer, not a cloud generative model. '
  + 'Call it when the user asks to generate an image or video from text or from an image.'

/**
 * Host service for the mode catalog and local reference renderer, plus the `generate_media` tool.
 */
export default class MediaGeneration extends Service {
  static inject = ['tools', 'workingDirectory']

  static Config: z<Config> = z.object({
    defaultMode: z.union(['text-to-image', 'text-to-video', 'image-to-video'] as const).default('text-to-image'),
    outputDirectory: z.transform(z.string(), requireOutputDirectory).default('media-generation'),
    maxPromptChars: z.natural().min(1).max(100_000).default(4_000),
    imageWidth: z.natural().min(8).max(1024).default(256),
    imageHeight: z.natural().min(8).max(1024).default(256),
    videoWidth: z.natural().min(8).max(1024).default(160),
    videoHeight: z.natural().min(8).max(1024).default(90),
    videoFrameCount: z.natural().min(2).max(24).default(6),
    videoDelayCs: z.natural().min(2).max(100).default(12),
  })

  private readonly bounds: GenerationBounds
  private readonly outputDirectory: string
  private readonly defaultMode: MediaModeId

  /**
   * @param ctx - plugin context providing `tools` and `workingDirectory`.
   * @param config - validated deployment settings.
   */
  constructor(ctx: Context, config: Config) {
    super(ctx, 'mediaGeneration')
    this.outputDirectory = requireOutputDirectory(config.outputDirectory)
    this.defaultMode = config.defaultMode
    this.bounds = {
      maxPromptChars: config.maxPromptChars,
      imageWidth: config.imageWidth,
      imageHeight: config.imageHeight,
      videoWidth: config.videoWidth,
      videoHeight: config.videoHeight,
      videoFrameCount: config.videoFrameCount,
      videoDelayCs: config.videoDelayCs,
    }
    ctx.tools.register(defineTool({
      name: 'generate_media',
      environment: 'independent',
      description: GENERATE_MEDIA_DESCRIPTION,
      parameters: {
        prompt: {
          type: 'string',
          required: true,
          description: 'Text that describes the image or video to generate.',
        },
        mode: {
          type: 'string',
          enum: MEDIA_MODE_IDS,
          description: `Generation mode; omit to use the deployment default (${this.defaultMode}).`,
        },
        source_image: {
          type: 'string',
          description: 'Working-directory-relative image path. Required for image-to-video; ignored by other modes.',
        },
      },
      output: {
        schema: {
          type: 'object',
          additionalProperties: false,
          properties: {
            mode: { type: 'string', required: true },
            kind: { type: 'string', required: true },
            container: { type: 'string', required: true },
            mimeType: { type: 'string', required: true },
            filename: { type: 'string', required: true },
            path: { type: 'string', required: true },
            byteLength: { type: 'number', required: true },
            renderer: { type: 'string', required: true },
          },
        },
        render: (_args, value) => [{ type: 'text', text: JSON.stringify(value) }],
      },
      execute: async (args, exec) => {
        if (exec.agent === undefined) throw new ToolContextUnavailableError('generate_media requires a calling agent')
        if (args.prompt.trim().length === 0) throw new ToolArgsError(['prompt must be a non-empty string'])
        const cwd = await ctx.workingDirectory.ensure(exec.agent, exec.signal)
        return this.generate({
          prompt: args.prompt,
          mode: args.mode === undefined ? this.defaultMode : requireMode(args.mode).id,
          ...args.source_image === undefined ? {} : { sourceImage: args.source_image },
        }, cwd, exec.signal)
      },
      presentCall: args => ({ card: 'generic', title: 'generate_media', rawInput: args }),
    }))
  }

  /**
   * Return the closed mode catalog in declaration order.
   * @returns frozen mode rows.
   */
  listModes(): readonly MediaMode[] {
    return MEDIA_MODES
  }

  /**
   * Render one file into `cwd` / `outputDirectory`.
   * @param request - prompt, optional mode, optional source image path.
   * @param cwd - Session working directory that receives the file.
   * @param signal - caller cancellation.
   * @returns metadata of the written file, including its absolute path.
   */
  async generate(request: MediaGenerationRequest, cwd: string, signal: AbortSignal): Promise<MediaGenerationResult> {
    signal.throwIfAborted()
    const mode = requireMode(request.mode ?? this.defaultMode)
    let sourceBytes: Uint8Array | undefined
    if (mode.requiresSourceImage) {
      if (request.sourceImage === undefined) {
        throw new MediaGenerationError('image-to-video requires source_image', 'MEDIA_SOURCE_REQUIRED')
      }
      sourceBytes = await readSource(cwd, request.sourceImage, signal)
    }
    const artifact = renderArtifact(mode.id, request.prompt, sourceBytes, this.bounds, signal)
    const directory = join(cwd, this.outputDirectory)
    await mkdir(directory, { recursive: true })
    const path = join(directory, artifact.filename)
    signal.throwIfAborted()
    await writeFile(path, artifact.bytes)
    return {
      mode: artifact.mode,
      kind: artifact.kind,
      container: artifact.container,
      mimeType: artifact.mimeType,
      filename: artifact.filename,
      renderer: artifact.renderer,
      path,
      byteLength: artifact.bytes.byteLength,
    }
  }
}

/**
 * Read a source image that stays inside `cwd`.
 * @param cwd - Session working directory.
 * @param sourceImage - relative path.
 * @param signal - caller cancellation.
 * @returns file bytes.
 */
async function readSource(cwd: string, sourceImage: string, signal: AbortSignal): Promise<Uint8Array> {
  const full = resolveUnderCwd(cwd, sourceImage)
  let info: Awaited<ReturnType<typeof stat>>
  try {
    info = await stat(full)
  } catch (error) {
    throw new MediaGenerationError('Source image was not found', 'MEDIA_SOURCE_NOT_FOUND', { cause: error })
  }
  if (!info.isFile()) {
    throw new MediaGenerationError('Source image must be a regular file', 'MEDIA_SOURCE_INVALID')
  }
  return readFile(full, { signal })
}
