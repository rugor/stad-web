<?php
/**
 * Indexing, front-end redirect, CORS and hardening for cms.stadaconatenants.ca.
 */
defined('ABSPATH') || exit;

// ---------- indexing ----------
// Every PHP response from the CMS is noindex (admin, login, REST, anything else).
// Uploads are static files served by Apache without PHP, so images stay indexable;
// robots.txt (deployed from cms/root/) allows /wp-content/uploads/ and nothing else.
if (PHP_SAPI !== 'cli' && !headers_sent()) {
	header('X-Robots-Tag: noindex, nofollow', true);
}

// ---------- front-end redirect ----------
// The CMS has no public pages: any front-end URL goes to the same path on the static site.
add_action('template_redirect', function () {
	// ?author=N would reveal usernames on the old site; send it to the home page instead.
	$uri = isset($_GET['author']) ? '/' : ($_SERVER['REQUEST_URI'] ?? '/');
	wp_redirect(untrailingslashit(STAD_FRONTEND_URL) . $uri, 301, 'Stadacona CMS');
	exit;
}, 0);

// ---------- CORS ----------
// Core echoes any Origin back. Only the static site (and local dev) may call the CMS from a browser.
add_action('rest_api_init', function () {
	remove_filter('rest_pre_serve_request', 'rest_send_cors_headers');
	add_filter('rest_pre_serve_request', 'stad_hl_cors_headers');
}, 15);

function stad_hl_cors_headers($served) {
	$origin = get_http_origin();
	$allowed = array_merge(stad_hl_allowed_origins(), ['http://localhost:3000']);
	if ($origin && in_array($origin, $allowed, true)) {
		header('Access-Control-Allow-Origin: ' . $origin);
		header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
		header('Access-Control-Allow-Headers: Content-Type');
		header('Access-Control-Expose-Headers: X-WP-Total, X-WP-TotalPages');
	}
	header('Vary: Origin', false);
	return $served;
}

// ---------- hardening ----------

// No user listing for visitors (stops username enumeration via the REST API).
add_filter('rest_endpoints', function ($endpoints) {
	if (!is_user_logged_in()) {
		unset($endpoints['/wp/v2/users'], $endpoints['/wp/v2/users/(?P<id>[\d]+)']);
	}
	return $endpoints;
});

// XML-RPC off entirely (also blocked in .htaccess; see cms/scripts/post-sync.sh).
add_filter('xmlrpc_enabled', '__return_false');
add_filter('xmlrpc_methods', fn() => []);
add_filter('wp_headers', function ($headers) {
	unset($headers['X-Pingback']);
	return $headers;
});
