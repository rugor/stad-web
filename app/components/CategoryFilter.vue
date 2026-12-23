<script setup lang="ts">
// Category filters on the Posts page: choose one or more (posts in any of them show); "All"
// clears the choice. shadcn-vue ToggleGroup, so each filter is a pressed/unpressed button for
// keyboards and screen readers.
import { X } from 'lucide-vue-next'
import type { Category } from '#shared/types/wp'

defineProps<{ categories: Category[] }>()
const chosen = defineModel<string[]>({ required: true })

const pill = 'h-9 rounded-full border-ink/25 bg-white px-4 font-display text-[0.95rem] text-ink hover:border-ink hover:bg-white hover:text-ink data-[state=on]:border-ink data-[state=on]:bg-ink data-[state=on]:text-white'
</script>

<template>
  <div class="flex flex-wrap items-center gap-2">
    <Button
      variant="outline"
      :class="[pill, !chosen.length && 'border-ink bg-ink text-white hover:bg-ink hover:text-white']"
      :aria-pressed="!chosen.length"
      @click="chosen = []"
    >
      All
    </Button>
    <ToggleGroup v-model="chosen" type="multiple" variant="outline" :spacing="2" class="flex flex-wrap gap-2" aria-label="Filter posts by category">
      <ToggleGroupItem v-for="c in categories" :key="c.slug" :value="c.slug" :class="pill">
        {{ c.name }}
        <X v-if="chosen.includes(c.slug)" class="size-3.5" aria-hidden="true" />
      </ToggleGroupItem>
    </ToggleGroup>
  </div>
</template>
