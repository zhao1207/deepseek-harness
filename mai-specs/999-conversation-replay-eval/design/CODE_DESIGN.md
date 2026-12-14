# 会话画布 — 供评审代码设计

> 返回：[TECH_DESIGN.md](TECH_DESIGN.md)
> 片段性质：设计示意 / 拟议代码，**不是**已实现或已通过测试的证据。

## 1. 模块职责

| 模块 | 职责 | 依赖 |
| ---- | ---- | ---- |
| `src/client/index.ts` | 注册 locale、main 面板、sidebar.panellist | slots、locale、layout |
| `src/client/project-groups.ts` | 从 sessions/workspaces/status 派生画布分组 | 只读公开快照类型 |
| `src/client/last-response.ts` | 从 Chat 快照取最近完成回合的助手文本 | ui-chat / conversation 快照类型 |
| `src/client/deliver.ts` | 拼前缀并 `prompt(..., 'queue')` | `ISession` |
| `src/client/CanvasPage.tsx` | 分组渲染、picking/confirm 状态机 | 以上 + uiWorkspace |
| `src/client/SessionWindow.tsx` | retain、嵌入 conversation.content、标题打开 | sessions、slots factories |

## 2. Retain source 与面板 id

```ts
// 拟议：packages/experimental/client-ui-session-canvas/src/client/index.ts
export const PANEL_ID = 'session-canvas' as MainPanelId

declare module '@deepseek-ai/dsh-api-session-controller/client' {
  interface SessionReferenceSourceMap {
    sessionCanvas: unknown
  }
  interface SessionRetainFacetMap {
    // 若 conversation facet 已由 ui-conversation 声明则只使用，不重复声明
  }
}

ctx.slots.inject('main', () => ctx.slots.register({
  name: 'main', key: PANEL_ID, locale: NS, inject: () => pageFace,
}, CanvasPage))

ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
  name: 'sidebar.panellist', id: PANEL_ID, order: 25, locale: NS, label: () => t('panel'),
}, CanvasIcon))
```

**审查问题**：`conversation` facet 的声明归属是否已存在；本包是否只消费不重复 declare。

## 3. 工作区投影（不对齐 import tree.ts）

```ts
// 拟议：project-groups.ts
export interface CanvasSessionRef {
  readonly id: SessionId
  readonly title: string
  readonly pinned: boolean
  readonly statusLabel: 'running' | 'failed' | 'waitingApproval' | 'planReview' | 'waitingAnswer' | null
  readonly busy: boolean // running | waiting*
}

export interface CanvasGroup {
  readonly key: string
  readonly label: string
  readonly sessions: readonly CanvasSessionRef[]
}

/**
 * @param list - ctx.sessions.list 快照
 * @param workspaces - Host 工作区顺序与成员
 * @param rowState - pinned / archived / archivedFilter=default
 * @param statuses - ui-session-status 快照
 * @param orderBy - 与侧栏相同的 manual | updated
 */
export function projectCanvasGroups(/* ... */): CanvasGroup[] {
  // 1. 按 workspace.sessionIds 分桶；未归属 → Ungrouped
  // 2. 过滤 origin subagent|side 与 archived（default 隐藏）
  // 3. 置顶区 + 普通区；updated → 按最近用户提示/steering 时间
  // 4. 不应用水位线：sessions 为过滤后全集
}
```

**审查问题**：最近更新时间字段是否与侧栏同一来源（避免用 `updatedAt` 误代用户提示时间）。

## 4. 最后响应

```ts
// 拟议：last-response.ts
/** 最近已完成回合中，按出现顺序拼接的助手 text；无可投递正文时返回 undefined。 */
export function lastCompletedAssistantText(chat: ChatReadable): string | undefined {
  const turn = latestCompletedTurn(chat)
  if (turn === undefined) return undefined
  const parts: string[] = []
  for (const node of assistantNodesInTurn(chat, turn)) {
    if (node.streaming) return undefined // 仍在生成
    for (const block of node.textBlocks) parts.push(block)
  }
  const text = parts.join('\n').trim()
  return text === '' ? undefined : text
}
```

**审查问题**：工具调用后的最终助手消息是否计入；reasoning 是否排除（应排除，只取对用户可见的回复正文）。

## 5. 投递

```ts
// 拟议：deliver.ts
export function deliveryText(sourceTitle: string, lastResponse: string): string {
  return `来自会话「${sourceTitle}」\n${lastResponse}`
}

export async function deliverLastResponse(options: {
  readonly target: ISession
  readonly sourceTitle: string
  readonly lastResponse: string
  readonly signal?: AbortSignal
}): Promise<RemoteResult<{ accepted: true }>> {
  const text = deliveryText(options.sourceTitle, options.lastResponse)
  // 始终 queue：空闲 → 下一回合；正忙 → 入队，不 steer 打断
  return options.target.prompt([{ type: 'text', text }], 'queue', options.signal)
}
```

**审查问题**：是否误用 `steer`；前缀是否被 i18n 模板化（COPY-47）且与写入文本一致。

## 6. 窗口嵌入

```tsx
// 拟议：SessionWindow.tsx（示意）
function SessionWindow({ sessionId, title, onOpen, pickable, onPick }: Props) {
  const reference = useRetainedSession(sessionId) // retain source: sessionCanvas, facet conversation
  return (
    <article className={css.window} data-pickable={pickable || undefined} onClick={pickable ? onPick : undefined}>
      <button type="button" className={css.title} onClick={event => { event.stopPropagation(); onOpen(sessionId) }}>
        {title}
      </button>
      <div className={css.body}>
        {reference ? (
          <SessionProvider session={reference}>
            {renderFactorySlot('conversation.content', {
              variant: 'embedded', phase: 'active', hero: false, onWorkspaceSelected: noop,
            }, { slots: { views: CanvasChatOnlyView } })}
          </SessionProvider>
        ) : null}
      </div>
    </article>
  )
}
```

```css
/* 拟议：窗口内隐藏输入区，避免画布误提交 */
.body :global([data-conversation-composer]),
.body :global([data-conversation-hero]) {
  display: none !important;
}
.body {
  max-height: 240px;
  overflow: auto;
}
```

**审查问题**：composer 的稳定选择器是否存在；若无，应与 `ui-conversation` 约定 `data-*` 钩子，而不是依赖易变 class。

## 7. 打开会话

```ts
function openSessionFromCanvas(ctx: { uiWorkspace: UiWorkspace; layout: LayoutFace }, id: SessionId): void {
  ctx.uiWorkspace.openSession(id)
  ctx.layout.selectPanel(null)
}
```

## 8. 省略边界

- 完整 locale 字典、图标 SVG、bundle YAML 样板：实现时按 im-connector 包抄，不在此展开。
- Chat 快照具体类型名以实现时 `ui-chat` / `ui-conversation` 导出为准；若无稳定导出，在本包内基于 `useConversation` 已暴露数据做适配，并在实现 PR 写明。
- 不在此生成完整 `package.json` / tsdown 配置。
