# stad-web

Website of the Stadacona Tenants Collective: a static Nuxt 4 site (Tailwind, shadcn-vue) built
from a headless WordPress at **cms.stadaconatenants.ca** (Secure Custom Fields, Yoast SEO). Dev hosting:
**stadaconatenants.ca**.

- `app/` the site: pages Home, Posts, Support, any other WordPress page at `/<slug>/`, `/preview/`.
  UI components from shadcn-vue in `app/components/ui` (`npx shadcn-vue@2.9.0 add <name>`;
  the shadcn-vue MCP server is set up in `.mcp.json`). Colours and fade durations: `app/assets/css/main.css`.
- `shared/` CMS loaders and normalizing (build time and preview).
- `cms/` the CMS code: `stad-headless` mu-plugin (fields, REST, rebuild on publish, previews,
  blur-up placeholders, hardening), theme, `.htaccess`, `post-sync.sh`. Deployed only by
  `.github/workflows/deploy-cms.yml`, never edited on the server.

```sh
nvm use            # Node 22
npm install
npm run dev        # http://localhost:3000, content from cms.stadaconatenants.ca
npm run generate && npm run verify && npm run test:e2e
npm run check:cms  # checks the CMS (read-only)
```

Editors: posts in **Posts**; Home's tagline, image and button, and Support's link cards, in the
fields under each page's title. Publishing rebuilds the site in about 3 minutes.
