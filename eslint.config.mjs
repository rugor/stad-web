// @ts-check
import withNuxt from './.nuxt/eslint.config.mjs'

export default withNuxt(
  {
    ignores: ['.output/**', 'public/**'],
  },
  {
    // shadcn-vue components, as the CLI writes them (updated with `npx shadcn-vue add`).
    files: ['app/components/ui/**'],
    rules: { 'vue/require-default-prop': 'off' },
  },
  {
    // Body HTML comes from the site's own CMS at build time (editors are trusted).
    rules: { 'vue/no-v-html': 'off' },
  },
)
