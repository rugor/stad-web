import { describe, expect, it } from 'vitest'
import { search, type SearchDoc } from '../../shared/utils/search'

const doc = (path: string, title: string, extra: Partial<SearchDoc> = {}): SearchDoc =>
  ({ kind: 'post', path, title, excerpt: '', meta: '', terms: [], ...extra })

describe('search', () => {
  const docs = [
    doc('/posts/a/', 'Eviction notices on Melville', { date: '2026-12-01', meta: 'News' }),
    doc('/posts/b/', 'Our landlord in court', { date: '2026-12-20', excerpt: 'The eviction was rejected' }),
    doc('/support/', 'Support', { kind: 'page', terms: ['Page'] }),
  ]
  it('needs every word, ranks title hits first, ignores accents and case', () => {
    expect(search('EVICTION', docs).map((h) => h.doc.path)).toEqual(['/posts/a/', '/posts/b/'])
    expect(search('eviction court', docs).map((h) => h.doc.path)).toEqual(['/posts/b/'])
    expect(search('évíction news', docs).map((h) => h.doc.path)).toEqual(['/posts/a/'])
  })
  it('matches body text by path, and ignores one-letter queries', () => {
    expect(search('petition', docs, { '/support/': 'Sign the petition' }).map((h) => h.doc.path)).toEqual(['/support/'])
    expect(search('a', docs)).toEqual([])
  })
})
