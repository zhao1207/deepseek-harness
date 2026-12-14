/**
 * Build the model-visible delivery body and submit it with `queue` (idle → next turn; busy → inbox).
 */
import type { SessionFace } from '@deepseek-ai/dsh-api-session-controller/client'
import type { RemoteResult } from '@deepseek-ai/dsh-typert-protocol'

/**
 * Format the user message written into the target session (COPY-47).
 * @param sourceTitle - display title of the source session.
 * @param lastResponse - final assistant text from the source turn.
 * @param prefixTemplate - localized `来自会话「{source}」` / English equivalent with `{source}`.
 * @returns full delivery text including the trailing response body.
 */
export function deliveryText(sourceTitle: string, lastResponse: string, prefixTemplate: string): string {
  const prefix = prefixTemplate.replaceAll('{source}', sourceTitle)
  return `${prefix}\n${lastResponse}`
}

/**
 * Deliver the last response into the target session without interrupting a busy turn.
 * Always uses `queue`: Host records an ordinary user message (`source.kind: 'user'`).
 * @param options - target session face, titles, body, and optional abort.
 * @returns the prompt acceptance result.
 */
export async function deliverLastResponse(options: {
  readonly target: Pick<SessionFace, 'prompt'>
  readonly sourceTitle: string
  readonly lastResponse: string
  readonly prefixTemplate: string
  readonly signal?: AbortSignal
}): Promise<RemoteResult<{ accepted: true }>> {
  const text = deliveryText(options.sourceTitle, options.lastResponse, options.prefixTemplate)
  return options.target.prompt([{ type: 'text', text }], 'queue', options.signal)
}
