<?php
/**
 * Signed previews. WordPress's Preview button opens
 *   {STAD_PREVIEW_URL}/preview/?type=post&id=123&exp=<unix>&sig=<hmac>
 * and that page fetches GET /wp-json/stad/v1/preview with the same query. The HMAC
 * (STAD_PREVIEW_SECRET, never leaves the server) proves the link came from a logged-in
 * editor; it expires after an hour. No credentials are stored in the browser or the site.
 */
defined('ABSPATH') || exit;

const STAD_HL_PREVIEW_TTL = HOUR_IN_SECONDS;

function stad_hl_preview_sig(string $type, int $id, int $exp): string {
	return hash_hmac('sha256', "$type|$id|$exp", STAD_PREVIEW_SECRET);
}

/** The signed /preview/ link for a post, or null if it can't be previewed on the site. */
function stad_hl_preview_link(?WP_Post $post): ?string {
	if (!defined('STAD_PREVIEW_SECRET') || !$post || !in_array($post->post_type, STAD_HL_PREVIEW_TYPES, true)) {
		return null;
	}
	$exp = time() + STAD_HL_PREVIEW_TTL;
	return add_query_arg([
		'type' => $post->post_type,
		'id' => $post->ID,
		'exp' => $exp,
		'sig' => stad_hl_preview_sig($post->post_type, $post->ID, $exp),
	], untrailingslashit(STAD_PREVIEW_URL) . '/preview/');
}

add_filter('preview_post_link', fn($link, $post) => stad_hl_preview_link($post) ?? $link, 10, 2);

// The block editor previews a *draft* at its plain WordPress link plus ?preview=true, without
// going through preview_post_link (that is only used for autosaves of published items). Such a
// request reaches the CMS front end, which would send it to the static site's home page.
//
// A preview request must never fall through to the front-end redirect (security.php), and runs
// before it. Instead:
//   - editor recognised → the signed /preview/ link;
//   - not logged in on this request → the login page, which comes back here afterwards;
//   - logged in but this item can't be previewed → a plain message.
// The same goes for the plain address of an unpublished item, without `preview=true`: the block
// editor's "Draft saved. View Preview" notice links to the draft's `link` (`/?post_type=…&p=…`),
// not to a preview URL. Every such request is logged (no cookie values) so a failure can be
// diagnosed. (Found on jamesnizam.com 2026-11-17 and caseywei.com 2026-11-22.)
add_action('template_redirect', function () {
	// Only a queried *post* counts: on ?author=N the queried object is a user, whose ID would
	// otherwise be read as a post ID (and send visitors to the login page).
	$id = absint($_GET['preview_id'] ?? $_GET['p'] ?? $_GET['page_id'] ?? 0)
		?: (get_queried_object() instanceof WP_Post ? get_queried_object_id() : 0);
	$post = $id ? get_post($id) : null;
	$unpublished = $post && in_array($post->post_type, STAD_HL_PREVIEW_TYPES, true) && $post->post_status !== 'publish';
	if (empty($_GET['preview']) && !$unpublished) return;
	$user = get_current_user_id();
	$can = $post && $user && current_user_can('edit_post', $post->ID);
	$link = $can ? stad_hl_preview_link($post) : null;
	$cookie = (bool) preg_grep('/^wordpress_logged_in_/', array_keys($_COOKIE));
	stad_hl_log('preview', sprintf(
		'%s id=%d type=%s cookie=%s user=%d can_edit=%s → %s | %s',
		$_SERVER['REQUEST_URI'] ?? '', $id, $post->post_type ?? '-', $cookie ? 'yes' : 'no', $user,
		$can ? 'yes' : 'no', $link ? 'signed link' : ($user ? 'message' : 'login'), substr($_SERVER['HTTP_USER_AGENT'] ?? '', 0, 80)
	));
	nocache_headers();
	if ($link) {
		wp_redirect($link, 302);
		exit;
	}
	if (!$user) {
		wp_safe_redirect(wp_login_url(home_url($_SERVER['REQUEST_URI'] ?? '/')), 302);
		exit;
	}
	wp_die(
		esc_html__('This item can’t be previewed on the site. Publish it, or edit it and check it after publishing.'),
		esc_html__('Preview not available'),
		['response' => 200, 'back_link' => true]
	);
}, -1);

add_action('rest_api_init', function () {
	register_rest_route('stad/v1', '/preview', [
		'methods' => 'GET',
		'permission_callback' => '__return_true', // authorised by the signature below
		'args' => [
			'type' => ['required' => true, 'type' => 'string', 'enum' => STAD_HL_PREVIEW_TYPES],
			'id' => ['required' => true, 'type' => 'integer'],
			'exp' => ['required' => true, 'type' => 'integer'],
			'sig' => ['required' => true, 'type' => 'string'],
		],
		'callback' => 'stad_hl_preview',
	]);
});

function stad_hl_preview(WP_REST_Request $req) {
	$type = (string) $req['type'];
	$id = (int) $req['id'];
	$exp = (int) $req['exp'];
	$now = time();
	$valid = defined('STAD_PREVIEW_SECRET')
		&& $exp >= $now
		&& $exp <= $now + STAD_HL_PREVIEW_TTL + 60
		&& hash_equals(stad_hl_preview_sig($type, $id, $exp), (string) $req['sig']);
	if (!$valid) {
		return new WP_Error('stad_preview_invalid', 'This preview link is invalid or has expired. Click Preview in WordPress again.', ['status' => 403]);
	}

	$post = get_post($id);
	if (!$post || $post->post_type !== $type || $post->post_status === 'trash') {
		return new WP_Error('stad_preview_missing', 'Not found.', ['status' => 404]);
	}

	// Use the newest unsaved/saved revision (autosave or revision) if it is newer than the post.
	$latest = get_posts([
		'post_type' => 'revision',
		'post_parent' => $id,
		'post_status' => 'inherit',
		'numberposts' => 1,
		'orderby' => 'modified',
		'order' => 'DESC',
		'suppress_filters' => true,
	]);
	$view = clone $post;
	if ($latest && strtotime($latest[0]->post_modified_gmt) > strtotime($post->post_modified_gmt)) {
		$view->post_title = $latest[0]->post_title;
		$view->post_content = $latest[0]->post_content;
		$view->post_excerpt = $latest[0]->post_excerpt;
		$view->post_modified = $latest[0]->post_modified;
		$view->post_modified_gmt = $latest[0]->post_modified_gmt;
	}
	if ($view->post_name === '') {
		$view->post_name = 'preview-' . $id; // unsaved drafts have no slug yet
	}

	// Same JSON shape as /wp/v2/{type}/{id}, including ACF and the custom fields.
	$controller = new WP_REST_Posts_Controller($type);
	$inner = new WP_REST_Request('GET', "/wp/v2/$type/$id");
	$inner->set_param('context', 'view');
	$data = $controller->prepare_item_for_response($view, $inner)->get_data();

	$res = new WP_REST_Response($data, 200);
	$res->header('Cache-Control', 'no-store, private');
	return $res;
}
