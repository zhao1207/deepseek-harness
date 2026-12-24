---
description: "Optional media generation: named image and video modes write local reference PNG and GIF files from a prompt."
kind: "package-bundle"
---

# @deepseek-ai/dsh-media-generation

English | [中文](README.zh.md)

## Summary

Install this optional layer to generate a still image or a short looping video from a prompt. Choose a named mode: text-to-image, text-to-video, or image-to-video. Default profiles do not include it. Add or remove it with `dsh plugin`. Output is a local reference PNG or GIF, not a cloud generative model.

## Table of Contents

- [Use this package](#use-this-package)
- [Modes](#modes)
- [Understand the implementation](#understand-the-implementation)
- [Further Exploration](#further-exploration)
- [Model Experience](#model-experience)
- [Known Limitations and Deferred Work](#known-limitations-and-deferred-work)
- [Dev Note](#dev-note)

-----

<a id="use-this-package"></a>
## Use this package

### Install into a Web or headless profile

From a built / linked checkout after `pnpm install`:

```sh
pnpm dsh plugin --profile web add @deepseek-ai/dsh-media-generation
```

The [patch](cordis.patch.yml) inserts `media-generation` after the shipped layers. The same command works with `--profile headless`. Remove with:

```sh
pnpm dsh plugin --profile web remove @deepseek-ai/dsh-media-generation
```

### One-shot overlay (no durable profile change)

When developing from source, pass the patch as an overlay:

```sh
pnpm dsh web --patch packages/experimental/media-generation/cordis.patch.yml
```

Headless:

```sh
pnpm dsh --profile headless --patch packages/experimental/media-generation/cordis.patch.yml "Generate a lantern PNG"
```

### Local path install

```sh
pnpm dsh plugin --profile web add file:packages/experimental/media-generation
```

Ask the agent to generate an image or a short video, or call `generate_media` with `prompt` and optional `mode` / `source_image`. Files land under `media-generation/` in the Session working directory unless `outputDirectory` is changed.

The [configuration catalog](../../../docs/config-catalog.md#deepseek-aidsh-media-generation) lists every accepted field.

-----

<a id="modes"></a>
## Modes

| Id | Kind | Container | Inputs |
|---|---|---|---|
| `text-to-image` | image | PNG | `prompt` |
| `text-to-video` | video | animated GIF | `prompt` |
| `image-to-video` | video | animated GIF | `prompt` and `source_image` |

`mode` is optional; Config `defaultMode` is `text-to-image`. `listModes()` returns this catalog. No other mode id is accepted.

The GIF is the local reference video container: this repository does not ship a video encoder or a generative video API. `image-to-video` mixes the source file bytes into the same renderer; it does not run a cloud image-to-video model.

-----

<a id="understand-the-implementation"></a>
## Understand the implementation

<details>
<summary>Implementation internals — click to expand</summary>

[`cordis.patch.yml`](cordis.patch.yml) inserts Host row `media-generation` (`@deepseek-ai/dsh-media-generation`) after the shipped layers. The row registers `generate_media` and writes PNG or GIF files through `node:fs` under `workingDirectory.ensure()`. Pixel bytes come from a SHA-256 of the mode, prompt, and optional source file. The catalog is closed in `modes.ts`. There is no provider registry and no network call.

</details>

-----

<a id="further-exploration"></a>
## Further Exploration

[Experimental packages](../README.md) · [mai-specs/1000-media-generation](../../../mai-specs/1000-media-generation/BRIEF.md)

-----

<a id="model-experience"></a>
## Model Experience

### generate_media tool

#### What the model sees

The tool named `generate_media` is visible while this plugin is loaded. Its description is the following text. Arguments are `prompt` (required), `mode` (`text-to-image`, `text-to-video`, or `image-to-video`), and `source_image` (working-directory-relative path; required for `image-to-video`). The result names the written `path`, `mode`, `kind`, `container`, `mimeType`, `filename`, `byteLength`, and `renderer` (`local-reference`).

##### generate_media description

```markdown
Generate a still image or a short looping video from a prompt using a named mode. Available modes: text-to-image (image, png); text-to-video (video, gif); image-to-video (video, gif, needs source_image). Writes a local reference PNG or animated GIF into this session working directory. This is a deterministic local renderer, not a cloud generative model. Call it when the user asks to generate an image or video from text or from an image.
```

#### Token effect

Small fixed schema and description cost on each request while the plugin is loaded.

#### KV Cache effect

Prefix-stable while the tool definition and visibility are unchanged. Loading or unloading the plugin may invalidate reuse of that prefix.

## Known Limitations and Deferred Work

<a id="known-limitations-and-deferred-work"></a>

- **No cloud generative vendor** — the repository has no wired image or video generation API; output is a local reference PNG or animated GIF, not a diffusion or video-model result.
- **GIF is the video container** — there is no MP4/WebM encoder in this package.
- **image-to-video hashes source bytes** — it does not interpret the source as pixels beyond mixing its bytes into the seed.
- **Writes bypass `ctx.fs`** — files are created with `node:fs` under the Session working directory.

<a id="dev-note"></a>
### Dev Note

<details>
<summary>Working context for maintainers — click to expand</summary>

None.

</details>
