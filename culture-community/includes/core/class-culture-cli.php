<?php
/**
 * WP-CLI integration for Culture Community.
 */

if ( ! defined( 'ABSPATH' ) ) {
    exit;
}

class Culture_CLI {

    /**
     * Migrate data from MailPoet to Culture Community.
     *
     * ## OPTIONS
     *
     * <type>
     * : Type of data to migrate. Options: subscribers, campaigns
     *
     * [--publish]
     * : For campaigns: set post_status to publish immediately.
     *
     * [--sideload]
     * : For campaigns: download images to local media library.
     *
     * ## EXAMPLES
     *
     *     wp culture migrate-mailpoet subscribers
     *     wp culture migrate-mailpoet campaigns --publish --sideload
     */
    public function migrate_mailpoet( $args, $assoc_args ) {
        $type = $args[0] ?? '';

        if ( 'subscribers' === $type ) {
            $this->migrate_subscribers();
        } elseif ( 'campaigns' === $type ) {
            $this->migrate_campaigns( $assoc_args );
        } else {
            WP_CLI::error( "Invalid migration type: {$type}. Use 'subscribers' or 'campaigns'." );
        }
    }

    /**
     * Sync subscribers from MailPoet.
     */
    private function migrate_subscribers() {
        global $wpdb;

        if ( ! class_exists( 'Culture_Subscribers' ) ) {
            WP_CLI::error( 'Culture_Subscribers class not found.' );
        }

        $table = $wpdb->prefix . 'mailpoet_subscribers';
        $exists = $wpdb->get_var( $wpdb->prepare( 'SHOW TABLES LIKE %s', $table ) );

        if ( ! $exists ) {
            WP_CLI::error( 'MailPoet subscribers table not found.' );
        }

        WP_CLI::log( 'Fetching active subscribers from MailPoet...' );

        $rows = $wpdb->get_results(
            "SELECT email, first_name, last_name FROM {$table}
             WHERE status = 'subscribed'
               AND deleted_at IS NULL
               AND email != ''"
        );

        if ( empty( $rows ) ) {
            WP_CLI::success( 'No active subscribers found in MailPoet.' );
            return;
        }

        $items = array();
        foreach ( $rows as $row ) {
            $items[] = array(
                'email'    => $row->email,
                'name'     => trim( $row->first_name . ' ' . $row->last_name ),
                'location' => '',
            );
        }

        // Culture_Subscribers_DB::subscribe_many() (September 2026) is now
        // the one shared find-or-create-many helper every importer/CLI
        // command uses — no more per-caller reimplementation.
        $count = Culture_Subscribers_DB::subscribe_many( $items );

        WP_CLI::success( "Successfully synced {$count} subscribers from MailPoet." );
    }

    /**
     * Import campaigns from MailPoet.
     */
    private function migrate_campaigns( $assoc_args ) {
        global $wpdb;

        if ( ! class_exists( 'Culture_Newsletter_Importer' ) ) {
            WP_CLI::error( 'Culture_Newsletter_Importer class not found.' );
        }

        $publish  = isset( $assoc_args['publish'] );
        $sideload = isset( $assoc_args['sideload'] );

        $table = $wpdb->prefix . 'mailpoet_newsletters';
        $exists = $wpdb->get_var( $wpdb->prepare( 'SHOW TABLES LIKE %s', $table ) );

        if ( ! $exists ) {
            WP_CLI::error( 'MailPoet newsletters table not found.' );
        }

        WP_CLI::log( 'Fetching sent standard campaigns from MailPoet...' );

        $rows = $wpdb->get_results(
            "SELECT id, subject FROM {$table}
             WHERE type = 'standard'
               AND status IN ('sent', 'sending')
               AND deleted_at IS NULL
             ORDER BY sent_at DESC"
        );

        if ( empty( $rows ) ) {
            WP_CLI::success( 'No sent campaigns found in MailPoet.' );
            return;
        }

        $imported = 0;
        $skipped  = 0;

        $progress = \WP_CLI\Utils\make_progress_bar( 'Importing Campaigns', count( $rows ) );

        foreach ( $rows as $row ) {
            // Use reflection or make import_campaign public.
            // Since I just made it private static, I should probably make it protected or public if I want to reuse it here.
            // Actually, in the Importer class it's private static. I'll make it public static.
            
            $result = Culture_Newsletter_Importer::import_campaign( $row->id, $publish, $sideload );
            
            if ( 'imported' === $result ) {
                $imported++;
            } elseif ( 'skipped' === $result ) {
                $skipped++;
            }
            $progress->tick();
        }

        $progress->finish();

        WP_CLI::success( "Import complete: {$imported} imported, {$skipped} skipped." );
    }

