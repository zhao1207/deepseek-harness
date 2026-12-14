# 会话画布 技术方案

> Feature：999 | 有效需求来源：[spec/PRD.md](../spec/PRD.md) | Profile：standard | 模板：`mai-specs/_templates/TECH_DESIGN.tmpl.md` | 代码基线：`master` / `da0d984253` | 状态：草案

[返回需求简报](../BRIEF.md) · [供评审代码](CODE_DESIGN.md) · [交互原型](../spec/prototype/index.html)

## 需求依据与验收

以 [PRD](../spec/PRD.md) 为唯一需求与 AC 维护源。本次交付 FR-06 至 FR-09、AC-10 至 AC-18。回放评测 FR-01 至 FR-05 不实现。

## 1. 方案概述

### 1.1 设计目标和设计原则

- **用户路径**：安装插件 → 侧栏进画布 → 按工作区看多会话窗口 → 点窗口投递最后响应（空闲执行 / 正忙排队）→ 点窗口标题或侧栏会话回到会话界面。
- **成功标准**：AC-10 至 AC-18 可人工验收；投递正文带「来自会话「××」」前缀并进入目标会话记录。
- **必做**：主区域画布面板、侧栏入口、与会话列表一致的分组/顺序/状态、嵌入式会话正文、点选目标、排队投递、窗口标题打开会话。
- **不做**：回放评测、窄屏、窗口总数上限、打断正忙目标、新增侧栏「会话」入口、自由拖拽布局。
- **复用**：`ctx.layout.selectPanel` / `sidebar.panellist`（见 `client-ui-im-connector`、`client-ui-forge`）；`SessionProvider` + `conversation.content` `variant: 'embedded'`（见 forge review / sidechat）；`session.prompt(..., 'queue')` 实现立即执行与排队；`ctx.uiWorkspace.openSession` 打开会话；会话状态文案沿用 `ui-workspace` locales。

### 1.2 整体架构

新增 experimental Client 插件包，只在浏览器侧组合已有会话与对话能力；Host 不新增 Remote。

```mermaid
flowchart TB
  subgraph sidebar [侧栏]
    Panellist[sidebar.panellist 画布入口]
  end
  subgraph main [主区域]
    Panel[main key=session-canvas]
    Page[CanvasPage]
    Groups[工作区投影]
    Win[SessionWindow]
  end
  subgraph shared [已有能力]
    Sessions[ctx.sessions.retain / prompt]
    Layout[ctx.layout.selectPanel]
    UiWs[ctx.uiWorkspace.openSession]
    Conv[conversation.content embedded]
  end
  Panellist --> Layout
  Layout --> Panel
  Panel --> Page
  Page --> Groups
  Groups --> Win
  Win --> Sessions
  Win --> Conv
  Page -->|投递 queue| Sessions
  Page -->|点标题| UiWs
  Page -->|点标题| Layout
```

### 1.3 关键决策与 Review 索引

| 决策 | 推荐及理由 | 代价与备选 | 待判断事项/确认状态 | 详情 |
| ---- | ---------- | ---------- | ------------------- | ---- |
| 包落点 | `packages/experimental/client-ui-session-canvas`，可选安装；画布是新主面板，尚无产品稳定承诺 | 需走 experimental 命名例外与 bundle 登记；备选直接进 `packages/client/` 会过早承诺产品面 | 已选 experimental | §2.3.1 |
| 分组顺序 | 插件内自建投影，规则对齐 `ui-workspace` 的工作区分组、置顶、最近更新；不 import 其内部 `tree.ts`（Client 插件禁止跨 feature 值导入） | 与侧栏列表可能短暂漂移；用同一快照的对照测试缓解。备选：向 `uiWorkspace` 新增公开投影服务，扩面更大 | 接受自建投影 | §2.3.2、CODE_DESIGN |
| 窗口正文 | `retain` + `SessionProvider` + `conversation.content` embedded；窗口 CSS 限高滚动，并隐藏 composer | 多会话同时 retain 有内存成本；PRD 不设上限。备选：自绘回合摘要，观感弱于「参考对话窗口」 | 已选嵌入 | §2.3.3 |
| 投递 | 始终 `session.prompt(content, 'queue')`；正文前缀「来自会话「{title}」\n」；Host 记 `source.kind: 'user'` | 不用 `session_send_message`（工具面、前缀不同）。空闲与正忙统一 queue，语义与 PRD 排队一致 | 已确认 | §2.1.3、CODE_DESIGN |
| 选目标 | 页面本地 picking 状态 + 点另一个窗口；不单独做目标列表 | 窗口很多时需滚动找目标；符合用户确认 | 已确认 | §2.3.4 |
| 窄屏 | 面板 `min-width: 768px`，不提供抽屉布局 | 小屏不可用；符合 PRD | 已确认 | §2.3.1 |

## 2. 详细设计方案

### 2.1 核心结构设计

#### 2.1.1 数据结构设计

无新持久化表。浏览器态：

