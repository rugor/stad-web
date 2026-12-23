<script setup lang="ts">
import type { NuxtError } from '#app'

const props = defineProps<{ error: NuxtError }>()
const notFound = computed(() => props.error.statusCode === 404)
useSeoMeta({ title: () => (notFound.value ? 'Page not found' : 'Error'), robots: 'noindex' })
usePageClass('error404')
</script>

<template>
  <NuxtLayout>
    <section class="mx-auto max-w-3xl px-4 py-20 text-center">
      <h1 class="mb-4 text-3xl md:text-5xl">{{ notFound ? 'Page not found' : 'Something went wrong' }}</h1>
      <p class="mb-8 text-muted-foreground">{{ notFound ? 'Nothing is at this address.' : 'Please try again in a moment.' }}</p>
      <Button as-child size="lg"><NuxtLink to="/" rel="home">Go to Home</NuxtLink></Button>
    </section>
  </NuxtLayout>
</template>
