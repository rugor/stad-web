<?php
/**
 * Settings. Secrets come from wp-config.php constants (see docs/secrets.md); nothing secret lives here.
 * Any of the non-secret defaults below can be overridden by defining the constant in wp-config.php.
 */
defined('ABSPATH') || exit;

// The public static site. Previews open here and CMS front-end URLs redirect here.
defined('STAD_FRONTEND_URL') || define('STAD_FRONTEND_URL', 'https://stadaconatenants.ca');

// Where WordPress's Preview button opens /preview/. While the site is only built on a Mac, set
// it to http://localhost:3000 in wp-config (wp config set STAD_PREVIEW_URL …).
defined('STAD_PREVIEW_URL') || define('STAD_PREVIEW_URL', STAD_FRONTEND_URL);

// GitHub repository that rebuilds the site on publish (repository_dispatch).
defined('STAD_GH_REPO') || define('STAD_GH_REPO', 'rugor/stad-web');

// Stored with each sign-up (what the person agreed to; shown next to the form). Canada's anti-spam
// law (CASL) needs a record of consent.
defined('STAD_CONSENT_TEXT') || define('STAD_CONSENT_TEXT', 'News and updates from the Stadacona Tenants Collective by email. Unsubscribe at any time.');

// Post types whose changes trigger a rebuild, and that can be previewed.
const STAD_HL_PUBLIC_TYPES = ['post', 'page'];
const STAD_HL_PREVIEW_TYPES = ['post', 'page'];

/** Browser origins allowed to call this CMS (preview; local dev). */
function stad_hl_allowed_origins(): array {
	return ['https://stadaconatenants.ca', 'http://localhost:3000'];
}

// Log folder outside the web root (~/logs is managed by DreamHost and read-only).
defined('STAD_LOG_DIR') || define('STAD_LOG_DIR', dirname(ABSPATH) . '/stad-logs');

/** Appends a line to STAD_LOG_DIR/<name>.log (falls back to the PHP error log). */
function stad_hl_log(string $name, string $message): void {
	$dir = STAD_LOG_DIR;
	if (!is_dir($dir) || !is_writable($dir)) {
		error_log("[stad-$name] $message");
		return;
	}
	file_put_contents("$dir/$name.log", gmdate('c') . " $message\n", FILE_APPEND | LOCK_EX);
}
