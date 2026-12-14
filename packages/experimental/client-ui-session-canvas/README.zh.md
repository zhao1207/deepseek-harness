---
description: "可选 Web 会话画布：按工作区展示实时会话窗口，并把最后助手响应投递给另一会话。"
kind: "package-bundle"
---

# @deepseek-ai/dsh-client-ui-session-canvas

[English](README.md) | 中文

## 摘要

在 Web 侧栏增加**画布**入口。主区域按会话列表的工作区展示实时窗口，并把当前回合的最后助手响应投递给另一会话，正文带「来自会话「…」」前缀。默认配置不安装本插件。

## 使用本包

### 安装到 Web 配置

```sh
pnpm dsh plugin --profile web add @deepseek-ai/dsh-client-ui-session-canvas
```

[补丁](cordis.patch.yml)在 Web 各层之后加入 `ui-session-canvas`。移除：

```sh
pnpm dsh plugin --profile web remove @deepseek-ai/dsh-client-ui-session-canvas
```

### 一次性 overlay（不改持久配置）

```sh
pnpm dsh web --patch packages/experimental/client-ui-session-canvas/cordis.patch.yml
```

### 本地路径安装

```sh
pnpm dsh plugin --profile web add file:packages/experimental/client-ui-session-canvas
```

## 观察插件效果

1. 按上文安装或 `--patch` 启动 Web。
2. 侧栏出现「画布」，且没有新增「会话」入口。
3. 打开画布：可见会话各有一窗，限高内部滚动。
4. 对有最后响应的窗口点「投递到其他会话」，再点目标窗口确认；空闲立即执行，正忙排队。
5. 点窗口标题回到会话界面并选中该会话。

业务用例见 `mai-specs/999-conversation-replay-eval/test/TEST_PLAN.md`。

## 模型体验

投递写入目标会话的普通用户消息（带来源前缀）。本插件不注册工具或其它面向模型的输入面。

## 已知限制

- 不支持宽度低于 768px。
- 不设窗口总数上限。
- v1 组内按最近更新排序；尚未读取侧栏手动排序偏好。
