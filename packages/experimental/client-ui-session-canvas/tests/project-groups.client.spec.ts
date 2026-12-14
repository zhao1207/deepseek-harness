import { describe, expect, it } from 'vitest'
import type { SessionListState, SessionSummary } from '@deepseek-ai/dsh-api-session-controller/client'
import type { WorkspaceView } from '@deepseek-ai/dsh-api-workspace-controller/client'
import type { SessionStatus } from '@deepseek-ai/dsh-client-ui-session-status/client'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import { orderByRecency, projectCanvasGroups } from '../src/client/project-groups.ts'

function sid(value: string): SessionId {
  return value as SessionId
}

function summary(partial: Partial<SessionSummary> & Pick<SessionSummary, 'id'>): SessionSummary {
  return {
    displayTitle: partial.displayTitle ?? partial.id,
    running: false,
    blank: false,
    updatedAt: 0,
    retainedBy: {},
    ...partial,
  }
}

function status(partial: Partial<SessionStatus> = {}): SessionStatus {
  return {
    running: false,
    pendingInteraction: undefined,
    completionUnread: false,
    completionFailed: false,
    ...partial,
  }
}

describe('projectCanvasGroups', () => {
  it('groups by workspace, pins first, excludes subagent/side/archived, ignores watermark', () => {
    const a = sid('a')
    const b = sid('b')
    const c = sid('c')
    const d = sid('d')
    const sub = sid('sub')
    const side = sid('side')
    const archived = sid('archived')
    const list: SessionListState = {
      ids: [a, b, c, d, sub, side, archived],
      byId: {
        [a]: summary({ id: a, displayTitle: 'Alpha', updatedAt: 10 }),
        [b]: summary({ id: b, displayTitle: 'Beta', updatedAt: 30 }),
        [c]: summary({ id: c, displayTitle: 'Gamma', updatedAt: 20 }),
        [d]: summary({ id: d, displayTitle: 'Delta', updatedAt: 40 }),
        [sub]: summary({ id: sub, displayTitle: 'Sub', origin: 'subagent' }),
        [side]: summary({ id: side, displayTitle: 'Side', origin: 'side' }),
        [archived]: summary({ id: archived, displayTitle: 'Old', updatedAt: 99 }),
      },
      phase: 'ready',
      projectionsBySession: {},
    }
    const workspaces: WorkspaceView[] = [
      {
        workspaceId: 'ws-1' as WorkspaceView['workspaceId'],
        path: '/ws1',
        title: 'Workspace One',
        sessionIds: [a, b, c, sub, archived],
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-02T00:00:00.000Z',
      },
    ]
    const statuses = new Map([
      [b, status({ running: true })],
      [c, status({ completionFailed: true })],
    ])

    const groups = projectCanvasGroups(
      list,
      workspaces,
      {
        pinnedSessionIds: [a],
        archivedSessionIds: [archived],
        archivedFilter: 'default',
      },
      statuses,
      'Ungrouped',
    )

    expect(groups.map(g => g.key)).toEqual(['ws-1', 'ungrouped'])
    expect(groups[0]!.sessions.map(s => s.id)).toEqual([a, b, c])
    expect(groups[0]!.sessions[0]).toMatchObject({ id: a, pinned: true })
    expect(groups[0]!.sessions.find(s => s.id === b)?.statusLabel).toBe('running')
    expect(groups[0]!.sessions.find(s => s.id === c)?.statusLabel).toBe('failed')
    expect(groups[1]!.sessions.map(s => s.id)).toEqual([d])
  })

  it('orders by recency with id tie-break', () => {
    const x = sid('x')
    const y = sid('y')
    const byId = {
      [x]: summary({ id: x, updatedAt: 5 }),
      [y]: summary({ id: y, updatedAt: 5 }),
    }
    expect(orderByRecency([y, x], byId)).toEqual([x, y])
  })
})
