/**
 * Session canvas main panel: workspace groups, retain lifecycle, and delivery state machine.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Button } from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { SessionReference } from '@deepseek-ai/dsh-api-session-controller/client'
import type {
  GlobalStandardProps, InjectFace, PropsLocale, PropsRenderSlots, PropsRuntime,
} from '@deepseek-ai/dsh-client-ui-slots/client'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import { deliverLastResponse } from './deliver.ts'
import type { DeliverPhase } from './CanvasWindow.tsx'
import { projectCanvasGroups } from './project-groups.ts'
import type { NS } from './locales.ts'
import css from './CanvasPage.module.css'

/** Page face: open a session in the main conversation, retain/release, and deliver. */
export interface CanvasPageInjected {
  /**
   * Open the Session in the main conversation view and leave the canvas panel.
   * @param sessionId - Session to select.
   */
  readonly openSession: (sessionId: SessionId) => void
  /**
   * Retain a Session for a canvas window.
   * @param sessionId - Session to hold.
   * @returns owned reference the page must release.
   */
  readonly retain: (sessionId: SessionId) => SessionReference
  /** Localized delivery prefix template with `{source}`. */
  readonly prefixTemplate: () => string
}

/** Full props of the canvas main panel. */
export type CanvasPageProps =
  & PropsRuntime<'main'>
  & PropsRenderSlots<'session-canvas.window'>
  & GlobalStandardProps
  & InjectFace<CanvasPageInjected>
  & PropsLocale<typeof NS>

/**
 * Render the session canvas: groups of live windows and the picking / confirm / delivering chrome.
 * @param props - sessions, workspaces, status hooks, slot render, and page face.
 * @returns the canvas page.
 */