| 字段 | 类型 | 含义 |
| ---- | ---- | ---- |
| `phase` | `'idle' \| 'picking' \| 'confirm' \| 'delivering' \| 'failed'` | 投递交互阶段 |
| `sourceId` | `SessionId \| null` | 投递来源 |
| `targetId` | `SessionId \| null` | 选中的目标 |
| `lastError` | `string \| null` | 失败文案 |
| `retained` | `Map<SessionId, SessionReference>` | 画布打开期间对各窗口的 retain |

写入目标会话的用户消息文本：

```text
来自会话「{sourceTitle}」
{lastAssistantText}
```

#### 2.1.2 数据流设计

```mermaid
sequenceDiagram
  participant U as 使用者
  participant P as CanvasPage
  participant S as ctx.sessions
  participant A as 目标 Agent inbox
  U->>P: 投递到其他会话
  P->>P: phase=picking
  U->>P: 点另一个窗口
  P->>P: phase=confirm
  U->>P: 开始执行
  P->>S: target.prompt(prefix+text, queue)
  S->>A: followup / next-turn 排队
  alt 接受
    P->>P: phase=idle，窗口刷新
  else 拒绝
    P->>P: phase=failed
  end
```

失败路径：目标已归档、子代理所属、来源=目标、或 `prompt` 返回业务错误 → 不改两边正文，展示 COPY-41，可重新选择。

#### 2.1.3 接口设计

复用契约，不新增 Host Remote。

| 调用 | 输入 | 输出/错误 | 说明 |
| ---- | ---- | --------- | ---- |
| `ctx.layout.selectPanel('session-canvas')` | 面板 id | 切换主区域 | 侧栏入口 |
| `ctx.layout.selectPanel(null)` | null | 回到会话界面 | 点窗口标题后与 `openSession` 一起用 |
| `ctx.sessions.retain(id, { source: 'sessionCanvas', facets: { conversation: true } })` | SessionId | `SessionReference` | 窗口生命周期内持有 |
| `reference.binding.session.prompt(parts, 'queue')` | 带前缀的 text parts | `{accepted:true}` / RemoteFailure | 空闲立即进下一回合；正忙入队 |
| `ctx.uiWorkspace.openSession(id)` | SessionId | 选中会话 | 点窗口标题 |

最后响应提取：在已 retain 且 conversation 就绪的来源会话上，读取 Chat 快照中**最近已完成回合**的最后一条助手正文（仅 text blocks 拼接）。仍在生成或无助手正文 → 不允许进入 picking（AC-14）。

### 2.2 配置变更

| 配置项 | 当前用途与来源 | 默认值/缺失行为 | 生效时机 |
| ------ | -------------- | --------------- | -------- |
| 插件是否安装 | experimental / Official bundle 启停 | 未安装则无侧栏入口 | 安装或启用后刷新 Client 图 |
| 窗口正文最大高度 | 画布 CSS 常量 | 建议 `240px`（可在实现时按视觉微调） | 构建期常量，非 cordis Config |

不新增部署级 Config；窗口高度不是产品可配置项。

### 2.3 分模块详细设计

#### 2.3.1 插件包与挂载

- 目录：`packages/experimental/client-ui-session-canvas/`
- 包名：`@deepseek-ai/dsh-client-ui-session-canvas`（加入 experimental 命名例外表）
- Client `apply`：注册 locale、`main` keyed `session-canvas`、`sidebar.panellist`（order 与其他面板错开，例如 25）
- Host 半：空 `apply`（纯 Client UI）
- Bundle：在可选 Official / experimental 组合中登记 Client 行；默认不强制启用
- 面板 CSS：`min-width: 768px`

#### 2.3.2 工作区投影

输入：`useSessions` 列表、`useWorkspaces`、session status、归档/置顶集合、当前 `orderBy`（与侧栏相同的浏览器偏好：手动或最近更新）。

输出：`CanvasGroup[]`（workspace 标签 + 有序 `SessionId[]`）。

规则对齐 PRD / 侧栏：

- 按工作区分组；Ungrouped 殿后
- 排除 subagent、side、默认隐藏的 archived
- 置顶在前；组内其余按最近用户提示/steering 时间降序，或手动顺序
- **忽略**侧栏五条水位线：组内全部可见成员都出窗口
- 所有工作区在画布上视为展开

对照测试：同一 fixtures 下，画布会话集合 ⊇ 侧栏「完全展开 + 默认归档过滤」可见集合，且顺序一致。

#### 2.3.3 SessionWindow

- mount 时 `retain`；unmount / 画布关闭时 `release`
- `SessionProvider` 包裹后渲染 `conversation.content`（`variant: 'embedded'`, `phase: 'active'`, `hero: false`），views 固定 Chat
- 外层 `.body`：`max-height` + `overflow: auto`
- CSS 隐藏该窗口内 composer / hero，避免在画布误提交；编辑仍通过打开会话界面完成
- 标题按钮：`openSession` + `selectPanel(null)`
- 状态点：映射 session status → 进行中 / 运行出错 / 等待审批 / 计划待审 / 等待回答

