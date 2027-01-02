#!/usr/bin/env bash
# Sets up cms.stadaconatenants.ca's own settings. Safe to run repeatedly: on first setup, and again after
# any database import (an import overwrites these settings).
#
#   bash ~/stad-scripts/post-sync.sh   (deployed there by deploy-cms.yml, outside the web root)
#
# No two-factor plugin (owner's choice).
set -euo pipefail
CMS="$HOME/cms.stadaconatenants.ca"
WP="wp --path=$CMS"

echo "== site name, address and visibility"
$WP option update blogname 'Stadacona Tenants Collective' --quiet
$WP option update blogdescription '' --quiet
$WP option update blog_public 0 --quiet
$WP option update timezone_string 'America/Vancouver' --quiet
$WP option update default_comment_status closed --quiet
$WP option update default_ping_status closed --quiet

echo "== theme and plugins (Secure Custom Fields, Yoast SEO, UpdraftPlus)"
$WP theme activate stad-headless --quiet
for p in secure-custom-fields wordpress-seo updraftplus; do
  $WP plugin is-installed "$p" || $WP plugin install "$p" --quiet
  $WP plugin activate "$p" --quiet
done
# Starter plugins and themes WordPress ships with are not used.
$WP plugin deactivate hello akismet --quiet 2>/dev/null || true

echo "== Yoast SEO: who the site is, title separator, social profiles (the static site uses these)"
# Yoast's JSON-LD then names the collective as an Organization (with its logo, if one is set in
# Yoast → Settings → Site representation) and links its Instagram. "Discourage search engines"
# above stays on: it only hides the CMS; the static site decides its own indexing.
if $WP plugin is-active wordpress-seo; then
  $WP eval '
    WPSEO_Options::set("separator", "sc-pipe");
    WPSEO_Options::set("company_or_person", "company");
    WPSEO_Options::set("company_name", "Stadacona Tenants Collective");
    WPSEO_Options::set("website_name", "Stadacona Tenants Collective");
    WPSEO_Options::set("other_social_urls", ["https://www.instagram.com/stadacona.tenants.collective/"]);
  '
fi

echo "== Home and Support pages (the site has its own routes for these slugs)"
page_id() { $WP post list --post_type=page --name="$1" --post_status=publish,draft,private --field=ID --posts_per_page=1; }
for spec in 'home:Home' 'support:Support'; do
  slug=${spec%%:*}; title=${spec#*:}
  [ -n "$(page_id "$slug")" ] || $WP post create --post_type=page --post_status=publish --post_name="$slug" --post_title="$title" --porcelain >/dev/null
done
$WP option update show_on_front page --quiet
$WP option update page_on_front "$(page_id home)" --quiet
# WordPress's sample content goes to the trash (not deleted).
for id in $($WP post list --post_type=post,page --name=hello-world --field=ID) $($WP post list --post_type=page --name=sample-page --field=ID); do
  $WP post delete "$id" --quiet
done

echo "== logs folder and every-minute cron (WP-Cron is disabled in wp-config)"
mkdir -p "$HOME/stad-logs" && chmod 750 "$HOME/stad-logs"
CRON_LINE="* * * * * cd $CMS && wp cron event run --due-now --quiet >> $HOME/stad-logs/cms-cron.log 2>&1"
{ { crontab -l 2>/dev/null || true; } | { grep -vF "cd $CMS && wp cron event run" || true; }; echo "$CRON_LINE"; } | crontab -

echo "== blur-up placeholders for images that lack one (an import drops them)"
$WP stad lqip

echo "== permalinks (posts at /posts/<slug>/, as on the site) and caches"
$WP rewrite structure '/posts/%postname%/' --quiet
$WP rewrite flush --quiet
$WP cache flush --quiet

echo "post-sync done."
