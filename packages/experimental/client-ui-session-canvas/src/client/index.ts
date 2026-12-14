/** Browser entry of the session canvas: sidebar entry and main panel of live session windows. */
import type { Context } from '@deepseek-ai/cordis'
import { inject, registerSessionCanvas } from './mount.ts'

export { inject, PANEL_ID, registerSessionCanvas } from './mount.ts'
export type { SessionCanvasKey } from './locales.ts'
export type {
  CanvasGroup, CanvasRowState, CanvasSessionRef, CanvasStatusLabel,
} from './project-groups.ts'
export { orderByRecency, projectCanvasGroups, UNGROUPED_KEY } from './project-groups.ts'
export { deliveryText, deliverLastResponse } from './deliver.ts'
export { lastCompletedAssistantText, textFromAssistantBlocks } from './last-response.ts'
export type { ChatReadable } from './last-response.ts'
export type { CanvasPageInjected, CanvasPageProps } from './CanvasPage.tsx'
export type { CanvasWindowInjected, CanvasWindowOwner, DeliverPhase } from './CanvasWindow.tsx'

declare module '@deepseek-ai/dsh-client-ui-slots/client' {
  interface LocaleNamespaceMap { sessionCanvas: import('./locales.ts').SessionCanvasKey }
}

/**
 * Mount the session canvas surfaces for this plugin's lifetime.
 * @param ctx - browser plugin context.
 */
export function apply(ctx: Context): void {
  ctx.inject(inject, registerSessionCanvas)
}
