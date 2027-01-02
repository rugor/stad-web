// Page-facing data composables. During `nuxt generate` these run once per page on the
// build machine; results are written into each page's payload, so visitors' browsers
// never call the CMS when navigating.

import { DEFAULT_SETTINGS, HOME_POSTS, loadCategories, loadPage, loadPost, loadPostSummaries, loadSettings, PAGE_SLUGS, PER_PAGE } from '#shared/cms/load'
import type { Category, PostSummary, SiteSettings } from '#shared/types/wp'

export { HOME_POSTS, PAGE_SLUGS, PER_PAGE }

const cms = () => useRuntimeConfig().public.cmsUrl as string

/**
 * In the static build every page's data is baked into its payload, so these loaders only
 * run in the browser for a page that wasn't prerendered (the 404 page). Visitors' browsers
 * must never call the CMS, so there we reuse the home page's prerendered payload and
 * otherwise report the data as unavailable.
 */
function staticSafe<T>(key: string, load: () => Promise<T>): () => Promise<T> {
  return async () => {
    if (import.meta.server) return load()
    // Dev, in-site navigation: the dev server loads it (server/api/dev-content.get.ts).
    if (import.meta.dev) return $fetch<T>('/api/dev-content', { query: { key } })
    // Captured before any await (composables need the component's context).
    const navigating = !useNuxtApp().isHydrating
    const path = useRoute().fullPath
    const home = await loadPayload('/').catch(() => null)
    const hit = home?.data?.[key]
    if (hit !== undefined) return hit as T
    // In-site navigation to a page whose data this tab can't find: usually a tab opened before a
    // deploy. Load the page fresh (its own HTML has the data) instead of flashing "Page not found".
    // Once per address, so a page that really doesn't exist still ends on the 404 page.
    if (navigating && reloadOnce(path)) await new Promise(() => {}) // the page is reloading
    throw createError({ statusCode: 404, statusMessage: `${key} is not available on this page` })
  }
}

/** Starts a full load of `path`, unless this tab just did that for it (then false). */
function reloadOnce(path: string): boolean {
  const flag = `stad-reload:${path}`
  try {
    const last = Number(sessionStorage.getItem(flag) || 0)
    if (Date.now() - last < 30_000) return false
    sessionStorage.setItem(flag, String(Date.now()))
  } catch {
    return false // no storage: no way to avoid a loop, so don't reload
  }
  window.location.assign(path)
  return true
}

/**
 * useAsyncData whose handler never reaches the CMS from a visitor's browser. A failed load
 * (unknown address, or missing in the CMS) is raised, so the 404 page shows instead of an empty
 * page; during the build that fails the build.
 */
async function data<T>(key: string, load: () => Promise<T>) {
  const res = await useAsyncData(key, staticSafe(key, load))
  const e = res.error.value
  if (e) throw createError({ statusCode: e.statusCode ?? 404, statusMessage: e.statusMessage, fatal: true })
  return res
}

/** Detail loaders throw a 404 when the item doesn't exist (fails the build for listed routes). */
async function orNotFound<T>(p: Promise<T | null>, what: string): Promise<T> {
  const v = await p
  if (!v) throw createError({ statusCode: 404, statusMessage: `${what} not found`, fatal: true })
  return v
}

/** All posts, newest first, without body text. */
export const usePostSummaries = () =>
  useAsyncData('posts', staticSafe('posts', () => loadPostSummaries(cms())), { default: (): PostSummary[] => [] })

/** Site settings (Instagram in the footer and phone menu), from Site settings in WordPress. */
export const useSettings = () =>
  useAsyncData('settings', staticSafe('settings', () => loadSettings(cms())), { default: (): SiteSettings => DEFAULT_SETTINGS })

/** Categories with posts (the Posts page's filters). */
export const useCategories = () =>
  useAsyncData('categories', staticSafe('categories', () => loadCategories(cms())), { default: (): Category[] => [] })

export const usePost = (slug: string) => data(`post:${slug}`, () => orNotFound(loadPost(cms(), slug), 'Post'))
export const usePage = (slug: string) => data(`page:${slug}`, () => orNotFound(loadPage(cms(), slug), 'Page'))
