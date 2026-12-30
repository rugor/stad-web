<script setup lang="ts">
// The email form behind the newsletter sign-up (NewsletterForm.vue) and the unsubscribe form on
// /unsubscribe/: one address, checked with vee-validate and zod 4 (shared/utils/newsletter.ts) on
// submit and then as it's corrected, then POSTed to the CMS (cms/mu-plugins/stad-headless/subscribe.php).
// States, each with a subtle animation (none under reduced motion):
//   idle → sending (button spinner, a line runs under the field) → done (the form folds away, a
//   check mark draws itself, a link resets it) or error (message slides in, the field nudges once).
import { useForm } from 'vee-validate'
import { Check, LoaderCircle } from 'lucide-vue-next'
import { newsletterTypedSchema, subscribeErrorMessage } from '#shared/utils/newsletter'

const props = defineProps<{
  /** Prefix for the fields' ids (unique on the page). */
  id: string
  /** The CMS route to POST to. */
  url: string
  /** What the form does, for the failure message ("signed up", "unsubscribed"). */
  done: string
  buttonLabel: string
  sendingLabel: string
  doneTitle: string
  doneText: string
  againLabel: string
}>()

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
const focusField = () => document.getElementById(`${props.id}-email`)?.focus()
let focusAfterSwap: 'field' | 'again' | null = null
/** After the form ⇄ done swap has finished (out-in): move focus to what's now on screen. */
function onSwapped() {
  if (focusAfterSwap === 'field') focusField()
  else if (focusAfterSwap === 'again') document.getElementById(`${props.id}-again`)?.focus()
  focusAfterSwap = null
}

const message = computed(() => errors.value.email || serverError.value)

const submit = handleSubmit(async (values) => {
  state.value = 'sending'
  serverError.value = ''
  try {
    await $fetch(props.url, {
      method: 'POST',
      body: new URLSearchParams({ emailAddress: values.email, source_path: route.path, website: website.value }),
      timeout: 15000,
    })
    focusAfterSwap = 'again'
    state.value = 'done'
  } catch (e) {
    state.value = 'error'
    serverError.value = subscribeErrorMessage((e as { statusCode?: number }).statusCode, props.done)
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
  <div class="relative min-h-[7.5rem]">
    <Transition name="nl-swap" mode="out-in" @after-enter="onSwapped">
      <form v-if="state !== 'done'" key="form" novalidate class="space-y-2" @submit="submit">
        <Label :for="`${id}-email`" class="font-display text-base">Email address</Label>
        <div class="flex flex-col gap-3 sm:flex-row">
          <div :key="nudge" class="relative flex-1" :class="{ 'nl-nudge': nudge > 0 && !!message }">
            <Input
              :id="`${id}-email`"
              v-model="email"
              v-bind="emailAttrs"
              type="email"
              name="email"
              autocomplete="email"
              inputmode="email"
              placeholder="name@example.com"
              :disabled="state === 'sending'"
              :aria-invalid="message ? 'true' : undefined"
              :aria-describedby="message ? `${id}-message` : undefined"
              class="h-12 rounded-none border-ink/30 bg-white px-4 font-display text-base shadow-none focus-visible:border-orange focus-visible:ring-orange/25 aria-invalid:border-orange-dark"
            />
            <!-- Sending: a thin line runs along the bottom of the field. -->
            <span v-if="state === 'sending'" class="nl-progress absolute inset-x-0 bottom-0 h-0.5 overflow-hidden" aria-hidden="true"><span /></span>
          </div>
          <Button type="submit" size="xl" variant="ink" class="h-12 rounded-none font-display sm:w-36" :disabled="state === 'sending'">
            <LoaderCircle v-if="state === 'sending'" class="size-5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
            {{ state === 'sending' ? sendingLabel : buttonLabel }}
          </Button>
        </div>
        <!-- Bots fill every field; people never see this one. -->
        <div class="absolute -left-[9999px] size-px overflow-hidden" aria-hidden="true">
          <label :for="`${id}-website`">Website</label>
          <input :id="`${id}-website`" v-model="website" type="text" name="website" tabindex="-1" autocomplete="off">
        </div>
        <Transition name="nl-msg">
          <p v-if="message" :id="`${id}-message`" role="alert" class="font-display text-sm text-orange-dark">{{ message }}</p>
        </Transition>
      </form>

      <div v-else key="done" class="flex items-start gap-4" role="status">
        <span class="nl-check grid size-11 shrink-0 place-items-center rounded-full bg-ink text-white">
          <Check class="size-6" aria-hidden="true" />
        </span>
        <div>
          <p class="font-display text-xl">{{ doneTitle }}</p>
          <p class="mt-1 text-muted-foreground">{{ doneText }}</p>
          <button :id="`${id}-again`" type="button" class="mt-3 font-display text-sm underline underline-offset-4 hover:text-orange" @click="reset">
            {{ againLabel }}
          </button>
        </div>
      </div>
    </Transition>
  </div>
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
