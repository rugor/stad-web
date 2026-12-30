<?php
/**
 * The newsletter list, kept in WordPress: who subscribed and who unsubscribed (both are kept).
 * Table {prefix}stad_subscribers; one row per address. Rows are never removed by code except
 * by the Delete button on the Subscribers screen. The table is never dropped.
 *
 * Who can do what:
 *  - manage_stad_subscribers: the Subscribers screen (administrators, "Newsletter Manager").
 *  - export_stad_subscribers: the CSV for SerialMailer (the above, plus "SerialMailer Export",
 *    a user that can do nothing else and signs in with an Application Password).
 *
 * REST routes: subscribe.php. Admin screen: subscribers-admin.php.
 */
defined('ABSPATH') || exit;

const STAD_HL_SUBS_VERSION = '1';

function stad_hl_subs_table(): string {
	global $wpdb;
	return $wpdb->prefix . 'stad_subscribers';
}

// Creates or updates the table and the roles once per version (cheap autoloaded option check).
add_action('init', function () {
	if (get_option('stad_subscribers_version') === STAD_HL_SUBS_VERSION) {
		return;
	}
	global $wpdb;
	require_once ABSPATH . 'wp-admin/includes/upgrade.php';
	$table = stad_hl_subs_table();
	$charset = $wpdb->get_charset_collate();
	// dbDelta wants two spaces after PRIMARY KEY and one field per line.
	dbDelta("CREATE TABLE $table (
		id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
		email varchar(190) NOT NULL,
		status varchar(20) NOT NULL DEFAULT 'subscribed',
		token char(48) NOT NULL,
		source_path varchar(200) NOT NULL DEFAULT '',
		consent_text text NOT NULL,
		created_at datetime NOT NULL,
		updated_at datetime NOT NULL,
		PRIMARY KEY  (id),
		UNIQUE KEY email (email),
		UNIQUE KEY token (token),
		KEY status (status)
	) $charset;");

	$both = ['read' => true, 'manage_stad_subscribers' => true, 'export_stad_subscribers' => true];
	remove_role('stad_newsletter_manager');
	add_role('stad_newsletter_manager', 'Newsletter Manager', $both);
	remove_role('stad_serialmailer');
	add_role('stad_serialmailer', 'SerialMailer Export', ['read' => true, 'export_stad_subscribers' => true]);
	if ($admin = get_role('administrator')) {
		$admin->add_cap('manage_stad_subscribers');
		$admin->add_cap('export_stad_subscribers');
	}
	update_option('stad_subscribers_version', STAD_HL_SUBS_VERSION, true);
}, 5);

/**
 * A clean, lowercase address, or null. Addresses starting with = + - @ are refused: they would
 * run as formulas when the CSV is opened in a spreadsheet.
 */
function stad_hl_subs_email(string $raw): ?string {
	$email = strtolower(sanitize_email(trim($raw)));
	if ($email === '' || strlen($email) > 190 || !is_email($email) || strpbrk($email[0], '=+-@') !== false) {
		return null;
	}
	return $email;
}

function stad_hl_subs_find(string $email): ?array {
	global $wpdb;
	$t = stad_hl_subs_table();
	return $wpdb->get_row($wpdb->prepare("SELECT * FROM $t WHERE email = %s", $email), ARRAY_A) ?: null;
}

function stad_hl_subs_now(): string {
	return current_time('mysql', true); // UTC
}

/** Inserts a row. Returns false if the address is already there. */
function stad_hl_subs_insert(string $email, string $status, string $source, string $consent): bool {
	global $wpdb;
	$now = stad_hl_subs_now();
	$wpdb->suppress_errors(true);
	$ok = $wpdb->insert(stad_hl_subs_table(), [
		'email' => $email,
		'status' => $status,
		'token' => bin2hex(random_bytes(24)),
		'source_path' => $source,
		'consent_text' => $consent,
		'created_at' => $now,
		'updated_at' => $now,
	]);
	$wpdb->suppress_errors(false);
	return (bool) $ok;
}

function stad_hl_subs_set_status(int $id, string $status, ?string $consent = null): void {
	global $wpdb;
	$data = ['status' => $status, 'updated_at' => stad_hl_subs_now()];
	if ($consent !== null) {
		$data['consent_text'] = $consent;
	}
	$wpdb->update(stad_hl_subs_table(), $data, ['id' => $id]);
}

/**
 * A sign-up from the website. Someone who unsubscribed and signs up again is subscribed again
 * (they asked). Returns 'added', 'resubscribed' or 'exists'.
 */
function stad_hl_subs_signup(string $email, string $source): string {
	if (stad_hl_subs_insert($email, 'subscribed', $source, STAD_CONSENT_TEXT)) {
		return 'added';
	}
	$row = stad_hl_subs_find($email);
	if ($row && $row['status'] !== 'subscribed') {
		stad_hl_subs_set_status((int) $row['id'], 'subscribed', STAD_CONSENT_TEXT);
		return 'resubscribed';
	}
	return 'exists';
}

