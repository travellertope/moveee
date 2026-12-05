<?php
/**
 * Plugin activator - handles DB table creation, role setup, and cleanup.
 */

if ( ! defined( 'ABSPATH' ) ) {
    exit;
}

class Culture_Activator {

    /**
     * Run on plugin activation.
     */
    public static function activate() {
        self::create_tables();
        self::create_roles();
        Culture_Cron::schedule();
        // Taxonomy must be registered before we can insert terms.
        if ( class_exists( 'Culture_Post_Types' ) ) {
            Culture_Post_Types::register_post_types();
            Culture_Post_Types::register_taxonomies();
        }
        self::seed_access_levels();
        self::seed_dir_types();
        self::seed_interests();
        flush_rewrite_rules();
    }

    /**
     * Run on plugin deactivation.
     */
    public static function deactivate() {
        Culture_Cron::unschedule();
        flush_rewrite_rules();
    }

    /**
     * Create all custom DB tables.
     */
    public static function create_tables() {
        global $wpdb;

        $charset_collate = $wpdb->get_charset_collate();
        require_once ABSPATH . 'wp-admin/includes/upgrade.php';

        // Attendance table.
        $table_name = $wpdb->prefix . 'culture_attendance';
        dbDelta( "CREATE TABLE {$table_name} (
            id bigint(20) NOT NULL AUTO_INCREMENT,
            user_id bigint(20) NOT NULL,
            event_id bigint(20) NOT NULL,
            status varchar(20) DEFAULT 'checked_in',
            checkin_time datetime DEFAULT CURRENT_TIMESTAMP,
            PRIMARY KEY  (id),
            KEY user_event (user_id, event_id)
        ) {$charset_collate};" );

        // Event RSVP table.
        Culture_Event_RSVP::create_table();

        // Paid ticket sales table.
        Culture_Ticket_Payment::create_table();

        // /services (Media Services) payment table.
        Culture_Services_Payment::create_table();

        // Newsletter analytics tables.
        Culture_NL_Analytics::create_tables();

        // Credit ledger table.
        $ledger_table = $wpdb->prefix . 'culture_credit_ledger';
        dbDelta( "CREATE TABLE {$ledger_table} (
            id bigint(20) NOT NULL AUTO_INCREMENT,
            user_id bigint(20) NOT NULL,
            type varchar(20) NOT NULL DEFAULT 'reputation',
            amount int(11) NOT NULL DEFAULT 0,
            source varchar(50) NOT NULL DEFAULT '',
            source_id bigint(20) NOT NULL DEFAULT 0,
            created_at datetime DEFAULT CURRENT_TIMESTAMP,
            PRIMARY KEY  (id),
            KEY user_source (user_id, source, source_id),
            KEY user_created (user_id, created_at)
        ) {$charset_collate};" );

        // Partner perks table.
        $perks_table = $wpdb->prefix . 'culture_partner_perks';
        dbDelta( "CREATE TABLE {$perks_table} (
            id bigint(20) NOT NULL AUTO_INCREMENT,
            partner_directory_id bigint(20) NOT NULL DEFAULT 0,
            partner_vendor_id bigint(20) NOT NULL DEFAULT 0,
            title varchar(200) NOT NULL DEFAULT '',
            description text NOT NULL,
            credit_cost int(11) NOT NULL DEFAULT 0,
            min_spend int(11) NOT NULL DEFAULT 0,
            min_spend_currency varchar(3) NOT NULL DEFAULT 'GBP',
            expiry_days int(11) NOT NULL DEFAULT 14,
            max_per_user int(11) NOT NULL DEFAULT 0,
            max_total int(11) NOT NULL DEFAULT 0,
            redeemed_count int(11) NOT NULL DEFAULT 0,
            status varchar(10) NOT NULL DEFAULT 'active',
            min_rep_tier varchar(30) NOT NULL DEFAULT 'member',
            perk_type varchar(20) NOT NULL DEFAULT 'partner',
            airtime_country varchar(3) NOT NULL DEFAULT '',
            airtime_amount_local int(11) NOT NULL DEFAULT 0,
            data_bundle_code varchar(100) NOT NULL DEFAULT '',
            created_at datetime DEFAULT CURRENT_TIMESTAMP,
            PRIMARY KEY  (id),
            KEY partner_dir (partner_directory_id),
            KEY status_idx (status),
            KEY perk_type_idx (perk_type)
        ) {$charset_collate};" );

        // Redemptions table (perks + cashouts).
        $redemptions_table = $wpdb->prefix . 'culture_redemptions';
        dbDelta( "CREATE TABLE {$redemptions_table} (
            id bigint(20) NOT NULL AUTO_INCREMENT,
            user_id bigint(20) NOT NULL,
            perk_id bigint(20) NOT NULL DEFAULT 0,
            type varchar(10) NOT NULL DEFAULT 'perk',
            credits_spent int(11) NOT NULL DEFAULT 0,
            fee_credits int(11) NOT NULL DEFAULT 0,
            qr_token varchar(64) NOT NULL DEFAULT '',
            qr_scanned tinyint(1) NOT NULL DEFAULT 0,
            status varchar(10) NOT NULL DEFAULT 'active',
            expires_at datetime DEFAULT NULL,
            created_at datetime DEFAULT CURRENT_TIMESTAMP,
            approved_at datetime DEFAULT NULL,
            approved_by bigint(20) NOT NULL DEFAULT 0,
            cashout_amount int(11) NOT NULL DEFAULT 0,
            cashout_currency varchar(3) NOT NULL DEFAULT 'GBP',
            cashout_method varchar(50) NOT NULL DEFAULT '',
            cashout_account_name varchar(200) NOT NULL DEFAULT '',
            cashout_account_ref varchar(500) NOT NULL DEFAULT '',
            expiry_notified tinyint(1) NOT NULL DEFAULT 0,
            fulfillment_status varchar(20) NOT NULL DEFAULT '',
            fulfillment_ref varchar(200) NOT NULL DEFAULT '',
            PRIMARY KEY  (id),
            KEY user_idx (user_id),
            KEY perk_idx (perk_id),
            KEY status_type (status, type),
            KEY qr_token_idx (qr_token)
        ) {$charset_collate};" );

        // Notifications table.
        $notif_table = $wpdb->prefix . 'culture_notifications';
        dbDelta( "CREATE TABLE {$notif_table} (
            id bigint(20) NOT NULL AUTO_INCREMENT,
            user_id bigint(20) NOT NULL,
            type varchar(50) NOT NULL DEFAULT 'system',
            title varchar(200) NOT NULL DEFAULT '',
            body text NOT NULL,
            action_url varchar(500) NOT NULL DEFAULT '',
            meta text NOT NULL DEFAULT '{}',
            read_at datetime DEFAULT NULL,
            created_at datetime DEFAULT CURRENT_TIMESTAMP,
            PRIMARY KEY  (id),
            KEY user_unread (user_id, read_at),
            KEY user_created (user_id, created_at)
        ) {$charset_collate};" );

        // Passkeys table.
        $passkeys_table = $wpdb->prefix . 'culture_passkeys';
        dbDelta( "CREATE TABLE {$passkeys_table} (
            id bigint(20) NOT NULL AUTO_INCREMENT,
            user_id bigint(20) NOT NULL,
            credential_id varchar(512) NOT NULL DEFAULT '',
            public_key text NOT NULL,
            alg int(11) NOT NULL DEFAULT -7,
            sign_count int(11) NOT NULL DEFAULT 0,
            device_name varchar(100) NOT NULL DEFAULT 'My Device',
            aaguid varchar(36) NOT NULL DEFAULT '',
            transports varchar(200) NOT NULL DEFAULT '[]',
            created_at datetime DEFAULT CURRENT_TIMESTAMP,
            last_used_at datetime DEFAULT CURRENT_TIMESTAMP,
            PRIMARY KEY  (id),
            UNIQUE KEY credential_id (credential_id),
            KEY user_idx (user_id)
        ) {$charset_collate};" );

        // Game history table — records every completed Trivia / Who Said It play.
        $game_history_table = $wpdb->prefix . 'culture_game_history';
        dbDelta( "CREATE TABLE {$game_history_table} (
            id bigint(20) NOT NULL AUTO_INCREMENT,
            user_id bigint(20) NOT NULL,
            game_type varchar(20) NOT NULL DEFAULT '',
            score int(11) NOT NULL DEFAULT 0,
            max_score int(11) NOT NULL DEFAULT 0,
            credits_earned int(11) NOT NULL DEFAULT 0,
            played_date date NOT NULL,
            created_at datetime DEFAULT CURRENT_TIMESTAMP,
            PRIMARY KEY  (id),
            KEY user_created (user_id, created_at),
            KEY user_game_date (user_id, game_type, played_date)
        ) {$charset_collate};" );

        // Follows table.
        $follows_table = $wpdb->prefix . 'culture_follows';
        dbDelta( "CREATE TABLE {$follows_table} (
            id bigint(20) NOT NULL AUTO_INCREMENT,
            follower_id bigint(20) NOT NULL,
            followed_id bigint(20) NOT NULL,
            notify_posts tinyint(1) NOT NULL DEFAULT 0,
            created_at datetime DEFAULT CURRENT_TIMESTAMP,
            PRIMARY KEY  (id),
            UNIQUE KEY follower_followed (follower_id, followed_id),
            KEY followed_idx (followed_id)
        ) {$charset_collate};" );

        // Community event RSVPs table.
        Culture_Community_RSVP::create_table();

        // Reading Tracker shelves table (Phase 1 — see docs/reading-tracker-plan.md).
        Culture_Reading_Tracker::create_table();

        // Directory-entry follows (member -> culture_directory post, distinct
        // from member-to-member Culture_Follows).
        Culture_Directory_Follows::create_table();

        // Vendor shipping-zone ownership table (each WooCommerce shipping
        // zone is global by default; this maps a zone to the vendor who
        // created it so vendor dashboard APIs can enforce ownership).
        $vendor_shipping_zones_table = $wpdb->prefix . 'culture_vendor_shipping_zones';
        dbDelta( "CREATE TABLE {$vendor_shipping_zones_table} (
            id bigint(20) NOT NULL AUTO_INCREMENT,
            zone_id bigint(20) NOT NULL,
            vendor_id bigint(20) NOT NULL,
            created_at datetime DEFAULT CURRENT_TIMESTAMP,
            PRIMARY KEY  (id),
            UNIQUE KEY zone_id (zone_id),
            KEY vendor_idx (vendor_id)
        ) {$charset_collate};" );

        // Stoop cluster membership table (Literati Connect plan, Phase 1).
        Culture_Clusters::create_table();

        // Stoop check-in/attendance table (Literati Connect plan, Phase 3).
        Culture_Clusters::create_checkins_table();

        // Stoop custom gatherings + per-gathering RSVPs (October 2026).
        Culture_Clusters::create_gatherings_table();
        Culture_Clusters::create_rsvps_table();

        // Stoop cluster direct chatter (October 2026) — replaces the
        // companion-Hub approach now that Hubs are retired from Stoops.
        Culture_Clusters::create_chatter_table();

        // Hub membership + follow tables (docs/hubs-plan.md, Phase 1).
        Culture_Hubs::create_members_table();
        Culture_Hubs::create_follows_table();
        // Hub–post pivot table for hashtag-driven multi-hub assignment (v3.7.0).
        Culture_Hubs::create_post_hubs_table();

        // The Moveee Literary — pending-payment table for the online submission
        // form's $3 fee (Paystack/Stripe), added September 2026.
        Culture_Literary_Submissions::create_payments_table();

        // Newsletter subscriber/list management (September 2026) — replaces
        // the flat `culture_newsletter_subscribers` wp_options array + the
        // hardcoded LIST_OPTIONS/SEGMENT_OPTIONS constants with real,
        // admin-manageable tables. See class-culture-newsletter-lists.php
        // and class-culture-subscribers-db.php.
        Culture_Newsletter_Lists::create_table();
        Culture_Subscribers_DB::create_tables();

        // One-off email campaigns — sends that are not tied to any
        // culture_newsletter/getmelit/culture_drop post at all.
        Culture_Campaigns::create_table();

        // Creator earnings ledger — tracks paid-RSVP revenue owed to event
        // creators and payout requests (Option B payout model).
        Culture_Creator_Earnings::create_tables();

        // Media Services payment table — stores pending/completed charges for
        // Sponsored Content, Content Amplification, etc. (October 2026).
        Culture_Services_Payment::create_table();

        // Tour booking payment requests (Flutterwave/Stripe public booking form flow).
        Culture_Tour_Booking_Payment::create_table();

        // Moveee Origins — Naira-denominated travel wallet + installment bookings
        // (November 2026). Amounts stored in kobo (₦1 = 100 kobo).
        $tour_bookings_table = $wpdb->prefix . 'culture_tour_bookings';
        dbDelta( "CREATE TABLE {$tour_bookings_table} (
            id bigint(20) NOT NULL AUTO_INCREMENT,
            user_id bigint(20) NOT NULL,
            tour_title varchar(255) NOT NULL DEFAULT '',
            planner varchar(100) NOT NULL DEFAULT '',
            departure_date date DEFAULT NULL,
            balance_deadline date DEFAULT NULL,
            total_price_kobo bigint(20) NOT NULL DEFAULT 0,
            paid_kobo bigint(20) NOT NULL DEFAULT 0,
            status varchar(20) NOT NULL DEFAULT 'active',
            tour_post_id bigint(20) NOT NULL DEFAULT 0,
            departure_string varchar(100) NOT NULL DEFAULT '',
            transfer_to_user_id bigint(20) NOT NULL DEFAULT 0,
            created_at datetime DEFAULT CURRENT_TIMESTAMP,
            updated_at datetime DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            PRIMARY KEY  (id),
            KEY user_status (user_id, status),
            KEY user_created (user_id, created_at)
        ) {$charset_collate};" );

        $tour_wallet_table = $wpdb->prefix . 'culture_tour_wallet';
        dbDelta( "CREATE TABLE {$tour_wallet_table} (
            id bigint(20) NOT NULL AUTO_INCREMENT,
            user_id bigint(20) NOT NULL,
            type varchar(25) NOT NULL DEFAULT 'credit',
            amount_kobo bigint(20) NOT NULL DEFAULT 0,
            source varchar(50) NOT NULL DEFAULT '',
            booking_id bigint(20) NOT NULL DEFAULT 0,
            description varchar(255) NOT NULL DEFAULT '',
            created_at datetime DEFAULT CURRENT_TIMESTAMP,
            PRIMARY KEY  (id),
            KEY user_created (user_id, created_at),
            KEY user_type (user_id, type)
        ) {$charset_collate};" );

        update_option( 'culture_db_version', CULTURE_VERSION );

        // ── Badge threshold migration (v2.0+) ────────────────────────────────
        // Old defaults: taste_maker_badge=500, culture_authority_badge=1500.
        // New defaults match REPUTATION_TIERS: 2500 and 10000 respectively.
        // Delete stale DB values so get_badge_threshold() falls back to the
        // updated BADGES constant defaults.
        $stale_badge_resets = array(
            'culture_badge_taste_maker_badge'       => array( 500, 1500 ),
            'culture_badge_culture_authority_badge' => array( 500, 1500 ),
        );
        foreach ( $stale_badge_resets as $option_key => $old_values ) {
            $current = (int) get_option( $option_key, 0 );
            if ( in_array( $current, $old_values, true ) ) {
                delete_option( $option_key );
            }
        }
    }

