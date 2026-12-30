<script setup lang="ts">
// The newsletter sign-up (shown above the footer on every page; link to it with #newsletter-form,
// e.g. /#newsletter-form or /posts/#newsletter-form). Addresses are saved in the CMS (Subscribers
// in wp-admin). The form itself, its checks and animations: EmailForm.vue.
import { subscribeUrl } from '#shared/utils/newsletter'

const cmsUrl = useRuntimeConfig().public.cmsUrl as string
</script>

<template>
  <section id="newsletter-form" class="newsletter scroll-mt-(--header-h) border-t border-ink/10 bg-glass" aria-labelledby="newsletter-heading">
    <div class="mx-auto grid max-w-6xl gap-6 px-4 py-12 md:grid-cols-[1fr_1.2fr] md:items-start md:gap-12 md:px-8 md:py-16">
      <div>
        <h2 id="newsletter-heading" class="text-2xl md:text-3xl">Get our newsletter</h2>
        <p class="mt-2 max-w-prose text-muted-foreground">News and updates from the Stadacona Tenants Collective by email. Unsubscribe at any time.</p>
      </div>

      <EmailForm
        id="newsletter"
        :url="subscribeUrl(cmsUrl)"
        done="signed up"
        button-label="Sign up"
        sending-label="Sending"
        done-title="You’re on the list. Thank you!"
        done-text="We’ll email you news and updates. Every email has a link to unsubscribe."
        again-label="Sign up another address"
      />
    </div>
  </section>
</template>
