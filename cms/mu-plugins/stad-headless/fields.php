<?php
/**
 * Secure Custom Fields groups, defined in code so every copy of the CMS has the same fields and
 * they can't be changed by accident in the admin (they show there as "local" groups).
 *
 *  Home page (slug "home"):     tagline, hero_image (ID), cta_label, cta_url, cta_new_tab, hero_slides (IDs);
 *                                 council_show, council_heading, council_asks (repeater: title, text) — numbered cards above "Latest"
 *  Support page (slug "support"): support_links (repeater: label, url, description)
 *  Any page:                    show_map — the map of our buildings under the page's heading;
 *                                 image_rows (repeater: label, images, videos) — an image grid (photos and short videos)
 *  Site settings (admin menu):    menu_items (repeater: item, label) — header, phone menu and footer;
 *                                 footer_items (same) — more pages, in the footer only;
 *                                 instagram_label, instagram_url, tiktok_label, tiktok_url — footer and phone menu;
 *                                 contact_email — the Support page's "Contact us" (sent to the site encoded)
 *
 * The site reads page fields from the `fields` REST field (content-model.php) and site settings
 * from GET /wp-json/stad/v1/settings (below).
 */
defined('ABSPATH') || exit;

// The location rules use the pages' IDs, looked up by slug.
add_action('acf/include_fields', function () {
	if (!function_exists('acf_add_local_field_group')) return;

	$home = (int) (get_page_by_path('home')?->ID ?? 0);
	$support = (int) (get_page_by_path('support')?->ID ?? 0);

	acf_add_local_field_group([
		'key' => 'group_stad_home',
		'title' => 'Home page',
		'position' => 'acf_after_title',
		'location' => [[['param' => 'page', 'operator' => '==', 'value' => (string) $home]]],
		'fields' => [
			['key' => 'field_stad_tagline', 'name' => 'tagline', 'label' => 'Tagline', 'type' => 'textarea', 'rows' => 2,
				'instructions' => 'One or two sentences under the collective\'s name.'],
			['key' => 'field_stad_hero_image', 'name' => 'hero_image', 'label' => 'Image', 'type' => 'image', 'return_format' => 'id',
				'preview_size' => 'medium', 'instructions' => 'Shown beside the name on wide screens, under it on phones.'],
			['key' => 'field_stad_cta_label', 'name' => 'cta_label', 'label' => 'Button text', 'type' => 'text',
				'placeholder' => 'Sign petition',
				'instructions' => 'The white button under the name. Empty: "Sign petition", linking to the Support page.'],
			['key' => 'field_stad_cta_url', 'name' => 'cta_url', 'label' => 'Button link', 'type' => 'url',
				'instructions' => 'A page on the site (e.g. https://stadaconatenants.ca/support/) or another website.'],
			['key' => 'field_stad_cta_new_tab', 'name' => 'cta_new_tab', 'label' => 'Open in a new tab', 'type' => 'true_false',
				'ui' => 1, 'default_value' => 0,
				'instructions' => 'On: the link opens in a new tab. Off: it opens in the same tab.'],
			['key' => 'field_stad_hero_slides', 'name' => 'hero_slides', 'label' => 'Slides (photos of the building)', 'type' => 'gallery',
				'return_format' => 'id', 'preview_size' => 'medium', 'insert' => 'append', 'library' => 'all', 'mime_types' => 'jpg,jpeg,png,webp',
				'instructions' => 'Shown after the name and button, as a slider (drag the photos to change their order). Each photo\'s Alternative Text describes it; its Caption is shown under it. Empty: no slider.'],
			['key' => 'field_stad_council_show', 'name' => 'council_show', 'label' => 'Show "What we\'re asking Council"', 'type' => 'true_false',
				'ui' => 1, 'default_value' => 1,
				'instructions' => 'Numbered cards on Home, above "Latest". Off: the section is hidden (the cards are kept).'],
			['key' => 'field_stad_council_heading', 'name' => 'council_heading', 'label' => 'Cards heading', 'type' => 'text',
				'placeholder' => 'What we\'re asking Council',
				'instructions' => 'Empty: "What we\'re asking Council".'],
			['key' => 'field_stad_council_asks', 'name' => 'council_asks', 'label' => 'Cards', 'type' => 'repeater',
				'layout' => 'block', 'button_label' => 'Add card', 'max' => 6,
				'instructions' => 'One card each, numbered in this order (drag to reorder). Three fit one row on wide screens.',
				'sub_fields' => [
					['key' => 'field_stad_council_ask_title', 'name' => 'title', 'label' => 'Title', 'type' => 'text', 'required' => 1],
					['key' => 'field_stad_council_ask_text', 'name' => 'text', 'label' => 'Text', 'type' => 'textarea', 'rows' => 2, 'new_lines' => ''],
				]],
		],
	]);

	acf_add_local_field_group([
		'key' => 'group_stad_support',
		'title' => 'Support links',
		'position' => 'normal',
		'location' => [[['param' => 'page', 'operator' => '==', 'value' => (string) $support]]],
		'fields' => [
			['key' => 'field_stad_support_links', 'name' => 'support_links', 'label' => 'Links', 'type' => 'repeater',
				'layout' => 'block', 'button_label' => 'Add link',
				'instructions' => 'Each link shows as a card under the page text: petition, contact, social media …',
				'sub_fields' => [
					['key' => 'field_stad_link_label', 'name' => 'label', 'label' => 'Title', 'type' => 'text', 'required' => 1],
					['key' => 'field_stad_link_url', 'name' => 'url', 'label' => 'Link', 'type' => 'url', 'required' => 1],
					['key' => 'field_stad_link_description', 'name' => 'description', 'label' => 'Short description', 'type' => 'textarea', 'rows' => 2],
				]],
		],
	]);
});

