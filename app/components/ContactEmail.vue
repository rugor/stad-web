<script setup lang="ts">
// The contact email (Site settings → Contact email), kept from spam bots: the page only holds an
// encoded form (shared/utils/contact.ts). A "Show email address" button decodes it in the browser;
// then it's an email link with a Copy button. Without JavaScript nothing is shown but the note.
import { Check, Copy, Mail } from 'lucide-vue-next'
import { decodeContact } from '#shared/utils/contact'

defineProps<{
  /** Smaller, inline (e.g. inside a sentence's line). */ compact?: boolean
  /** In the dark footer, styled like the social links beside it. */ footer?: boolean
}>()

const { data: settings } = await useSettings()
const email = ref('')
const copied = ref(false)
const link = ref<HTMLAnchorElement | null>(null)

function reveal() {
  email.value = decodeContact(settings.value.contact)
  nextTick(() => link.value?.focus())
}

async function copy() {
  try {
    await navigator.clipboard.writeText(email.value)
    copied.value = true
    setTimeout(() => (copied.value = false), 2000)
  } catch { /* the address is on screen to copy by hand */ }
}
</script>

<template>
  <!-- Footer: a link-styled row like the social links (icon size-5, white/80). -->
  <span v-if="settings.contact && footer" class="contact-email inline-flex flex-wrap items-center gap-x-3 gap-y-1">
    <button v-if="!email" type="button" class="inline-flex cursor-pointer items-center gap-2 underline-offset-4 hover:text-white hover:underline" @click="reveal">
      <Mail class="size-5 shrink-0" aria-hidden="true" /> Show email address
    </button>
    <template v-else>
      <a ref="link" :href="`mailto:${email}`" class="inline-flex items-center gap-2 break-all underline-offset-4 hover:text-white hover:underline">
        <Mail class="size-5 shrink-0" aria-hidden="true" />{{ email }}
      </a>
      <button type="button" class="inline-flex cursor-pointer items-center gap-1 text-xs text-white/60 hover:text-white" :aria-label="copied ? 'Copied' : 'Copy email address'" @click="copy">
        <Check v-if="copied" class="size-3.5" aria-hidden="true" /><Copy v-else class="size-3.5" aria-hidden="true" />
        {{ copied ? 'Copied' : 'Copy' }}
      </button>
    </template>
  </span>
  <span v-else-if="settings.contact" class="contact-email inline-flex flex-wrap items-center gap-2">
    <Button v-if="!email" type="button" variant="white" :size="compact ? 'sm' : 'lg'" class="rounded-none font-display" @click="reveal">
      <Mail class="size-4" aria-hidden="true" /> Show email address
    </Button>
    <template v-else>
      <a ref="link" :href="`mailto:${email}`" class="font-display break-all underline underline-offset-4 hover:text-orange">{{ email }}</a>
      <Button type="button" variant="ghost" size="sm" class="text-ink hover:bg-ink/10" :aria-label="copied ? 'Copied' : 'Copy email address'" @click="copy">
        <Check v-if="copied" class="size-4" aria-hidden="true" /><Copy v-else class="size-4" aria-hidden="true" />
        <span class="text-xs">{{ copied ? 'Copied' : 'Copy' }}</span>
      </Button>
    </template>
  </span>
</template>
