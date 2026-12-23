<script setup lang="ts">
// WordPress's Preview button lands here: /preview/?type=…&id&exp&sig (signed by the CMS,
// stad-headless preview.php). The page is prerendered as an empty shell; the draft is fetched
// in the editor's browser and shown with the same components as the real pages. Never
// indexed, not in the sitemap.
import { loadPreview, type PreviewQuery } from '#shared/cms/preview'

useSeoMeta({ title: 'Preview', robots: 'noindex, nofollow' })
usePageClass('preview')

const cmsUrl = useRuntimeConfig().public.cmsUrl as string

// Read the signed query from the address bar once the app has started: this page is
// prerendered at /preview/ without a query, and during hydration the router briefly replaces the
// URL with that bare path (then restores it).
const query = ref<PreviewQuery | null>(null)
function readQuery(): PreviewQuery | null {
  const sp = new URLSearchParams(window.location.search)
  const q = { type: sp.get('type'), id: sp.get('id'), exp: sp.get('exp'), sig: sp.get('sig') }
  return Object.values(q).every(Boolean) ? (q as PreviewQuery) : null
}

const { data: preview, error, status, execute } = useAsyncData(
  'preview',
  () => {
    query.value = readQuery()
    return query.value ? loadPreview(cmsUrl, query.value) : Promise.reject(new Error('missing'))
  },
  // Fetch once, in the browser, after hydration. Each Preview click opens a fresh page.
  { server: false, immediate: false },
)
onNuxtReady(() => execute())

const message = computed(() => {
  if (!query.value) return 'This page shows drafts from WordPress. Open a post or page in WordPress and click Preview.'
  const code = (error.value as { statusCode?: number } | null)?.statusCode
  if (code === 403) return 'This preview link has expired or is invalid. Click Preview in WordPress again.'
  if (code === 404) return 'That item no longer exists.'
  return 'The preview could not be loaded. Please try again.'
})
const p = computed(() => preview.value)
</script>

<template>
  <div>
    <p class="pointer-events-none fixed bottom-3 left-1/2 z-50 -translate-x-1/2 rounded-full bg-ink px-3 py-1 text-xs text-white" role="status">
      Preview — not published
    </p>

    <PostView v-if="p?.type === 'post'" :post="p.post" />
    <template v-else-if="p?.type === 'page'">
      <HomeView v-if="p.page.slug === PAGE_SLUGS.home" :page="p.page" :posts="[]" />
      <SupportView v-else-if="p.page.slug === PAGE_SLUGS.support" :page="p.page" />
      <PageView v-else :page="p.page" />
    </template>

    <section v-else class="mx-auto min-h-[40vh] max-w-xl px-4 py-20 text-center">
      <h1 class="mb-4 text-2xl">Preview</h1>
      <p v-if="status === 'pending' || status === 'idle'">Loading the draft…</p>
      <p v-else>{{ message }}</p>
    </section>
  </div>
</template>