// Any page (not Home, which has its own layout): the map of our buildings, under the heading.
add_action('acf/include_fields', function () {
	if (!function_exists('acf_add_local_field_group')) return;
	$home = (int) (get_page_by_path('home')?->ID ?? 0);
	acf_add_local_field_group([
		'key' => 'group_stad_page_options',
		'title' => 'Page options',
		'position' => 'side',
		'location' => [[['param' => 'post_type', 'operator' => '==', 'value' => 'page'], ['param' => 'page', 'operator' => '!=', 'value' => (string) $home]]],
		'fields' => [
			['key' => 'field_stad_show_map', 'name' => 'show_map', 'label' => 'Show the map of our buildings', 'type' => 'true_false',
				'ui' => 1, 'default_value' => 0,
				'instructions' => 'A map with a dashed outline around 601 and 647 Bute and 1218–1222 Melville, under the page\'s heading.'],
		],
	]);

	// The image grid (e.g. the Images page): rows of photos, in order. Rows only organise the photos
	// here; the site shows them all as one grid (row 1's photos first), each opening the viewer.
	acf_add_local_field_group([
		'key' => 'group_stad_image_grid',
		'title' => 'Image grid',
		'position' => 'normal',
		'location' => [[['param' => 'post_type', 'operator' => '==', 'value' => 'page'], ['param' => 'page', 'operator' => '!=', 'value' => (string) $home]]],
		'fields' => [
			['key' => 'field_stad_image_rows', 'name' => 'image_rows', 'label' => 'Image rows', 'type' => 'repeater',
				'layout' => 'block', 'button_label' => 'Add a row', 'collapsed' => 'field_stad_image_row_label',
				'instructions' => 'Shown under the page\'s text as one grid, in row order (a row\'s photos, then its videos). Drag rows (and photos or videos within a row) to reorder. Make separate rows for videos, e.g. "Rally videos". Each item\'s Alternative Text describes it; its Caption shows in the full-screen viewer. Empty: no grid.',
				'sub_fields' => [
					['key' => 'field_stad_image_row_label', 'name' => 'label', 'label' => 'Row name (only shown here)', 'type' => 'text',
						'placeholder' => 'e.g. The building, Rally December 2026'],
					['key' => 'field_stad_image_row_images', 'name' => 'images', 'label' => 'Photos', 'type' => 'gallery',
						'return_format' => 'id', 'preview_size' => 'medium', 'insert' => 'append', 'library' => 'all', 'mime_types' => 'jpg,jpeg,png,webp'],
					// SCF's gallery takes images only, so videos have their own list (one file per entry).
					['key' => 'field_stad_image_row_videos', 'name' => 'videos', 'label' => 'Videos', 'type' => 'repeater',
						'layout' => 'table', 'button_label' => 'Add a video',
						'instructions' => 'Short MP4 clips (on iPhone, export as "Most Compatible"), ideally under 50 MB. A cover image is made automatically on upload (to change it: Media → the video → Featured image).',
						'sub_fields' => [
							['key' => 'field_stad_image_row_video', 'name' => 'video', 'label' => 'Video', 'type' => 'file',
								'return_format' => 'id', 'library' => 'all', 'mime_types' => 'mp4,m4v,webm'],
						]],
				]],
		],
	]);
});

