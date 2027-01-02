// Checks for cms.stadaconatenants.ca. Read-only. Run: npm run check:cms
// Content model (pages, fields), noindex scope, front-end redirect, CORS, hardening, preview
// signatures, blur-up placeholders.
// Optional: PREVIEW_URL=<a fresh Preview link from WordPress> to check a valid signature.
const CMS = process.env.CMS_URL ?? 'https://cms.stadaconatenants.ca'
const FRONTEND = process.env.FRONTEND_URL ?? 'https://stadaconatenants.ca'

const results = []
const pass = (name, detail = '') => results.push({ ok: true, name, detail })
const fail = (name, detail = '') => results.push({ ok: false, name, detail })
const check = (name, cond, detail = '') => (cond ? pass(name, detail) : fail(name, detail))

async function fetchAll(type, fields) {
  const items = []
  for (let page = 1; ; page++) {
    const res = await fetch(`${CMS}/wp-json/wp/v2/${type}?per_page=100&page=${page}&_fields=${fields}`)
    if (!res.ok) throw new Error(`${type} page ${page}: HTTP ${res.status}`)
    items.push(...(await res.json()))
    if (page >= Number(res.headers.get('x-wp-totalpages') ?? 1)) break
  }
  return items
}
const head = (url, init = {}) => fetch(url, { redirect: 'manual', ...init })

// ---------- content model ----------
{
  const pages = await fetchAll('pages', 'id,slug,fields,seo_noindex,yoast_head_json')
  for (const slug of ['home', 'support']) check(`pages: "${slug}" is published`, pages.some((p) => p.slug === slug))
  const home = pages.find((p) => p.slug === 'home')
  check('pages: REST has `fields` (Secure Custom Fields) and `seo_noindex`', !!home && 'fields' in home && typeof home.seo_noindex === 'boolean')
  check('pages: Yoast head data in REST', !!home?.yoast_head_json?.title, home?.yoast_head_json?.title ?? 'missing')
  const posts = await fetchAll('posts', 'id,slug,link,featured_image')
  pass('posts', `${posts.length} published`)
  const media = await (await fetch(`${CMS}/wp-json/wp/v2/media?per_page=1&_fields=id,poster,web_src`)).json().catch(() => [])
  check('media: REST has `poster` (video covers, video.php)', Array.isArray(media) && (media.length === 0 || 'poster' in media[0]))
  check('media: REST has `web_src` (smaller video copies, video.php)', Array.isArray(media) && (media.length === 0 || 'web_src' in media[0]))
  check('posts: permalinks are /posts/<slug>/', posts.every((p) => new URL(p.link).pathname === `/posts/${p.slug}/`), posts[0]?.link ?? 'no posts yet')
}

