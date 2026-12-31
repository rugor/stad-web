<?php
/**
 * Short video clips (Image rows on any page, Video blocks in posts/pages).
 *
 * Every uploaded video gets a cover image ("poster"): ffmpeg grabs a frame about 1 s in, which is
 * saved as an ordinary image attachment (so it gets srcset sizes and a blur-up placeholder from
 * lqip.php, like every photo) and set as the video's Featured image. Editors can replace it under
 * Media → (the video) → Featured image.
 *
 *   - made automatically on upload;
 *   - exposed read-only as `poster` ({id} or null) on /wp-json/wp/v2/media;
 *   - backfill with WP-CLI:  wp stad video-posters [--force]
 */
defined('ABSPATH') || exit;

// The Featured image box on video attachments.
add_action('init', fn() => add_post_type_support('attachment:video', 'thumbnail'));

// On upload, once WordPress has read the video's size and length.
add_filter('wp_generate_attachment_metadata', function ($data, $id) {
	if (str_starts_with((string) get_post_mime_type($id), 'video/')) stad_hl_video_poster((int) $id);
	return $data;
}, 20, 2);

add_action('rest_api_init', function () {
	register_rest_field('attachment', 'poster', [
		'get_callback' => function ($object) {
			$thumb = (int) get_post_thumbnail_id((int) $object['id']);
			return $thumb ? ['id' => $thumb] : null;
		},
		'schema' => ['type' => ['object', 'null'], 'description' => 'Cover image of a video.', 'context' => ['view', 'edit'], 'readonly' => true],
	]);
});

/**
 * Makes the cover unless the video has one. Returns 'made', 'kept', 'skipped' (not a video)
 * or 'failed'.
 */
function stad_hl_video_poster(int $id, bool $force = false): string {
	if (!str_starts_with((string) get_post_mime_type($id), 'video/')) return 'skipped';
	if (!$force && get_post_thumbnail_id($id)) return 'kept';
	$video = get_attached_file($id);
	if (!$video || !is_readable($video) || !function_exists('exec')) return stad_hl_video_fail($id, 'no file or no exec');
	$ffmpeg = is_executable('/usr/bin/ffmpeg') ? '/usr/bin/ffmpeg' : trim((string) @shell_exec('command -v ffmpeg'));
	if (!$ffmpeg) return stad_hl_video_fail($id, 'ffmpeg not found');

	$dir = dirname($video);
	$name = wp_unique_filename($dir, pathinfo($video, PATHINFO_FILENAME) . '-cover.jpg');
	$jpg = path_join($dir, $name);
	// About 1 s in (the very first frame is often black); clips shorter than that use their first frame.
	foreach (['1', '0'] as $at) {
		exec(sprintf('%s -nostdin -loglevel error -ss %s -i %s -frames:v 1 -q:v 3 -y %s 2>&1',
			escapeshellarg($ffmpeg), $at, escapeshellarg($video), escapeshellarg($jpg)), $out, $code);
		if ($code === 0 && is_readable($jpg) && filesize($jpg) > 0) break;
	}
	if (!is_readable($jpg) || !filesize($jpg)) return stad_hl_video_fail($id, 'ffmpeg made no frame');

	$cover = wp_insert_attachment([
		'post_mime_type' => 'image/jpeg',
		'post_title' => get_the_title($id) . ' (cover)',
		'post_status' => 'inherit',
	], $jpg, 0, true);
	if (is_wp_error($cover)) {
		@unlink($jpg);
		return stad_hl_video_fail($id, $cover->get_error_message());
	}
	require_once ABSPATH . 'wp-admin/includes/image.php';
	wp_update_attachment_metadata($cover, wp_generate_attachment_metadata($cover, $jpg)); // sizes + blur-up
	update_post_meta($cover, '_wp_attachment_image_alt', (string) get_post_meta($id, '_wp_attachment_image_alt', true));
	set_post_thumbnail($id, $cover);
	return 'made';
}

function stad_hl_video_fail(int $id, string $why): string {
	stad_hl_log('cms-video', "cover failed for attachment $id: $why");
	return 'failed';
}

if (defined('WP_CLI') && WP_CLI) {
	/**
	 * Makes cover images for videos that don't have one.
	 *
	 * [--force]
	 * : Make a new cover even for videos that have one.
	 *
	 *     wp stad video-posters
	 */
	WP_CLI::add_command('stad video-posters', function ($args, $assoc) {
		$ids = get_posts(['post_type' => 'attachment', 'post_mime_type' => 'video', 'post_status' => 'any', 'posts_per_page' => -1, 'fields' => 'ids']);
		$count = ['made' => 0, 'kept' => 0, 'skipped' => 0, 'failed' => 0];
		foreach ($ids as $id) {
			$r = stad_hl_video_poster((int) $id, !empty($assoc['force']));
			$count[$r]++;
			if ($r === 'failed') WP_CLI::warning("video $id: no cover (see the cms-video log)");
		}
		$summary = sprintf('%d videos: %d covers made, %d had one, %d failed.', count($ids), $count['made'], $count['kept'], $count['failed']);
		$count['failed'] ? WP_CLI::warning($summary) : WP_CLI::success($summary);
	});
}
