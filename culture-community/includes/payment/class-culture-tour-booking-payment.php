<?php
/**
 * Moveee Origins booking — payment initiation + confirmation.
 *
 * Table: {prefix}culture_tour_booking_requests
 *
 * REST endpoints (all under /wp-json/culture/v1/):
 *   POST tour/book                       — create pending booking + start payment
 *   GET  tour/book/callback/flutterwave  — Flutterwave post-payment browser redirect
 *   POST tour/book/webhook/stripe        — Stripe checkout.session.completed webhook
 *   GET  tour/book/status                — poll status by booking_code
 *
 * Webhook URLs to configure in payment dashboards:
 *   Flutterwave: {site}/wp-json/culture/v1/flutterwave/webhook  (unified — tx_ref starts with TOUR-)
 *   Stripe:      {site}/wp-json/culture/v1/tour/book/webhook/stripe
 *
 * Currency routing:
 *   NGN → Flutterwave (tx_ref: TOUR-{code})
 *   USD / GBP / EUR → Stripe (metadata.tour_booking_code)
 */

if ( ! defined( 'ABSPATH' ) ) exit;

class Culture_Tour_Booking_Payment {

    const TABLE  = 'culture_tour_booking_requests';
    const ORIGIN = 'https://themoveee.com';

    // ── Bootstrap ─────────────────────────────────────────────────────────────

    public static function init(): void {
        add_action( 'rest_api_init', [ __CLASS__, 'register_routes' ] );
    }

    public static function table(): string {
        global $wpdb;
        return $wpdb->prefix . self::TABLE;
    }

    // ── DB table ──────────────────────────────────────────────────────────────

    public static function create_table(): void {
        global $wpdb;
        $t  = self::table();
        $cs = $wpdb->get_charset_collate();
        require_once ABSPATH . 'wp-admin/includes/upgrade.php';
        dbDelta( "CREATE TABLE {$t} (
            id                bigint(20)   NOT NULL AUTO_INCREMENT,
            booking_code      varchar(64)  NOT NULL DEFAULT '',
            tour_slug         varchar(200) NOT NULL DEFAULT '',
            tour_title        varchar(500) NOT NULL DEFAULT '',
            tour_post_id      bigint(20)   NOT NULL DEFAULT 0,
            attendee_name     varchar(200) NOT NULL DEFAULT '',
            attendee_email    varchar(200) NOT NULL DEFAULT '',
            attendee_whatsapp varchar(50)  NOT NULL DEFAULT '',
            travel_from       varchar(200) NOT NULL DEFAULT '',
            ticket_type       varchar(20)  NOT NULL DEFAULT 'single',
            notes             text         NOT NULL DEFAULT '',
            price_amount      bigint(20)   NOT NULL DEFAULT 0,
            price_currency    varchar(10)  NOT NULL DEFAULT 'NGN',
            deposit_amount    bigint(20)   NOT NULL DEFAULT 0,
            is_deposit        tinyint(1)   NOT NULL DEFAULT 0,
            payment_gateway   varchar(20)  NOT NULL DEFAULT '',
            payment_reference varchar(200) NOT NULL DEFAULT '',
            payment_status    varchar(20)  NOT NULL DEFAULT 'pending',
            status            varchar(20)  NOT NULL DEFAULT 'pending',
            member_discount   tinyint(1)   NOT NULL DEFAULT 0,
            ip_address        varchar(100) NOT NULL DEFAULT '',
            created_at        datetime     NOT NULL DEFAULT CURRENT_TIMESTAMP,
            updated_at        datetime     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            PRIMARY KEY  (id),
            UNIQUE KEY booking_code (booking_code),
            KEY tour_slug (tour_slug),
            KEY attendee_email (attendee_email),
            KEY status (status)
        ) {$cs};" );
    }

    // ── REST routes ───────────────────────────────────────────────────────────

