// TEMPORARY, dev only: compare colour options for WCAG AA contrast (assets/css/contrast-preview.css).
// ?contrast=white|large|brighter (remembered for the tab), or the buttons bottom-left. Remove once chosen.
import '~/assets/css/contrast-preview.css'

const OPTIONS: [string, string][] = [['', 'Now'], ['white', 'A: white text'], ['large', 'B: larger text'], ['brighter', 'C: brighter orange']]

export default defineNuxtPlugin(() => {
  if (!import.meta.dev) return
  const html = document.documentElement
  const set = (v: string) => {
    if (v) html.dataset.contrast = v
    else delete html.dataset.contrast
    try { sessionStorage.setItem('contrast', v) } catch { /* private mode */ }
    bar.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === v)))
  }
  const bar = document.createElement('div')
  bar.setAttribute('role', 'group')
  bar.setAttribute('aria-label', 'Contrast options (dev)')
  bar.style.cssText = 'position:fixed;left:12px;bottom:12px;z-index:60;display:flex;gap:4px;padding:4px;border-radius:8px;background:#111;font:500 12px system-ui;box-shadow:0 4px 14px rgb(0 0 0/.3)'
  for (const [v, label] of OPTIONS) {
    const b = document.createElement('button')
    b.type = 'button'
    b.dataset.v = v
    b.textContent = label
    b.style.cssText = 'padding:6px 10px;border-radius:5px;color:#fff;background:transparent;cursor:pointer'
    b.addEventListener('click', () => set(v))
    bar.append(b)
  }
  const style = document.createElement('style')
  style.textContent = '[aria-label="Contrast options (dev)"] button[aria-pressed=true]{background:#e74314!important}'
  document.head.append(style)
  document.body.append(bar)
  let start = new URLSearchParams(location.search).get('contrast')
  if (start === null) try { start = sessionStorage.getItem('contrast') } catch { start = '' }
  set(start ?? '')
})