    /**
     * Migrate culture_journey posts to origins_tour (source=moveee).
     *
     * Copies each published culture_journey post into a new origins_tour post,
     * mapping ACF-backed fields to the new post-meta keys. Run once after
     * deploying the merged CPT. Idempotent: skips posts already migrated
     * (checked via _origins_migrated_from_journey meta).
     *
     * ## OPTIONS
     *
     * [--dry-run]
     * : Preview what would be migrated without writing anything.
     *
     * ## EXAMPLES
     *
     *     wp culture migrate-journeys --dry-run
     *     wp culture migrate-journeys
     *
     * @subcommand migrate-journeys
     */
    public function migrate_journeys( $args, $assoc_args ) {
        $dry_run = isset( $assoc_args['dry-run'] );

        $journeys = get_posts( array(
            'post_type'      => 'culture_journey',
            'post_status'    => array( 'publish', 'draft' ),
            'posts_per_page' => -1,
            'fields'         => 'ids',
        ) );

        if ( empty( $journeys ) ) {
            WP_CLI::success( 'No culture_journey posts found to migrate.' );
            return;
        }

        WP_CLI::log( sprintf( 'Found %d journey(s) to migrate.', count( $journeys ) ) );

        $migrated = 0;
        $skipped  = 0;

        foreach ( $journeys as $journey_id ) {
            $post = get_post( $journey_id );

            // Check if already migrated
            $existing_tour_id = get_post_meta( $journey_id, '_origins_migrated_to_tour', true );
            if ( $existing_tour_id && get_post( $existing_tour_id ) ) {
                WP_CLI::log( "  Skip #{$journey_id} \"{$post->post_title}\" — already migrated to tour #{$existing_tour_id}" );
                $skipped++;
                continue;
            }

            // Gather ACF / meta values from the journey
            $get_acf = function( $key ) use ( $journey_id ) {
                return function_exists( 'get_field' )
                    ? get_field( $key, $journey_id )
                    : get_post_meta( $journey_id, $key, true );
            };

            $edition    = $get_acf( 'journey_edition' );
            $dates      = $get_acf( 'journey_dates' );
            $location   = $get_acf( 'journey_location' );
            $price      = $get_acf( 'journey_price' );
            $spots      = $get_acf( 'journey_spots' );
            $status     = $get_acf( 'journey_status' ) ?: 'upcoming';
            $inclusions = $get_acf( 'journey_inclusions' );
            $exclusions = $get_acf( 'journey_exclusions' );
            $itinerary  = $get_acf( 'journey_itinerary' );  // ACF repeater → array
            $hosts      = $get_acf( 'journey_hosts' );       // ACF repeater → array

            // Normalise itinerary from ACF repeater structure to our JSON schema
            $itin_json = '';
            if ( is_array( $itinerary ) && ! empty( $itinerary ) ) {
                $normalised = array();
                foreach ( $itinerary as $day ) {
                    $activities = array();
                    if ( is_array( $day['activities'] ?? null ) ) {
                        foreach ( $day['activities'] as $act ) {
                            $activities[] = array(
                                'activityTime'        => $act['activity_time']        ?? $act['activityTime']        ?? '',
                                'activityTitle'       => $act['activity_title']       ?? $act['activityTitle']       ?? '',
                                'activityDescription' => $act['activity_description'] ?? $act['activityDescription'] ?? '',
                                'activityType'        => $act['activity_type']        ?? $act['activityType']        ?? '',
                            );
                        }
                    }
                    $normalised[] = array(
                        'dayNumber'      => (string) ( $day['day_number']      ?? $day['dayNumber']      ?? '' ),
                        'dayTitle'       => $day['day_title']       ?? $day['dayTitle']       ?? '',
                        'dayLocation'    => $day['day_location']    ?? $day['dayLocation']    ?? '',
                        'dayDescription' => $day['day_description'] ?? $day['dayDescription'] ?? '',
                        'activities'     => $activities,
                    );
                }
                $itin_json = wp_json_encode( $normalised );
            }

            // Normalise hosts
            $hosts_json = '';
            if ( is_array( $hosts ) && ! empty( $hosts ) ) {
                $normalised = array();
                foreach ( $hosts as $h ) {
                    $img_url = '';
                    if ( isset( $h['host_image'] ) && is_array( $h['host_image'] ) ) {
                        $img_url = $h['host_image']['url'] ?? $h['host_image']['sourceUrl'] ?? '';
                    } elseif ( isset( $h['hostImage']['sourceUrl'] ) ) {
                        $img_url = $h['hostImage']['sourceUrl'];
                    }
                    $normalised[] = array(
                        'hostName'     => $h['host_name'] ?? $h['hostName'] ?? '',
                        'hostRole'     => $h['host_role'] ?? $h['hostRole'] ?? '',
                        'hostBio'      => $h['host_bio']  ?? $h['hostBio']  ?? '',
                        'hostImageUrl' => $img_url,
                    );
                }
                $hosts_json = wp_json_encode( $normalised );
            }

            if ( $dry_run ) {
                WP_CLI::log( "  [DRY-RUN] Would migrate #{$journey_id} \"{$post->post_title}\" (edition: {$edition}, status: {$status})" );
                $migrated++;
                continue;
            }

            // Create the new origins_tour post
            $tour_id = wp_insert_post( array(
                'post_type'    => 'origins_tour',
                'post_title'   => $post->post_title,
                'post_content' => $post->post_content,
                'post_excerpt' => $post->post_excerpt,
                'post_status'  => $post->post_status,
                'menu_order'   => $post->menu_order,
                'post_name'    => $post->post_name,
            ), true );

            if ( is_wp_error( $tour_id ) ) {
                WP_CLI::warning( "  Failed to create tour for journey #{$journey_id}: " . $tour_id->get_error_message() );
                continue;
            }

            // Copy featured image
            $thumb_id = get_post_thumbnail_id( $journey_id );
            if ( $thumb_id ) {
                set_post_thumbnail( $tour_id, $thumb_id );
            }

            // Write meta
            $meta_map = array(
                '_origins_tour_source'     => 'moveee',
                '_origins_tour_edition'    => $edition,
                '_origins_tour_dates'      => $dates,
                '_origins_tour_location'   => $location,
                '_origins_tour_price'      => $price,
                '_origins_tour_spots'      => $spots,
                '_origins_tour_status'     => $status,
                '_origins_tour_inclusions' => $inclusions,
                '_origins_tour_exclusions' => $exclusions,
                '_origins_tour_itinerary'  => $itin_json,
                '_origins_tour_hosts'      => $hosts_json,
            );
            foreach ( $meta_map as $key => $val ) {
                if ( $val !== '' && $val !== null ) {
                    update_post_meta( $tour_id, $key, $val );
                }
            }

            // Link old → new for idempotency
            update_post_meta( $journey_id, '_origins_migrated_to_tour', $tour_id );
            update_post_meta( $tour_id, '_origins_migrated_from_journey', $journey_id );

            WP_CLI::log( "  Migrated journey #{$journey_id} \"{$post->post_title}\" → tour #{$tour_id}" );
            $migrated++;
        }

        $verb = $dry_run ? 'Would migrate' : 'Migrated';
        WP_CLI::success( "{$verb} {$migrated} journey(s), skipped {$skipped}." );
    }
}