    public static function register_routes(): void {

        register_rest_route( 'culture/v1', '/tour/book', [
            'methods'             => 'POST',
            'callback'            => [ __CLASS__, 'handle_initiate' ],
            'permission_callback' => '__return_true',
            'args'                => [
                'name'          => [ 'required' => true,  'sanitize_callback' => 'sanitize_text_field' ],
                'email'         => [ 'required' => true,  'sanitize_callback' => 'sanitize_email', 'validate_callback' => 'is_email' ],
                'tour_slug'     => [ 'required' => true,  'sanitize_callback' => 'sanitize_text_field' ],
                'tour_title'    => [ 'required' => false, 'sanitize_callback' => 'sanitize_text_field' ],
                'tour_post_id'  => [ 'required' => false, 'validate_callback' => fn( $v ) => is_numeric( $v ) ],
                'whatsapp'      => [ 'required' => false, 'sanitize_callback' => 'sanitize_text_field' ],
                'travel_from'   => [ 'required' => false, 'sanitize_callback' => 'sanitize_text_field' ],
                'ticket_type'   => [ 'required' => false, 'sanitize_callback' => 'sanitize_text_field' ],
                'notes'         => [ 'required' => false, 'sanitize_callback' => 'sanitize_textarea_field' ],
                'price_amount'  => [ 'required' => true,  'validate_callback' => fn( $v ) => is_numeric( $v ) && (int) $v > 0 ],
                'price_currency'=> [ 'required' => true,  'sanitize_callback' => 'sanitize_text_field' ],
                'deposit_only'  => [ 'required' => false ],
            ],
        ] );

        register_rest_route( 'culture/v1', '/tour/book/callback/flutterwave', [
            'methods'             => 'GET',
            'callback'            => [ __CLASS__, 'handle_flutterwave_callback' ],
            'permission_callback' => '__return_true',
        ] );

        register_rest_route( 'culture/v1', '/tour/book/webhook/stripe', [
            'methods'             => 'POST',
            'callback'            => [ __CLASS__, 'handle_stripe_webhook' ],
            'permission_callback' => '__return_true',
        ] );

        register_rest_route( 'culture/v1', '/tour/book/status', [
            'methods'             => 'GET',
            'callback'            => [ __CLASS__, 'handle_status' ],
            'permission_callback' => '__return_true',
            'args'                => [
                'code' => [ 'required' => true, 'sanitize_callback' => 'sanitize_text_field' ],
            ],
        ] );
    }

    // ── Initiate payment ──────────────────────────────────────────────────────

    public static function handle_initiate( WP_REST_Request $req ): WP_REST_Response {
        try {
            return self::do_initiate( $req );
        } catch ( \Throwable $e ) {
            error_log( 'Tour booking initiate error: ' . $e->getMessage() . ' in ' . $e->getFile() . ':' . $e->getLine() );
            return self::cors( new WP_REST_Response( [ 'error' => 'internal_error', 'message' => 'Could not initiate booking. Please try again.' ], 500 ) );
        }
    }

