/**
 * Canvas workspace projection: mirror sidebar grouping, pin, and recency rules without
 * importing `ui-workspace` internal `tree.ts` (Client plugins must not cross-feature-import values).
 */
import type { SessionListState, SessionSummary } from '@deepseek-ai/dsh-api-session-controller/client'
import type { WorkspaceView } from '@deepseek-ai/dsh-api-workspace-controller/client'
import type { SessionStatusSnapshot } from '@deepseek-ai/dsh-client-ui-session-status/client'
import type { SessionId } from '@deepseek-ai/dsh-session/types'

/** Canvas window status label aligned with sidebar session-row primary states. */
export type CanvasStatusLabel =
  | 'running'
  | 'failed'
  | 'waitingApproval'
  | 'planReview'
  | 'waitingAnswer'

/** One visible session row projected for a canvas window. */
export interface CanvasSessionRef {
  readonly id: SessionId
  readonly title: string
  readonly pinned: boolean
  readonly statusLabel: CanvasStatusLabel | null
  /** True when the session is running or waiting on the user (busy for delivery queue semantics). */
  readonly busy: boolean
}

/** One workspace (or ungrouped) bucket of canvas windows. */
export interface CanvasGroup {
  readonly key: string
  readonly label: string
  readonly sessions: readonly CanvasSessionRef[]
}

/** Pin / archive sets and archived visibility used by the sidebar. */
export interface CanvasRowState {
  readonly pinnedSessionIds: readonly SessionId[]
  readonly archivedSessionIds: readonly SessionId[]
  /** Canvas always uses the sidebar default: hide archived rows. */
  readonly archivedFilter: 'default'
}

/** Key for sessions that are not members of any Workspace. */
export const UNGROUPED_KEY = 'ungrouped'

/**
 * Order Session ids by `updatedAt` descending with Session id as the tie-break (same as sidebar recency).
 * @param sessionIds - candidate ids.
 * @param summaries - current Session summaries.
 * @returns known members newest first.
 */
export function orderByRecency(
  sessionIds: readonly SessionId[],
  summaries: SessionListState['byId'],
): SessionId[] {
  return sessionIds.flatMap((id) => {
    const summary = summaries[id]
    if (summary === undefined) return []
    return [{ id, rank: summary.updatedAt }]
  })
    .sort((a, b) => {
      if (a.rank !== b.rank) return b.rank - a.rank
      return a.id < b.id ? -1 : 1
    })
    .map(member => member.id)
}

function sessionVisible(
  session: SessionSummary,
  archived: ReadonlySet<SessionId>,
): boolean {
  if (session.origin === 'subagent' || session.origin === 'side') return false
  if (session.blank) return false
  return !archived.has(session.id)
}

function statusOf(
  id: SessionId,
  summary: SessionSummary,
  statuses: SessionStatusSnapshot,
): { readonly label: CanvasStatusLabel | null; readonly busy: boolean } {
  const status = statuses.get(id)
  const pending = status?.pendingInteraction?.kind
  if (pending === 'approval') return { label: 'waitingApproval', busy: true }
  if (pending === 'plan-review') return { label: 'planReview', busy: true }
  if (pending === 'question') return { label: 'waitingAnswer', busy: true }
  const running = status?.running ?? summary.running
  if (running) return { label: 'running', busy: true }
  if (status?.completionFailed === true) return { label: 'failed', busy: false }
  return { label: null, busy: false }
}

function toRef(
  summary: SessionSummary,
  pinned: ReadonlySet<SessionId>,
  archived: ReadonlySet<SessionId>,
  statuses: SessionStatusSnapshot,
): CanvasSessionRef {
  const { label, busy } = statusOf(summary.id, summary, statuses)
  const title = summary.displayTitle.trim() === '' ? summary.id : summary.displayTitle
  return {
    id: summary.id,
    title,
    pinned: !archived.has(summary.id) && pinned.has(summary.id),
    statusLabel: label,
    busy,
  }
}

/**
 * Partition visible members with pinned rows leading; within each partition keep caller order.
 * @param members - visible summaries already ordered for the section.
 * @param pinned - global pin set.
 * @param archived - archive set.
 * @returns pinned then ordinary members.
 */
function sectionMembers(
  members: readonly SessionSummary[],
  pinned: ReadonlySet<SessionId>,
  archived: ReadonlySet<SessionId>,
): SessionSummary[] {
  const leading: SessionSummary[] = []
  const rest: SessionSummary[] = []
  for (const member of members) {
    if (!archived.has(member.id) && pinned.has(member.id)) leading.push(member)
    else rest.push(member)
  }
  return [...leading, ...rest]
}

/**
 * Project canvas groups from the same Host snapshots the sidebar reads.
 * Ignores the sidebar five-row watermark: every visible member becomes a window.
 * Uses recency within each group (v1 does not read the sidebar manual-order preference store).
 * @param list - `ctx.sessions.list` snapshot.
 * @param workspaces - Host workspace order and membership.
 * @param rowState - pin / archive sets with default archived filter.
 * @param statuses - `useSessionStatus` snapshot.
 * @param ungroupedLabel - localized label for the ungrouped bucket.
 * @returns workspace groups followed by ungrouped when it has members.
 */
export function projectCanvasGroups(
  list: SessionListState,
  workspaces: readonly WorkspaceView[],
  rowState: CanvasRowState,
  statuses: SessionStatusSnapshot,
  ungroupedLabel: string,
): CanvasGroup[] {
  const pinned = new Set(rowState.pinnedSessionIds)
  const archived = new Set(rowState.archivedSessionIds)
  const groups: CanvasGroup[] = []
  const accounted = new Set<SessionId>()

  for (const workspace of workspaces) {
    const members: SessionSummary[] = []
    for (const id of workspace.sessionIds) {
      const summary = list.byId[id]
      if (summary === undefined) continue
      accounted.add(id)
      if (!sessionVisible(summary, archived)) continue
      members.push(summary)
    }
    if (members.length === 0) continue
    const orderedIds = orderByRecency(members.map(m => m.id), list.byId)
    const ordered = orderedIds.flatMap((id) => {
      const summary = list.byId[id]
      return summary === undefined ? [] : [summary]
    })
    const section = sectionMembers(ordered, pinned, archived)
    groups.push({
      key: workspace.workspaceId,
      label: workspace.title,
      sessions: section.map(summary => toRef(summary, pinned, archived, statuses)),
    })
  }

  const stray = list.ids
    .map(id => list.byId[id])
    .filter((s): s is SessionSummary =>
      s !== undefined && !accounted.has(s.id) && sessionVisible(s, archived))
  if (stray.length > 0) {
    const orderedIds = orderByRecency(stray.map(s => s.id), list.byId)
    const ordered = orderedIds.flatMap((id) => {
      const summary = list.byId[id]
      return summary === undefined ? [] : [summary]
    })
    const section = sectionMembers(ordered, pinned, archived)
    groups.push({
      key: UNGROUPED_KEY,
      label: ungroupedLabel,
      sessions: section.map(summary => toRef(summary, pinned, archived, statuses)),
    })
  }

  return groups
}
