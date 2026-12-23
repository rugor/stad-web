// Connects the page transition to things that must wait for the new page to be in the document:
// scrolling (router.options.ts), the page class on <body> (usePageClass) and libraries that measure
// (Masonry). During an in-site navigation the new page is built while detached and
// only inserted, still invisible, when the old one has faded out (onBeforeEnter).
let waiting: Array<() => void> = []
let leaving: Array<() => void> = []
let entering = false
let leaveStarted = false

/** Called by the router when an in-site navigation starts (plugins/page-enter.client.ts). */
export function markPageLeaving() {
  entering = true
  leaveStarted = false
}

/** Called by the page transition's onBeforeLeave (app.vue): a page change is really under way. */
export function signalPageLeave() {
  leaveStarted = true
}

/**
 * Called right after a navigation has rendered. If no page transition started, the page wasn't
 * replaced (e.g. the router only normalised the address: /works/x// → /works/x/), so nothing
 * will be inserted: release everything that is waiting instead of letting it hit the timeout.
 */
export function settleIfNoTransition() {
  if (entering && !leaveStarted) {
    signalPageLeft()
    signalPageEnter()
  }
}

/** Called by the page transition's onAfterLeave (app.vue): the old page is gone from the screen. */
export function signalPageLeft() {
  const fns = leaving
  leaving = []
  for (const f of fns) f()
}

/**
 * Runs `fn` once the old page has finished fading out, or now if no page change is under way.
 * Vue unmounts a leaving page's components as soon as the navigation renders, but their DOM
 * stays on screen for the whole fade-out: libraries that lay it out (Masonry) must
 * not be torn down until then, or the grid collapses while still visible.
 */
export function whenPageLeft(fn: () => void, timeout = 3000) {
  if (!import.meta.client || !entering) return fn()
  let done = false
  const run = () => {
    if (done) return
    done = true
    clearTimeout(timer)
    fn()
  }
  const timer = setTimeout(run, timeout)
  leaving.push(run)
}

/** Called by the page transition's onBeforeEnter (app.vue). */
export function signalPageEnter() {
  entering = false
  signalPageLeft() // in case the leave never reported (e.g. a failed navigation)
  const resolvers = waiting
  waiting = []
  for (const r of resolvers) r()
}

/** True between the start of an in-site navigation and the new page's insertion. */
export const isPageEntering = () => entering

/** Resolves when the next page is inserted, or after `timeout` ms as a safety net. */
export function waitForPageEnter(timeout = 2500): Promise<void> {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, timeout)
    waiting.push(() => {
      clearTimeout(timer)
      resolve()
    })
  })
}

/** Runs `fn` now, or once the new page is in the document if a navigation is under way. */
export function whenPageEntered(fn: () => void) {
  if (import.meta.client && entering) waitForPageEnter().then(fn)
  else fn()
}
