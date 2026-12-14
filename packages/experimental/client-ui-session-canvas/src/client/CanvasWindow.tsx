/**
 * One canvas session window: chrome (title / status / deliver) and embedded Chat content.
 */
import { useCallback, type MouseEvent, type ReactNode } from 'react'
import { Button } from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { ConversationViewsProps, WorkspaceSelectedHandler } from '@deepseek-ai/dsh-client-ui-conversation/client'
import type {
  InjectFace, PropsLocale, PropsRenderFactories, PropsRuntime,
} from '@deepseek-ai/dsh-client-ui-slots/client'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import type {} from '@deepseek-ai/dsh-client-ui-chat/client'
import type { CanvasStatusLabel } from './project-groups.ts'
import { lastCompletedAssistantText } from './last-response.ts'
import type { NS } from './locales.ts'
import css from './CanvasPage.module.css'

/** Delivery interaction phase owned by the canvas page. */
export type DeliverPhase = 'idle' | 'picking' | 'confirm' | 'delivering' | 'failed'

/** Owner props each canvas window receives from the page. */
export interface CanvasWindowOwner {
  readonly sessionId: SessionId
  readonly title: string
  readonly statusLabel: CanvasStatusLabel | null
  readonly busy: boolean
  readonly phase: DeliverPhase
  readonly sourceId: SessionId | null
  readonly targetId: SessionId | null
  readonly queuedHint: boolean
  readonly onOpen: (sessionId: SessionId) => void
  readonly onStartDeliver: (sessionId: SessionId, lastResponse: string) => void
  readonly onPick: (sessionId: SessionId) => void
}

/** Injected actions shared by every window (translate helpers live on locale props). */
export interface CanvasWindowInjected {
  readonly statusKey: (label: CanvasStatusLabel) =>
    | 'status.running'
    | 'status.failed'
    | 'status.waitingApproval'
    | 'status.planReview'
    | 'status.waitingAnswer'
}

declare module '@deepseek-ai/dsh-client-ui-slots/client' {
  interface SlotMap {
    /** Embedded conversation body for one canvas window; Session scope from SessionProvider. */
    'session-canvas.window': {
      kind: 'single'
      scope: 'session'
      owner: CanvasWindowOwner
    }
  }
}

/** Fixed embedded Chat selection for canvas windows. */
function CanvasChatView({ renderSlot }: ConversationViewsProps): ReactNode {
  return <>{renderSlot('conversation.session', { view: 'chat' })}</>
}

const ignoreWorkspacePick: WorkspaceSelectedHandler = () => Promise.resolve()

/**
 * Render one retained session as a canvas window with delivery chrome and embedded Chat.
 * @param props - Session runtime, factory render, owner delivery state, and locale.
 * @returns the window article.
 */
export function CanvasWindow({
  sessionId,
  title,
  statusLabel,
  busy,
  phase,
  sourceId,
  targetId,
  queuedHint,
  onOpen,
  onStartDeliver,
  onPick,
  statusKey,
  useConversation,
  useSession,
  renderFactorySlot,
  t,
}: PropsRuntime<'session-canvas.window'>
  & PropsRenderFactories
  & InjectFace<CanvasWindowInjected>
  & PropsLocale<typeof NS>): ReactNode {
  const openState = useSession(session => session.openState)
  const lastResponse = useConversation((conversation) => {
    const chat = conversation.views.get('chat')
    if (chat === undefined) return undefined
    return lastCompletedAssistantText(chat)
  })
  const isSource = sourceId === sessionId
  const pickable = phase === 'picking' && sourceId !== null && sourceId !== sessionId
  const showQueued = queuedHint && targetId === sessionId
  const contentPhase = openState === 'loading' ? 'settling' : 'active'

  const handlePick = useCallback((): void => { onPick(sessionId) }, [onPick, sessionId])
  const handleOpen = useCallback((event: MouseEvent<HTMLButtonElement>): void => {
    event.stopPropagation()
    onOpen(sessionId)
  }, [onOpen, sessionId])
  const stopBubble = useCallback((event: MouseEvent<HTMLDivElement>): void => {
    event.stopPropagation()
  }, [])
  const handleDeliver = useCallback((): void => {
    if (lastResponse === undefined) return
    onStartDeliver(sessionId, lastResponse)
  }, [lastResponse, onStartDeliver, sessionId])

  return (
    <article
      className={css.window}
      data-session-canvas-window={sessionId}
      data-source={isSource || undefined}
      data-pickable={pickable || undefined}
      onClick={pickable ? handlePick : undefined}
    >
      <div className={css.chrome}>
        <button type="button" className={css.titleButton} onClick={handleOpen}>
          {title}
        </button>
        {statusLabel !== null ? <span className={css.status}>{t(statusKey(statusLabel))}</span> : null}
        {showQueued ? <span className={css.status}>{t('queued')}</span> : null}
      </div>
      <div className={css.actions} onClick={stopBubble}>
        {phase === 'idle' || (phase === 'failed' && sourceId === sessionId) ? (
          lastResponse === undefined
            ? <span className={css.status}>{t('noLastResponse')}</span>
            : (
              <Button type="button" size="sm" onClick={handleDeliver}>
                {t('deliver')}
              </Button>
            )
        ) : null}
        {busy && phase === 'confirm' && targetId === sessionId ? <span className={css.status}>{t('queued')}</span> : null}
      </div>
      <div className={css.body} data-session-canvas-body="">
        {renderFactorySlot('conversation.content', {
          variant: 'embedded',
          phase: contentPhase,
          hero: false,
          onWorkspaceSelected: ignoreWorkspacePick,
        }, { slots: { views: CanvasChatView } })}
      </div>
    </article>
  )
}
