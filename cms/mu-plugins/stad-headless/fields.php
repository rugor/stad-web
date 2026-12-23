<?php
/**
 * Secure Custom Fields groups, defined in code so every copy of the CMS has the same fields and
 * they can't be changed by accident in the admin (they show there as "local" groups).
 *
 *  Home page (slug "home"):     tagline, hero_image (ID), cta_label, cta_url
 *  Support page (slug "support"): support_links (repeater: label, url, description)
 *
 * The site reads them from the `fields` REST field (content-model.php).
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
				'instructions' => 'e.g. "Sign the petition". Leave empty for no button.'],
			['key' => 'field_stad_cta_url', 'name' => 'cta_url', 'label' => 'Button link', 'type' => 'url'],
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

// Groups live in this file only: never write JSON copies into the plugin folder on the server.
add_filter('acf/settings/save_json', fn() => '');
