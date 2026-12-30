<?php
/**
 * "Subscribers" screen in wp-admin: see, search, add, unsubscribe, delete, import and download the
 * newsletter list (subscribers.php). For administrators and the "Newsletter Manager" role.
 * Every change goes through admin-post.php with a nonce and a capability check.
 */
defined('ABSPATH') || exit;

const STAD_HL_SUBS_PAGE = 'stad-subscribers';
const STAD_HL_SUBS_PER_PAGE = 50;

add_action('admin_menu', function () {
	add_menu_page('Subscribers', 'Subscribers', 'manage_stad_subscribers', STAD_HL_SUBS_PAGE, 'stad_hl_subs_page', 'dashicons-email-alt', 26);
});

function stad_hl_subs_page_url(array $args = []): string {
	return add_query_arg(array_merge(['page' => STAD_HL_SUBS_PAGE], $args), admin_url('admin.php'));
}

/** Checks capability and nonce for an admin-post action, or stops. */
function stad_hl_subs_guard(string $action): void {
	if (!current_user_can('manage_stad_subscribers')) {
		wp_die('You are not allowed to manage subscribers.', 403);
	}
	check_admin_referer($action);
}

/** Back to the screen with a message (and the list view the person was on). */
function stad_hl_subs_back(string $msg, string $type = 'success'): void {
	$keep = array_intersect_key(wp_unslash($_POST + $_GET), array_flip(['s', 'status', 'paged']));
	wp_safe_redirect(stad_hl_subs_page_url(array_map('sanitize_text_field', $keep) + ['msg' => rawurlencode($msg), 'type' => $type]));
	exit;
}

// ---------- actions ----------

add_action('admin_post_stad_subs_add', function () {
	stad_hl_subs_guard('stad_subs_add');
	$email = stad_hl_subs_email((string) wp_unslash($_POST['email'] ?? ''));
	if (!$email) {
		stad_hl_subs_back('That is not a valid email address.', 'error');
	}
	if (stad_hl_subs_insert($email, 'subscribed', '', 'Added by ' . wp_get_current_user()->user_login . ' on ' . gmdate('Y-m-d'))) {
		stad_hl_subs_back("Added $email.");
	}
	$row = stad_hl_subs_find($email);
	stad_hl_subs_back($row && $row['status'] === 'unsubscribed'
		? "$email unsubscribed earlier, so it was not added. Use Resubscribe only if they asked to be added again."
		: "$email is already on the list.", 'warning');
});

add_action('admin_post_stad_subs_row', function () {
	$id = absint($_POST['id'] ?? 0);
	$do = sanitize_key($_POST['do'] ?? '');
	stad_hl_subs_guard("stad_subs_row_$id");
	global $wpdb;
	$t = stad_hl_subs_table();
	$email = $wpdb->get_var($wpdb->prepare("SELECT email FROM $t WHERE id = %d", $id));
	if (!$email) {
		stad_hl_subs_back('That address is no longer on the list.', 'warning');
	}
	switch ($do) {
		case 'unsubscribe':
			stad_hl_subs_set_status($id, 'unsubscribed');
			stad_hl_subs_back("Unsubscribed $email.");
		case 'resubscribe':
			stad_hl_subs_set_status($id, 'subscribed');
			stad_hl_subs_back("Subscribed $email again.");
		case 'delete':
			$wpdb->delete($t, ['id' => $id]);
			stad_hl_subs_back("Deleted $email.");
	}
	stad_hl_subs_back('Unknown action.', 'error');
});

