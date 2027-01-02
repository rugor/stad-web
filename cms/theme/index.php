<?php
// Never reached in practice: the stad-headless mu-plugin redirects all front-end requests
// to the static site on template_redirect. Kept as a safe fallback.
defined('ABSPATH') || exit;
wp_redirect(defined('STAD_FRONTEND_URL') ? STAD_FRONTEND_URL : 'https://stadaconatenants.ca', 302);
exit;
