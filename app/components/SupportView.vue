<script setup lang="ts">
// Support (pages/support.vue and /preview/): the page's text, then one card per link from the
// Support page's "Support links" (petition, contact …), then "Contact us" (the contact email).
import { ArrowUpRight } from 'lucide-vue-next'
import type { PageDetail } from '#shared/types/wp'

defineProps<{ page: PageDetail }>()

const { data: settings } = await useSettings()
</script>

<template>
  <div>
    <section class="bg-orange text-ink">
      <!-- The header's grid: the title lines up with the logo. -->
      <div class="mx-auto max-w-6xl px-4 py-12 md:px-8 md:py-16">
        <h1 class="text-4xl uppercase md:text-6xl">{{ page.title }}</h1>
      </div>
    </section>
    <!-- On the header's grid: from the logo's left edge to the search button's right edge. -->
    <div class="mx-auto max-w-6xl px-4 py-10 md:px-8 md:py-16">
      <div class="space-y-12">
      <ContentHtml v-if="page.contentHtml.trim()" :html="page.contentHtml" />
      <ul v-if="page.links.length" class="grid gap-4 sm:grid-cols-2">
        <li v-for="l in page.links" :key="l.url + l.label">
          <Card class="group relative h-full gap-3 py-5 transition-shadow hover:shadow-md focus-within:ring-2 focus-within:ring-ring">
            <CardHeader>
              <h2 data-slot="card-title" class="flex items-start justify-between gap-3 font-display text-xl">
                <a v-if="l.external" :href="l.url" target="_blank" rel="noopener" class="after:absolute after:inset-0 focus-visible:outline-none group-hover:text-orange">{{ l.label }}</a>
                <NuxtLink v-else :to="l.url" class="after:absolute after:inset-0 focus-visible:outline-none group-hover:text-orange">{{ l.label }}</NuxtLink>
                <ArrowUpRight class="size-5 shrink-0 text-orange" aria-hidden="true" />
              </h2>
            </CardHeader>
            <CardContent v-if="l.description">
              <p class="text-muted-foreground">{{ l.description }}</p>
            </CardContent>
          </Card>
        </li>
      </ul>
      <!-- Contact (Site settings → Contact email); hidden from scrapers until clicked. -->
      <section v-if="settings.contact" aria-labelledby="contact-heading" class="space-y-3">
        <h2 id="contact-heading" class="text-2xl md:text-3xl">Contact us</h2>
        <p class="text-muted-foreground">Questions, press, or want to get involved? Email the collective.</p>
        <ContactEmail />
      </section>
      </div>
    </div>
  </div>
</template>