add_action('admin_post_stad_subs_import', function () {
	stad_hl_subs_guard('stad_subs_import');
	$file = $_FILES['csv'] ?? null;
	if (!$file || ($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK || !is_uploaded_file($file['tmp_name'])) {
		stad_hl_subs_back('Choose a CSV file to import.', 'error');
	}
	$c = stad_hl_subs_import($file['tmp_name'], !empty($_POST['as_unsubscribed']));
	stad_hl_subs_back(sprintf(
		'Import done: %d added, %d marked unsubscribed, %d already on the list (unchanged), %d without a valid address.',
		$c['added'], $c['unsubscribed'], $c['present'], $c['invalid']
	), $c['added'] + $c['unsubscribed'] > 0 ? 'success' : 'warning');
});

add_action('admin_post_stad_subs_download', function () {
	stad_hl_subs_guard('stad_subs_download');
	nocache_headers();
	header('Content-Type: text/csv; charset=utf-8');
	$list = ($_POST['list'] ?? '') === 'unsubscribed' ? 'unsubscribed' : 'subscribed';
	header('Content-Disposition: attachment; filename="stad-' . $list . '-' . gmdate('Y-m-d') . '.csv"');
	echo stad_hl_subs_csv($list); // phpcs:ignore WordPress.Security.EscapeOutput -- CSV, not HTML
	exit;
});

// ---------- screen ----------

function stad_hl_subs_page(): void {
	if (!current_user_can('manage_stad_subscribers')) {
		return;
	}
	global $wpdb;
	$t = stad_hl_subs_table();
	$search = sanitize_text_field(wp_unslash($_GET['s'] ?? ''));
	$status = in_array($_GET['status'] ?? '', ['subscribed', 'unsubscribed'], true) ? $_GET['status'] : '';
	$paged = max(1, absint($_GET['paged'] ?? 1));

	$counts = ['subscribed' => 0, 'unsubscribed' => 0];
	foreach ($wpdb->get_results("SELECT status, COUNT(*) n FROM $t GROUP BY status", ARRAY_A) as $r) {
		$counts[$r['status']] = (int) $r['n'];
	}
	$where = '1=1';
	$args = [];
	if ($status) {
		$where .= ' AND status = %s';
		$args[] = $status;
	}
	if ($search !== '') {
		$where .= ' AND (email LIKE %s OR source_path LIKE %s)';
		$like = '%' . $wpdb->esc_like($search) . '%';
		array_push($args, $like, $like);
	}
	$prep = fn(string $sql) => $args ? $wpdb->prepare($sql, ...$args) : $sql;
	$total = (int) $wpdb->get_var($prep("SELECT COUNT(*) FROM $t WHERE $where"));
	$pages = max(1, (int) ceil($total / STAD_HL_SUBS_PER_PAGE));
	$paged = min($paged, $pages);
	$offset = ($paged - 1) * STAD_HL_SUBS_PER_PAGE;
	$rows = $wpdb->get_results($prep("SELECT * FROM $t WHERE $where ORDER BY created_at DESC, id DESC LIMIT " . STAD_HL_SUBS_PER_PAGE . " OFFSET $offset"), ARRAY_A);

	$post_url = admin_url('admin-post.php');
	$view = fn(string $s, string $label, int $n) => sprintf(
		'<a href="%s"%s>%s <span class="count">(%d)</span></a>',
		esc_url(stad_hl_subs_page_url($s ? ['status' => $s] : [])),
		$status === $s ? ' class="current" aria-current="page"' : '',
		esc_html($label),
		$n
	);
	?>
	<div class="wrap stad-subs">
		<h1 class="wp-heading-inline">Subscribers</h1>
		<hr class="wp-header-end">

		<?php if (!empty($_GET['msg'])) :
			$type = in_array($_GET['type'] ?? '', ['success', 'warning', 'error'], true) ? $_GET['type'] : 'info'; ?>
			<div class="notice notice-<?php echo esc_attr($type); ?> is-dismissible"><p><?php echo esc_html(wp_unslash($_GET['msg'])); ?></p></div>
		<?php endif; ?>

		<ul class="subsubsub">
			<li><?php echo $view('', 'All', $counts['subscribed'] + $counts['unsubscribed']); ?> |</li>
			<li><?php echo $view('subscribed', 'Subscribed', $counts['subscribed']); ?> |</li>
			<li><?php echo $view('unsubscribed', 'Unsubscribed', $counts['unsubscribed']); ?></li>
		</ul>

		<form method="get" class="search-form">
			<input type="hidden" name="page" value="<?php echo esc_attr(STAD_HL_SUBS_PAGE); ?>">
			<?php if ($status) : ?><input type="hidden" name="status" value="<?php echo esc_attr($status); ?>"><?php endif; ?>
			<p class="search-box">
				<label class="screen-reader-text" for="subs-search">Search subscribers</label>
				<input type="search" id="subs-search" name="s" value="<?php echo esc_attr($search); ?>" placeholder="Email or sign-up page">
				<input type="submit" class="button" value="Search">
			</p>
		</form>

		<table class="wp-list-table widefat fixed striped">
			<thead><tr>
				<th scope="col" style="width:32%">Email</th>
				<th scope="col" style="width:12%">Status</th>
				<th scope="col" style="width:16%">Signed up</th>
				<th scope="col">Sign-up page</th>
				<th scope="col" style="width:22%">Actions</th>
			</tr></thead>
			<tbody>
			<?php if (!$rows) : ?>
				<tr><td colspan="5"><?php echo $search !== '' ? 'No addresses match your search.' : 'No subscribers yet.'; ?></td></tr>
			<?php endif; ?>
			<?php foreach ($rows as $r) :
				$id = (int) $r['id'];
				$subscribed = $r['status'] === 'subscribed'; ?>
				<tr>
					<td><strong><?php echo esc_html($r['email']); ?></strong></td>
					<td><?php echo $subscribed ? 'Subscribed' : '<span style="color:#996800">Unsubscribed</span>'; ?></td>
					<td><?php echo esc_html(get_date_from_gmt($r['created_at'], 'Y-m-d H:i')); ?></td>
					<td><?php echo $r['source_path'] !== '' ? esc_html($r['source_path']) : '<span aria-hidden="true">—</span>'; ?></td>
					<td>
						<form method="post" action="<?php echo esc_url($post_url); ?>" style="display:inline">
							<?php wp_nonce_field("stad_subs_row_$id"); ?>
							<input type="hidden" name="action" value="stad_subs_row">
							<input type="hidden" name="id" value="<?php echo $id; ?>">
							<input type="hidden" name="s" value="<?php echo esc_attr($search); ?>">
							<input type="hidden" name="status" value="<?php echo esc_attr($status); ?>">
							<input type="hidden" name="paged" value="<?php echo $paged; ?>">
							<?php if ($subscribed) : ?>
								<button class="button button-small" name="do" value="unsubscribe">Unsubscribe</button>
							<?php else : ?>
								<button class="button button-small" name="do" value="resubscribe"
									onclick="return confirm('Subscribe this address again? Only do this if they asked.')">Resubscribe</button>
							<?php endif; ?>
							<button class="button button-small button-link-delete" name="do" value="delete"
								onclick="return confirm('Delete <?php echo esc_js($r['email']); ?> from the list for good? If they asked to stop getting emails, use Unsubscribe instead, so a later import cannot add them back.')">Delete</button>
						</form>
					</td>
				</tr>
			<?php endforeach; ?>
			</tbody>
		</table>

		<?php if ($pages > 1) : ?>
			<div class="tablenav bottom"><div class="tablenav-pages">
				<span class="displaying-num"><?php echo (int) $total; ?> addresses</span>
				<?php echo paginate_links([
					'base' => add_query_arg('paged', '%#%'),
					'format' => '',
					'current' => $paged,
					'total' => $pages,
				]); ?>
			</div></div>
		<?php endif; ?>

		<div class="stad-subs-tools">
			<div class="card">
				<h2>Add an address</h2>
				<form method="post" action="<?php echo esc_url($post_url); ?>">
					<?php wp_nonce_field('stad_subs_add'); ?>
					<input type="hidden" name="action" value="stad_subs_add">
					<label for="subs-add">Email</label>
					<input type="email" id="subs-add" name="email" required>
					<button class="button button-primary">Add</button>
				</form>
				<p class="description">Only add people who asked to get the newsletter.</p>
			</div>

			<div class="card">
				<h2>Import a CSV file</h2>
				<form method="post" action="<?php echo esc_url($post_url); ?>" enctype="multipart/form-data">
					<?php wp_nonce_field('stad_subs_import'); ?>
					<input type="hidden" name="action" value="stad_subs_import">
					<p><input type="file" name="csv" accept=".csv,text/csv" required></p>
					<p><label><input type="checkbox" name="as_unsubscribed" value="1"> These people unsubscribed (mark them as unsubscribed)</label></p>
					<button class="button">Import</button>
				</form>
				<p class="description">One address per line (the first address on each line is used). Addresses already on the list are left as they are; nobody who unsubscribed is ever added back.</p>
			</div>

			<div class="card">
				<h2>Download the list</h2>
				<form method="post" action="<?php echo esc_url($post_url); ?>">
					<?php wp_nonce_field('stad_subs_download'); ?>
					<input type="hidden" name="action" value="stad_subs_download">
					<button class="button" name="list" value="subscribed">Download subscribed (CSV)</button>
					<button class="button" name="list" value="unsubscribed">Download unsubscribed (CSV)</button>
				</form>
				<p class="description"><strong>Subscribed:</strong> who gets the newsletter, with each person's unsubscribe link (columns <code>EMail</code>, <code>Unsubscribe</code>). <strong>Unsubscribed:</strong> who must not be emailed, with the date (columns <code>EMail</code>, <code>Unsubscribed</code>).</p>
			</div>
		</div>

		<div class="card stad-subs-howto">
			<h2>How to send a newsletter</h2>
			<ol>
				<li>Open the mail tool (e.g. SerialMailer) and select the Stadacona list.</li>
				<li>Get the latest list <strong>every time</strong>, or people who unsubscribed may still get the email:
					<ul>
						<li>Online list: press <strong>Download</strong> in SerialMailer.</li>
						<li>Or: press <strong>Download subscribed</strong> above and import the file into SerialMailer.</li>
					</ul>
				</li>
				<li>Write the message. Keep the footer: sender name, mailing address, contact email and the <code>Unsubscribe</code> field.</li>
				<li>Send a test to yourself and click its unsubscribe link (then press Resubscribe here for your address).</li>
				<li>Send.</li>
			</ol>
			<p>Make all list changes here, in WordPress. Changes made in SerialMailer are replaced at the next download.</p>
			<p class="description">For SerialMailer's online list: address <code><?php echo esc_html(rest_url('stad/v1/export')); ?></code>, user <code>serialmailer</code>, and that user's application password.</p>
		</div>
	</div>
	<style>
		.stad-subs .search-form { float: right; margin-top: 4px; }
		.stad-subs .wp-list-table { clear: both; margin-top: 8px; }
		.stad-subs-tools { display: flex; flex-wrap: wrap; gap: 16px; }
		.stad-subs .card { max-width: 420px; flex: 1 1 300px; }
		.stad-subs .card input[type=email] { display: block; width: 100%; margin: 4px 0 8px; }
		.stad-subs-howto { max-width: 860px !important; }
		.stad-subs-howto ul { list-style: disc; margin: 6px 0 0 20px; }
	</style>
	<?php
}
