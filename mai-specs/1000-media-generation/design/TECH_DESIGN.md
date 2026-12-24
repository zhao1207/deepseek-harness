# 技术方案：多媒体生成插件

> Feature：1000 | 有效需求来源：[spec/PRD.md](../spec/PRD.md) | 代码基线：`packages/experimental/client-ui-session-canvas` 的加载约定、`dsh-text-to-speech` 的服务形态、`dsh-tool-todo` 的工具注册 | 状态：已落地

## 1. 对照结论

| 来源 | 结论 |
|---|---|
| `mai-specs/` | 仅有 999 会话画布；本需求是新 Feature 1000 |
| `dsh-attachment` | 用户侧图片；助手侧图像输出仍是前向兼容，生产适配器文本输出 |
| `dsh-tool-fs` `read_image` | 读图，不生成 |
| `dsh-experimental-im` media | IM 接纳图片/文件/视频，不生成 |
| LLM catalog | 无 image-generation 路由 |
| 供应商名（Seedance / Kling / 等） | 仓库中不存在 |

因此实现必须是本地参考渲染 + 闭合模式目录，而不是伪造供应商客户端。

## 2. 包落点

- 目录：`packages/experimental/media-generation/`
- 包名：`@deepseek-ai/dsh-media-generation`
- 形态：Service 默认导出 `MediaGeneration`（`ctx.mediaGeneration`），`static inject = ['tools', 'workingDirectory']`
- 加载：`cordis.patch.yml` 插入 `id: media-generation`，与画布相同的 `dsh plugin add` / `--patch` 路径
- 工具：`generate_media`

## 3. 模式与文件

| mode | 文件 |
|---|---|
| `text-to-image` | PNG |
| `text-to-video` | GIF89a 循环 |
| `image-to-video` | GIF89a 循环，种子混入源文件字节 |

像素由 SHA-256(mode, prompt, source) 决定。失败码见 `MediaGenerationError`。

## 4. 不改

- `packages/experimental/client-ui-session-canvas`
- `core/agent-loop`、默认 profile、`dsh-base`
