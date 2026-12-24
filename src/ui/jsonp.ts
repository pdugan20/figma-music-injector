const TIMEOUT_MS = 10_000

let requestCount = 0

/**
 * Loads JSON by adding a script that calls back with the data (JSONP).
 *
 * Plugin UIs run from a null origin. Apple's search API leaves the CORS header off its
 * replies to that origin, so `fetch` always fails there. Scripts don't need the header.
 * The reply runs as code in the UI thread, so only use this with a trusted HTTPS host
 * listed under `networkAccess` in manifest.json.
 */
export function loadJsonp(url: string, timeoutMs = TIMEOUT_MS): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const callbacks = window as unknown as Record<string, (data: unknown) => void>
    const name = `musicBuilderReply${++requestCount}`
    const script = document.createElement('script')

    const finish = (): void => {
      clearTimeout(timer)
      script.remove()
      // Stays defined so a reply that arrives after the time limit does nothing.
      callbacks[name] = () => {}
    }
    const fail = (reason: string): void => {
      finish()
      reject(new Error(`Request ${reason}`))
    }
    const timer = setTimeout(() => fail('timed out'), timeoutMs)

    callbacks[name] = (data) => {
      finish()
      resolve(data)
    }
    script.onerror = () => fail('could not load')
    // Runs after the callback, so it only matters when the reply never called it.
    script.onload = () => fail('returned no data')
    script.src = `${url}&callback=${name}`
    document.head.appendChild(script)
  })
}