    private static function do_initiate( WP_REST_Request $req ): WP_REST_Response {
        global $wpdb;
        $t = self::table();

        $name          = $req->get_param( 'name' );
        $email         = $req->get_param( 'email' );
        $tour_slug     = $req->get_param( 'tour_slug' );
        $tour_title    = $req->get_param( 'tour_title' ) ?? '';
        $tour_post_id  = (int) ( $req->get_param( 'tour_post_id' ) ?? 0 );
        $whatsapp      = $req->get_param( 'whatsapp' ) ?? '';
        $travel_from   = $req->get_param( 'travel_from' ) ?? '';
        $ticket_type   = sanitize_key( $req->get_param( 'ticket_type' ) ?: 'single' );
        $notes         = $req->get_param( 'notes' ) ?? '';
        $price_amount  = (int) $req->get_param( 'price_amount' );
        $currency      = strtoupper( $req->get_param( 'price_currency' ) ?: 'NGN' );
        $deposit_only  = (bool) $req->get_param( 'deposit_only' );
        $ip            = sanitize_text_field( $_SERVER['REMOTE_ADDR'] ?? '' );

        // ── Spots check ───────────────────────────────────────────────────────
        if ( $tour_post_id ) {
            $capacity = (int) get_post_meta( $tour_post_id, '_origins_tour_capacity', true );
            if ( $capacity > 0 ) {
                $confirmed = (int) $wpdb->get_var( $wpdb->prepare(
                    "SELECT COUNT(*) FROM {$t} WHERE tour_post_id = %d AND status IN ('confirmed','pending')",
                    $tour_post_id
                ) );
                if ( $confirmed >= $capacity ) {
                    return self::cors( new WP_REST_Response( [
                        'error'   => 'sold_out',
                        'message' => 'Sorry — this tour is fully booked.',
                    ], 409 ) );
                }
            }
        }

        // ── Member discount ───────────────────────────────────────────────────
        $member_discount = 0;
        $user            = get_user_by( 'email', $email );
        if ( $user ) {
            $tier = get_user_meta( $user->ID, 'culture_membership_tier', true );
            if ( in_array( $tier, [ 'patron', 'lit' ], true ) ) {
                $member_discount = 1;
                $price_amount    = (int) round( $price_amount * 0.85 );
            }
        }

        // ── Route: NGN → Flutterwave, everything else → Stripe ───────────────
        $gateway = ( 'NGN' === $currency ) ? 'flutterwave' : 'stripe';

        $booking_code = strtoupper( bin2hex( random_bytes( 8 ) ) );

        $ok = $wpdb->insert( $t, [
            'booking_code'      => $booking_code,
            'tour_slug'         => $tour_slug,
            'tour_title'        => $tour_title,
            'tour_post_id'      => $tour_post_id,
            'attendee_name'     => $name,
            'attendee_email'    => $email,
            'attendee_whatsapp' => $whatsapp,
            'travel_from'       => $travel_from,
            'ticket_type'       => $ticket_type,
            'notes'             => $notes,
            'price_amount'      => $price_amount,
            'price_currency'    => $currency,
            'deposit_amount'    => $deposit_only ? $price_amount : 0,
            'is_deposit'        => $deposit_only ? 1 : 0,
            'payment_gateway'   => $gateway,
            'member_discount'   => $member_discount,
            'status'            => 'pending',
            'payment_status'    => 'pending',
            'ip_address'        => $ip,
        ], [ '%s','%s','%s','%d','%s','%s','%s','%s','%s','%s','%d','%s','%d','%d','%s','%d','%s','%s','%s' ] );

        if ( ! $ok ) {
            return self::cors( new WP_REST_Response( [ 'error' => 'db_error', 'message' => 'Could not create booking. Please try again.' ], 500 ) );
        }

        $booking_id   = (int) $wpdb->insert_id;
        $amount_minor = $price_amount * 100; // major → kobo / cents

        $result = ( 'flutterwave' === $gateway )
            ? self::init_flutterwave( $booking_id, $booking_code, $name, $email, $amount_minor, $currency, $tour_title, $tour_slug )
            : self::init_stripe(      $booking_id, $booking_code, $name, $email, $amount_minor, $currency, $tour_title, $tour_slug );

        if ( is_wp_error( $result ) ) {
            $wpdb->delete( $t, [ 'id' => $booking_id ], [ '%d' ] );
            return self::cors( new WP_REST_Response( [ 'error' => 'payment_error', 'message' => $result->get_error_message() ], 502 ) );
        }

        $wpdb->update( $t, [ 'payment_reference' => $result['reference'] ], [ 'id' => $booking_id ], [ '%s' ], [ '%d' ] );

        return self::cors( new WP_REST_Response( [
            'payment_url'  => $result['url'],
            'booking_code' => $booking_code,
            'member_discount' => (bool) $member_discount,
        ], 200 ) );
    }

    // ── Flutterwave — hosted checkout ─────────────────────────────────────────

