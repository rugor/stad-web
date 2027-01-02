// Post-build gate. Run after `nuxt generate`; exits non-zero (blocking deploy) when the
// static output is incomplete or has SEO problems. 
//
//   node scripts/verify-build.mjs [--cms https://cms.stadaconatenants.ca] [--out .output/public]

import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'

const args = process.argv.slice(2)
const arg = (f, d) => (args.includes(f) ? args[args.indexOf(f) + 1] : d)
const CMS = (arg('--cms', process.env.NUXT_PUBLIC_CMS_URL || 'https://cms.stadaconatenants.ca')).replace(/\/$/, '')
const OUT = arg('--out', '.output/public')
const SITE = 'https://stadaconatenants.ca'

const errors = []
const warnings = []
const fail = (m) => errors.push(m)
const warn = (m) => warnings.push(m)

// ---- 1. Every CMS item has a page ----
async function items(type) {
  const all = []
  for (let page = 1; ; page++) {
    const res = await fetch(`${CMS}/wp-json/wp/v2/${type}?per_page=100&page=${page}&_fields=id,slug,seo_noindex`)
    if (!res.ok) throw new Error(`${type}: HTTP ${res.status}`)
    all.push(...(await res.json()))
    if (page >= Number(res.headers.get('x-wp-totalpages') || 1)) break
  }
  return all
}
// Home and Support have their own routes (shared/cms/ids.ts); Home is "/".
const SPECIAL = new Set(['home', 'support'])
const [posts, wpPages] = await Promise.all([items('posts'), items('pages')])
const expected = [
  '/', '/posts/', '/support/',
  ...posts.map((x) => `/posts/${x.slug}/`),
  ...wpPages.filter((x) => !SPECIAL.has(x.slug)).map((x) => `/${x.slug}/`),
]
// Hidden from search engines in Yoast (Home never is): noindex meta, not in the sitemap.
const hidden = new Set([
  ...posts.filter((x) => x.seo_noindex).map((x) => `/posts/${x.slug}/`),
  ...wpPages.filter((x) => x.seo_noindex && x.slug !== 'home').map((x) => `/${x.slug}/`),
])
const dec = (s) => { try { return decodeURI(s) } catch { return s } }
for (const route of expected) {
  if (!existsSync(join(OUT, dec(route), 'index.html'))) fail(`missing page for ${route}`)
}
// The Home page's WordPress slug must not become a page of its own.
if (existsSync(join(OUT, 'home', 'index.html'))) fail('Home page built twice: /home/')

// ---- 2. Required files ----
for (const f of ['404.html', 'robots.txt', 'sitemap.xml', 'logo.png', 'window.webp', 'window-heart.webp', 'og-default.jpg', 'search-index.json', 'search-body.json', 'unsubscribe/index.html', 'favicon.ico', 'favicon-32x32.png', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'site.webmanifest']) {
  if (!existsSync(join(OUT, f))) fail(`missing ${f}`)
}
// Staging builds (NUXT_PUBLIC_NOINDEX=true) must block all crawlers; the sitemap module
// then intentionally omits every disallowed page, so coverage is only checked for production.
const NOINDEX = process.env.NUXT_PUBLIC_NOINDEX === 'true'
const robots = existsSync(join(OUT, 'robots.txt')) ? readFileSync(join(OUT, 'robots.txt'), 'utf8') : ''
if (NOINDEX && !/^Disallow: \/\s*$/m.test(robots)) fail('noindex build: robots.txt must contain "Disallow: /"')
if (!NOINDEX && /^Disallow: \/\s*$/m.test(robots)) fail('production build: robots.txt blocks the whole site (was NUXT_PUBLIC_NOINDEX set by mistake?)')
const sitemap = existsSync(join(OUT, 'sitemap.xml')) ? readFileSync(join(OUT, 'sitemap.xml'), 'utf8') : ''
const sitemapAll = sitemap.includes('<sitemapindex')
  ? readdirSync(join(OUT, '__sitemap__')).map((f) => readFileSync(join(OUT, '__sitemap__', f), 'utf8')).join('')
  : sitemap
const locs = new Set([...sitemapAll.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => dec(m[1])))
for (const route of NOINDEX ? [] : expected) {
  const listed = locs.has(dec(`${SITE}${route}`))
  if (hidden.has(route) ? listed : !listed) fail(hidden.has(route) ? `sitemap lists ${route}, hidden from search engines in Yoast` : `sitemap lacks ${route}`)
}
for (const p of ['/preview/', '/unsubscribe/']) if (sitemapAll.includes(p)) fail(`sitemap must not include ${p}`)

// ---- Contact email: never in the built files as plain text (spam bots read them) ----
{
  const res = await fetch(`${CMS}/wp-json/stad/v1/settings`).catch(() => null)
  const enc = res?.ok ? (await res.json()).contact : ''
  if (enc) {
    const email = Buffer.from(enc, 'base64').toString('utf8').split('').reverse().join('')
    const leaks = []
    const walk = (dir) => { for (const n of readdirSync(dir)) { const p = join(dir, n); if (statSync(p).isDirectory()) walk(p); else if (/\.(html|json|js|txt|xml)$/.test(n) && readFileSync(p, 'utf8').includes(email)) leaks.push(relative(OUT, p)) } }
    walk(OUT)
    if (leaks.length) fail(`contact email in plain text in: ${leaks.slice(0, 5).join(', ')}`)
  }
}

