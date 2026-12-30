<script setup lang="ts">
// The contact email (Site settings → Contact email), kept from spam bots: the page only holds an
// encoded form (shared/utils/contact.ts). A "Show email address" button decodes it in the browser;
// then it's an email link with a Copy button. Without JavaScript nothing is shown but the note.
import { Check, Copy, Mail } from 'lucide-vue-next'
import { decodeContact } from '#shared/utils/contact'

defineProps<{ /** Smaller, inline (e.g. inside a sentence's line). */ compact?: boolean }>()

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
  <span v-if="settings.contact" class="contact-email inline-flex flex-wrap items-center gap-2">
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