    private static function init_flutterwave(
        int $id, string $code, string $name, string $email,
        int $amount, string $currency, string $tour_title, string $tour_slug
    ): array|\WP_Error {

        $redirect_url = add_query_arg( [
            'booking_code' => $code,
            'tour_slug'    => $tour_slug,
        ], rest_url( 'culture/v1/tour/book/callback/flutterwave' ) );

        $result = Culture_Flutterwave::payment_initiate( [
            'tx_ref'       => 'TOUR-' . $code,
            'amount'       => (float) ( $amount / 100 ),
            'currency'     => $currency,
            'redirect_url' => $redirect_url,
            'email'        => $email,
            'name'         => $name,
            'title'        => 'Moveee Origins',
            'description'  => $tour_title ? 'Booking: ' . $tour_title : 'Tour booking',
        ] );

        if ( is_wp_error( $result ) ) return $result;

        return [ 'url' => $result['url'], 'reference' => 'TOUR-' . $code ];
    }

    // ── Stripe — one-time Checkout Session ────────────────────────────────────

    private static function init_stripe(
        int $id, string $code, string $name, string $email,
        int $amount, string $currency, string $tour_title, string $tour_slug
    ): array|\WP_Error {

        $frontend    = untrailingslashit( get_option( 'culture_frontend_url', home_url( '/' ) ) );
        $success_url = $frontend . '/journeys/' . $tour_slug . '?booking_pending=' . $code . '&session_id={CHECKOUT_SESSION_ID}';
        $cancel_url  = $frontend . '/journeys/' . $tour_slug . '?booking_cancelled=1';

        $response = Culture_Stripe::payment_session( [
            'mode'                => 'payment',
            'client_reference_id' => (string) $id,
            'customer_email'      => $email,
            'success_url'         => $success_url,
            'cancel_url'          => $cancel_url,
            'line_items'          => [ [
                'price_data' => [
                    'currency'     => strtolower( $currency ),
                    'unit_amount'  => $amount,
                    'product_data' => [
                        'name'        => $tour_title ?: 'Tour Booking',
                        'description' => 'Origins — Moveee curated journey',
                    ],
                ],
                'quantity' => 1,
            ] ],
            'metadata' => [
                'tour_booking_id'   => (string) $id,
                'tour_booking_code' => $code,
                'tour_slug'         => $tour_slug,
            ],
        ] );

        if ( is_wp_error( $response ) ) return $response;
        if ( empty( $response['url'] ) ) {
            return new \WP_Error( 'stripe_error', 'Could not initialize Stripe payment.' );
        }

        return [ 'url' => $response['url'], 'reference' => $response['id'] ?? '' ];
    }

    // ── Flutterwave callback (browser redirect after payment) ─────────────────

    public static function handle_flutterwave_callback( WP_REST_Request $req ) {
        $status        = sanitize_text_field( $req->get_param( 'status' ) ?: '' );
        $tx_ref        = sanitize_text_field( $req->get_param( 'tx_ref' ) ?: '' );
        $transaction_id = (int) ( $req->get_param( 'transaction_id' ) ?? 0 );
        $booking_code  = sanitize_text_field( $req->get_param( 'booking_code' ) ?: '' );
        $tour_slug     = sanitize_text_field( $req->get_param( 'tour_slug' ) ?: '' );

        $frontend  = untrailingslashit( get_option( 'culture_frontend_url', home_url( '/' ) ) );
        $tour_base = $tour_slug ? $frontend . '/journeys/' . $tour_slug : $frontend . '/origins';
        $fail_url  = $tour_base . '?booking_failed=1';

        if ( 'successful' !== $status || ! $transaction_id ) {
            wp_safe_redirect( $fail_url ); exit;
        }

        $verify = Culture_Flutterwave::verify_transaction( $transaction_id );
        if ( is_wp_error( $verify ) || ( $verify['status'] ?? '' ) !== 'successful' ) {
            wp_safe_redirect( $fail_url ); exit;
        }

        // Resolve code from tx_ref (TOUR-{booking_code}) if not in params
        if ( ! $booking_code && str_starts_with( $tx_ref, 'TOUR-' ) ) {
            $booking_code = substr( $tx_ref, 5 );
        }

        if ( ! $booking_code || ! self::confirm_booking( $booking_code, $tx_ref ?: (string) $transaction_id, 'flutterwave' ) ) {
            wp_safe_redirect( $fail_url ); exit;
        }

        wp_safe_redirect( $tour_base . '?booking_confirmed=' . urlencode( $booking_code ) );
        exit;
    }

