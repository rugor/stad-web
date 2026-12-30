<script setup lang="ts">
// Newsletter emails link here: /unsubscribe/?t=<token> (one token per subscriber, made by the CMS;
// ported from reissue.pub). Opening the link changes nothing (mail scanners open links): the reader
// confirms with the button, which POSTs the token to the CMS. The address then moves to the
// Unsubscribed list (kept, so it's never emailed again). Prerendered as an empty shell; the token
// is read in the browser. Never indexed, not in the sitemap.
import { Check, LoaderCircle } from 'lucide-vue-next'
import { unsubscribeUrl } from '#shared/utils/newsletter'

useSeoMeta({ title: 'Unsubscribe', robots: 'noindex, nofollow' })

const cmsUrl = useRuntimeConfig().public.cmsUrl as string
type State = 'loading' | 'missing' | 'ready' | 'sending' | 'done' | 'error'
const state = ref<State>('loading')
let token = ''

// Read after the app has started: during hydration the router briefly shows the bare /unsubscribe/.
onNuxtReady(() => {
  token = (new URLSearchParams(window.location.search).get('t') ?? '').trim()
  state.value = /^[0-9a-f]{48}$/i.test(token) ? 'ready' : 'missing'
})

async function confirm() {
  state.value = 'sending'
  try {
    await $fetch(unsubscribeUrl(cmsUrl), { method: 'POST', body: new URLSearchParams({ token }), timeout: 15000 })
    state.value = 'done'
  } catch {
    state.value = 'error'
  }
}
</script>

<template>
  <div>
    <section class="bg-orange text-ink">
      <div class="mx-auto max-w-3xl px-4 py-12 md:py-16">
        <h1 class="text-4xl uppercase md:text-6xl">Unsubscribe</h1>
      </div>
    </section>
    <div class="mx-auto min-h-[30vh] max-w-3xl px-4 py-10 md:py-16" aria-live="polite">
      <Transition name="fade" mode="out-in">
        <div v-if="state === 'ready' || state === 'sending' || state === 'error'" key="ask" class="space-y-4">
          <p class="text-lg">Stop getting the Stadacona Tenants Collective newsletter?</p>
          <Button size="xl" variant="ink" class="rounded-none font-display" :disabled="state === 'sending'" @click="confirm">
            <LoaderCircle v-if="state === 'sending'" class="size-5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
            {{ state === 'sending' ? 'Unsubscribing' : 'Unsubscribe' }}
          </Button>
          <p v-if="state === 'error'" role="alert" class="font-display text-sm text-orange-dark">
            Something went wrong. Please try again in a moment, or message us on Instagram and we’ll take you off the list.
          </p>
        </div>
        <div v-else-if="state === 'done'" key="done" class="flex items-start gap-4">
          <span class="grid size-11 shrink-0 place-items-center rounded-full bg-ink text-white"><Check class="size-6" aria-hidden="true" /></span>
          <p class="text-lg">You’re unsubscribed. You won’t get our newsletter any more. Changed your mind? <NuxtLink to="/#newsletter-form" class="underline underline-offset-4 hover:text-orange">Sign up again</NuxtLink>.</p>
        </div>
        <p v-else-if="state === 'missing'" key="missing" class="text-lg">
          This page takes you off our newsletter. Please use the unsubscribe link at the bottom of any newsletter email.
        </p>
      </Transition>
    </div>
  </div>
</template>

<style scoped>
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.2s ease;
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
@media (prefers-reduced-motion: reduce) {
  .fade-enter-active,
  .fade-leave-active {
    transition: none;
  }
}
</style>
