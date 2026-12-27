<?php
/**
 * Secure Custom Fields groups, defined in code so every copy of the CMS has the same fields and
 * they can't be changed by accident in the admin (they show there as "local" groups).
 *
 *  Home page (slug "home"):     tagline, hero_image (ID), cta_label, cta_url, cta_new_tab, hero_slides (IDs)
 *  Support page (slug "support"): support_links (repeater: label, url, description)
 *  Site settings (admin menu):    instagram_label, instagram_url, tiktok_label, tiktok_url — footer and phone menu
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
				'instructions' => 'A page on the site (e.g. https://stad.tryl.es/support/) or another website.'],
			['key' => 'field_stad_cta_new_tab', 'name' => 'cta_new_tab', 'label' => 'Open in a new tab', 'type' => 'true_false',
				'ui' => 1, 'default_value' => 0,
				'instructions' => 'On: the link opens in a new tab. Off: it opens in the same tab.'],
			['key' => 'field_stad_hero_slides', 'name' => 'hero_slides', 'label' => 'Slides (photos of the building)', 'type' => 'gallery',
				'return_format' => 'id', 'preview_size' => 'medium', 'insert' => 'append', 'library' => 'all', 'mime_types' => 'jpg,jpeg,png,webp',
				'instructions' => 'Shown after the name and button, as a slider (drag the photos to change their order). Each photo\'s Alternative Text describes it; its Caption is shown under it. Empty: no slider.'],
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

// ---------- Site settings (one screen for things shown on every page) ----------

const STAD_HL_SETTINGS = 'stad_settings'; // where SCF stores the values (options, prefixed)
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
		'key' => 'group_stad_settings',
		'title' => 'Instagram and TikTok',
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

/** Site settings with their defaults (also used by the REST route). */
function stad_hl_settings(): array {
	$get = fn($name) => function_exists('get_field') ? trim((string) get_field($name, STAD_HL_SETTINGS)) : '';
	return [
		'instagram' => [
			'label' => $get('instagram_label') ?: STAD_HL_INSTAGRAM['label'],
			'url' => $get('instagram_url') ?: STAD_HL_INSTAGRAM['url'],
		],
		'tiktok' => $get('tiktok_url') ? ['label' => $get('tiktok_label'), 'url' => $get('tiktok_url')] : null,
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