    /**
     * Called by the unified Flutterwave webhook dispatcher in Culture_REST_API.
     */
    public static function dispatch_flutterwave_event( array $payload ): void {
        if ( ( $payload['event'] ?? '' ) !== 'charge.completed' ) return;
        $d      = $payload['data'] ?? [];
        $tx_ref = $d['tx_ref'] ?? '';
        $status = $d['status'] ?? '';

        if ( 'successful' === $status && str_starts_with( $tx_ref, 'TOUR-' ) ) {
            $code = substr( $tx_ref, 5 );
            if ( $code ) self::confirm_booking( $code, $tx_ref, 'flutterwave' );
        }
    }

    // ── Stripe webhook ────────────────────────────────────────────────────────

    public static function handle_stripe_webhook( WP_REST_Request $req ): WP_REST_Response {
        $payload = $req->get_body();
        $data    = json_decode( $payload, true );

        if ( ! $data || ! isset( $data['type'] ) ) {
            return new WP_REST_Response( [ 'error' => 'invalid_payload' ], 400 );
        }

        $webhook_secret = get_option( 'culture_stripe_tour_webhook_secret', get_option( 'culture_stripe_webhook_secret', '' ) );
        if ( $webhook_secret ) {
            $sig = $req->get_header( 'stripe-signature' ) ?? '';
            if ( ! self::verify_stripe_sig( $payload, $sig, $webhook_secret ) ) {
                return new WP_REST_Response( [ 'error' => 'invalid_signature' ], 403 );
            }
        }

        if ( 'checkout.session.completed' === $data['type'] ) {
            $session = $data['data']['object'] ?? [];
            $meta    = $session['metadata'] ?? [];
            $code    = $meta['tour_booking_code'] ?? '';
            $ref     = $session['id'] ?? '';
            if ( $code ) self::confirm_booking( $code, $ref, 'stripe' );
        }

        return new WP_REST_Response( [ 'status' => 'ok' ], 200 );
    }

    // ── Status poll ───────────────────────────────────────────────────────────

    public static function handle_status( WP_REST_Request $req ): WP_REST_Response {
        global $wpdb;
        $row = $wpdb->get_row( $wpdb->prepare(
            "SELECT booking_code, tour_slug, tour_title, attendee_name, status, payment_status, is_deposit, created_at
             FROM " . self::table() . " WHERE booking_code = %s LIMIT 1",
            $req->get_param( 'code' )
        ), ARRAY_A );

        if ( ! $row ) return self::cors( new WP_REST_Response( [ 'error' => 'not_found' ], 404 ) );

        return self::cors( new WP_REST_Response( [ 'booking' => $row ], 200 ) );
    }

    // ── Internal: confirm booking after payment ───────────────────────────────

    private static function confirm_booking( string $code, string $reference, string $gateway ): bool {
        global $wpdb;
        $t = self::table();

        $booking = $wpdb->get_row( $wpdb->prepare( "SELECT * FROM {$t} WHERE booking_code = %s LIMIT 1", $code ) );
        if ( ! $booking ) return false;

        // Idempotent
        if ( 'confirmed' === $booking->status ) return true;

        $wpdb->update( $t, [
            'status'            => 'confirmed',
            'payment_status'    => 'paid',
            'payment_reference' => $reference,
            'payment_gateway'   => $gateway,
        ], [ 'booking_code' => $code ], [ '%s','%s','%s','%s' ], [ '%s' ] );

        // Track spots and auto-flip status when sold out.
        if ( $booking->tour_post_id ) {
            $booked   = (int) get_post_meta( $booking->tour_post_id, '_origins_tour_spots_booked', true );
            $capacity = (int) get_post_meta( $booking->tour_post_id, '_origins_tour_capacity', true );
            $new_booked = $booked + 1;
            update_post_meta( $booking->tour_post_id, '_origins_tour_spots_booked', $new_booked );
            if ( $capacity > 0 && $new_booked >= $capacity ) {
                update_post_meta( $booking->tour_post_id, '_origins_tour_status', 'sold-out' );
            }
        }

        // Creator earnings — Option B payout model.
        // The post author of the tour post is treated as the creator/planner.
        if ( $booking->tour_post_id && class_exists( 'Culture_Creator_Earnings' ) ) {
            $creator_id = (int) get_post_field( 'post_author', $booking->tour_post_id );
            $gross      = (float) $booking->price_amount;
            Culture_Creator_Earnings::record_tour_earning(
                (int) $booking->id,
                (int) $booking->tour_post_id,
                $creator_id,
                $gross,
                (string) $booking->price_currency,
                $gateway,
                $reference
            );
        }

        // Gamification
        $user = get_user_by( 'email', $booking->attendee_email );
        if ( $user && class_exists( 'Culture_Gamification' ) ) {
            Culture_Gamification::award_points( $user->ID, 'event_rsvp' );
        }

        // Reload for email
        $booking = $wpdb->get_row( $wpdb->prepare( "SELECT * FROM {$t} WHERE booking_code = %s LIMIT 1", $code ) );
        self::send_confirmation_email( $booking );

        return true;
    }

