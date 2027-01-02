<?php
/**
 * Rebuild the static site when content changes.
 *
 * A change schedules one `stad_hl_dispatch` event 60 s ahead (repeat changes inside that
 * window share it: a simple debounce). The VPS crontab runs due events every minute
 * (DISABLE_WP_CRON is on), and the handler sends GitHub a `repository_dispatch` of type
 * `cms-publish`, which starts the deploy workflow in rugor/stad-web.
 *
 * Failures are logged to ~/stad-logs/cms-dispatch.log and shown as an admin notice until a later
 * dispatch succeeds. Editors also get a "Rebuild site" button in the admin bar.
 */
defined('ABSPATH') || exit;

const STAD_HL_DISPATCH_HOOK = 'stad_hl_dispatch';
const STAD_HL_DEBOUNCE = 60;

/**
 * Rebuild on publish is on once STAD_GH_TOKEN is in wp-config.php (set when the site is first
 * deployed to stadaconatenants.ca). Until then publishing only saves; no errors, no Rebuild button.
 */
function stad_hl_rebuild_enabled(): bool {
	return defined('STAD_GH_TOKEN') && STAD_GH_TOKEN;
}

function stad_hl_schedule_rebuild(string $reason): void {
	if (!stad_hl_rebuild_enabled()) return;
	update_option('stad_hl_dispatch_reason', $reason, false);
	if (!wp_next_scheduled(STAD_HL_DISPATCH_HOOK)) {
		wp_schedule_single_event(time() + STAD_HL_DEBOUNCE, STAD_HL_DISPATCH_HOOK);
	}
}

// Publishing, updating a published item, unpublishing, trashing.
add_action('transition_post_status', function ($new, $old, $post) {
	if (!in_array($post->post_type, STAD_HL_PUBLIC_TYPES, true)) return;
	if ($new !== 'publish' && $old !== 'publish') return; // drafts don't change the site
	if (wp_is_post_revision($post) || wp_is_post_autosave($post)) return;
	stad_hl_schedule_rebuild("{$post->post_type} {$post->ID} {$old}→{$new}");
}, 10, 3);

// Categories are the Posts page's filters and appear on every post card.
foreach (['created_category', 'edited_category', 'delete_category'] as $hook) {
	add_action($hook, fn($id) => stad_hl_schedule_rebuild("category $id changed"));
}

// Media details (alt text, captions) appear on the site.
add_action('edit_attachment', fn($id) => stad_hl_schedule_rebuild("media $id edited"));

add_action(STAD_HL_DISPATCH_HOOK, 'stad_hl_dispatch');

/** Sends the repository_dispatch. Returns true on success. */
function stad_hl_dispatch(): bool {
	$reason = (string) get_option('stad_hl_dispatch_reason', 'scheduled');
	if (!defined('STAD_GH_TOKEN') || !STAD_GH_TOKEN) {
		stad_hl_dispatch_failed(0, 'STAD_GH_TOKEN is not defined in wp-config.php');
		return false;
	}
	$res = wp_remote_post('https://api.github.com/repos/' . STAD_GH_REPO . '/dispatches', [
		'timeout' => 15,
		'headers' => [
			'Authorization' => 'Bearer ' . STAD_GH_TOKEN,
			'Accept' => 'application/vnd.github+json',
			'X-GitHub-Api-Version' => '2022-11-28',
			'User-Agent' => 'stad-cms',
			'Content-Type' => 'application/json',
		],
		'body' => wp_json_encode(['event_type' => 'cms-publish', 'client_payload' => ['reason' => $reason]]),
	]);
	if (is_wp_error($res)) {
		stad_hl_dispatch_failed(0, $res->get_error_message());
		return false;
	}
	$code = (int) wp_remote_retrieve_response_code($res);
	// GitHub reports when the fine-grained token expires; warn editors ahead of time.
	$expires = wp_remote_retrieve_header($res, 'github-authentication-token-expiration');
	if ($expires) update_option('stad_hl_token_expires', (string) $expires, false);
	if ($code !== 204) {
		stad_hl_dispatch_failed($code, substr((string) wp_remote_retrieve_body($res), 0, 300));
		return false;
	}
	update_option('stad_hl_dispatch_last_ok', time(), false);
	delete_option('stad_hl_dispatch_error');
	stad_hl_log('cms-dispatch', "ok 204 ($reason)");
	return true;
}

function stad_hl_dispatch_failed(int $code, string $message): void {
	update_option('stad_hl_dispatch_error', ['time' => time(), 'code' => $code, 'message' => $message], false);
	stad_hl_log('cms-dispatch', "FAILED $code $message");
}

// ---------- admin notices ----------

add_action('admin_notices', function () {
	if (!current_user_can('edit_posts') || !stad_hl_rebuild_enabled()) return;
	if (isset($_GET['stad_rebuild'])) {
		$ok = $_GET['stad_rebuild'] === 'ok';
		printf('<div class="notice notice-%s is-dismissible"><p>%s</p></div>', $ok ? 'success' : 'error',
			$ok ? 'Site rebuild started. Changes appear on stadaconatenants.ca in about 3 minutes.' : 'The site rebuild could not be started (see below).');
	}
	$err = get_option('stad_hl_dispatch_error');
	if (is_array($err)) {
		printf(
			'<div class="notice notice-error"><p><strong>Site rebuild trigger failed</strong> %s (HTTP %d). Published changes will not appear on stadaconatenants.ca until this is fixed. If the GitHub token has expired, renew it (docs/secrets.md in stad-web).</p></div>',
			esc_html(human_time_diff($err['time']) . ' ago'),
			(int) $err['code']
		);
	}
	$expires = get_option('stad_hl_token_expires');
	if ($expires && strtotime($expires) && strtotime($expires) - time() < 14 * DAY_IN_SECONDS) {
		printf('<div class="notice notice-warning"><p>The GitHub token that rebuilds stadaconatenants.ca expires on <strong>%s</strong>. Renew it before then (docs/secrets.md in stad-web).</p></div>', esc_html(gmdate('F j, Y', strtotime($expires))));
	}
});

// ---------- "Rebuild site" button ----------

add_action('admin_bar_menu', function ($bar) {
	if (!current_user_can('edit_posts') || !stad_hl_rebuild_enabled()) return;
	$bar->add_node([
		'id' => 'stad-rebuild',
		'title' => 'Rebuild site',
		'href' => wp_nonce_url(admin_url('admin-post.php?action=stad_hl_rebuild'), 'stad_hl_rebuild'),
		'meta' => ['title' => 'Publish the current content to stadaconatenants.ca now'],
	]);
}, 100);

add_action('admin_post_stad_hl_rebuild', function () {
	if (!current_user_can('edit_posts')) wp_die('Not allowed', 403);
	check_admin_referer('stad_hl_rebuild');
	update_option('stad_hl_dispatch_reason', 'manual: ' . wp_get_current_user()->user_login, false);
	$ok = stad_hl_dispatch();
	$back = wp_get_referer() ?: admin_url();
	wp_safe_redirect(add_query_arg('stad_rebuild', $ok ? 'ok' : 'failed', $back));
	exit;
});