// ---------- Site settings (one screen for things shown on every page) ----------

const STAD_HL_SETTINGS = 'stad_settings'; // where SCF stores the values (options, prefixed)
/** The menu when Site settings → Menu is empty. */
const STAD_HL_MENU_DEFAULT = [['label' => 'Home', 'path' => '/'], ['label' => 'Posts', 'path' => '/posts/'], ['label' => 'Support', 'path' => '/support/']];
const STAD_HL_INSTAGRAM = ['label' => '@stadacona.tenants.collective', 'url' => 'https://www.instagram.com/stadacona.tenants.collective/'];

add_action('acf/init', function () {
	if (!function_exists('acf_add_options_page')) return;
	acf_add_options_page([
		'page_title' => 'Site settings',
		'menu_title' => 'Site settings',
		'menu_slug' => 'stad-settings',
		'capability' => 'edit_pages',
		'post_id' => STAD_HL_SETTINGS,
		'icon_url' => 'dashicons-admin-site-alt3',
		'position' => 59,
		'redirect' => false,
		'updated_message' => 'Saved. The site rebuilds in about 3 minutes.',
	]);
});

add_action('acf/include_fields', function () {
	if (!function_exists('acf_add_local_field_group')) return;
	acf_add_local_field_group([
		'key' => 'group_stad_contact',
		'title' => 'Contact email',
		'menu_order' => 5,
		'location' => [[['param' => 'options_page', 'operator' => '==', 'value' => 'stad-settings']]],
		'fields' => [
			['key' => 'field_stad_contact_email', 'name' => 'contact_email', 'label' => 'Contact email', 'type' => 'email',
				'instructions' => 'Shown on the Support page ("Contact us") and on Unsubscribe if something goes wrong. Kept from spam bots: the site only shows it after a visitor clicks "Show email address", and it is never in the page\'s source. Empty: no contact email.'],
		],
	]);
	acf_add_local_field_group([
		'key' => 'group_stad_settings',
		'title' => 'Instagram and TikTok',
		'menu_order' => 10,
		'location' => [[['param' => 'options_page', 'operator' => '==', 'value' => 'stad-settings']]],
		'fields' => [
			['key' => 'field_stad_instagram_label', 'name' => 'instagram_label', 'label' => 'Text', 'type' => 'text',
				'placeholder' => STAD_HL_INSTAGRAM['label'],
				'instructions' => 'Shown next to the Instagram logo in the footer and the phone menu. Empty: ' . STAD_HL_INSTAGRAM['label']],
			['key' => 'field_stad_instagram_url', 'name' => 'instagram_url', 'label' => 'Link', 'type' => 'url',
				'placeholder' => STAD_HL_INSTAGRAM['url'],
				'instructions' => 'Always opens in a new tab. Empty: ' . STAD_HL_INSTAGRAM['url']],
			['key' => 'field_stad_tiktok_label', 'name' => 'tiktok_label', 'label' => 'TikTok text', 'type' => 'text',
				'placeholder' => '@yourhandle',
				'instructions' => 'Shown next to the TikTok logo in the footer. Empty: the handle from the link.'],
			['key' => 'field_stad_tiktok_url', 'name' => 'tiktok_url', 'label' => 'TikTok link', 'type' => 'url',
				'placeholder' => 'https://www.tiktok.com/@yourhandle',
				'instructions' => 'Always opens in a new tab. Empty: no TikTok logo on the site.'],
		],
	]);
});

