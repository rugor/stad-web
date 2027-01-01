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
 *
 * And a smaller web copy ("<name>-web.mp4" next to the original, which is kept): H.264/AAC, at most
 * 1280 px on the long side, "faststart" so it plays before it has fully downloaded (iPhone files
 * often can't). Made by ffmpeg in the background after upload (about a second per second of video),
 * so uploads stay quick; until it's ready, or if it isn't smaller, the site uses the original.
 *
 *   - exposed read-only as `web_src` (URL or null) on /wp-json/wp/v2/media;
 *   - removed with the video when the video is deleted;
 *   - backfill with WP-CLI:  wp stad video-web [--force]
 */
defined('ABSPATH') || exit;

// The Featured image box on video attachments.
add_action('init', fn() => add_post_type_support('attachment:video', 'thumbnail'));

// On upload, once WordPress has read the video's size and length.
add_filter('wp_generate_attachment_metadata', function ($data, $id) {
	if (str_starts_with((string) get_post_mime_type($id), 'video/')) {
		stad_hl_video_poster((int) $id);
		stad_hl_video_web((int) $id, false, true);
	}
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
	register_rest_field('attachment', 'web_src', [
		'get_callback' => fn($object) => stad_hl_video_web_url((int) $object['id']),
		'schema' => ['type' => ['string', 'null'], 'description' => 'Smaller web copy of a video.', 'context' => ['view', 'edit'], 'readonly' => true],
	]);
});

// Deleting a video deletes its web copy (WordPress only knows about the original).
add_action('delete_attachment', function ($id) {
	$web = stad_hl_video_web_path((int) $id);
	if ($web && is_file($web)) @unlink($web);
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

/** Where a video's web copy goes: "<name>-web.mp4" next to the original. */
function stad_hl_video_web_path(int $id): ?string {
	if (!str_starts_with((string) get_post_mime_type($id), 'video/')) return null;
	$video = get_attached_file($id);
	return $video ? path_join(dirname($video), pathinfo($video, PATHINFO_FILENAME) . '-web.mp4') : null;
}

/** The web copy's URL once it's finished and smaller than the original; otherwise null. */
function stad_hl_video_web_url(int $id): ?string {
	$web = stad_hl_video_web_path($id);
	$video = get_attached_file($id);
	if (!$web || !is_file($web) || !filesize($web) || filesize($web) >= (int) @filesize($video)) return null;
	$url = wp_get_attachment_url($id);
	return $url ? substr($url, 0, strrpos($url, '/') + 1) . rawurlencode(basename($web)) : null;
}

/**
 * Makes the web copy unless there is one. $background: start ffmpeg and return at once (on
 * upload); otherwise wait for it (WP-CLI). Writes to a .part file and renames it when complete, so
 * a half-made copy is never served. Returns 'made', 'started', 'kept', 'skipped' or 'failed'.
 */
function stad_hl_video_web(int $id, bool $force = false, bool $background = false): string {
	$web = stad_hl_video_web_path($id);
	if (!$web) return 'skipped';
	if (!$force && is_file($web)) return 'kept';
	$video = get_attached_file($id);
	if (!$video || !is_readable($video) || !function_exists('exec')) return stad_hl_video_fail($id, 'web copy: no file or no exec');
	$ffmpeg = is_executable('/usr/bin/ffmpeg') ? '/usr/bin/ffmpeg' : trim((string) @shell_exec('command -v ffmpeg'));
	if (!$ffmpeg) return stad_hl_video_fail($id, 'web copy: ffmpeg not found');

	$part = $web . '.part';
	$cmd = sprintf(
		'nice %s -nostdin -loglevel error -i %s -vf %s -c:v libx264 -preset veryfast -crf 26 -c:a aac -b:a 128k -movflags +faststart -f mp4 -y %s && mv -f %s %s',
		escapeshellarg($ffmpeg), escapeshellarg($video),
		escapeshellarg("scale='if(gt(iw,ih),min(1280,iw),-2)':'if(gt(iw,ih),-2,min(1280,ih))',format=yuv420p"),
		escapeshellarg($part), escapeshellarg($part), escapeshellarg($web)
	);
	if ($background) {
		exec('nohup sh -c ' . escapeshellarg($cmd . ' || rm -f ' . escapeshellarg($part)) . ' >/dev/null 2>&1 &');
		return 'started';
	}
	exec($cmd . ' 2>&1', $out, $code);
	if ($code !== 0 || !is_file($web)) {
		@unlink($part);
		return stad_hl_video_fail($id, 'web copy: ffmpeg failed: ' . implode(' ', array_slice($out, -2)));
	}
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

	/**
	 * Makes smaller web copies of videos that don't have one (waits for each).
	 *
	 * [--force]
	 * : Make a new copy even for videos that have one.
	 *
	 *     wp stad video-web
	 */
	WP_CLI::add_command('stad video-web', function ($args, $assoc) {
		$ids = get_posts(['post_type' => 'attachment', 'post_mime_type' => 'video', 'post_status' => 'any', 'posts_per_page' => -1, 'fields' => 'ids']);
		$count = ['made' => 0, 'kept' => 0, 'skipped' => 0, 'failed' => 0];
		foreach ($ids as $id) {
			$r = stad_hl_video_web((int) $id, !empty($assoc['force']));
			$count[$r]++;
			if ($r === 'failed') WP_CLI::warning("video $id: no web copy (see the cms-video log)");
			elseif ($r === 'made') WP_CLI::log(sprintf('video %d: %s → %s', $id, size_format((int) filesize(get_attached_file($id))), size_format((int) filesize(stad_hl_video_web_path($id)))));
		}
		$summary = sprintf('%d videos: %d web copies made, %d had one, %d failed.', count($ids), $count['made'], $count['kept'], $count['failed']);
		$count['failed'] ? WP_CLI::warning($summary) : WP_CLI::success($summary);
	});
}
