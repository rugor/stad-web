#!/usr/bin/env bash
# Deploy from this Mac: the same steps as .github/workflows/deploy-cms.yml and deploy.yml, for when
# GitHub Actions can't run (since 2026-12-30). Builds origin/main in a separate folder (your working
# folder and dev server are left alone), then copies to the server with rsync.
#
#   npm run deploy:local                 build + DRY RUN of CMS and site (changes nothing)
#   npm run deploy:local -- --go         copy what the last dry run showed (same build), then check
#   ... --site-only | --cms-only         just one of the two
#
# Server address and paths come from ~/.config/stad-deploy.env (private; this repo is public):
#   STAD_HOST, STAD_SITE_PATH, STAD_CMS_PATH, STAD_AUTH_FILE, STAD_SITE_URL, STAD_CMS_URL
# The site is built as staging (password-protected, noindex), like deploy.yml with SITE_ENV=staging.
set -euo pipefail

GO=0; DO_SITE=1; DO_CMS=1
for a in "$@"; do
  case "$a" in
    --go) GO=1 ;;
    --site-only) DO_CMS=0 ;;
    --cms-only) DO_SITE=0 ;;
    *) echo "Unknown option: $a" >&2; exit 2 ;;
  esac
done

ENV_FILE="$HOME/.config/stad-deploy.env"
[ -f "$ENV_FILE" ] || { echo "Missing $ENV_FILE (see the top of this script)." >&2; exit 1; }
# shellcheck source=/dev/null
. "$ENV_FILE"
: "${STAD_HOST:?}" "${STAD_SITE_PATH:?}" "${STAD_CMS_PATH:?}" "${STAD_AUTH_FILE:?}" "${STAD_SITE_URL:?}" "${STAD_CMS_URL:?}"

REPO="$(cd "$(dirname "$0")/.." && pwd)"
WT="$REPO/../stad-web-deploy"           # the build folder (a git worktree of origin/main)
MARK="$WT/.deploy-build"                # which commit the build in $WT is, and when
NODE_BIN="$HOME/.nvm/versions/node/v22.23.1/bin"
[ -d "$NODE_BIN" ] && export PATH="$NODE_BIN:$PATH"

# Files on the server that DreamHost or Google own: never deleted (same list as deploy.yml).
SITE_EXCLUDES=(--exclude='.well-known/' --exclude='.dh-*' --exclude='favicon.gif' --exclude='google*.html' --exclude='BingSiteAuth.xml')
SITE_RSYNC=(rsync -rlz --checksum --delete-after --delay-updates --itemize-changes "${SITE_EXCLUDES[@]}")
CMS_R="$STAD_HOST:$STAD_CMS_PATH"
# The CMS copies, as in deploy-cms.yml (--delete only inside folders this repo owns). The Mac's
# rsync has no --mkpath; the folders already exist on the server.
cms_rsync() { # $1 = --dry-run, or --checksum again for a real copy (macOS bash 3.2 has no empty arrays under set -u)
  local flag="$1"
  rsync -rlz --checksum --delete --itemize-changes "$flag" cms/mu-plugins/stad-headless/ "$CMS_R/wp-content/mu-plugins/stad-headless/"
  rsync -rlz --checksum --itemize-changes "$flag" cms/mu-plugins/stad-headless.php "$CMS_R/wp-content/mu-plugins/"
  rsync -rlz --checksum --itemize-changes "$flag" cms/scripts/post-sync.sh "$STAD_HOST:stad-scripts/"
  rsync -rlz --checksum --delete --itemize-changes "$flag" cms/theme/ "$CMS_R/wp-content/themes/stad-headless/"
  rsync -rlz --checksum --itemize-changes "$flag" cms/root/.htaccess cms/root/robots.txt "$CMS_R/"
}
code() { curl -s -o /dev/null -w '%{http_code}' "$@"; }

