<script setup lang="ts">
// Site-wide search over posts and pages (ported from reissue-web's SearchDialog), as a native
// <dialog>: a panel that drops from the top over the dimmed page. Focus is trapped inside, Esc
// closes, focus returns to the search button. Searches a build-time index, never the CMS:
//   /search-index.json  loaded when the panel first opens
//   /search-body.json   full text, loaded once the visitor starts typing
// The box, status and result titles are in GT Maru (font-display); excerpts in the body font.
import { Search, X } from 'lucide-vue-next'
import { search, type SearchBodies, type SearchDoc } from '#shared/utils/search'

const open = useSearchOpen()
const route = useRoute()
const dialog = ref<HTMLDialogElement | null>(null)
const input = ref<HTMLInputElement | null>(null)

const query = ref('')
const debounced = refDebounced(query, 250)
const docs = shallowRef<SearchDoc[] | null>(null)
const bodies = shallowRef<SearchBodies>({})
const failed = ref(false)
let bodiesRequested = false

async function loadIndex() {
  if (docs.value) return
  try {
    docs.value = await $fetch<SearchDoc[]>('/search-index.json')
  } catch {
    failed.value = true
  }
}

watch(debounced, (q) => {
  if (!q.trim() || bodiesRequested) return
  bodiesRequested = true
  $fetch<SearchBodies>('/search-body.json').then((b) => (bodies.value = b)).catch(() => { /* title/excerpt search still works */ })
})

const hits = computed(() => (docs.value ? search(debounced.value, docs.value, bodies.value) : []))
const hasQuery = computed(() => debounced.value.trim().length > 1)
const status = computed(() => {
  if (failed.value) return 'Search is unavailable right now.'
  if (!hasQuery.value || !docs.value) return ''
  return hits.value.length ? `${hits.value.length} result${hits.value.length === 1 ? '' : 's'}` : 'No results'
})

function show() {
  const d = dialog.value
  if (!d || d.open) return
  d.showModal()
  loadIndex()
  nextTick(() => input.value?.focus())
}

watch(open, (v) => (v ? show() : dialog.value?.close()))
onMounted(() => open.value && show())
// A result was followed (or any other navigation): close.
watch(() => route.path, () => (open.value = false))

// Close when the dimmed area around the panel is clicked. The dialog has no padding, so a click
// whose target is the dialog itself is outside the panel; the press must start there too (a text
// selection that ends over the dimmed area also ends with a click on the dialog).
let pressedOutside = false
function onPointerDown(e: PointerEvent) {
  pressedOutside = e.target === dialog.value
}
function onClick(e: MouseEvent) {
  if (pressedOutside && e.target === dialog.value) open.value = false
  pressedOutside = false
}

// Every opening starts with an empty box: forget the last search however the panel closes.
function onClose() {
  open.value = false
  query.value = ''
}

// Esc closes the panel at once (a search box would otherwise use the first Esc to clear itself).

function clear() {
  query.value = ''
  input.value?.focus()
}
</script>

<template>
  <dialog
    id="search-modal"
    ref="dialog"
    aria-label="Search"
    class="search-modal fixed inset-x-0 top-0 bottom-auto mx-auto box-border h-auto max-h-[85dvh] w-[calc(100%-2rem)] max-w-3xl overflow-y-auto overscroll-contain rounded-b-xl border border-t-0 border-ink bg-paper p-0 text-ink shadow-xl sm:w-full"
    @close="onClose"
    @pointerdown="onPointerDown"
    @click="onClick"
  >
    <div class="sticky top-0 z-10 flex items-center gap-4 bg-paper px-4 pt-4 sm:gap-6 sm:px-8 sm:pt-6">
      <form role="search" class="flex min-w-0 flex-1 items-center gap-3 border-b-2 border-ink/20 focus-within:border-orange" @submit.prevent>
        <Search class="size-6 shrink-0 text-ink/60 sm:size-7" aria-hidden="true" />
        <label for="search-input" class="sr-only">Search the site</label>
        <input
          id="search-input"
          ref="input"
          v-model="query"
          type="search"
          name="search"
          placeholder="Search"
          autocomplete="off"
          class="min-w-0 flex-1 appearance-none bg-transparent py-1 font-display text-3xl leading-tight text-ink outline-none placeholder:text-ink/50 sm:text-4xl [&::-webkit-search-cancel-button]:hidden [&::-webkit-search-decoration]:hidden"
          @keydown.esc.prevent="open = false"
        >
        <button v-if="query" type="button" class="shrink-0 font-display text-sm text-ink/70 underline-offset-4 hover:text-orange hover:underline" @click="clear">
          Clear
        </button>
      </form>
      <Button variant="ghost" size="icon-lg" class="shrink-0 text-ink hover:bg-ink/10 hover:text-orange" aria-label="Close search" @click="open = false">
        <X class="size-7" aria-hidden="true" />
      </Button>
    </div>

    <div class="px-4 pb-4 sm:px-8 sm:pb-6">
      <p class="font-display text-sm text-muted-foreground empty:hidden mt-3" role="status">{{ status }}</p>

      <ul v-if="hasQuery && hits.length" class="mt-2">
        <li v-for="h in hits" :key="h.doc.path" class="border-t border-dashed border-ink/25 py-4">
          <NuxtLink :to="h.doc.path" class="font-display text-xl leading-snug underline-offset-4 hover:text-orange hover:underline">
            {{ h.doc.title }}
          </NuxtLink>
          <p v-if="h.doc.excerpt" class="mt-1 line-clamp-2 max-w-[70ch] text-muted-foreground">{{ h.doc.excerpt }}</p>
          <div class="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
            <time v-if="h.doc.date" :datetime="h.doc.date" class="text-sm text-muted-foreground">{{ formatDate(h.doc.date) }}</time>
            <Badge v-for="t in h.doc.terms" :key="t" variant="secondary" class="rounded-full">{{ t }}</Badge>
          </div>
        </li>
      </ul>
    </div>
  </dialog>
</template>

<style scoped>
.search-modal::backdrop {
  background: rgb(17 17 17 / 0.5);
}
.search-modal[open],
.search-modal[open]::backdrop {
  animation: search-in 0.2s ease-out;
}
@keyframes search-in {
  from {
    opacity: 0;
  }
}
@media (prefers-reduced-motion: reduce) {
  .search-modal[open],
  .search-modal[open]::backdrop {
    animation: none;
  }
}
</style>
