---
description: "可选多媒体生成：具名图片与视频模式根据提示词写入本地可参考的 PNG 与 GIF 文件。"
kind: "package-bundle"
---

# @deepseek-ai/dsh-media-generation

[English](README.md) | 中文

## 概述

安装此可选层后，可用提示词生成静图或短循环视频。可选模式：文生图、文生视频、图生视频。默认 profile 不包含它。用 `dsh plugin` 添加或移除。输出是本地参考 PNG 或 GIF，不是云端生成模型。

## 目录

- [使用本包](#use-this-package)
- [模式](#modes)
- [理解实现](#understand-the-implementation)
- [延伸阅读](#further-exploration)
- [模型体验](#model-experience)
- [已知限制与延期工作](#known-limitations-and-deferred-work)
- [开发笔记](#dev-note)

-----

<a id="use-this-package"></a>
## 使用本包

### 安装到 Web 或 headless profile

在 `pnpm install` 之后的已构建 / 已链接检出中：

```sh
pnpm dsh plugin --profile web add @deepseek-ai/dsh-media-generation
```

[补丁](cordis.patch.yml) 会在已随包装载的层之后插入 `media-generation`。`--profile headless` 同样可用。移除：

```sh
pnpm dsh plugin --profile web remove @deepseek-ai/dsh-media-generation
```

### 一次性 overlay（不改持久 profile）

从源码开发时，把补丁当作 overlay 传入：

```sh
pnpm dsh web --patch packages/experimental/media-generation/cordis.patch.yml
```

无界面：

```sh
pnpm dsh --profile headless --patch packages/experimental/media-generation/cordis.patch.yml "Generate a lantern PNG"
```

### 本地路径安装

```sh
pnpm dsh plugin --profile web add file:packages/experimental/media-generation
```

让智能体生成图片或短视频，或调用 `generate_media` 并传入 `prompt` 以及可选的 `mode` / `source_image`。文件写在 Session 工作目录的 `media-generation/` 下，除非更改了 `outputDirectory`。

[配置目录](../../../docs/config-catalog.zh.md#deepseek-aidsh-media-generation) 列出全部可接受字段。

-----

<a id="modes"></a>
## 模式

| Id | 种类 | 容器 | 输入 |
|---|---|---|---|
| `text-to-image` | image | PNG | `prompt` |
| `text-to-video` | video | 动画 GIF | `prompt` |
| `image-to-video` | video | 动画 GIF | `prompt` 与 `source_image` |

`mode` 可选；Config 的 `defaultMode` 为 `text-to-image`。`listModes()` 返回此目录。不接受其它 mode id。

GIF 是本地参考视频容器：本仓库不附带视频编码器，也没有生成式视频 API。`image-to-video` 把源文件字节混入同一渲染器；它不会调用云端图生视频模型。

-----

<a id="understand-the-implementation"></a>
## 理解实现

<details>
<summary>实现细节（点击展开）</summary>

[`cordis.patch.yml`](cordis.patch.yml) 在已随包装载的层之后插入 Host 行 `media-generation`（`@deepseek-ai/dsh-media-generation`）。该行注册 `generate_media`，并通过 `node:fs` 写入 `workingDirectory.ensure()` 下的 PNG 或 GIF。像素字节来自 mode、提示词和可选源文件的 SHA-256。目录在 `modes.ts` 中闭合。没有 provider 注册表，也没有网络请求。

</details>

-----

<a id="further-exploration"></a>
## 延伸阅读

[实验包](../README.zh.md) · [mai-specs/1000-media-generation](../../../mai-specs/1000-media-generation/BRIEF.md)

-----

<a id="model-experience"></a>
## 模型体验

### generate_media tool

#### 模型所见

本插件已加载时，模型能看到名为 `generate_media` 的工具。其描述为以下文本。参数为 `prompt`（必填）、`mode`（`text-to-image`、`text-to-video` 或 `image-to-video`）和 `source_image`（相对工作目录的路径；`image-to-video` 必填）。结果给出写入的 `path`、`mode`、`kind`、`container`、`mimeType`、`filename`、`byteLength` 和 `renderer`（`local-reference`）。

##### generate_media description

```markdown
Generate a still image or a short looping video from a prompt using a named mode. Available modes: text-to-image (image, png); text-to-video (video, gif); image-to-video (video, gif, needs source_image). Writes a local reference PNG or animated GIF into this session working directory. This is a deterministic local renderer, not a cloud generative model. Call it when the user asks to generate an image or video from text or from an image.
```

#### Token 影响

插件已加载时，每次请求都有一小段固定的 schema 与描述开销。

#### KV Cache 影响

工具定义与可见性不变时前缀稳定。加载或卸载插件可能使该前缀无法复用。

## 已知限制与延期工作

<a id="known-limitations-and-deferred-work"></a>

- **没有云端生成供应商** — 仓库未接入图片或视频生成 API；输出是本地参考 PNG 或动画 GIF，不是扩散或视频模型结果。
- **视频容器是 GIF** — 本包没有 MP4/WebM 编码器。
- **image-to-video 哈希源文件字节** — 除把字节混入种子外，不把源文件当像素解释。
- **写入绕过 `ctx.fs`** — 文件用 `node:fs` 创建在 Session 工作目录下。

<a id="dev-note"></a>
### 开发笔记

<details>
<summary>维护者工作上下文（点击展开）</summary>

无。

</details>
