// Marks in-site navigations so components can wait for the new page to be inserted
// (see utils/pageEnter.ts). The first page load has no transition and isn't marked.
import { START_LOCATION } from 'vue-router'

export default defineNuxtPlugin(() => {
  const router = useRouter()
  router.beforeEach((to, from) => {
    if (from !== START_LOCATION && to.path !== from.path) markPageLeaving()
  })
  // A navigation that fails or is cancelled never inserts a page.
  router.afterEach((_to, _from, failure) => {
    if (failure) return signalPageEnter()
    // The leave transition starts in the render that follows; give it a moment, then release
    // waiters if the page wasn't replaced. (Async pages keep the old page until data is ready,
    // but the leave still starts on that first render.)
    setTimeout(settleIfNoTransition, 50)
  })
})