build() {
  git -C "$REPO" fetch -q origin
  local sha; sha="$(git -C "$REPO" rev-parse origin/main)"
  if [ -d "$WT" ]; then git -C "$REPO" worktree remove --force "$WT"; fi
  git -C "$REPO" worktree prune
  git -C "$REPO" worktree add -q --detach "$WT" "$sha"
  cd "$WT"
  echo "== building origin/main $(git log --oneline -1)"
  find cms -name '*.php' -print0 | xargs -0 -n1 php -l | { grep -v '^No syntax errors' || true; }
  npm ci --silent >/dev/null 2>&1
  npm run --silent test >/dev/null || { echo "Unit tests failed." >&2; exit 1; }
  NUXT_PUBLIC_CMS_URL="$STAD_CMS_URL" NUXT_PUBLIC_NOINDEX=true npm run --silent generate >/tmp/stad-deploy-generate.log 2>&1 \
    || { tail -20 /tmp/stad-deploy-generate.log; echo "Build failed." >&2; exit 1; }
  NUXT_PUBLIC_CMS_URL="$STAD_CMS_URL" NUXT_PUBLIC_NOINDEX=true npm run --silent verify | tail -1
  # Staging protection, as in deploy.yml.
  sed "s#__AUTH_FILE__#$STAD_AUTH_FILE#" deploy/htaccess-staging | cat - .output/public/.htaccess > .output/htaccess.tmp
  mv .output/htaccess.tmp .output/public/.htaccess
  grep -q 'Require valid-user' .output/public/.htaccess || { echo "Password protection missing." >&2; exit 1; }
  grep -qE '^Disallow: /\s*$' .output/public/robots.txt || { echo "robots.txt doesn't block search engines." >&2; exit 1; }
  printf '%s %s\n' "$sha" "$(date +%s)" > "$MARK"
}

dry_run() {
  cd "$WT"
  if [ "$DO_CMS" = 1 ]; then
    echo "== CMS dry run ($STAD_CMS_URL)"
    cms_rsync --dry-run | { grep -E '^[<>c*]' || echo "   (no changes)"; }
  fi
  if [ "$DO_SITE" = 1 ]; then
    echo "== site dry run ($STAD_SITE_URL)"
    "${SITE_RSYNC[@]}" --dry-run .output/public/ "$STAD_HOST:$STAD_SITE_PATH/" > /tmp/stad-deploy-dry.txt
    echo "   $(grep -c '^[<>c*]' /tmp/stad-deploy-dry.txt || true) changes; deleted outside _nuxt/:"
    grep '^\*deleting' /tmp/stad-deploy-dry.txt | { grep -v ' _nuxt/' || echo "   (none)"; }
    # Belt and braces: never delete server-owned files, whatever the excludes say.
    if grep -qE '^\*deleting +(\.dh-|favicon\.gif|\.well-known|google.*\.html|BingSiteAuth)' /tmp/stad-deploy-dry.txt; then
      echo "STOP: the dry run would delete a DreamHost/Google file. Nothing copied." >&2; exit 1
    fi
  fi
  echo
  echo "Nothing was copied. If that looks right: npm run deploy:local -- --go$([ "$DO_SITE" = 0 ] && echo ' --cms-only')$([ "$DO_CMS" = 0 ] && echo ' --site-only')"
}

go() {
  [ -f "$MARK" ] || { echo "No build to copy: run npm run deploy:local first (dry run)." >&2; exit 1; }
  read -r sha built < "$MARK"
  git -C "$REPO" fetch -q origin
  [ "$sha" = "$(git -C "$REPO" rev-parse origin/main)" ] || { echo "main has moved since the dry run: run the dry run again." >&2; exit 1; }
  [ $(( $(date +%s) - built )) -lt 3600 ] || { echo "The dry run is over an hour old (content may have changed): run it again." >&2; exit 1; }
  cd "$WT"
  if [ "$DO_CMS" = 1 ]; then
    echo "== copying CMS"
    cms_rsync --checksum >/dev/null
    echo "   login $(code "$STAD_CMS_URL/wp-login.php") · REST $(code "$STAD_CMS_URL/wp-json/wp/v2/posts?per_page=1") · xmlrpc $(code "$STAD_CMS_URL/xmlrpc.php") (expect 200 · 200 · 403)"
    [ "$(code "$STAD_CMS_URL/wp-login.php")" = 200 ] || { echo "CMS check failed: site NOT copied." >&2; exit 1; }
  fi
  if [ "$DO_SITE" = 1 ]; then
    echo "== copying site"
    "${SITE_RSYNC[@]}" .output/public/ "$STAD_HOST:$STAD_SITE_PATH/" > /tmp/stad-deploy-real.txt
    echo "   $(grep -c '^[<>c*]' /tmp/stad-deploy-real.txt || true) files changed"
    local here there
    here="$(md5 -q .output/public/index.html)"
    there="$(ssh "$STAD_HOST" "md5sum < $STAD_SITE_PATH/index.html" | cut -d' ' -f1)"
    [ "$here" = "$there" ] && echo "   index.html on the server matches the build" || { echo "index.html differs from the build!" >&2; exit 1; }
    echo "   $STAD_SITE_URL/ answers $(code "$STAD_SITE_URL/") (expect 401: password-protected)"
  fi
  git -C "$REPO" worktree remove --force "$WT" && git -C "$REPO" worktree prune
  echo "Done."
}

if [ "$GO" = 1 ]; then go; else build; dry_run; fi
