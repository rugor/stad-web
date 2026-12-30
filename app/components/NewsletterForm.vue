<script setup lang="ts">
// The newsletter sign-up (shown above the footer on every page; link to it with #newsletter-form,
// e.g. /#newsletter-form or /posts/#newsletter-form). Addresses are saved in the CMS (Subscribers
// in wp-admin; cms/mu-plugins/stad-headless/subscribe.php). Validation: vee-validate with zod 4
// (shared/utils/newsletter.ts), on submit, then as the visitor corrects the address.
// States, each with a subtle animation (none under reduced motion):
//   idle → sending (button spinner, a line runs under the field) → done (the form folds away, a
//   check mark draws itself, "Sign up another address" resets) or error (message slides in, the
//   field nudges once).
import { useForm } from 'vee-validate'
import { Check, LoaderCircle } from 'lucide-vue-next'
import { newsletterTypedSchema, subscribeErrorMessage, subscribeUrl } from '#shared/utils/newsletter'

const cmsUrl = useRuntimeConfig().public.cmsUrl as string
const route = useRoute()

const { defineField, handleSubmit, errors, resetForm, submitCount } = useForm({
  validationSchema: newsletterTypedSchema,
  initialValues: { email: '' },
})
// Quiet until the first try; then re-checked as the visitor types.
const [email, emailAttrs] = defineField('email', () => ({ validateOnModelUpdate: submitCount.value > 0, validateOnBlur: false }))

type State = 'idle' | 'sending' | 'done' | 'error'
const state = ref<State>('idle')
const serverError = ref('')
const website = ref('') // honeypot: hidden from people, filled in by bots
const nudge = ref(0) // bumped to replay the field's nudge animation
const focusField = () => document.getElementById('newsletter-email')?.focus()
let focusAfterSwap: 'field' | 'again' | null = null
/** After the form ⇄ thank-you swap has finished (out-in): move focus to what's now on screen. */
function onSwapped() {
  if (focusAfterSwap === 'field') focusField()
  else if (focusAfterSwap === 'again') document.getElementById('newsletter-again')?.focus()
  focusAfterSwap = null
}

const message = computed(() => errors.value.email || serverError.value)

const submit = handleSubmit(async (values) => {
  state.value = 'sending'
  serverError.value = ''
  try {
    await $fetch(subscribeUrl(cmsUrl), {
      method: 'POST',
      body: new URLSearchParams({ emailAddress: values.email, source_path: route.path, website: website.value }),
      timeout: 15000,
    })
    focusAfterSwap = 'again'
    state.value = 'done'
  } catch (e) {
    state.value = 'error'
    serverError.value = subscribeErrorMessage((e as { statusCode?: number }).statusCode)
    nudge.value++
    nextTick(focusField)
  }
}, () => {
  nudge.value++
  nextTick(focusField)
})

function reset() {
  resetForm({ values: { email: '' } })
  serverError.value = ''
  focusAfterSwap = 'field'
  state.value = 'idle'
}
</script>

