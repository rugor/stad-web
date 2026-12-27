// Prerendered to /search-index.json: titles, excerpts and categories of every post and page.
import { loadSearch } from '#shared/cms/load'

export default defineEventHandler(async () => (await loadSearch(useRuntimeConfig().public.cmsUrl as string)).docs)
