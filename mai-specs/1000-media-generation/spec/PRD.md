# PRD：多媒体生成插件

> 状态：已落地 | 有效需求来源：本文件 | Profile：experimental | 模板：`mai-specs/_templates/PRD.tmpl.md`

[返回需求简报](../BRIEF.md)

## 1. 背景与目标（Why）

- **背景/痛点**：用户希望用一段内容快速得到图片和/或视频，并看到可切换的输出模式。仓库现有 media 相关能力是附件、`read_image`、IM 接纳，没有生成 API。
- **目标**：安装可选插件后，模型或调用方能按模式生成可参考的图片与短视频文件；模式列表可查阅、可切换；未接入的供应商不得出现在产品表面。

## 2. 用户与场景（Who / When）

| 用户故事 ID | 目标用户 | 触发场景 | 用户故事 | 关联需求 |
|---|---|---|---|---|
| US-01 | Web / headless 用户 | 已安装插件 | 作为用户，我希望用提示词生成一张图，以便继续编辑或引用 | FR-01 |
| US-02 | 同上 | 需要短视频 | 作为用户，我希望用提示词生成一段循环视频 | FR-02 |
| US-03 | 同上 | 已有一张图 | 作为用户，我希望把图转成短视频 | FR-03 |
| US-04 | 维护者 | 对照供应商 | 作为维护者，我希望模式目录只反映已实现能力 | FR-04 |

## 3. 总体业务流程

### BF-01：按模式生成

**参与者与起止**：用户或模型调用 `generate_media`，到工作目录出现文件或结构化失败。

```mermaid
flowchart LR
    A[prompt 与可选 mode / source_image] --> B{mode}
    B -->|text-to-image| C[写 PNG]
    B -->|text-to-video| D[写动画 GIF]
    B -->|image-to-video| E[读源文件并写 GIF]
    C --> F[返回 path]
    D --> F
    E --> F
```

## 4. 功能需求（What）

### FR-01 文生图

给定非空 `prompt`，`mode=text-to-image`（或默认）写入 PNG。

### FR-02 文生视频

`mode=text-to-video` 写入动画 GIF。

### FR-03 图生视频

`mode=image-to-video` 需要工作目录内相对路径 `source_image`；缺失或非文件则失败。

### FR-04 模式可参考、可切换

`listModes()` 与工具描述列出同一闭合目录；未知 mode 失败。不出现未接线供应商名称。

### FR-05 加载

`cordis.patch.yml` 可被 `dsh plugin add` 与 `--patch` 使用；默认 profile 不安装。不改会话画布。

## 5. 非目标

- 云端文生图 / 文生视频 / 图生视频 API。
- MP4/WebM 编码。
- 会话画布 UI。
- 写入 `dsh-base` 或默认 web profile。