    /**
     * Seed the two default culture_access taxonomy terms.
     *
     * Safe to call multiple times — skips any term that already exists.
     */
    public static function seed_access_levels() {
        if ( ! taxonomy_exists( 'culture_access' ) ) {
            return;
        }

        $terms = array(
            'member-only' => __( 'Member Only', 'culture-community' ),
            'patron-only' => __( 'Patron Only', 'culture-community' ),
        );

        foreach ( $terms as $slug => $name ) {
            if ( ! term_exists( $slug, 'culture_access' ) ) {
                wp_insert_term( $name, 'culture_access', array( 'slug' => $slug ) );
            }
        }
    }

    /**
     * Seed the eight default culture_dir_type taxonomy terms.
     *
     * Safe to call multiple times — skips terms that already exist.
     */
    public static function seed_dir_types() {
        if ( ! taxonomy_exists( 'culture_dir_type' ) ) {
            return;
        }

        $terms = array(
            'person'      => __( 'Person', 'culture-community' ),
            'place'       => __( 'Place', 'culture-community' ),
            'movement'    => __( 'Movement', 'culture-community' ),
            'genre'       => __( 'Genre', 'culture-community' ),
            'concept'     => __( 'Concept', 'culture-community' ),
            'artwork'     => __( 'Artwork', 'culture-community' ),
            'food'        => __( 'Food & Drink', 'culture-community' ),
            'fashion'     => __( 'Fashion', 'culture-community' ),
            'album'       => __( 'Album', 'culture-community' ),
            'restaurant'  => __( 'Restaurant', 'culture-community' ),
            'event-venue' => __( 'Event Venue', 'culture-community' ),
            'recipe'      => __( 'Recipe', 'culture-community' ),
            'film'        => __( 'Film', 'culture-community' ),
            'tv-series'   => __( 'TV Series', 'culture-community' ),
            'book'        => __( 'Book', 'culture-community' ),
        );

        foreach ( $terms as $slug => $name ) {
            if ( ! term_exists( $slug, 'culture_dir_type' ) ) {
                wp_insert_term( $name, 'culture_dir_type', array( 'slug' => $slug ) );
            }
        }
    }