{
  const res = await fetch(`${CMS}/wp-json/stad/v1/settings`)
  const body = res.ok ? await res.json() : null
  {
    // Newsletter: a bad address is refused (nothing saved); the export needs a password.
    const sub = await fetch(`${CMS}/wp-json/stad/v1/subscribe`, { method: 'POST', body: new URLSearchParams({ emailAddress: 'not-an-email' }) })
    check('newsletter: subscribe refuses a bad address', sub.status === 400, String(sub.status))
    const exp = await fetch(`${CMS}/wp-json/stad/v1/export`)
    check('newsletter: export needs a password', exp.status === 401, String(exp.status))
  }
  check('site settings: menu (stad/v1/settings)', Array.isArray(body?.menu) && body.menu.length > 0 && body.menu.every((m) => m.label && /^\//.test(m.path)), (body?.menu ?? []).map((m) => m.label).join(', '))
  check('site settings: Instagram link (stad/v1/settings)', /^https:\/\//.test(body?.instagram?.url ?? '') && !!body?.instagram?.label, `${res.status} ${body?.instagram?.label ?? ''}`)
}

// ---------- behaviour ----------
{
  const res = await head(`${CMS}/wp-json/wp/v2/pages?per_page=1`)
  check('REST responses are noindex', /noindex/.test(res.headers.get('x-robots-tag') ?? ''), res.headers.get('x-robots-tag') ?? 'missing')
}
{
  const res = await head(`${CMS}/posts/some-post/?x=1`)
  check('front-end URL → 301 to the static site, same path', res.status === 301 && res.headers.get('location') === `${FRONTEND}/posts/some-post/?x=1`, `${res.status} ${res.headers.get('location')}`)
  const author = await head(`${CMS}/?author=1`)
  check('?author= enumeration → home, no username', author.status === 301 && author.headers.get('location') === `${FRONTEND}/`, `${author.status} ${author.headers.get('location')}`)
}
{
  const ok = await head(`${CMS}/wp-json/wp/v2/pages?per_page=1`, { headers: { Origin: FRONTEND } })
  check(`CORS allows ${FRONTEND} (single value)`, ok.headers.get('access-control-allow-origin') === FRONTEND, ok.headers.get('access-control-allow-origin') ?? 'missing')
  const bad = await head(`${CMS}/wp-json/wp/v2/pages?per_page=1`, { headers: { Origin: 'https://evil.example' } })
  check('CORS refuses other origins', !bad.headers.get('access-control-allow-origin'), bad.headers.get('access-control-allow-origin') ?? 'none')
}
{
  const users = await head(`${CMS}/wp-json/wp/v2/users`)
  check('user list hidden from visitors', [401, 404].includes(users.status), String(users.status))
  for (const path of ['/xmlrpc.php', '/wp-config.php', '/readme.html']) {
    const r = await head(`${CMS}${path}`)
    const body = await r.text()
    // DreamHost guards wp-config.php itself (418 or 500 depending on the client); what matters
    // is that nothing is served. Everything else gets our plain 403.
    const blocked = path === '/wp-config.php' ? r.status >= 400 && !body.includes('DB_') : r.status === 403
    check(`${path} blocked`, blocked, String(r.status))
  }
  const robots = await (await fetch(`${CMS}/robots.txt`)).text()
  check('robots.txt: uploads allowed, rest disallowed', /Allow: \/wp-content\/uploads\//.test(robots) && /Disallow: \/\s*$/m.test(robots))
  const login = await head(`${CMS}/wp-login.php`)
  check('login page reachable', login.status === 200, String(login.status))
}
{
  const base = `${CMS}/wp-json/stad/v1/preview`
  const now = Math.floor(Date.now() / 1000)
  const home = (await fetchAll('pages', 'id,slug')).find((p) => p.slug === 'home')
  const id = home?.id ?? 1
  const bad = await head(`${base}?type=page&id=${id}&exp=${now + 600}&sig=${'0'.repeat(64)}`)
  check('preview: bad signature rejected', bad.status === 403, String(bad.status))
  const expired = await head(`${base}?type=page&id=${id}&exp=${now - 10}&sig=${'0'.repeat(64)}`)
  check('preview: expired link rejected', expired.status === 403, String(expired.status))
  const farFuture = await head(`${base}?type=page&id=${id}&exp=${now + 86400 * 30}&sig=${'0'.repeat(64)}`)
  check('preview: long-lived link rejected', farFuture.status === 403, String(farFuture.status))
  const draft = await fetch(`${CMS}/?page_id=${id}&preview=true`, { redirect: 'manual' })
  const to = draft.headers.get('location') ?? ''
  check('preview: logged-out preview → login page, uncached', draft.status === 302 && /\/wp-login\.php\?redirect_to=/.test(to) && /no-store/.test(draft.headers.get('cache-control') ?? ''), `${draft.status} ${to.slice(0, 60)}`)
  if (process.env.PREVIEW_URL) {
    const u = new URL(process.env.PREVIEW_URL)
    const r = await fetch(`${base}${u.search}`)
    const body = r.ok ? await r.json() : null
    check('preview: fresh WordPress link accepted', r.status === 200 && !!body?.content, `${r.status} ${body?.title?.rendered ?? ''}`)
    check('preview: not cacheable', /no-store/.test(r.headers.get('cache-control') ?? ''))
  }
}
{
  // Blur-up placeholders: every raster image has a small data: URI (made on upload / by `wp stad lqip`).
  const media = await fetchAll('media', 'id,mime_type,lqip,source_url')
  const images = media.filter((m) => /^image\/(jpeg|png|gif|webp)$/.test(m.mime_type))
  if (!images.length) {
    pass('blur-up placeholders', 'no images uploaded yet')
  } else {
    const missing = images.filter((m) => !/^data:image\/(webp|jpeg);base64,[A-Za-z0-9+/=]+$/.test(m.lqip ?? ''))
    check('every image has a blur-up placeholder', missing.length === 0, missing.length ? `${missing.length} of ${images.length} missing (e.g. id ${missing[0].id})` : `${images.length} images`)
    const largest = Math.max(0, ...images.map((m) => m.lqip?.length ?? 0))
    check('placeholders stay small (< 3 KB each)', largest < 3072, `largest ${largest} chars`)
    const res = await head(images[0].source_url)
    check('upload image is served and indexable (no X-Robots-Tag)', res.status === 200 && !res.headers.get('x-robots-tag'), `${res.status} ${res.headers.get('x-robots-tag') ?? 'none'}`)
  }
}

// ---------- report ----------
for (const r of results) console.log(`${r.ok ? '✓' : '✗'} ${r.name}${r.detail ? ` — ${r.detail}` : ''}`)
const failed = results.filter((r) => !r.ok).length
console.log(`\n${results.length - failed}/${results.length} checks passed`)
process.exit(failed ? 1 : 0)
