<?php
/**
 * REST fields, image settings and editor tweaks, kept here so the CMS doesn't depend on a theme.
 */
defined('ABSPATH') || exit;

// ---------- theme features & images ----------

add_action('after_setup_theme', function () {
	add_theme_support('post-thumbnails');
	add_image_size('admin-list-thumb', 100, 100, false);
});

// Comments are not used: the static site has none.
add_action('init', function () {
	remove_post_type_support('post', 'comments');
	remove_post_type_support('page', 'comments');
	remove_post_type_support('post', 'trackbacks');
});
add_filter('comments_open', '__return_false', 20);
add_filter('pings_open', '__return_false', 20);
add_action('admin_menu', fn() => remove_menu_page('edit-comments.php'));

// Excerpts on pages too (Yoast and the site use them as a summary).
add_action('init', fn() => add_post_type_support('page', 'excerpt'));

// ---------- REST fields ----------

add_action('rest_api_init', function () {
	$types = ['post', 'page'];

	// Full-size featured image with its size.
	register_rest_field($types, 'featured_image', [
		'get_callback' => function ($object) {
			// Not $object['featured_media']: a request with ?_fields= may have filtered it out.
			$id = (int) get_post_thumbnail_id($object['id']);
			$img = $id ? wp_get_attachment_image_src($id, 'full') : false;
			return $img ? ['id' => $id, 'url' => $img[0], 'width' => (int) $img[1], 'height' => (int) $img[2], 'alt' => (string) get_post_meta($id, '_wp_attachment_image_alt', true)] : null;
		},
	]);

	// Secure Custom Fields values (fields.php): Home's tagline, image and button; Support's links.
	// Named `fields`, not `acf`: SCF registers its own `acf` REST field (empty unless a field
	// group opts in to REST), which would replace this one.
	register_rest_field($types, 'fields', [
		'get_callback' => fn($object) => function_exists('get_fields') ? (get_fields($object['id']) ?: (object) []) : (object) [],
	]);

	// Yoast's "Allow search engines to show this in search results?" for this item. Yoast's own
	// robots output can't be used: the CMS itself discourages search engines, so it says noindex
	// for everything. The static build gives these pages a robots noindex and leaves them out of
	// the sitemap.
	register_rest_field($types, 'seo_noindex', [
		'get_callback' => fn($object) => stad_hl_seo_noindex((int) $object['id']),
		'schema' => ['type' => 'boolean', 'context' => ['view', 'edit'], 'readonly' => true],
	]);
});

function stad_hl_seo_noindex(int $id): bool {
	$value = (string) get_post_meta($id, '_yoast_wpseo_meta-robots-noindex', true);
	if ($value === '1') return true;   // "No"
	if ($value === '2') return false;  // "Yes"
	// "Default for <type>" (Yoast → Settings → Content types).
	return class_exists('WPSEO_Options') && (bool) WPSEO_Options::get('noindex-' . get_post_type($id), false);
}

// ---------- admin ----------

// Thumbnail column in admin lists.
add_filter('manage_posts_columns', 'stad_hl_thumb_column', 5);
add_filter('manage_pages_columns', 'stad_hl_thumb_column', 5);
function stad_hl_thumb_column($cols) {
	$cols['stad_hl_thumb'] = __('Featured Image');
	return $cols;
}
add_action('manage_posts_custom_column', 'stad_hl_thumb_cell', 5, 2);
add_action('manage_pages_custom_column', 'stad_hl_thumb_cell', 5, 2);
function stad_hl_thumb_cell($col, $id) {
	if ($col === 'stad_hl_thumb' && has_post_thumbnail($id)) {
		echo get_the_post_thumbnail($id, 'admin-list-thumb');
	}
}