// ---- 3. Per-page SEO checks (every built page) ----
function* htmlFiles(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) {
      if (name === '_nuxt' || name === 'assets' || name === '__sitemap__') continue
      yield* htmlFiles(p)
    } else if (name === 'index.html') yield p
  }
}
const pick = (html, re) => re.exec(html)?.[1]?.trim() ?? ''
let pages = 0
for (const file of htmlFiles(OUT)) {
  pages++
  const route = '/' + relative(OUT, file).replace(/index\.html$/, '')
  const html = readFileSync(file, 'utf8')
  const head = pick(html, /<head>([\s\S]*?)<\/head>/i)
  const title = pick(html, /<title>([\s\S]*?)<\/title>/i)
  const desc = pick(html, /<meta name="description" content="([^"]*)"/i)
  const canonical = pick(html, /<link rel="canonical" href="([^"]*)"/i)
  const body = pick(html, /<div id="__nuxt">([\s\S]*?)<\/div><div id="teleports">/i).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()

  if (route === '/preview/' || route === '/unsubscribe/') {
    if (!/<meta name="robots" content="[^"]*noindex/i.test(head)) fail(`${route}: missing robots noindex`)
    continue
  }
  if (!title) fail(`${route}: no <title>`)
  if (/&amp;#\d+;|&#\d+;/.test(title)) fail(`${route}: undecoded entity in <title>: ${title}`)
  if (!desc) fail(`${route}: no meta description`)
  if (/lorem ipsum/i.test(desc)) warn(`${route}: placeholder (Lorem ipsum) meta description`)
  // Videos show their cover with blur-up like every photo (video.php makes the cover on upload).
  // Each video tile's own markup (from its match), not the first place its URL appears.
  for (const m of html.matchAll(/<span class="video-wrap"[^>]*data-video-src="([^"]+)"/g)) {
    if (!/^[^>]*>\s*<span class="lqip-wrap[\s"]/.test(html.slice(m.index + m[0].length))) warn(`${route}: video without a cover/blur-up (run wp stad video-posters): ${m[1]}`)
  }
  if (!/<meta property="og:image" content="https:\/\//.test(head)) fail(`${route}: no og:image`)
  if (dec(canonical) !== dec(`${SITE}${route}`)) fail(`${route}: canonical is "${canonical}", expected ${SITE}${route}`)
  if (body.length < 20) fail(`${route}: body has only ${body.length} chars of text`)
  // No CMS host in <head>/JSON-LD except media
  const cmsLeak = head.match(/https?:\/\/cms\.stadaconatenants\.ca(?!\/wp-content\/uploads\/)[^"'\s<]*/g)
  if (cmsLeak) fail(`${route}: CMS host in <head>: ${cmsLeak[0]}`)
  if (/localhost|\.local\//.test(head)) fail(`${route}: dev host in <head>`)
  const robotsMeta = pick(head, /<meta name="robots" content="([^"]*)"/i)
  if (!NOINDEX && hidden.has(route) !== /noindex/.test(robotsMeta)) fail(`${route}: robots meta "${robotsMeta}" but Yoast says ${hidden.has(route) ? 'hidden' : 'visible'}`)
  // Yoast's JSON-LD: valid, pointing at this page, no author archives or site search.
  const ld = pick(head, /<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/i)
  if (ld) {
    try { JSON.parse(ld) } catch { fail(`${route}: JSON-LD is not valid JSON`) }
    if (/\/author\/|SearchAction/.test(ld)) fail(`${route}: JSON-LD has an author archive or SearchAction`)
    if (!ld.includes(`"${SITE}${route}`)) warn(`${route}: JSON-LD doesn't mention the page's own URL`)
  }
  // A CMS upload, or the site's default share image.
  const ogImg = pick(head, /<meta property="og:image" content="([^"]*)"/i)
  if (ogImg && !ogImg.startsWith('https://cms.stadaconatenants.ca/wp-content/uploads/') && ogImg !== `${SITE}/og-default.jpg`) warn(`${route}: og:image not from the CMS uploads: ${ogImg}`)
}
if (pages < expected.length) fail(`only ${pages} pages built, CMS has ${expected.length} routes`)

// ---- Report ----
const summary = `verify-build: ${pages} pages checked against ${expected.length} CMS routes — ${errors.length} errors, ${warnings.length} warnings`
for (const w of warnings.slice(0, 20)) console.warn(`  warn  ${w}`)
if (warnings.length > 20) console.warn(`  … ${warnings.length - 20} more warnings`)
for (const e of errors.slice(0, 50)) console.error(`  ERROR ${e}`)
if (errors.length > 50) console.error(`  … ${errors.length - 50} more errors`)
console.log(summary)
process.exit(errors.length ? 1 : 0)
