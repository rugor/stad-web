# Secrets and settings

Names and locations only. Values are never in this repo or in chat.

| Name | Where | Used for | Owner | Expires | Renew by |
|---|---|---|---|---|---|
| Database password (`DB_PASSWORD`) | `~/cms.stadaconatenants.ca/wp-config.php` | CMS database on `mysql.stadaconatenants.ca` | rugor | — | — |
| `STAD_PREVIEW_SECRET` | `~/cms.stadaconatenants.ca/wp-config.php` | Signs preview links (preview.php) | generated on the server | — | — |
| `STAD_GH_TOKEN` (fine-grained PAT, repo `rugor/stad-web` only, Contents: read & write) | `~/cms.stadaconatenants.ca/wp-config.php` | CMS → GitHub `repository_dispatch` (rebuild on publish) | rugor | 2026-12-26 → **2027-12-26** | 2027-12-12 |
| `DEPLOY_HOST`, `DEPLOY_USER`, `DEPLOY_PORT`, `DEPLOY_KEY`, `CMS_PATH` | GitHub → repo → Settings → Secrets and variables → Actions → Repository secrets | deploy-cms.yml | rugor | — | — |
| `DEPLOY_PATH` (`/home/rjg001/stadaconatenants.ca`) | same | deploy.yml (the site) | rugor | — | — |

## Deploying from the Mac (while GitHub Actions can't run)

`npm run deploy:local` builds origin/main and shows a dry run; `npm run deploy:local -- --go` copies
it (scripts/deploy-local.sh). The server address and paths are in `~/.config/stad-deploy.env` on the
Mac (not in this repo, which is public): `STAD_HOST`, `STAD_SITE_PATH`, `STAD_CMS_PATH`,
`STAD_SITE_URL`, `STAD_CMS_URL`. SSH uses the Mac's own key.

## Before go-live (2027-01)
The site was developed on stad.tryl.es (password-protected) with the CMS on stadcms.tryl.es. Both are
left as they were and no longer deployed; what happens to them is still to be decided.
