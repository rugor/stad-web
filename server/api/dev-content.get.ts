// `npm run dev` only: page data for in-site navigation, loaded here on the dev server, so the
// browser never calls the CMS (as on the built site, where each page's data is in its payload).
// Without this the browser fetched WordPress directly, which is slow and fails whenever the dev
// site is opened at an address the CMS doesn't allow (CORS), showing "not found".
import { loadCategories, loadPage, loadPost, loadPostSummaries, loadSettings } from '#shared/cms/load'

export default defineEventHandler(async (event) => {
  if (!import.meta.dev) throw createError({ statusCode: 404 })
  const key = String(getQuery(event).key ?? '')
  const cms = useRuntimeConfig().public.cmsUrl as string
  const [kind, slug = ''] = key.split(/:(.*)/s)
  const found = <T>(v: T | null) => {
    if (v == null) throw createError({ statusCode: 404, statusMessage: `${key} not found` })
    return v
  }
  switch (kind) {
    case 'posts': return loadPostSummaries(cms)
    case 'categories': return loadCategories(cms)
    case 'settings': return loadSettings(cms)
    case 'post': return found(await loadPost(cms, slug))
    case 'page': return found(await loadPage(cms, slug))
    default: throw createError({ statusCode: 400, statusMessage: `unknown key ${key}` })
  }
})
