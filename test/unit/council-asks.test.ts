import { describe, expect, it } from 'vitest'
import type { WpPage } from '../../shared/types/wp'
import { DEFAULT_ASKS_HEADING, pageDetail } from '../../shared/cms/load'

// Home's "What we're asking Council" cards (fields.php council_*; HomeView.vue).
const lk = { media: new Map(), categories: new Map() }
const page = (fields: object) => ({ id: 4, slug: 'home', title: { rendered: 'Home' }, content: { rendered: '' }, fields } as unknown as WpPage)
const ASKS = [{ title: ' Close the loophole ', text: 'Stop it. ' }, { title: 'No hotel here', text: '' }, { title: '', text: 'no title: left out' }]

describe('council asks', () => {
  it('cards in order, trimmed; untitled ones left out; the default heading', () => {
    expect(pageDetail(page({ council_show: true, council_asks: ASKS }), 'https://cms.example', lk).asks).toEqual({
      heading: DEFAULT_ASKS_HEADING,
      items: [{ title: 'Close the loophole', text: 'Stop it.' }, { title: 'No hotel here', text: '' }],
    })
  })
  it('the editor\'s heading; shown when the switch was never saved (null)', () => {
    expect(pageDetail(page({ council_show: null, council_heading: 'Our asks', council_asks: ASKS }), 'https://cms.example', lk).asks?.heading).toBe('Our asks')
  })
  it('hidden when switched off, or without cards', () => {
    expect(pageDetail(page({ council_show: false, council_asks: ASKS }), 'https://cms.example', lk).asks).toBeNull()
    expect(pageDetail(page({ council_show: true, council_asks: false }), 'https://cms.example', lk).asks).toBeNull()
  })
})
