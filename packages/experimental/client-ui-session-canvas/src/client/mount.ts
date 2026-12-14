/**
 * Locale dictionaries, main canvas panel, and sidebar entry — mounted and withdrawn together.
 */
import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-api-session-controller/client'
import type {} from '@deepseek-ai/dsh-api-workspace-controller/client'
import type { MainPanelId } from '@deepseek-ai/dsh-client-ui-layout/client'
import type {} from '@deepseek-ai/dsh-client-locale/client'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
import type {} from '@deepseek-ai/dsh-client-ui-sidebar/client'
import type {} from '@deepseek-ai/dsh-client-ui-workspace/client'
import type {} from '@deepseek-ai/dsh-client-ui-session-status/client'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import { CanvasIcon } from './CanvasIcon.tsx'
import { CanvasPage, type CanvasPageInjected } from './CanvasPage.tsx'
import { CanvasWindow, type CanvasWindowInjected } from './CanvasWindow.tsx'
import { de, en, es, fr, ja, NS, pt, ru, zh } from './locales.ts'
import type { CanvasStatusLabel } from './project-groups.ts'

declare module '@deepseek-ai/dsh-api-session-controller/client' {
  interface SessionReferenceSourceMap {
    /** Session canvas window retention while the panel shows the Session. */
    sessionCanvas: unknown
  }
}

/** Services the canvas needs before it mounts. */
export const inject = ['slots', 'locale', 'layout', 'sessions', 'uiWorkspace']

/** Identity shared by the sidebar entry and its `main` page. */
export const PANEL_ID = 'session-canvas' as MainPanelId

function statusKey(label: CanvasStatusLabel): ReturnType<CanvasWindowInjected['statusKey']> {
  switch (label) {
    case 'running': return 'status.running'
    case 'failed': return 'status.failed'
    case 'waitingApproval': return 'status.waitingApproval'
    case 'planReview': return 'status.planReview'
    case 'waitingAnswer': return 'status.waitingAnswer'
  }
}

/**
 * Register dictionaries, the main panel, its window child slot, and the sidebar entry.
 * @param ctx - Client plugin lifetime.
 */
export function registerSessionCanvas(ctx: Context): void {
  ctx.effect(() => ctx.locale.register(NS, { en, zh, ja, es, fr, de, ru, pt }), 'session-canvas: dictionaries')
  const t = ctx.locale.bind(NS)

  const page: CanvasPageInjected = {
    openSession: (sessionId: SessionId) => {
      ctx.uiWorkspace.openSession(sessionId)
      ctx.layout.selectPanel(null)
    },
    retain: sessionId => ctx.sessions.retain(sessionId, {
      source: 'sessionCanvas',
      facets: { conversation: true },
    }),
    prefixTemplate: () => t('delivery.prefix'),
  }

  const windowInject: CanvasWindowInjected = { statusKey }

  ctx.slots.inject('main', () => ctx.slots.register({
    name: 'main',
    key: PANEL_ID,
    locale: NS,
    inject: () => page,
    children: { 'session-canvas.window': { kind: 'single', scope: 'session' } },
  }, CanvasPage))

  ctx.slots.inject('session-canvas.window', () => ctx.slots.register({
    name: 'session-canvas.window',
    locale: NS,
    inject: () => windowInject,
  }, CanvasWindow))

  ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
    name: 'sidebar.panellist',
    id: PANEL_ID,
    order: 25,
    locale: NS,
    label: () => t('panel'),
  }, CanvasIcon))
}
