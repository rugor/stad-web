<?php
/**
 * Images used on a published post or page must be visible to the site.
 *
 * WordPress attaches an upload to the post it was uploaded on, and hides attachments of an
 * unpublished post (a draft) from the public REST API (401). Reuse such an image on a published
 * post and the site gets no sizes and no blur-up for it (it falls back to the full file).
 * So: when a post or page is saved while published, every image or video it uses that still
 * belongs to an unpublished post moves to it. Unattached media (parent 0) is public and left alone.
 *
 *   - on save (published posts and pages);
 *   - backfill with WP-CLI:  wp stad media-parents [--dry-run]
 */
defined('ABSPATH') || exit;

add_action('save_post', function ($id, $post) {
	if (wp_is_post_revision($id) || !in_array($post->post_type, STAD_HL_PUBLIC_TYPES, true)) return;
	if ($post->post_status !== 'publish') return;
	stad_hl_adopt_media((int) $id);
}, 20, 2);

/** The attachment IDs a post uses: featured image, blocks in the text, image fields. */
function stad_hl_used_media(int $id): array {
	$ids = [(int) get_post_thumbnail_id($id)];
	$content = (string) get_post_field('post_content', $id);
	preg_match_all('/wp-image-(\d+)|"id":(\d+)/', $content, $m);
	foreach (array_merge($m[1], $m[2]) as $n) $ids[] = (int) $n;
	if (function_exists('get_fields')) {
		$fields = (array) get_fields($id);
		array_walk_recursive($fields, function ($v) use (&$ids) {
			if (is_int($v) || (is_string($v) && ctype_digit($v))) $ids[] = (int) $v;
		});
	}
	return array_values(array_filter(array_unique($ids), fn($n) => $n > 0 && get_post_type($n) === 'attachment'));
}

/**
 * Moves the media a published post uses from unpublished posts to it. Returns the IDs moved (or
 * that would be, with $dry).
 */
function stad_hl_adopt_media(int $id, bool $dry = false): array {
	$moved = [];
	foreach (stad_hl_used_media($id) as $att) {
		$parent = (int) wp_get_post_parent_id($att);
		if (!$parent || $parent === $id || get_post_status($parent) === 'publish') continue;
		if (!$dry) wp_update_post(['ID' => $att, 'post_parent' => $id]);
		$moved[] = $att;
	}
	return $moved;
}

if (defined('WP_CLI') && WP_CLI) {
	/**
	 * Moves media used on published posts and pages away from unpublished posts (see above).
	 *
	 * [--dry-run]
	 * : Only list what would move.
	 *
	 *     wp stad media-parents
	 */
	WP_CLI::add_command('stad media-parents', function ($args, $assoc) {
		$dry = !empty($assoc['dry-run']);
		$posts = get_posts(['post_type' => STAD_HL_PUBLIC_TYPES, 'post_status' => 'publish', 'posts_per_page' => -1, 'fields' => 'ids']);
		$total = 0;
		foreach ($posts as $p) {
			foreach (stad_hl_adopt_media((int) $p, $dry) as $att) {
				WP_CLI::log(sprintf('%s media %d → "%s" (%d)', $dry ? 'would move' : 'moved', $att, get_the_title($p), $p));
				$total++;
			}
		}
		WP_CLI::success(sprintf('%d media %s.', $total, $dry ? 'would move' : 'moved'));
	});
}
