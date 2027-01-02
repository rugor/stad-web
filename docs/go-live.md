# Going live on stadaconatenants.ca

The site is built for **https://stadaconatenants.ca**, public and indexed, with content from
**https://cms.stadaconatenants.ca**. Everything Yoast produces flows into the static pages
(`useSeo`, `yoastSeo()` in `shared/utils/normalize.ts`). `npm run verify` checks every page.

## Switching (once)
1. DNS (Cloudflare, DNS only): `@`, `www`, `cms` → the DreamHost server; `mysql` → DreamHost's
   MySQL host. DreamHost: both sites added, Let's Encrypt on.
2. CMS copied from stadcms.tryl.es to `~/cms.stadaconatenants.ca` (own database), then
   `wp search-replace` of both tryl.es hosts (dry run first), then `bash ~/stad-scripts/post-sync.sh`.
   In the new wp-config: `STAD_FRONTEND_URL` / `STAD_PREVIEW_URL` removed or set to the domain,
   a new `STAD_PREVIEW_SECRET`.
3. GitHub → Settings → Secrets and variables → Actions → Repository secrets:
   `DEPLOY_PATH` = `/home/rjg001/stadaconatenants.ca`, `CMS_PATH` = `/home/rjg001/cms.stadaconatenants.ca`.
   `deploy.yml` refuses any other path.
4. Merge to main: Deploy CMS code + Deploy site run. The smoke test checks 200, no
   `X-Robots-Tag`, robots.txt not blocking.
5. Check: `npm run check:cms`; http → https and www → bare; canonical on the domain; a publish
   rebuilds; a preview opens; newsletter sign-up + unsubscribe.

## In WordPress (editors)
- **Every post and page:** Yoast box → a **meta description** (otherwise the first lines of the
  text are used). Home's text is still Lorem ipsum.
- **Social image:** a post's featured image; Yoast → Social tab overrides it. Pages without one
  use `public/og-default.jpg`.
- **Yoast → Settings → Site representation → Organization logo:** a square logo (≥ 112 px).
- **Settings → Reading → "Discourage search engines" stays ON.** It hides the CMS only.

## After launch
- Google Search Console: domain property (DNS TXT in Cloudflare), submit `/sitemap.xml`.
- Check the first UpdraftPlus backup reaches Google Drive.
- GA4 only if wanted (`nuxt-gtag`, ID starts with `G-`).