// The menu (header on wide screens, the phone menu): one row per item, dragged into order.
add_action('acf/include_fields', function () {
	if (!function_exists('acf_add_local_field_group')) return;
	acf_add_local_field_group([
		'key' => 'group_stad_menu',
		'title' => 'Menu',
		'menu_order' => 0,
		'location' => [[['param' => 'options_page', 'operator' => '==', 'value' => 'stad-settings']]],
		'fields' => [
			['key' => 'field_stad_menu_items', 'name' => 'menu_items', 'label' => 'Menu items', 'type' => 'repeater',
				'layout' => 'table', 'button_label' => 'Add menu item', 'collapsed' => '',
				'instructions' => 'The site menu, on wide screens and in the phone menu, in this order (drag the rows to reorder). Only published pages show. Empty: Home, Posts, Support.',
				'sub_fields' => [
					['key' => 'field_stad_menu_item', 'name' => 'item', 'label' => 'Page', 'type' => 'select', 'required' => 1,
						'choices' => [], 'ui' => 0, 'return_format' => 'value'],
					['key' => 'field_stad_menu_label', 'name' => 'label', 'label' => 'Text in the menu', 'type' => 'text',
						'instructions' => 'Empty: the page\'s title.'],
				]],
			['key' => 'field_stad_footer_items', 'name' => 'footer_items', 'label' => 'Footer links', 'type' => 'repeater',
				'layout' => 'table', 'button_label' => 'Add footer link', 'collapsed' => '',
				'instructions' => 'More pages (e.g. About, Images, resources), shown in the footer only, under "More", in this order. The menu items above are in the footer too. Only published pages show. Empty: none.',
				'sub_fields' => [
					['key' => 'field_stad_footer_item', 'name' => 'item', 'label' => 'Page', 'type' => 'select', 'required' => 1,
						'choices' => [], 'ui' => 0, 'return_format' => 'value'],
					['key' => 'field_stad_footer_label', 'name' => 'label', 'label' => 'Text in the footer', 'type' => 'text',
						'instructions' => 'Empty: the page\'s title.'],
				]],
		],
	]);
});

// The "Page" choices: the Posts list, then every page (drafts marked; they show once published).
$stad_hl_page_choices = function ($field) {
	$field['choices'] = ['posts' => 'Posts (the list of posts)'];
	foreach (get_pages(['post_status' => 'publish,draft,pending,private', 'sort_column' => 'menu_order,post_title']) as $p) {
		$field['choices']["page:{$p->ID}"] = $p->post_title . ($p->post_status === 'publish' ? '' : " ({$p->post_status})");
	}
	return $field;
};
add_filter('acf/load_field/key=field_stad_menu_item', $stad_hl_page_choices);
add_filter('acf/load_field/key=field_stad_footer_item', $stad_hl_page_choices);

/** A list of pages (menu_items or footer_items) as label + site path; unpublished pages are left out. */
function stad_hl_menu(string $field = 'menu_items', array $default = STAD_HL_MENU_DEFAULT): array {
	$rows = function_exists('get_field') ? get_field($field, STAD_HL_SETTINGS) : null;
	if (!is_array($rows) || !$rows) return $default;
	$menu = [];
	foreach ($rows as $row) {
		$item = (string) ($row['item'] ?? '');
		$label = trim((string) ($row['label'] ?? ''));
		if ($item === 'posts') {
			$menu[] = ['label' => $label ?: 'Posts', 'path' => '/posts/'];
		} elseif (preg_match('/^page:(\d+)$/', $item, $m) && ($p = get_post((int) $m[1])) && $p->post_type === 'page' && $p->post_status === 'publish') {
			$menu[] = ['label' => $label ?: html_entity_decode(get_the_title($p), ENT_QUOTES), 'path' => $p->post_name === 'home' ? '/' : "/{$p->post_name}/"];
		}
	}
	return $menu ?: $default;
}

/** Site settings with their defaults (also used by the REST route). */
function stad_hl_settings(): array {
	$get = fn($name) => function_exists('get_field') ? trim((string) get_field($name, STAD_HL_SETTINGS)) : '';
	return [
		'menu' => stad_hl_menu(),
		'footer' => stad_hl_menu('footer_items', []),
		'instagram' => [
			'label' => $get('instagram_label') ?: STAD_HL_INSTAGRAM['label'],
			'url' => $get('instagram_url') ?: STAD_HL_INSTAGRAM['url'],
		],
		'tiktok' => $get('tiktok_url') ? ['label' => $get('tiktok_label'), 'url' => $get('tiktok_url')] : null,
		// Never sent as plain text (the site decodes it in the visitor's browser on a click): the
		// address reversed, then base64. Keeps it out of the site's files and payloads for scrapers.
		'contact' => is_email($get('contact_email')) ? base64_encode(strrev($get('contact_email'))) : '',
	];
}

add_action('rest_api_init', function () {
	register_rest_route('stad/v1', '/settings', [
		'methods' => 'GET',
		'permission_callback' => '__return_true',
		'callback' => fn() => stad_hl_settings(),
	]);
});

// Saving Site settings changes every page.
add_action('acf/save_post', function ($post_id) {
	if ($post_id === STAD_HL_SETTINGS && function_exists('stad_hl_schedule_rebuild')) {
		stad_hl_schedule_rebuild('site settings saved');
	}
}, 20);

// Groups live in this file only: never write JSON copies into the plugin folder on the server.
add_filter('acf/settings/save_json', fn() => '');
