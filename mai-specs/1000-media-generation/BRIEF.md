# 1000: 多媒体生成插件

| 项 | 值 |
|---|---|
| Phase | implemented |
| Profile | experimental |
| 优先级 | P2 |
| 负责人 | jackzhao |
| 涉及子系统 | experimental、tools、session working-directory |

## 一句话描述

可选 experimental 插件：按可切换的文生图 / 文生视频 / 图生视频模式，从提示词写入本地可参考的 PNG 或动画 GIF。加载方式对齐会话画布的 `cordis.patch.yml` 与 `dsh plugin add`。

## 背景

需要根据输入内容快速生成图片和视频，并提供可参考、可切换的输出模式。仓库没有接入任何云端图片或视频生成供应商；附件与 IM 只处理用户侧媒体，生产适配器仍是文本输出。因此插件必须诚实使用本地参考渲染，而不是虚构未接线的供应商。

## 关键决策

- 落点 `packages/experimental/media-generation`，不改进 `client-ui-session-canvas`。
- 模式目录闭合为 `text-to-image`、`text-to-video`、`image-to-video`；视频容器为动画 GIF。
- 渲染器是确定性本地参考（prompt / 源文件哈希上色），不是扩散或视频模型。
- 加载：`pnpm dsh plugin --profile web add` 或 `--patch packages/experimental/media-generation/cordis.patch.yml`。

## 上下文索引

- [PRD](spec/PRD.md)
- [技术方案](design/TECH_DESIGN.md)