    // ── Confirmation email ────────────────────────────────────────────────────

    private static function send_confirmation_email( $booking ): void {
        if ( ! $booking || ! $booking->attendee_email ) return;

        $to      = $booking->attendee_email;
        $name    = $booking->attendee_name;
        $tour    = $booking->tour_title ?: 'your tour';
        $code    = $booking->booking_code;
        $deposit = (bool) $booking->is_deposit;
        $amount  = number_format( $booking->price_amount ) . ' ' . $booking->price_currency;

        $subject = 'Your ' . ( $deposit ? 'deposit' : 'booking' ) . ' is confirmed — ' . $tour;
        $body    = "Hi {$name},\n\n"
            . ( $deposit
                ? "Your deposit of {$amount} has been received — your spot on {$tour} is secured."
                : "Your booking for {$tour} is confirmed. Payment of {$amount} received." )
            . "\n\nBooking reference: {$code}"
            . "\n\nIf you have any questions, reply to this email."
            . "\n\nThe Moveee Origins Team"
            . "\nhttps://themoveee.com/origins";

        $headers = [
            'Content-Type: text/plain; charset=UTF-8',
            'From: Moveee Origins <hello@themoveee.com>',
        ];

        wp_mail( $to, $subject, $body, $headers );

        // Notify admin
        $admin_email = get_option( 'admin_email' );
        wp_mail(
            $admin_email,
            "New tour booking: {$tour} — {$name}",
            "Name: {$name}\nEmail: {$to}\nWhatsApp: {$booking->attendee_whatsapp}\nTour: {$tour}\nCode: {$code}\nAmount: {$amount}\nDeposit only: " . ( $deposit ? 'Yes' : 'No' ) . "\nTravelling from: {$booking->travel_from}\nTicket type: {$booking->ticket_type}\nNotes: {$booking->notes}",
            $headers
        );
    }

    // ── Stripe signature verification ─────────────────────────────────────────

    private static function verify_stripe_sig( string $payload, string $sig_header, string $secret ): bool {
        if ( ! $sig_header ) return false;
        $parts = [];
        foreach ( explode( ',', $sig_header ) as $part ) {
            [ $k, $v ] = array_pad( explode( '=', $part, 2 ), 2, '' );
            $parts[ trim( $k ) ] = trim( $v );
        }
        $timestamp = $parts['t'] ?? '';
        $v1        = $parts['v1'] ?? '';
        if ( ! $timestamp || ! $v1 ) return false;
        $expected = hash_hmac( 'sha256', $timestamp . '.' . $payload, $secret );
        return hash_equals( $expected, $v1 );
    }

    // ── CORS helper ───────────────────────────────────────────────────────────

    private static function cors( WP_REST_Response $res ): WP_REST_Response {
        $res->header( 'Access-Control-Allow-Origin', self::ORIGIN );
        $res->header( 'Access-Control-Allow-Credentials', 'true' );
        return $res;
    }
}