#### 2.3.4 投递状态机

```text
idle --[有最后响应且点投递]--> picking
picking --[点其他窗口]--> confirm
picking --[取消选择]--> idle
confirm --[取消]--> picking
confirm --[开始执行]--> delivering
delivering --[accepted]--> idle
delivering --[error]--> failed
failed --[重新投递]--> picking
```

- picking 时来源窗口高亮；其他窗口可点（含正忙）
- confirm 文案：目标空闲用 COPY-37，正忙用 COPY-46
- delivering 禁用重复提交（NFR-04）

### 2.4 供评审的代码设计（for review check）

核心类型、投影入口、投递与最后响应提取见 [CODE_DESIGN.md](CODE_DESIGN.md)。

审查重点：

1. `sessionCanvas` retain source / conversation facet 是否足够支撑嵌入对话与实时更新
2. 是否始终 `queue`，以及前缀是否只靠文本、不伪造 `agent-message` source
3. 投影是否错误 import 了 `ui-workspace` 内部模块
4. composer 隐藏是否只作用于画布窗口

## 3. 风险评估

| 风险与触发条件 | 影响 | 缓解措施 | 验证方式 |
| -------------- | ---- | -------- | -------- |
| 同时 retain 大量会话 | 内存与历史连接上升 | PRD 明确不设上限；实现后用十余会话手工压一下；必要时后续再加虚拟化 | 人工 + 后续性能任务 |
| 自建投影与侧栏漂移 | 顺序/成员不一致 | 共用同一 list/workspace/status 快照的单元对照测试 | 单测 AC-11 |
| embedded 对话仍露出 composer | 在画布误发消息 | 窗口级 CSS 隐藏 + GUI 断言 | `test:gui` / 组件测 |
| 最后响应边界（多助手块、工具后文本） | 投递内容不完整 | 明确取「最近完成回合内全部助手 text 按序拼接」；工具参数不纳入 | 单测固定 fixture |
| experimental 未登记 bundle | 安装不到 | 任务含 cordis / Official 登记 | 安装冒烟 |

## 4. 兼容性考量

| 端与版本/协议组合 | 是否兼容及依据 | breaking change / 旧端行为 | 是否需配套发版与上线顺序 |
| ----------------- | -------------- | -------------------------- | ------------------------ |
| 未安装该插件的现有 Web | 兼容；无入口无行为变化 | 无 | 否 |
| 已安装后的 Session 格式 | 兼容；仅追加普通 user message | 无格式 bump | 否 |
| `<768px` 视口 | 不支持；可能横向溢出 | 明确不做 | 否 |

## 5. 任务分解

| 任务 | 关联模块/决策 | 变更文件（新增/修改/删除） | 前置依赖 | 交付物与验收条件 |
| ---- | ------------- | -------------------------- | -------- | ---------------- |
| T1 包骨架与面板入口 | §2.3.1 | 新增 `packages/experimental/client-ui-session-canvas/**`；改 experimental 命名例外、tsconfig 聚合、可选 bundle / cordis Client 行 | 无 | 安装插件后侧栏出现「画布」，可切换主区域；未安装无入口（AC-10） |
| T2 工作区投影 | §2.3.2 | 新增 `src/client/project-groups.ts` 及单测 | T1 | 分组/置顶/顺序/排除规则对照侧栏 fixture 通过（AC-11、AC-17） |
| T3 会话窗口嵌入 | §2.3.3 | 新增 `SessionWindow.tsx`、样式；`SessionReferenceSourceMap.sessionCanvas` | T1 | 每可见会话一窗，正文限高滚动，实时更新；标题打开会话（AC-12、AC-18） |
| T4 选目标与确认 UI | §2.3.4 | 新增投递 store / CanvasPage 交互 | T3 | 点窗口选目标；空闲/排队两套确认文案；可取消（AC-13、AC-15） |
| T5 最后响应与投递 | §2.1.3 | 新增 `last-response.ts`、`deliver.ts` 及单测 | T4 | 无最后响应不可投递；`queue` 投递带前缀；正忙排队；失败可重试（AC-13–AC-16） |
| T6 文案与 i18n | PRD COPY | `locales.ts`；跑 `verify-client-ui-i18n` | T4–T5 | 无硬编码产品文案；中英文关键句齐全 |
| T7 文档与安装说明 | experimental README | 包 README、必要时 upgrade/插件说明 | T1 | README 写明依赖、限制（无窄屏、无窗口上限） |
| T8 回归检查 | 全链路 | 聚焦 `test:gui` / 包单测；有可见组装变化时按需 `DSH_SNAPSHOT=replay pnpm run test:web` | T2–T6 | 本包测试绿；说明已跑命令 |

建议实施顺序：T1 → T2 → T3 → T4 → T5 → T6 → T7 → T8。