/** From an email's unsubscribe link. True if an address matched. */
function stad_hl_subs_unsubscribe_token(string $token): bool {
	global $wpdb;
	if (!preg_match('/^[0-9a-f]{48}$/', $token)) {
		return false;
	}
	$t = stad_hl_subs_table();
	$id = $wpdb->get_var($wpdb->prepare("SELECT id FROM $t WHERE token = %s", $token));
	if (!$id) {
		return false;
	}
	stad_hl_subs_set_status((int) $id, 'unsubscribed');
	return true;
}

/**
 * From the form on /unsubscribe/ (an address typed in). The address goes on the Unsubscribed list
 * whether or not it was subscribed, so it is never added later (e.g. by an import).
 */
function stad_hl_subs_unsubscribe_email(string $email): void {
	if (stad_hl_subs_insert($email, 'unsubscribed', '/unsubscribe/', 'Unsubscribed with the form on ' . gmdate('Y-m-d'))) {
		return;
	}
	$row = stad_hl_subs_find($email);
	if ($row && $row['status'] !== 'unsubscribed') {
		stad_hl_subs_set_status((int) $row['id'], 'unsubscribed');
	}
}

function stad_hl_subs_unsubscribe_url(string $token): string {
	return untrailingslashit(STAD_FRONTEND_URL) . '/unsubscribe/?t=' . $token;
}

/**
 * The list as CSV. Subscribed (for the mail tool): columns EMail, Unsubscribe (each person's own
 * link). Unsubscribed (the do-not-email list): columns EMail, Unsubscribed (date, UTC).
 */
function stad_hl_subs_csv(string $status = 'subscribed'): string {
	global $wpdb;
	$t = stad_hl_subs_table();
	$unsub = $status === 'unsubscribed';
	$rows = $wpdb->get_results($wpdb->prepare("SELECT email, token, updated_at FROM $t WHERE status = %s ORDER BY id", $unsub ? 'unsubscribed' : 'subscribed'), ARRAY_A);
	$out = fopen('php://temp', 'r+');
	fputcsv($out, $unsub ? ['EMail', 'Unsubscribed'] : ['EMail', 'Unsubscribe'], ',', '"', '');
	foreach ($rows as $r) {
		fputcsv($out, [$r['email'], $unsub ? $r['updated_at'] : stad_hl_subs_unsubscribe_url($r['token'])], ',', '"', '');
	}
	rewind($out);
	$csv = stream_get_contents($out);
	fclose($out);
	return $csv;
}

/**
 * Adds the addresses in a CSV file. Never subscribes anyone who unsubscribed. With
 * $as_unsubscribed (or a "status" column saying "unsubscribed"), the addresses are recorded as
 * unsubscribed, and subscribed ones that match are unsubscribed (for importing an old
 * provider's unsubscribe list).
 * Returns counts: added, unsubscribed, present, invalid.
 */
function stad_hl_subs_import(string $path, bool $as_unsubscribed): array {
	$counts = ['added' => 0, 'unsubscribed' => 0, 'present' => 0, 'invalid' => 0];
	$fh = fopen($path, 'r');
	if (!$fh) {
		return $counts;
	}
	$consent = 'Imported from a CSV file on ' . gmdate('Y-m-d');
	$status_col = null;
	$first = true;
	while (($cells = fgetcsv($fh, 0, ',', '"', '')) !== false) {
		$cells = array_map(fn($c) => trim((string) $c, " \t\n\r\0\x0B\xEF\xBB\xBF"), $cells);
		if ($first) {
			$first = false;
			$lower = array_map('strtolower', $cells);
			$found = array_search('status', $lower, true);
			if ($found !== false) {
				$status_col = $found;
			}
			// A header row has no address in it; skip it without counting.
			if (!array_filter($cells, fn($c) => is_email($c))) {
				continue;
			}
		}
		if ($cells === [''] || $cells === [null]) {
			continue; // blank line
		}
		$email = null;
		foreach ($cells as $c) {
			if (is_email($c)) {
				$email = stad_hl_subs_email($c);
				break;
			}
		}
		if (!$email) {
			$counts['invalid']++;
			continue;
		}
		$unsub = $as_unsubscribed || ($status_col !== null && strtolower($cells[$status_col] ?? '') === 'unsubscribed');
		if (stad_hl_subs_insert($email, $unsub ? 'unsubscribed' : 'subscribed', '', $consent)) {
			$counts[$unsub ? 'unsubscribed' : 'added']++;
			continue;
		}
		$row = stad_hl_subs_find($email);
		if ($unsub && $row && $row['status'] === 'subscribed') {
			stad_hl_subs_set_status((int) $row['id'], 'unsubscribed');
			$counts['unsubscribed']++;
		} else {
			$counts['present']++;
		}
	}
	fclose($fh);
	return $counts;
}
