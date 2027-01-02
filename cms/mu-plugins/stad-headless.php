<?php
/**
 * Plugin Name: Stadacona Headless
 * Description: Turns cms.stadaconatenants.ca into the headless CMS for the static Stadacona Tenants Collective site: content fields, REST fields, rebuild-on-publish, signed previews, blur-up image placeholders, indexing and hardening.
 * Author: Russell Gordon
 * Version: 1.0.0
 *
 * Source of truth: rugor/stad-web → cms/mu-plugins/. Deployed by .github/workflows/deploy-cms.yml.
 * Do not edit on the server; changes there are overwritten by the next deploy.
 */

defined('ABSPATH') || exit;

$stad_hl_dir = __DIR__ . '/stad-headless/';

require_once $stad_hl_dir . 'config.php';
require_once $stad_hl_dir . 'content-model.php';
require_once $stad_hl_dir . 'fields.php';
require_once $stad_hl_dir . 'security.php';
require_once $stad_hl_dir . 'rebuild.php';
require_once $stad_hl_dir . 'preview.php';
require_once $stad_hl_dir . 'lqip.php';
require_once $stad_hl_dir . 'video.php';
require_once $stad_hl_dir . 'media-parent.php';
require_once $stad_hl_dir . 'admin.php';
require_once $stad_hl_dir . 'subscribers.php';
require_once $stad_hl_dir . 'subscribe.php';
require_once $stad_hl_dir . 'subscribers-admin.php';
