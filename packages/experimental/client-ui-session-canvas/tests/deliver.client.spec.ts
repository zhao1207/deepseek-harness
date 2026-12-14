import { describe, expect, it, vi } from 'vitest'
import { deliveryText, deliverLastResponse } from '../src/client/deliver.ts'

describe('deliveryText', () => {
  it('applies the localized prefix template before the response body', () => {
    expect(deliveryText('Alpha', 'Body line', '来自会话「{source}」')).toBe('来自会话「Alpha」\nBody line')
  })
})

describe('deliverLastResponse', () => {
  it('always prompts with queue and the prefixed text', async () => {
    const prompt = vi.fn().mockResolvedValue({ ok: true, value: { accepted: true } })
    const result = await deliverLastResponse({
      target: { prompt },
      sourceTitle: 'Src',
      lastResponse: 'Answer',
      prefixTemplate: 'From session “{source}”',
    })
    expect(result).toEqual({ ok: true, value: { accepted: true } })
    expect(prompt).toHaveBeenCalledExactlyOnceWith(
      [{ type: 'text', text: 'From session “Src”\nAnswer' }],
      'queue',
      undefined,
    )
  })
})