<template>
  <section id="newsletter-form" class="newsletter scroll-mt-(--header-h) border-t border-ink/10 bg-glass" aria-labelledby="newsletter-heading">
    <div class="mx-auto grid max-w-6xl gap-6 px-4 py-12 md:grid-cols-[1fr_1.2fr] md:items-start md:gap-12 md:px-8 md:py-16">
      <div>
        <h2 id="newsletter-heading" class="text-2xl md:text-3xl">Get our newsletter</h2>
        <p class="mt-2 max-w-prose text-muted-foreground">News and updates from the Stadacona Tenants Collective by email. Unsubscribe at any time.</p>
      </div>

      <div class="relative min-h-[7.5rem]">
        <Transition name="nl-swap" mode="out-in" @after-enter="onSwapped">
          <form v-if="state !== 'done'" key="form" novalidate class="space-y-2" @submit="submit">
            <Label for="newsletter-email" class="font-display text-base">Email address</Label>
            <div class="flex flex-col gap-3 sm:flex-row">
              <div :key="nudge" class="relative flex-1" :class="{ 'nl-nudge': nudge > 0 && !!message }">
                <Input
                  id="newsletter-email"
                  v-model="email"
                  v-bind="emailAttrs"
                  type="email"
                  name="email"
                  autocomplete="email"
                  inputmode="email"
                  placeholder="name@example.com"
                  :disabled="state === 'sending'"
                  :aria-invalid="message ? 'true' : undefined"
                  :aria-describedby="message ? 'newsletter-message' : undefined"
                  class="h-12 rounded-none border-ink/30 bg-white px-4 font-display text-base shadow-none focus-visible:border-orange focus-visible:ring-orange/25 aria-invalid:border-orange-dark"
                />
                <!-- Sending: a thin line runs along the bottom of the field. -->
                <span v-if="state === 'sending'" class="nl-progress absolute inset-x-0 bottom-0 h-0.5 overflow-hidden" aria-hidden="true"><span /></span>
              </div>
              <Button type="submit" size="xl" variant="ink" class="h-12 rounded-none font-display sm:w-36" :disabled="state === 'sending'">
                <LoaderCircle v-if="state === 'sending'" class="size-5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                {{ state === 'sending' ? 'Sending' : 'Sign up' }}
              </Button>
            </div>
            <!-- Bots fill every field; people never see this one. -->
            <div class="absolute -left-[9999px] size-px overflow-hidden" aria-hidden="true">
              <label for="newsletter-website">Website</label>
              <input id="newsletter-website" v-model="website" type="text" name="website" tabindex="-1" autocomplete="off">
            </div>
            <Transition name="nl-msg">
              <p v-if="message" id="newsletter-message" role="alert" class="font-display text-sm text-orange-dark">{{ message }}</p>
            </Transition>
          </form>

          <div v-else key="done" class="flex items-start gap-4" role="status">
            <span class="nl-check grid size-11 shrink-0 place-items-center rounded-full bg-ink text-white">
              <Check class="size-6" aria-hidden="true" />
            </span>
            <div>
              <p class="font-display text-xl">You’re on the list. Thank you!</p>
              <p class="mt-1 text-muted-foreground">We’ll email you news and updates. Every email has a link to unsubscribe.</p>
              <button id="newsletter-again" type="button" class="mt-3 font-display text-sm underline underline-offset-4 hover:text-orange" @click="reset">
                Sign up another address
              </button>
            </div>
          </div>
        </Transition>
      </div>
    </div>
  </section>
</template>

<style scoped>
/* Form ⇄ thank-you: fade with a small lift. */
.nl-swap-enter-active,
.nl-swap-leave-active {
  transition: opacity 0.25s ease, transform 0.25s ease;
}
.nl-swap-enter-from {
  opacity: 0;
  transform: translateY(6px);
}
.nl-swap-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}

/* Error message: slides down into place. */
.nl-msg-enter-active {
  transition: opacity 0.2s ease, transform 0.2s ease;
}
.nl-msg-enter-from {
  opacity: 0;
  transform: translateY(-4px);
}

/* The field nudges once when something is wrong. */
.nl-nudge {
  animation: nl-nudge 0.32s ease;
}
@keyframes nl-nudge {
  20% { transform: translateX(-4px); }
  45% { transform: translateX(3px); }
  70% { transform: translateX(-2px); }
}

/* Sending: a segment of orange runs along the field's bottom edge. */
.nl-progress > span {
  position: absolute;
  inset-block: 0;
  width: 35%;
  background: var(--stad-orange);
  animation: nl-run 1s ease-in-out infinite;
}
@keyframes nl-run {
  from { left: -35%; }
  to { left: 100%; }
}

/* Done: the circle pops in and the check draws itself. */
.nl-check {
  animation: nl-pop 0.35s cubic-bezier(0.2, 0.9, 0.3, 1.3);
}
.nl-check :deep(path) {
  stroke-dasharray: 24;
  stroke-dashoffset: 24;
  animation: nl-draw 0.35s 0.15s ease-out forwards;
}
@keyframes nl-pop {
  from { transform: scale(0.6); opacity: 0; }
}
@keyframes nl-draw {
  to { stroke-dashoffset: 0; }
}

@media (prefers-reduced-motion: reduce) {
  .nl-swap-enter-active,
  .nl-swap-leave-active,
  .nl-msg-enter-active {
    transition: none;
  }
  .nl-nudge,
  .nl-check,
  .nl-progress > span {
    animation: none;
  }
  .nl-check :deep(path) {
    animation: none;
    stroke-dashoffset: 0;
  }
  .nl-progress > span {
    left: 0;
    width: 100%;
  }
}
</style>
