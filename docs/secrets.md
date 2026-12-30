# Secrets and settings

Names and locations only. Values are never in this repo or in chat.

| Name | Where | Used for | Owner | Expires | Renew by |
|---|---|---|---|---|---|
| Database password (`DB_PASSWORD`) | `~/stadcms.tryl.es/wp-config.php` | CMS database `stad_cms` on `mysql.tryl.es` | rugor | — | — |
| `STAD_PREVIEW_SECRET` | `~/stadcms.tryl.es/wp-config.php` | Signs preview links (preview.php) | generated on the server | — | — |
| `STAD_GH_TOKEN` (fine-grained PAT, repo `rugor/stad-web` only, Contents: read & write) | `~/stadcms.tryl.es/wp-config.php` | CMS → GitHub `repository_dispatch` (rebuild on publish) | rugor | 2026-12-26 → **2027-12-26** | 2027-12-12 |
| `DEPLOY_HOST`, `DEPLOY_USER`, `DEPLOY_PORT`, `DEPLOY_KEY`, `CMS_PATH` | GitHub → repo → Settings → Secrets and variables → Actions → Repository secrets | deploy-cms.yml | rugor | — | — |
| `DEPLOY_PATH` (`/home/rjg001/stad.tryl.es`) | same | deploy.yml (the site to stad.tryl.es) | rugor | — | — |
| Preview password (`~/stad-auth/stad.htpasswd`) | server, outside the web root | basic auth on stad.tryl.es | rugor | — | — |

## Deploying from the Mac (while GitHub Actions can't run)

`npm run deploy:local` builds origin/main and shows a dry run; `npm run deploy:local -- --go` copies
it (scripts/deploy-local.sh). The server address and paths are in `~/.config/stad-deploy.env` on the
Mac (not in this repo, which is public): `STAD_HOST`, `STAD_SITE_PATH`, `STAD_CMS_PATH`,
`STAD_AUTH_FILE`, `STAD_SITE_URL`, `STAD_CMS_URL`. SSH uses the Mac's own key.