export function CanvasPage({
  useSessions,
  useWorkspaces,
  useSessionStatus,
  SessionProvider,
  renderSlot,
  openSession,
  retain,
  prefixTemplate,
  t,
}: CanvasPageProps): ReactNode {
  const list = useSessions(value => value)
  const workspaces = useWorkspaces(state => state.items)
  const pinnedSessionIds = useWorkspaces(state => state.pinnedSessionIds)
  const archivedSessionIds = useWorkspaces(state => state.archivedSessionIds)
  const statuses = useSessionStatus(value => value)

  const groups = useMemo(() => projectCanvasGroups(
    list,
    workspaces,
    { pinnedSessionIds, archivedSessionIds, archivedFilter: 'default' },
    statuses,
    t('ungrouped'),
  ), [archivedSessionIds, list, pinnedSessionIds, statuses, t, workspaces])

  const visibleIds = useMemo(
    () => groups.flatMap(group => group.sessions.map(session => session.id)),
    [groups],
  )

  const retained = useRef(new Map<SessionId, SessionReference>())
  const [, bump] = useState(0)

  useEffect(() => {
    const map = retained.current
    const wanted = new Set(visibleIds)
    for (const [id, reference] of map) {
      if (wanted.has(id)) continue
      reference.release()
      map.delete(id)
    }
    for (const id of visibleIds) {
      if (map.has(id)) continue
      map.set(id, retain(id))
    }
    bump(value => value + 1)
  }, [retain, visibleIds])

  useEffect(() => () => {
    for (const reference of retained.current.values()) reference.release()
    retained.current.clear()
  }, [])

  const [phase, setPhase] = useState<DeliverPhase>('idle')
  const [sourceId, setSourceId] = useState<SessionId | null>(null)
  const [targetId, setTargetId] = useState<SessionId | null>(null)
  const [pendingText, setPendingText] = useState<string | null>(null)
  const [lastError, setLastError] = useState<string | null>(null)
  const [queuedTarget, setQueuedTarget] = useState<SessionId | null>(null)
  const delivering = useRef(false)
  const phaseRef = useRef(phase)
  phaseRef.current = phase
  const sourceRef = useRef(sourceId)
  sourceRef.current = sourceId

  const sourceTitle = sourceId === null
    ? ''
    : groups.flatMap(g => g.sessions).find(s => s.id === sourceId)?.title ?? sourceId
  const targetSession = targetId === null
    ? undefined
    : groups.flatMap(g => g.sessions).find(s => s.id === targetId)
  const targetTitle = targetSession?.title ?? targetId ?? ''

  const resetIdle = useCallback((): void => {
    setPhase('idle')
    setSourceId(null)
    setTargetId(null)
    setPendingText(null)
    setLastError(null)
  }, [])

  const onStartDeliver = useCallback((sessionId: SessionId, lastResponse: string): void => {
    if (delivering.current || phaseRef.current === 'delivering') return
    setSourceId(sessionId)
    setPendingText(lastResponse)
    setTargetId(null)
    setLastError(null)
    setPhase('picking')
  }, [])

  const onPick = useCallback((sessionId: SessionId): void => {
    if (phaseRef.current !== 'picking') return
    const source = sourceRef.current
    if (source === null || sessionId === source) return
    setTargetId(sessionId)
    setPhase('confirm')
  }, [])

  const onConfirm = useCallback(async (): Promise<void> => {
    if (delivering.current || phase !== 'confirm' || sourceId === null || targetId === null || pendingText === null) return
    const reference = retained.current.get(targetId)
    if (reference === undefined) {
      setLastError(t('failed', { target: targetTitle }))
      setPhase('failed')
      return
    }
    delivering.current = true
    setPhase('delivering')
    const busy = targetSession?.busy === true
    try {
      const result = await deliverLastResponse({
        target: reference.binding.session,
        sourceTitle,
        lastResponse: pendingText,
        prefixTemplate: prefixTemplate(),
      })
      if (!result.ok) {
        setLastError(t('failed', { target: targetTitle }))
        setPhase('failed')
        return
      }
      if (busy) setQueuedTarget(targetId)
      resetIdle()
    } catch {
      setLastError(t('failed', { target: targetTitle }))
      setPhase('failed')
    } finally {
      delivering.current = false
    }
  }, [phase, pendingText, prefixTemplate, resetIdle, sourceId, sourceTitle, t, targetId, targetSession?.busy, targetTitle])

  const startConfirm = useCallback((): void => { void onConfirm() }, [onConfirm])
  const backToPicking = useCallback((): void => {
    setTargetId(null)
    setPhase('picking')
  }, [])
  const retryDeliver = useCallback((): void => {
    setPhase('picking')
    setTargetId(null)
    setLastError(null)
  }, [])

  return (
    <div className={css.page} data-session-canvas="">
      <header className={css.header}>
        <h1 className={css.title}>{t('title')}</h1>
        {phase === 'picking' ? (
          <div className={css.banner} role="status">
            <p className={css.hint}>{t('picking.hint')}</p>
            <Button type="button" size="sm" variant="outline" onClick={resetIdle}>{t('picking.cancel')}</Button>
          </div>
        ) : null}
        {phase === 'confirm' && targetSession !== undefined ? (
          <div className={css.confirm} role="dialog" aria-labelledby="session-canvas-confirm-title">
            <p className={css.confirmTitle} id="session-canvas-confirm-title">{t('confirm.title')}</p>
            <p className={css.confirmBody}>
              {t(targetSession.busy ? 'confirm.body.busy' : 'confirm.body.idle', {
                source: sourceTitle,
                target: targetTitle,
              })}
            </p>
            <div className={css.confirmActions}>
              <Button type="button" size="sm" variant="primary" onClick={startConfirm}>
                {t('confirm.start')}
              </Button>
              <Button type="button" size="sm" variant="outline" onClick={backToPicking}>
                {t('confirm.cancel')}
              </Button>
            </div>
          </div>
        ) : null}
        {phase === 'delivering' ? (
          <p className={css.hint} role="status">{t('delivering', { target: targetTitle })}</p>
        ) : null}
        {phase === 'failed' ? (
          <div className={css.banner} role="alert">
            <span>{lastError ?? t('failed', { target: targetTitle })}</span>
            <Button type="button" size="sm" variant="outline" onClick={retryDeliver}>
              {t('retry')}
            </Button>
          </div>
        ) : null}
      </header>

      {groups.length === 0 ? (
        <p className={css.empty}>{t('empty')}</p>
      ) : (
        <div className={css.groups}>
          {groups.map(group => (
            <section key={group.key} data-session-canvas-group={group.key}>
              <h2 className={css.groupLabel}>{group.label}</h2>
              <div className={css.windows}>
                {group.sessions.map((session) => {
                  const reference = retained.current.get(session.id)
                  if (reference === undefined) return null
                  return (
                    <SessionProvider key={session.id} session={reference}>
                      {renderSlot('session-canvas.window', {
                        sessionId: session.id,
                        title: session.title,
                        statusLabel: session.statusLabel,
                        busy: session.busy,
                        phase,
                        sourceId,
                        targetId,
                        queuedHint: queuedTarget === session.id,
                        onOpen: openSession,
                        onStartDeliver,
                        onPick,
                      })}
                    </SessionProvider>
                  )
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  )
}
