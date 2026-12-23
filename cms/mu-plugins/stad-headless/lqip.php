<?php
/**
 * Blur-up placeholders ("LQIP") for every uploaded image.
 *
 * Each image gets a tiny copy (max 64×64 px, WebP, ~0.5–1.3 KB) stored as a data: URI in
 * attachment meta `_stad_lqip` (hidden from the editor). The static site embeds it in the
 * page, shows it stretched and blurred, and fades the real image in over it once loaded.
 *
 *   - made automatically whenever an image's metadata is saved (upload, crop/rotate in WP);
 *   - exposed read-only as `lqip` on /wp-json/wp/v2/media (null if none);
 *   - backfill / rebuild with WP-CLI:  wp stad lqip [--force] [--dry-run]
 *     (also run by cms/scripts/post-sync.sh, because a database import drops the meta).
 */
defined('ABSPATH') || exit;

const STAD_HL_LQIP_META = '_stad_lqip';
// 64 px (was 32): enough detail that a photo is recognisable while it loads (as on
// germainekoh.com, 2026-11-28); the site blurs it lightly (blurBackground in shared/utils/normalize.ts).
const STAD_HL_LQIP_SIZE = 64;     // longest side, px
const STAD_HL_LQIP_QUALITY = 50;

// Runs on upload (first save of the metadata) and again when an image is edited in WP, which
// writes a new file. Later saves for the same file (e.g. while WP makes the other sizes) skip.
add_filter('wp_update_attachment_metadata', function ($data, $id) {
	if (is_array($data) && !empty($data['file'])) {
		stad_hl_lqip_ensure((int) $id, $data['file']);
	}
	return $data;
}, 20, 2);

add_action('rest_api_init', function () {
	register_rest_field('attachment', 'lqip', [
		'get_callback' => fn($object) => stad_hl_lqip_get((int) $object['id']),
		'schema' => ['type' => ['string', 'null'], 'description' => 'Tiny blurred placeholder (data: URI).', 'context' => ['view', 'edit'], 'readonly' => true],
	]);
});

function stad_hl_lqip_get(int $id): ?string {
	$meta = get_post_meta($id, STAD_HL_LQIP_META, true);
	return is_array($meta) && !empty($meta['uri']) ? $meta['uri'] : null;
}

/**
 * Makes the placeholder unless one already exists for this exact file.
 * Returns 'made', 'kept' (up to date), 'skipped' (not an image) or 'failed'.
 */
function stad_hl_lqip_ensure(int $id, ?string $file = null, bool $force = false): string {
	if (!wp_attachment_is_image($id)) return 'skipped';
	$file ??= (string) get_post_meta($id, '_wp_attached_file', true);
	$meta = get_post_meta($id, STAD_HL_LQIP_META, true);
	if (!$force && is_array($meta) && ($meta['src'] ?? '') === $file && !empty($meta['uri'])) return 'kept';

	$uploads = wp_get_upload_dir();
	$path = path_join($uploads['basedir'], $file);
	$uri = is_readable($path) ? stad_hl_lqip_make($path) : null;
	if (!$uri) {
		stad_hl_log('cms-lqip', "failed for attachment $id ($file)");
		return 'failed';
	}
	update_post_meta($id, STAD_HL_LQIP_META, ['src' => $file, 'uri' => $uri]);
	return 'made';
}

/** Tiny WebP (JPEG if the server can't write WebP) as a data: URI, or null on failure. */
function stad_hl_lqip_make(string $path): ?string {
	$size = STAD_HL_LQIP_SIZE;
	if (extension_loaded('imagick')) {
		try {
			$im = new Imagick();
			$im->setOption('jpeg:size', ($size * 4) . 'x' . ($size * 4)); // decode big JPEGs at low res: fast
			$im->readImage($path . '[0]');                                 // first frame of GIFs
			if (method_exists($im, 'autoOrient')) $im->autoOrient();
			if ($im->getImageColorspace() === Imagick::COLORSPACE_CMYK) $im->transformImageColorspace(Imagick::COLORSPACE_SRGB);
			$im->thumbnailImage($size, $size, true);
			$im->stripImage();
			$mime = in_array('WEBP', Imagick::queryFormats('WEBP'), true) ? 'image/webp' : 'image/jpeg';
			if ($mime === 'image/jpeg') { // JPEG has no transparency: put PNG/GIF cut-outs on white
				$im->setImageBackgroundColor('white');
				$im->setImageAlphaChannel(Imagick::ALPHACHANNEL_REMOVE);
			}
			$im->setImageFormat($mime === 'image/webp' ? 'webp' : 'jpeg');
			$im->setImageCompressionQuality(STAD_HL_LQIP_QUALITY);
			$blob = $im->getImageBlob();
			$im->clear();
			return $blob ? "data:$mime;base64," . base64_encode($blob) : null;
		} catch (Throwable $e) {
			stad_hl_log('cms-lqip', 'imagick: ' . $e->getMessage());
			// fall through to WordPress's own editor (GD)
		}
	}
	$editor = wp_get_image_editor($path);
	if (is_wp_error($editor) || is_wp_error($editor->resize($size, $size))) return null;
	$editor->set_quality(STAD_HL_LQIP_QUALITY);
	$mime = wp_image_editor_supports(['mime_type' => 'image/webp']) ? 'image/webp' : 'image/jpeg';
	$tmp = wp_tempnam('lqip');
	$saved = $editor->save($tmp, $mime);
	$blob = is_wp_error($saved) ? '' : (string) file_get_contents($saved['path']);
	@unlink($tmp);
	if (!is_wp_error($saved)) @unlink($saved['path']);
	return $blob ? "data:$mime;base64," . base64_encode($blob) : null;
}

if (defined('WP_CLI') && WP_CLI) {
	/**
	 * Makes blur-up placeholders for images that don't have one yet.
	 *
	 * ## OPTIONS
	 *
	 * [--force]
	 * : Remake every placeholder, even up-to-date ones.
	 *
	 * [--dry-run]
	 * : Only count what would be made.
	 *
	 * ## EXAMPLES
	 *
	 *     wp stad lqip
	 */
	WP_CLI::add_command('stad lqip', function ($args, $assoc) {
		$force = !empty($assoc['force']);
		$dry = !empty($assoc['dry-run']);
		$ids = get_posts(['post_type' => 'attachment', 'post_mime_type' => 'image', 'post_status' => 'any', 'posts_per_page' => -1, 'fields' => 'ids']);
		$count = ['made' => 0, 'kept' => 0, 'skipped' => 0, 'failed' => 0, 'missing' => 0];
		$bytes = 0;
		foreach ($ids as $id) {
			if ($dry) {
				stad_hl_lqip_get($id) && !$force ? $count['kept']++ : $count['missing']++;
				continue;
			}
			$r = stad_hl_lqip_ensure($id, null, $force);
			$count[$r]++;
			if ($r === 'failed') WP_CLI::warning("attachment $id: could not make a placeholder");
			$bytes += strlen((string) stad_hl_lqip_get($id));
		}
		$summary = $dry
			? sprintf('%d images: %d up to date, %d would be made (dry run).', count($ids), $count['kept'], $count['missing'])
			: sprintf('%d images: %d made, %d up to date, %d failed. Average placeholder %d bytes.', count($ids), $count['made'], $count['kept'], $count['failed'], count($ids) ? $bytes / count($ids) : 0);
		$count['failed'] ? WP_CLI::warning($summary) : WP_CLI::success($summary);
	});
}
