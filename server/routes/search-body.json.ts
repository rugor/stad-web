// Prerendered to /search-body.json: plain-text bodies for full-text search, loaded by the
// browser only once a search is started.
import { loadSearch } from '#shared/cms/load'

export default defineEventHandler(async () => (await loadSearch(useRuntimeConfig().public.cmsUrl as string)).bodies)
