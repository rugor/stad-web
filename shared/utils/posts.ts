// The Posts page's category filter (unit-tested in test/unit/posts.test.ts).
import type { Category, PostSummary } from '../types/wp'

/**
 * Posts in ANY of the chosen categories, in their order (newest first); every post when none is
 * chosen. Unknown slugs (a category emptied since the page was built) are ignored.
 */
export function filterPosts<T extends Pick<PostSummary, 'categories'>>(posts: T[], chosen: string[], known: Category[]): T[] {
  const valid = new Set(known.map((c) => c.slug))
  const want = new Set(chosen.filter((s) => valid.has(s)))
  return want.size ? posts.filter((p) => p.categories.some((c) => want.has(c.slug))) : posts
}
