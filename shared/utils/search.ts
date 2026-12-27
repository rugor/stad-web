// Site-wide search over a build-time index (ported from reissue-web). Split so opening search is cheap:
//   /search-index.json  titles, excerpts, categories (loaded when search first opens)
//   /search-body.json   plain-text bodies (loaded once the visitor starts typing)

export interface SearchDoc {
  kind: 'post' | 'page'
  /** Its address on the site, e.g. "/posts/our-letter/" or "/support/". Also the key in SearchBodies. */
  path: string
  title: string
  excerpt: string
  /** Extra matchable text (categories). */
  meta: string
  date?: string
  /** Shown as tags under a result (a post's categories, or "Page"). */
  terms: string[]
}

export type SearchBodies = Record<string, string> // path → plain text

export interface SearchHit {
  doc: SearchDoc
  score: number
}

/** Lowercase + strip accents so "Québec" matches "quebec". */
export function fold(s: string): string {
  return s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
}

/**
 * Every query word must appear somewhere in the doc (AND). Score favours title hits,
 * then excerpt/categories, then body. Ties break newest first (pages last).
 */
export function search(query: string, docs: SearchDoc[], bodies: SearchBodies = {}, limit = 30): SearchHit[] {
  const terms = fold(query).split(/\s+/).filter((t) => t.length > 1)
  if (!terms.length) return []
  const hits: SearchHit[] = []
  for (const doc of docs) {
    const title = fold(doc.title)
    const rest = fold(`${doc.excerpt} ${doc.meta}`)
    const body = fold(bodies[doc.path] ?? '')
    let score = 0
    let all = true
    for (const t of terms) {
      if (title.includes(t)) score += 10
      else if (rest.includes(t)) score += 4
      else if (body.includes(t)) score += 1
      else {
        all = false
        break
      }
    }
    if (all) hits.push({ doc, score })
  }
  return hits
    .sort((a, b) => b.score - a.score || (b.doc.date ?? '').localeCompare(a.doc.date ?? ''))
    .slice(0, limit)
}
