# Going live (real domain) — SEO checklist

The site is on stad.tryl.es now: password-protected, `noindex`, `robots.txt` says `Disallow: /`.
Everything Yoast produces already flows into the static pages (`useSeo`, `yoastSeo()` in
`shared/utils/normalize.ts`): title, description, canonical, robots, Open Graph/Twitter and the
JSON-LD graph, all pointed at the site's address (never the CMS). `npm run verify` checks every page.

## In WordPress, before launch (editors)
- **Every post and page:** Yoast box → write a **meta description** (otherwise the first lines of the
  text are used). Home's text is still Lorem ipsum: replace it or write Home's description.
- **Social image:** a post's featured image is its share image; Yoast → Social tab overrides it.
  Pages without one use `public/og-default.jpg` (window + logo, 1200×630).
- **Yoast → Settings → Site representation → Organization logo:** a square logo (≥ 112 px).
- **Settings → Reading → "Discourage search engines" stays ON.** It hides the CMS only; the site's
  own indexing is set by the build (below).

## Switching the domain (one PR + settings)
1. DreamHost: add the domain (user rjg001, Let's Encrypt); DNS as for stad.tryl.es.
2. `shared/utils/normalize.ts` → `SITE_URL` = `https://<domain>` (the only place; nuxt.config and
   the sitemap read it). `scripts/verify-build.mjs` → `SITE`. `public/.htaccess` comment.
3. CMS `wp-config.php` → `STAD_FRONTEND_URL` = `https://<domain>` (front-end redirects, CORS,
   preview links). Redeploy CMS (Actions → Deploy CMS → Run workflow).
4. GitHub → Settings → Secrets and variables → Actions:
   - variable `SITE_ENV` = `production` (turns off basic auth and `noindex`; `robots.txt` allows all);
   - secret `DEPLOY_PATH` = `/home/rjg001/<domain>`.
   `deploy.yml` refuses mismatched pairs; add the production case and smoke test in that PR.
5. Run Deploy site, then check: `curl -sI https://<domain>/` → 200, no `X-Robots-Tag`;
   `/robots.txt` has the sitemap and no `Disallow: /`; view-source shows canonical on the domain.
6. Keep stad.tryl.es password-protected (or 301 it to the domain).

## After launch
- Google Search Console: add the domain property (DNS TXT in Cloudflare), submit `/sitemap.xml`.
- Test a post at https://search.google.com/test/rich-results and a share preview at
  https://www.opengraph.xyz/.
- GA4 only if wanted (`nuxt-gtag`, ID starts with `G-`).
