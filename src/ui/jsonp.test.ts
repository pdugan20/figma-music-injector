// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest'
import { loadJsonp } from './jsonp'

const URL_BASE = 'https://itunes.apple.com/search?term=a'

function lastScript(): HTMLScriptElement {
  const scripts = document.querySelectorAll('script')
  return scripts[scripts.length - 1]
}

function callbackName(script: HTMLScriptElement): string {
  return new URL(script.src).searchParams.get('callback') as string
}

function reply(script: HTMLScriptElement, data: unknown): void {
  const callbacks = window as unknown as Record<string, (value: unknown) => void>
  callbacks[callbackName(script)](data)
}

afterEach(() => {
  vi.useRealTimers()
  document.querySelectorAll('script').forEach((script) => script.remove())
})

describe('loadJsonp', () => {
  it('resolves with the reply and removes its script', async () => {
    const pending = loadJsonp(URL_BASE)
    const script = lastScript()
    expect(script.src).toContain(`${URL_BASE}&callback=`)
    reply(script, { results: [] })
    await expect(pending).resolves.toEqual({ results: [] })
    expect(document.querySelectorAll('script')).toHaveLength(0)
  })

  it('keeps overlapping requests apart', async () => {
    const first = loadJsonp(URL_BASE)
    const firstScript = lastScript()
    const second = loadJsonp(URL_BASE)
    const secondScript = lastScript()
    reply(secondScript, 'second')
    reply(firstScript, 'first')
    await expect(first).resolves.toBe('first')
    await expect(second).resolves.toBe('second')
  })

  it('rejects when the script cannot load', async () => {
    const pending = loadJsonp(URL_BASE)
    lastScript().dispatchEvent(new Event('error'))
    await expect(pending).rejects.toThrow('could not load')
    expect(document.querySelectorAll('script')).toHaveLength(0)
  })

  it('rejects when the script loads without calling back', async () => {
    const pending = loadJsonp(URL_BASE)
    lastScript().dispatchEvent(new Event('load'))
    await expect(pending).rejects.toThrow('no data')
  })

  it('rejects after the time limit and ignores a late reply', async () => {
    vi.useFakeTimers()
    const pending = loadJsonp(URL_BASE, 1000)
    const script = lastScript()
    const outcome = expect(pending).rejects.toThrow('timed out')
    vi.advanceTimersByTime(1000)
    await outcome
    expect(() => reply(script, 'late')).not.toThrow()
  })
})
