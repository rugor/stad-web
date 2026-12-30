<?php
/**
 * Newsletter REST routes (the list itself: subscribers.php).
 *
 *  POST /wp-json/stad/v1/subscribe    public; emailAddress (or email), source_path, honeypot website
 *  POST /wp-json/stad/v1/unsubscribe  public; token (from the email's unsubscribe link), or
 *                                       emailAddress (the form on /unsubscribe/); honeypot website
 *  GET  /wp-json/stad/v1/export       CSV for SerialMailer; Basic auth with an Application Password
 *
 * Replies never reveal whether an address or token is on the list.
 */
defined('ABSPATH') || exit;

const STAD_HL_SUBSCRIBE_LIMIT = 5;                       // sign-up attempts…
const STAD_HL_SUBSCRIBE_WINDOW = 10 * MINUTE_IN_SECONDS; // …per IP per 10 minutes
const STAD_HL_EXPORT_ROUTE = '/stad/v1/export';

add_action('rest_api_init', function () {
	register_rest_route('stad/v1', '/subscribe', [
		'methods' => 'POST',
		'permission_callback' => '__return_true',
		'callback' => 'stad_hl_subscribe',
	]);
	register_rest_route('stad/v1', '/unsubscribe', [
		'methods' => 'POST',
		'permission_callback' => '__return_true',
		'callback' => 'stad_hl_unsubscribe',
	]);
	register_rest_route('stad/v1', '/export', [
		'methods' => 'GET',
		'permission_callback' => fn() => current_user_can('export_stad_subscribers')
			?: new WP_Error('stad_auth', 'Sign in with the SerialMailer user and its application password.', ['status' => 401]),
		'callback' => fn() => new WP_REST_Response(stad_hl_subs_csv(), 200),
	]);
});

/** Browsers send Origin on cross-site POSTs: only the static site may use the public routes. */
function stad_hl_subs_origin_ok(): bool {
	$origin = get_http_origin();
	return !$origin || in_array($origin, stad_hl_allowed_origins(), true);
}

/** Counts an attempt; true when this IP has used up its attempts for the window. */
function stad_hl_subs_limited(string $what, int $limit): bool {
	$key = "stad_hl_{$what}_" . md5($_SERVER['REMOTE_ADDR'] ?? 'unknown');
	$count = (int) get_transient($key);
	if ($count >= $limit) {
		return true;
	}
	set_transient($key, $count + 1, STAD_HL_SUBSCRIBE_WINDOW);
	return false;
}

function stad_hl_subscribe(WP_REST_Request $req) {
	if (!stad_hl_subs_origin_ok()) {
		return new WP_Error('stad_forbidden', 'Not allowed.', ['status' => 403]);
	}
	// Honeypot: real visitors never fill this hidden field. Pretend success, save nothing.
	if (trim((string) $req->get_param('website')) !== '') {
		return ['ok' => true];
	}
	$email = stad_hl_subs_email((string) ($req->get_param('emailAddress') ?? $req->get_param('email') ?? ''));
	if (!$email) {
		return new WP_Error('stad_invalid_email', 'Please enter a valid email', ['status' => 400]);
	}
	if (stad_hl_subs_limited('sub', STAD_HL_SUBSCRIBE_LIMIT)) {
		return new WP_Error('stad_rate_limited', 'Too many attempts. Please try again later.', ['status' => 429]);
	}
	stad_hl_subs_signup($email, stad_hl_subs_source($req));
	return ['ok' => true]; // the same reply for new and known addresses
}

/**
 * The page the form was on (sent by the form): a site path only. No Referer fallback: browsers send
 * only the site's address across sites, which would record every sign-up as "/".
 */
function stad_hl_subs_source(WP_REST_Request $req): string {
	$raw = (string) ($req->get_param('source_path') ?? '');
	$path = (string) wp_parse_url($raw, PHP_URL_PATH);
	if ($path === '' || $path[0] !== '/') {
		return '';
	}
	return substr(sanitize_text_field($path), 0, 200);
}

function stad_hl_unsubscribe(WP_REST_Request $req) {
	if (!stad_hl_subs_origin_ok()) {
		return new WP_Error('stad_forbidden', 'Not allowed.', ['status' => 403]);
	}
	if (stad_hl_subs_limited('unsub', 20)) {
		return new WP_Error('stad_rate_limited', 'Too many attempts. Please try again later.', ['status' => 429]);
	}
	// Honeypot (the form's hidden field): pretend success, change nothing.
	if (trim((string) $req->get_param('website')) !== '') {
		return ['ok' => true];
	}
	$token = strtolower(trim((string) $req->get_param('token')));
	if ($token !== '') {
		stad_hl_subs_unsubscribe_token($token);
	} else {
		// The form on /unsubscribe/: an address typed in.
		$email = stad_hl_subs_email((string) ($req->get_param('emailAddress') ?? $req->get_param('email') ?? ''));
		if (!$email) {
			return new WP_Error('stad_invalid_email', 'Please enter a valid email', ['status' => 400]);
		}
		stad_hl_subs_unsubscribe_email($email);
	}
	return ['ok' => true]; // the same reply whether or not the token or address was on the list
}

// A refused export says how to sign in (WWW-Authenticate), so SerialMailer knows to ask for the
// password.
add_filter('rest_post_dispatch', function ($response, $server, $request) {
	if ($request->get_route() === STAD_HL_EXPORT_ROUTE && $response->get_status() === 401) {
		$response->header('WWW-Authenticate', 'Basic realm="Stadacona subscribers"');
	}
	return $response;
}, 10, 3);

// The export as real CSV (the REST server would JSON-encode it), never cached.
add_filter('rest_pre_serve_request', function ($served, $result, $request) {
	if ($served || $request->get_route() !== STAD_HL_EXPORT_ROUTE || $result->get_status() !== 200) {
		return $served;
	}
	header('Content-Type: text/csv; charset=utf-8');
	header('Content-Disposition: inline; filename="stad-subscribers.csv"');
	header('Cache-Control: no-store, private');
	echo $result->get_data(); // phpcs:ignore WordPress.Security.EscapeOutput -- CSV, not HTML
	return true;
}, 20, 3);
