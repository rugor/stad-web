// Names and sizes shared by the build (build/routes.ts, no Nuxt runtime) and the app.

/** WordPress pages with their own route, by slug (created by cms/scripts/post-sync.sh). */
export const PAGE_SLUGS = {
  home: 'home', // the front page: "/"
  support: 'support', // "/support/"
} as const

/** Posts on the Posts page before "Load more" (all are in the HTML). */
export const PER_PAGE = { posts: 12 } as const

/** Latest posts shown on Home. */
export const HOME_POSTS = 3
