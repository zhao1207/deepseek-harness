import { describe, expect, it } from 'vitest'
import type { AssistantMessageNode, ConversationTimelineSnapshot, TurnLocation } from '@deepseek-ai/dsh-client-ui-conversation/client'
import { lastCompletedAssistantText, textFromAssistantBlocks } from '../src/client/last-response.ts'

function turn(partial: Partial<TurnLocation> & Pick<TurnLocation, 'turn' | 'status'>): TurnLocation {
  return {
    start: undefined,
    end: undefined,
    steps: [],
    data: { get: () => undefined, source: () => ({ getSnapshot: () => undefined, subscribe: () => () => {} }) },
    ...partial,
  }
}

function assistant(turnNumber: number, texts: string[]): AssistantMessageNode {
  return {
    kind: 'assistant',
    seq: turnNumber,
    time: turnNumber,
    turn: turnNumber,
    step: 1,
    blocks: texts.map(text => ({ kind: 'text', text })),
  }
}

describe('lastCompletedAssistantText', () => {
  it('returns undefined while the latest turn is still open', () => {
    const timeline: ConversationTimelineSnapshot = {
      turnOrder: [1],
      turns: new Map([[1, turn({ turn: 1, status: 'open' })]]),
    }
    expect(lastCompletedAssistantText({
      timeline,
      legacy: { nodes: [assistant(1, ['partial'])] },
    })).toBeUndefined()
  })

  it('joins text blocks from the latest closed turn and skips reasoning', () => {
    const timeline: ConversationTimelineSnapshot = {
      turnOrder: [1, 2],
      turns: new Map([
        [1, turn({ turn: 1, status: 'closed' })],
        [2, turn({ turn: 2, status: 'closed' })],
      ]),
    }
    const nodes = [
      assistant(1, ['old']),
      {
        kind: 'assistant' as const,
        seq: 3,
        time: 3,
        turn: 2,
        step: 1,
        blocks: [
          { kind: 'reasoning' as const, text: 'think' },
          { kind: 'text' as const, text: 'Hello' },
          { kind: 'text' as const, text: 'World' },
        ],
      },
    ]
    expect(lastCompletedAssistantText({ timeline, legacy: { nodes } })).toBe('Hello\nWorld')
  })

  it('returns undefined when the closed turn has no assistant text', () => {
    const timeline: ConversationTimelineSnapshot = {
      turnOrder: [1],
      turns: new Map([[1, turn({ turn: 1, status: 'closed' })]]),
    }
    expect(lastCompletedAssistantText({ timeline, legacy: { nodes: [] } })).toBeUndefined()
  })
})

describe('textFromAssistantBlocks', () => {
  it('ignores non-text blocks', () => {
    expect(textFromAssistantBlocks([
      { kind: 'reasoning', text: 'x' },
      { kind: 'text', text: 'y' },
    ])).toBe('y')
  })
})
