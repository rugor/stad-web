// Scroll position on navigation. Same rules as Nuxt's default (saved position on back/forward,
// #hash targets, top otherwise), but it scrolls at the page fade's onBeforeEnter: the old page is
// gone and the new one is in the document (so a saved position deep down the works grid can be reached)
// but still invisible, so nothing jumps. Nuxt's default scrolls after the fade-in, or (without a
// transition) on "page:loading:end", which on a slow device came before the page was rendered.
import type { RouterConfig } from 'nuxt/schema'
import type { RouteLocationNormalized } from 'vue-router'
import { START_LOCATION } from 'vue-router'
import { waitForPageEnter } from '~/utils/pageEnter'

/** #links land just under the fixed header (--header-h), not behind it. */
const headerOffset = () => (import.meta.client ? Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-h')) * 16 || 80 : 80)

type Position = { left?: number, top?: number, el?: string, behavior?: ScrollBehavior }

function position(to: RouteLocationNormalized, saved: Position | null): Position {
  if (saved) return saved
  if (to.hash) return { el: to.hash, top: headerOffset(), behavior: 'instant' }
  return { left: 0, top: 0 }
}

/** Resolves once the document is tall enough to reach `top` (or after `timeout` ms). */
function waitForHeight(top: number, timeout = 1500): Promise<void> {
  const until = performance.now() + timeout
  return new Promise((resolve) => {
    const check = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight
      if (max >= top || performance.now() > until) resolve()
      else requestAnimationFrame(check)
    }
    check()
  })
}

export default {
  scrollBehavior(to, from, saved) {
    // Same page (#links): scroll to the hash or stay put.
    if (to.path.replace(/\/$/, '') === from.path.replace(/\/$/, '')) {
      if (to.hash) return { el: to.hash, top: headerOffset(), behavior: 'smooth' }
      return from.hash ? (saved ?? { left: 0, top: 0 }) : false
    }
    // First load: only restore a saved position (reload) or a #hash.
    if (from === START_LOCATION) return saved || to.hash ? position(to, saved) : false
    const router = useRouter()
    return waitForPageEnter().then(async () => {
      if (saved?.top) await waitForHeight(saved.top)
      return router.currentRoute.value.fullPath === to.fullPath ? position(to, saved) : false
    })
  },
} satisfies RouterConfig
