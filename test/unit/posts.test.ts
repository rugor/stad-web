import { describe, expect, it } from 'vitest'
import { filterPosts } from '../../shared/utils/posts'

const cat = (slug: string) => ({ slug, name: slug })
const known = [cat('news'), cat('events'), cat('press')]
const posts = [
  { slug: 'a', categories: [cat('news')] },
  { slug: 'b', categories: [cat('events'), cat('press')] },
  { slug: 'c', categories: [] },
]
const slugs = (l: { slug: string }[]) => l.map((p) => p.slug)

describe('filterPosts', () => {
  it('shows every post when no category is chosen', () => {
    expect(slugs(filterPosts(posts, [], known))).toEqual(['a', 'b', 'c'])
  })
  it('keeps posts in ANY chosen category, in order', () => {
    expect(slugs(filterPosts(posts, ['press'], known))).toEqual(['b'])
    expect(slugs(filterPosts(posts, ['news', 'events'], known))).toEqual(['a', 'b'])
  })
  it('ignores categories that no longer exist', () => {
    expect(slugs(filterPosts(posts, ['gone'], known))).toEqual(['a', 'b', 'c'])
  })
})
