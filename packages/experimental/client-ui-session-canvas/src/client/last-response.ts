/**
 * Extract the deliverable final assistant text from a Chat snapshot's latest completed turn.
 */
import type { AssistantBlock, ConversationNode, ConversationTimelineSnapshot } from '@deepseek-ai/dsh-client-ui-conversation/client'

/** Minimal Chat surface the canvas reads for delivery. */
export interface ChatReadable {
  readonly timeline: ConversationTimelineSnapshot
  readonly legacy: { readonly nodes: readonly ConversationNode[] }
}

/**
 * Join assistant text blocks in appearance order; skip reasoning and non-text blocks.
 * @param blocks - assistant message blocks.
 * @returns joined text, possibly empty.
 */
export function textFromAssistantBlocks(blocks: readonly AssistantBlock[]): string {
  const parts: string[] = []
  for (const block of blocks) {
    if (block.kind === 'text') parts.push(block.text)
  }
  return parts.join('\n').trim()
}

/**
 * Read the latest completed turn's assistant text. An open/unknown latest turn, or a closed turn
 * without text, yields `undefined` so the UI cannot enter picking (AC-14).
 * @param chat - Chat snapshot (or compatible legacy + timeline).
 * @returns deliverable text, or undefined when there is no final response yet.
 */
export function lastCompletedAssistantText(chat: ChatReadable): string | undefined {
  const turn = chat.timeline.turnOrder.at(-1)
  if (turn === undefined) return undefined
  const location = chat.timeline.turns.get(turn)
  if (location === undefined || location.status !== 'closed') return undefined
  const parts: string[] = []
  for (const node of chat.legacy.nodes) {
    if (node.kind !== 'assistant' || node.turn !== turn) continue
    const text = textFromAssistantBlocks(node.blocks)
    if (text !== '') parts.push(text)
  }
  const joined = parts.join('\n').trim()
  return joined === '' ? undefined : joined
}