    /**
     * Seed the canonical culture_interest taxonomy terms.
     *
     * These terms must exist before events, newsletters, or directory entries
     * can be tagged with them (term_exists() guards block orphan term creation).
     * Safe to call multiple times — skips terms that already exist.
     */
    public static function seed_interests() {
        if ( ! taxonomy_exists( 'culture_interest' ) ) {
            return;
        }

        $terms = array(
            'fashion-streetwear' => 'Fashion & Streetwear',
            'food-drink'         => 'Specialty Coffee & Dining',
            'street-food'        => 'Street Food & Markets',
            'nightlife'          => 'Nightlife & Bars',
            'live-music'         => 'Live Music',
            'music-production'   => 'Music Production',
            'independent-film'   => 'Independent Film',
            'visual-art'         => 'Visual Art',
            'architecture'       => 'Architecture',
            'photography'        => 'Photography',
            'literature'         => 'Literature & Poetry',
            'visual-design'      => 'Visual Design',
            'tech-culture'       => 'Tech & Digital Culture',
            'sport-wellness'     => 'Sport & Wellness',
            'travel'             => 'Travel & Exploration',
            'ideas'              => 'Ideas & Culture Theory',
            // Event-specific categories used by the member submission form.
            'event-performance'  => 'Performance',
            'event-community'    => 'Community',
            // Lifestyle space — weekly in-venue gatherings at The Moveee Lifestyle.
            'lifestyle-gathering' => 'Lifestyle Gathering',
        );

        foreach ( $terms as $slug => $name ) {
            if ( ! term_exists( $slug, 'culture_interest' ) ) {
                wp_insert_term( $name, 'culture_interest', array( 'slug' => $slug ) );
            }
        }
    }

    /**
     * Grant culture capabilities to administrators.
     *
     * The Chapter Leader role (and its culture_manage_events/culture_manage_chapter/
     * culture_view_attendance capabilities) was removed June 2026 — chapter membership
     * had no assignment UI anywhere and the culture_chapter CPT was never even
     * registered, so the whole role was dead. culture_scan_qr is kept: it's also the
     * door-staff permission for the unrelated paid-ticketing system
     * (Culture_Ticket_Payment::handle_verify()).
     */
    public static function create_roles() {
        // Clean up the role from any existing installs.
        remove_role( 'chapter_leader' );

        $admin_role = get_role( 'administrator' );
        if ( $admin_role ) {
            $admin_role->add_cap( 'culture_scan_qr' );
        }
    }
}
