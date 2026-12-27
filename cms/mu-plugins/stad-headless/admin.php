<?php
/**
 * The WordPress admin's left-hand menu: Dashboard, then Posts, Pages, Media (what editors use
 * most), then everything else in WordPress's usual order.
 */
defined('ABSPATH') || exit;

add_filter('custom_menu_order', '__return_true');
add_filter('menu_order', function ($order) {
	$first = ['index.php', 'separator1', 'edit.php', 'edit.php?post_type=page', 'upload.php'];
	$rest = array_values(array_diff((array) $order, $first));
	return array_merge(array_values(array_intersect($first, (array) $order)), $rest);
});
