<?php
/**
 * Directory Tools admin page.
 *
 * Provides a no-code interface for:
 *   1. Wikipedia Backfill – enrich all published entries from Wikipedia/Wikidata.
 *   2. Wikipedia Seeder   – seed new entries from a Wikipedia category or title list.
 *
 * Both panels call the Wikipedia/Wikidata APIs directly (no Vercel round-trip needed).
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Culture_Directory_Tools {

	public static function init() {
		add_action( 'admin_menu',            array( __CLASS__, 'register_menu' ) );
		// Wikipedia seeder
		add_action( 'wp_ajax_culture_dir_wiki_fetch',          array( __CLASS__, 'ajax_wiki_fetch' ) );
		add_action( 'wp_ajax_culture_dir_wiki_seed',           array( __CLASS__, 'ajax_wiki_seed' ) );
		add_action( 'wp_ajax_culture_dir_wiki_backfill',       array( __CLASS__, 'ajax_wiki_backfill' ) );
		add_action( 'wp_ajax_culture_dir_wiki_audit',          array( __CLASS__, 'ajax_wiki_audit' ) );
		add_action( 'wp_ajax_culture_dir_wiki_infobox_fill',   array( __CLASS__, 'ajax_wiki_infobox_fill' ) );
		add_action( 'wp_ajax_culture_dir_wiki_title_cleanup',  array( __CLASS__, 'ajax_wiki_title_cleanup' ) );
		// Community review template-type backfill
		add_action( 'wp_ajax_culture_backfill_review_types', array( __CLASS__, 'ajax_backfill_review_types' ) );
		// TMDB import (Wikipedia category → TMDB → quick-create with genre tagging)
		add_action( 'wp_ajax_culture_dir_tmdb_import', array( __CLASS__, 'ajax_tmdb_import' ) );
		// Background job system (server-side processing via WP Cron)
		add_action( 'wp_ajax_culture_dir_seed_batch',    array( __CLASS__, 'ajax_seed_batch' ) );
		add_action( 'wp_ajax_culture_dir_bg_start',      array( __CLASS__, 'ajax_bg_start' ) );
		add_action( 'wp_ajax_culture_dir_bg_tick_direct',array( __CLASS__, 'ajax_bg_tick_direct' ) );
		add_action( 'wp_ajax_culture_dir_bg_status',     array( __CLASS__, 'ajax_bg_status' ) );
		add_action( 'wp_ajax_culture_dir_bg_stop',       array( __CLASS__, 'ajax_bg_stop' ) );
		add_action( 'wp_ajax_culture_dir_bg_reset',      array( __CLASS__, 'ajax_bg_reset' ) );
		add_action( 'culture_dir_bg_tick',               array( __CLASS__, 'handle_bg_tick' ) );
		// Per-entry refetch metabox
		add_action( 'wp_ajax_culture_dir_wiki_refetch_single', array( __CLASS__, 'ajax_wiki_refetch_single' ) );
		// Bulk refetch all pending-status entries
		add_action( 'wp_ajax_culture_dir_wiki_refetch_pending', array( __CLASS__, 'ajax_wiki_refetch_pending' ) );
		add_action( 'add_meta_boxes',        array( __CLASS__, 'register_wiki_metabox' ) );
		add_action( 'admin_enqueue_scripts', array( __CLASS__, 'enqueue_assets' ) );
	}

	public static function register_menu() {
		add_submenu_page(
			'culture-content-manager',
			__( 'Directory Tools', 'culture-community' ),
			__( 'Directory Tools', 'culture-community' ),
			'manage_options',
			'culture-directory-tools',
			array( __CLASS__, 'render_page' )
		);
	}

	public static function enqueue_assets( $hook ) {
		if ( 'culture-content-manager_page_culture-directory-tools' !== $hook ) {
			return;
		}
		wp_add_inline_style( 'wp-admin', self::inline_css() );
	}

	// ── Per-entry Wikipedia metabox ───────────────────────────────────────────

	public static function register_wiki_metabox() {
		add_meta_box(
			'culture_dir_wiki',
			'Wikipedia / Wikidata',
			array( __CLASS__, 'render_wiki_metabox' ),
			'culture_directory',
			'side',
			'default'
		);
	}

	public static function render_wiki_metabox( WP_Post $post ) {
		$wiki_title = get_post_meta( $post->ID, '_wiki_title', true );
		$wiki_url   = get_post_meta( $post->ID, '_wiki_url',   true );

		// Gather existing infobox values
		global $wpdb;
		$infobox_rows = $wpdb->get_results( $wpdb->prepare(
			"SELECT meta_key, meta_value FROM {$wpdb->postmeta}
			  WHERE post_id = %d AND meta_key LIKE 'dir_infobox_%'
			  ORDER BY meta_key",
			$post->ID
		), ARRAY_A );
		$infobox = array();
		foreach ( $infobox_rows as $row ) {
			$label = str_replace( 'dir_infobox_', '', $row['meta_key'] );
			$infobox[ $label ] = $row['meta_value'];
		}

		$nonce = wp_create_nonce( 'culture_dir_tools' );
		?>
		<div id="cdir-wiki-box" style="font-size:13px;">
			<?php if ( $wiki_title && $wiki_title !== '_not_found' ) : ?>
				<p style="margin:0 0 6px;">
					<strong>Matched:</strong>
					<?php if ( $wiki_url ) : ?>
						<a href="<?php echo esc_url( $wiki_url ); ?>" target="_blank" rel="noopener"><?php echo esc_html( $wiki_title ); ?></a>
					<?php else : ?>
						<?php echo esc_html( $wiki_title ); ?>
					<?php endif; ?>
				</p>
			<?php elseif ( $wiki_title === '_not_found' ) : ?>
				<p style="margin:0 0 6px;color:#a00;">Not found on Wikipedia.</p>
			<?php else : ?>
				<p style="margin:0 0 6px;color:#666;">Not yet searched.</p>
			<?php endif; ?>

			<?php if ( ! empty( $infobox ) ) : ?>
				<table style="width:100%;border-collapse:collapse;margin-bottom:8px;">
					<?php foreach ( $infobox as $label => $value ) : ?>
						<tr>
							<td style="padding:2px 6px 2px 0;color:#666;white-space:nowrap;text-transform:capitalize;"><?php echo esc_html( str_replace( '_', ' ', $label ) ); ?></td>
							<td style="padding:2px 0;word-break:break-word;"><?php echo esc_html( $value ); ?></td>
						</tr>
					<?php endforeach; ?>
				</table>
			<?php endif; ?>

			<button type="button" id="cdir-wiki-refetch-btn"
				data-post-id="<?php echo (int) $post->ID; ?>"
				data-nonce="<?php echo esc_attr( $nonce ); ?>"
				class="button button-secondary" style="width:100%;">
				Refetch from Wikipedia
			</button>
			<div id="cdir-wiki-refetch-msg" style="margin-top:6px;font-size:12px;"></div>
		</div>
		<script>
		(function(){
			var btn = document.getElementById('cdir-wiki-refetch-btn');
			var msg = document.getElementById('cdir-wiki-refetch-msg');
			if (!btn) return;
			btn.addEventListener('click', function(){
				btn.disabled = true;
				btn.textContent = 'Fetching…';
				msg.textContent = '';
				var fd = new FormData();
				fd.append('action',  'culture_dir_wiki_refetch_single');
				fd.append('nonce',   btn.dataset.nonce);
				fd.append('post_id', btn.dataset.postId);
				fetch(ajaxurl, { method:'POST', body: fd })
					.then(function(r){ return r.json(); })
					.then(function(d){
						btn.disabled = false;
						btn.textContent = 'Refetch from Wikipedia';
						if (d.success) {
							msg.style.color = '#096';
							var info = d.data;
							var parts = [];
							if (info.wiki_title) parts.push('Matched: ' + info.wiki_title);
							if (info.infobox_saved && info.infobox_saved.length) parts.push('Saved: ' + info.infobox_saved.join(', '));
							if (!parts.length) parts.push('No new data found.');
							msg.textContent = parts.join(' · ');
							if (info.infobox_saved && info.infobox_saved.length) {
								setTimeout(function(){ location.reload(); }, 1200);
							}
						} else {
							msg.style.color = '#a00';
							msg.textContent = (d.data && d.data.message) ? d.data.message : 'Fetch failed.';
						}
					})
					.catch(function(){ btn.disabled=false; btn.textContent='Refetch from Wikipedia'; msg.style.color='#a00'; msg.textContent='Network error.'; });
			});
		})();
		</script>
		<?php
	}

	/**
	 * AJAX: Refetch Wikipedia/Wikidata data for a single directory entry.
	 * Always overwrites infobox fields (force fresh data).
	 */
	public static function ajax_wiki_refetch_single() {
		check_ajax_referer( 'culture_dir_tools', 'nonce' );
		if ( ! current_user_can( 'manage_options' ) ) {
			wp_send_json_error( array( 'message' => 'Forbidden.' ) );
		}

		$post_id = (int) ( $_POST['post_id'] ?? 0 );
		$post    = $post_id ? get_post( $post_id ) : null;

		if ( ! $post || 'culture_directory' !== $post->post_type ) {
			wp_send_json_error( array( 'message' => 'Post not found.' ) );
		}

		$terms      = wp_get_object_terms( $post_id, 'culture_dir_type', array( 'fields' => 'slugs' ) );
		$entry_type = ( ! is_wp_error( $terms ) && ! empty( $terms ) ) ? $terms[0] : '';

		// Pull the year from the infobox — used to narrow the Wikipedia search
		// (e.g. "City of God (2002 film)" rather than just "City of God (film)").
		$year = (string) ( get_post_meta( $post_id, 'dir_infobox_year', true ) ?: '' );
		// Also accept year_published (books) and strip anything non-numeric just in case.
		if ( ! $year ) $year = (string) ( get_post_meta( $post_id, 'dir_infobox_year_published', true ) ?: '' );
		$year = preg_replace( '/\D/', '', $year );
		$year = ( strlen( $year ) === 4 ) ? $year : '';

		// Clear previous wiki tracking so a fresh search can overwrite it
		delete_post_meta( $post_id, '_wiki_title' );
		delete_post_meta( $post_id, '_wiki_url' );

		$wiki_title = self::wiki_opensearch( $post->post_title, $entry_type, $year );

		if ( ! $wiki_title ) {
			update_post_meta( $post_id, '_wiki_title', '_not_found' );
			wp_send_json_error( array( 'message' => 'No Wikipedia article found for "' . esc_html( $post->post_title ) . '".' ) );
		}

		$pages = self::wiki_fetch_pages_batch( array( $wiki_title ) );
		$page  = $pages[ $wiki_title ] ?? null;
		if ( ! $page ) {
			foreach ( $pages as $pt => $pd ) {
				if ( strcasecmp( $pt, $wiki_title ) === 0 ) { $page = $pd; break; }
			}
		}

		if ( ! $page ) {
			update_post_meta( $post_id, '_wiki_title', '_not_found' );
			wp_send_json_error( array( 'message' => 'Wikipedia article not found after fetch.' ) );
		}

		$real_title = $page['title'] ?? $wiki_title;

		// Apply all wiki data with overwrite=true so infobox always updates
		$changes = self::apply_wiki_data_to_post( $post_id, $post, $page, true, $entry_type );

		update_post_meta( $post_id, '_wiki_title', $real_title );
		update_post_meta( $post_id, '_wiki_url',
			'https://en.wikipedia.org/wiki/' . rawurlencode( str_replace( ' ', '_', $real_title ) )
		);

		// Collect which infobox keys were saved
		global $wpdb;
		$infobox_keys = $wpdb->get_col( $wpdb->prepare(
			"SELECT meta_key FROM {$wpdb->postmeta}
			  WHERE post_id = %d AND meta_key LIKE 'dir_infobox_%'",
			$post_id
		) );
		$infobox_labels = array_map( function( $k ) {
			return str_replace( array( 'dir_infobox_', '_' ), array( '', ' ' ), $k );
		}, $infobox_keys );

		wp_send_json_success( array(
			'wiki_title'    => $real_title,
			'changes'       => $changes,
			'infobox_saved' => $infobox_labels,
		) );
	}

	// ── AJAX: Bulk refetch pending entries ───────────────────────────────────

	/**
	 * Process one batch of pending-status directory entries that have no Wikipedia
	 * data yet. Called repeatedly by JS until done:true.
	 *
	 * POST params: nonce, batch (int, 0-based), publish_on_success (bool)
	 * Returns: { processed, updated, batch, total, done, results[] }
	 */
	public static function ajax_wiki_refetch_pending() {
		check_ajax_referer( 'culture_dir_tools', 'nonce' );
		if ( ! current_user_can( 'manage_options' ) ) {
			wp_send_json_error( array( 'message' => 'Forbidden.' ) );
		}

		@set_time_limit( 120 );
		global $wpdb;

		$batch_num         = max( 0, (int) ( $_POST['batch'] ?? 0 ) );
		$batch_size        = 5;
		$publish_on_success = ! empty( $_POST['publish_on_success'] );
		$offset            = $batch_num * $batch_size;

		// Count: un-fetched entries in pending or draft status.
		// Covers: no meta row (NULL from LEFT JOIN), empty string, or '_not_found' from prior seed pass.
		$total = (int) $wpdb->get_var(
			"SELECT COUNT(DISTINCT p.ID)
			 FROM {$wpdb->posts} p
			 LEFT JOIN {$wpdb->postmeta} pm
			     ON pm.post_id = p.ID AND pm.meta_key = '_wiki_title'
			 WHERE p.post_type = 'culture_directory'
			   AND p.post_status IN ('pending','draft')
			   AND (pm.meta_value IS NULL OR pm.meta_value = '' OR pm.meta_value = '_not_found')"
		);

		$ids = $wpdb->get_col( $wpdb->prepare(
			"SELECT DISTINCT p.ID
			 FROM {$wpdb->posts} p
			 LEFT JOIN {$wpdb->postmeta} pm
			     ON pm.post_id = p.ID AND pm.meta_key = '_wiki_title'
			 WHERE p.post_type = 'culture_directory'
			   AND p.post_status IN ('pending','draft')
			   AND (pm.meta_value IS NULL OR pm.meta_value = '' OR pm.meta_value = '_not_found')
			 ORDER BY p.ID ASC
			 LIMIT %d OFFSET %d",
			$batch_size,
			$offset
		) );

		if ( empty( $ids ) ) {
			wp_send_json_success( array(
				'processed' => 0, 'updated' => 0,
				'batch' => $batch_num, 'total' => $total,
				'done' => true, 'results' => array(),
			) );
		}

		$processed = 0;
		$updated   = 0;
		$results   = array();

		foreach ( $ids as $post_id ) {
			$post_id = (int) $post_id;
			$post    = get_post( $post_id );
			if ( ! $post ) continue;

			$processed++;

			// Clear any stale '_not_found' marker so a new match can be saved.
			delete_post_meta( $post_id, '_wiki_title' );

			$terms      = wp_get_object_terms( $post_id, 'culture_dir_type', array( 'fields' => 'slugs' ) );
			$entry_type = ( ! is_wp_error( $terms ) && ! empty( $terms ) ) ? $terms[0] : '';

			$year = (string) ( get_post_meta( $post_id, 'dir_infobox_year', true ) ?: '' );
			if ( ! $year ) $year = (string) ( get_post_meta( $post_id, 'dir_infobox_year_published', true ) ?: '' );
			$year = preg_replace( '/\D/', '', $year );
			$year = ( strlen( $year ) === 4 ) ? $year : '';

			$wiki_title = self::wiki_opensearch( $post->post_title, $entry_type, $year );

			if ( ! $wiki_title ) {
				update_post_meta( $post_id, '_wiki_title', '_not_found' );
				$results[] = array( 'title' => $post->post_title, 'found' => false, 'changes' => array() );
				continue;
			}

			$pages = self::wiki_fetch_pages_batch( array( $wiki_title ) );
			$page  = $pages[ $wiki_title ] ?? null;
			if ( ! $page ) {
				foreach ( $pages as $pt => $pd ) {
					if ( strcasecmp( $pt, $wiki_title ) === 0 ) { $page = $pd; break; }
				}
			}

			if ( ! $page ) {
				update_post_meta( $post_id, '_wiki_title', '_not_found' );
				$results[] = array( 'title' => $post->post_title, 'found' => false, 'changes' => array() );
				continue;
			}

			$real_title = $page['title'] ?? $wiki_title;
			$changes    = self::apply_wiki_data_to_post( $post_id, $post, $page, true, $entry_type );

			update_post_meta( $post_id, '_wiki_title', $real_title );
			update_post_meta( $post_id, '_wiki_url',
				'https://en.wikipedia.org/wiki/' . rawurlencode( str_replace( ' ', '_', $real_title ) )
			);

			if ( $publish_on_success ) {
				wp_update_post( array( 'ID' => $post_id, 'post_status' => 'publish' ) );
			}

			$updated++;
			$results[] = array( 'title' => $post->post_title, 'found' => true, 'changes' => $changes );
		}

		// Recalculate remaining after this batch.
		$remaining = (int) $wpdb->get_var(
			"SELECT COUNT(DISTINCT p.ID)
			 FROM {$wpdb->posts} p
			 LEFT JOIN {$wpdb->postmeta} pm
			     ON pm.post_id = p.ID AND pm.meta_key = '_wiki_title'
			 WHERE p.post_type = 'culture_directory'
			   AND p.post_status IN ('pending','draft')
			   AND (pm.meta_value IS NULL OR pm.meta_value = '' OR pm.meta_value = '_not_found')"
		);

		wp_send_json_success( array(
			'processed' => $processed,
			'updated'   => $updated,
			'batch'     => $batch_num,
			'total'     => $total,
			'done'      => $remaining === 0,
			'remaining' => $remaining,
			'results'   => $results,
		) );
	}

	// ── AJAX: Wikipedia seeder ────────────────────────────────────────────────

	/**
	 * Fetch article titles from a Wikipedia category or a manual list.
	 *
	 * POST params:
	 *   nonce, source ("category"|"manual"), category (string), titles (string)
	 *   recursive  (1|"") — also return subcategories for client-side queue crawl
	 *   cmcontinue (string) — pagination token from a previous recursive call
	 */
	public static function ajax_wiki_fetch() {
		check_ajax_referer( 'culture_dir_tools', 'nonce' );
		if ( ! current_user_can( 'manage_options' ) ) {
			wp_send_json_error( array( 'message' => 'Forbidden.' ) );
		}

		$source     = sanitize_text_field( $_POST['source'] ?? 'category' );
		$recursive  = ! empty( $_POST['recursive'] );
		// cmcontinue is an opaque Wikipedia pagination token — don't sanitize it
		$cmcontinue = wp_unslash( $_POST['cmcontinue'] ?? '' );

		if ( $source === 'manual' ) {
			$raw   = sanitize_textarea_field( $_POST['titles'] ?? '' );
			$lines = array_values( array_filter( array_map( 'trim', explode( "\n", $raw ) ) ) );
			if ( empty( $lines ) ) {
				wp_send_json_error( array( 'message' => 'No titles provided.' ) );
			}
			$titles = array_slice( $lines, 0, 100 );

			$existing   = self::get_all_directory_titles();
			$new_titles = array_values( array_filter( $titles, function( $t ) use ( $existing ) {
				return ! in_array( strtolower( trim( $t ) ), $existing, true );
			} ) );

			wp_send_json_success( array(
				'titles'        => $new_titles,
				'subcategories' => array(),
				'skipped'       => count( $titles ) - count( $new_titles ),
				'total'         => count( $titles ),
				'continue'      => '',
			) );
			return;
		}

		// ── Category mode ──────────────────────────────────────────────────────
		$category = sanitize_text_field( rawurldecode( wp_unslash( $_POST['category'] ?? '' ) ) );
		if ( empty( $category ) ) {
			wp_send_json_error( array( 'message' => 'No category provided.' ) );
		}
		if ( stripos( $category, 'Category:' ) !== 0 ) {
			$category = 'Category:' . $category;
		}

		$params = array(
			'action'  => 'query',
			'list'    => 'categorymembers',
			'cmtitle' => $category,
			'cmlimit' => $recursive ? '500' : '100',
			'cmtype'  => $recursive ? 'page|subcat' : 'page',
			'format'  => 'json',
		);
		if ( ! $recursive ) {
			$params['cmnamespace'] = '0'; // pages only in simple mode
		}
		if ( $cmcontinue !== '' ) {
			$params['cmcontinue'] = $cmcontinue;
		}

		$url      = 'https://en.wikipedia.org/w/api.php?' . http_build_query( $params );
		$response = wp_remote_get( $url, array( 'timeout' => 15 ) );
		if ( is_wp_error( $response ) ) {
			wp_send_json_error( array( 'message' => $response->get_error_message() ) );
		}

		$body           = json_decode( wp_remote_retrieve_body( $response ), true );
		$members        = $body['query']['categorymembers'] ?? array();
		$continue_token = $body['continue']['cmcontinue'] ?? '';

		if ( empty( $members ) && $continue_token === '' ) {
			if ( $recursive ) {
				// An empty subcategory is not a fatal error in recursive mode.
				wp_send_json_success( array(
					'titles'        => array(),
					'subcategories' => array(),
					'skipped'       => 0,
					'total'         => 0,
					'continue'      => '',
				) );
				return;
			}
			wp_send_json_error( array( 'message' => "Category '$category' returned no articles. Check the spelling." ) );
		}

		$page_titles   = array();
		$subcategories = array();
		foreach ( $members as $m ) {
			if ( (int) ( $m['ns'] ?? 0 ) === 14 ) {
				// Subcategory — strip "Category:" prefix so the client can pass it back as-is
				$subcategories[] = (string) preg_replace( '/^Category:/i', '', (string) $m['title'] );
			} else {
				$page_titles[] = (string) $m['title'];
			}
		}

		// In non-recursive mode filter duplicates now (expensive call, done once).
		// In recursive mode, skip — a fresh set of titles is returned per sub-call
		// and the seed step deduplicates at create time anyway.
		if ( ! $recursive ) {
			$existing    = self::get_all_directory_titles();
			$new_titles  = array_values( array_filter( $page_titles, function( $t ) use ( $existing ) {
				return ! in_array( strtolower( trim( $t ) ), $existing, true );
			} ) );

			wp_send_json_success( array(
				'titles'        => $new_titles,
				'subcategories' => $subcategories,
				'skipped'       => count( $page_titles ) - count( $new_titles ),
				'total'         => count( $page_titles ),
				'continue'      => $continue_token,
			) );
			return;
		}

		// Recursive mode — return raw titles, dedup handled client-side + at seed time.
		wp_send_json_success( array(
			'titles'        => $page_titles,
			'subcategories' => $subcategories,
			'skipped'       => 0,
			'total'         => count( $page_titles ),
			'continue'      => $continue_token,
		) );
	}

	/**
	 * Seed selected Wikipedia articles as pending culture_directory entries.
	 * POST params: nonce, titles[] (array of article titles), entry_type (string)
	 */
	public static function ajax_wiki_seed() {
		check_ajax_referer( 'culture_dir_tools', 'nonce' );
		if ( ! current_user_can( 'manage_options' ) ) {
			wp_send_json_error( array( 'message' => 'Forbidden.' ) );
		}

		$titles     = array_map( 'sanitize_text_field', (array) ( $_POST['titles'] ?? array() ) );
		$entry_type = sanitize_text_field( $_POST['entry_type'] ?? 'concept' );

		// Build extra taxonomy terms map: taxonomy_slug => [term_name, ...]
		$extra_terms     = array();
		$raw_extra_terms = $_POST['extra_terms'] ?? array();
		if ( is_array( $raw_extra_terms ) ) {
			foreach ( $raw_extra_terms as $taxonomy => $csv ) {
				$taxonomy = sanitize_key( $taxonomy );
				if ( ! taxonomy_exists( $taxonomy ) ) {
					continue;
				}
				$tax_obj = get_taxonomy( $taxonomy );
				if ( ! in_array( 'culture_directory', (array) $tax_obj->object_type, true ) ) {
					continue;
				}
				$term_names = array_values( array_filter( array_map( 'sanitize_text_field', array_map( 'trim', explode( ',', $csv ) ) ) ) );
				if ( $term_names ) {
					$extra_terms[ $taxonomy ] = $term_names;
				}
			}
		}

		if ( empty( $titles ) ) {
			wp_send_json_error( array( 'message' => 'No titles provided.' ) );
		}

		$titles       = array_slice( $titles, 0, 50 ); // hard cap per request
		$skip_existing = ! empty( $_POST['skip_existing'] );

		// Pre-filter: skip titles that already exist for this entry_type so retries
		// fast-path past already-imported batches without hitting Wikipedia's API.
		// Only runs when the admin checks "Skip already-imported entries".
		global $wpdb;
		if ( ! $skip_existing ) {
			// Skip-existing is off — process all titles (existing entries will be
			// re-fetched from Wikipedia and their fields updated via save_infobox_to_acf).
			$seeded  = 0;
			$skipped = 0;
			$results = array();
		} else {
		$placeholders    = implode( ',', array_fill( 0, count( $titles ), '%s' ) );
		$query_args      = array_merge( $titles, array( $entry_type ) );
		$existing_titles = $wpdb->get_col( $wpdb->prepare(
			"SELECT DISTINCT p.post_title
			 FROM {$wpdb->posts} p
			 INNER JOIN {$wpdb->term_relationships} tr ON tr.object_id = p.ID
			 INNER JOIN {$wpdb->term_taxonomy} tt ON tt.term_taxonomy_id = tr.term_taxonomy_id
			 INNER JOIN {$wpdb->terms} t ON t.term_id = tt.term_id
			 WHERE p.post_type = 'culture_directory'
			   AND p.post_status IN ('publish','pending','draft')
			   AND p.post_title IN ($placeholders)
			   AND tt.taxonomy = 'culture_dir_type'
			   AND t.slug = %s",
			...$query_args
		) );
		$existing_lc = array_map( 'strtolower', $existing_titles );

		$pre_skip  = 0;
		$pre_skip_results = array();
		$new_titles = array();
		foreach ( $titles as $t ) {
			if ( in_array( strtolower( $t ), $existing_lc, true ) ) {
				$pre_skip++;
				$pre_skip_results[] = array( 'title' => $t, 'success' => false );
			} else {
				$new_titles[] = $t;
			}
		}
		$titles = $new_titles;

		// If every title already exists, return immediately — no Wikipedia calls needed.
		if ( empty( $titles ) ) {
			wp_send_json_success( array(
				'seeded'  => 0,
				'skipped' => $pre_skip,
				'results' => $pre_skip_results,
			) );
			return;
		}

		$seeded  = 0;
		$skipped = $pre_skip;
		$results = $pre_skip_results;
		} // end skip_existing pre-filter

		// Fetch Wikipedia page data in batches of 20
		$batch_size = 20;
		for ( $i = 0; $i < count( $titles ); $i += $batch_size ) {
			$batch      = array_slice( $titles, $i, $batch_size );
			$pages_data = self::wiki_fetch_pages_batch( $batch );

			foreach ( $batch as $title ) {
				$page = $pages_data[ $title ] ?? null;
				if ( ! $page ) {
					foreach ( $pages_data as $pt => $pd ) {
						if ( strcasecmp( $pt, $title ) === 0 ) { $page = $pd; break; }
					}
				}

				$post_id = self::create_wiki_directory_entry( $title, $page ?? array(), $entry_type );
				if ( $post_id ) {
					// Apply extra taxonomy terms (create new terms if they don't exist).
					foreach ( $extra_terms as $taxonomy => $term_names ) {
						$term_ids = array();
						foreach ( $term_names as $name ) {
							$term = get_term_by( 'name', $name, $taxonomy );
							if ( $term ) {
								$term_ids[] = (int) $term->term_id;
							} else {
								$inserted = wp_insert_term( $name, $taxonomy );
								if ( ! is_wp_error( $inserted ) ) {
									$term_ids[] = (int) $inserted['term_id'];
								}
							}
						}
						if ( $term_ids ) {
							wp_set_object_terms( $post_id, $term_ids, $taxonomy, true );
						}
					}
					$seeded++;
					$results[] = array( 'title' => $title, 'success' => true );
				} else {
					$skipped++;
					$results[] = array( 'title' => $title, 'success' => false );
				}
			}
		}

		wp_send_json_success( array(
			'seeded'  => $seeded,
			'skipped' => $skipped,
			'results' => $results,
		) );
	}

	/**
	 * Core batch logic for the Wikipedia Seeder — shared by ajax_wiki_seed() (browser)
	 * and handle_bg_tick() (WP Cron background job).
	 *
	 * Returns array( seeded, skipped, results, done, offset, total ) or WP_Error.
	 */
	private static function run_seed_batch( array $params ) {
		global $wpdb;

		$start_time    = microtime( true );
		$time_budget   = 20.0; // seconds — leaves a ~10s cushion under PHP-FPM's 30s terminate_timeout

		$all_titles    = $params['titles'] ?? array();
		$offset        = max( 0, (int) ( $params['offset'] ?? 0 ) );
		$batch_size    = max( 1, min( 10, (int) ( $params['batch_size'] ?? 5 ) ) );
		$entry_type    = sanitize_text_field( $params['entry_type'] ?? 'concept' );
		$extra_terms   = $params['extra_terms'] ?? array();
		$skip_existing = ! empty( $params['skip_existing'] );
		$total         = count( $all_titles );

		$titles = array_slice( $all_titles, $offset, $batch_size );

		if ( empty( $titles ) ) {
			return array( 'seeded' => 0, 'skipped' => 0, 'results' => array(), 'done' => true, 'offset' => $offset, 'total' => $total );
		}

		$seeded  = 0;
		$skipped = 0;
		$results = array();

		if ( $skip_existing ) {
			$placeholders    = implode( ',', array_fill( 0, count( $titles ), '%s' ) );
			$query_args      = array_merge( $titles, array( $entry_type ) );
			$existing_titles = $wpdb->get_col( $wpdb->prepare(
				"SELECT DISTINCT p.post_title
				 FROM {$wpdb->posts} p
				 INNER JOIN {$wpdb->term_relationships} tr ON tr.object_id = p.ID
				 INNER JOIN {$wpdb->term_taxonomy} tt ON tt.term_taxonomy_id = tr.term_taxonomy_id
				 INNER JOIN {$wpdb->terms} t ON t.term_id = tt.term_id
				 WHERE p.post_type = 'culture_directory'
				   AND p.post_status IN ('publish','pending','draft')
				   AND p.post_title IN ($placeholders)
				   AND tt.taxonomy = 'culture_dir_type'
				   AND t.slug = %s",
				...$query_args
			) );
			$existing_lc = array_map( 'strtolower', $existing_titles );

			$new_titles = array();
			foreach ( $titles as $t ) {
				if ( in_array( strtolower( $t ), $existing_lc, true ) ) {
					$skipped++;
					$results[] = array( 'title' => $t, 'success' => false );
				} else {
					$new_titles[] = $t;
				}
			}
			$titles = $new_titles;

			if ( empty( $titles ) ) {
				$new_offset = $offset + $batch_size;
				return array( 'seeded' => 0, 'skipped' => $skipped, 'results' => $results, 'done' => $new_offset >= $total, 'offset' => $new_offset, 'total' => $total );
			}
		}

		$pages_data = self::wiki_fetch_pages_batch( $titles );

		foreach ( $titles as $title ) {
			// Time-budget check: bail early if we're close to PHP-FPM's terminate_timeout.
			// Offset advances only for articles actually processed, so nothing gets skipped.
			if ( ( microtime( true ) - $start_time ) > $time_budget ) {
				break;
			}

			$page = $pages_data[ $title ] ?? null;
			if ( ! $page ) {
				foreach ( $pages_data as $pt => $pd ) {
					if ( strcasecmp( $pt, $title ) === 0 ) { $page = $pd; break; }
				}
			}

			$post_id = self::create_wiki_directory_entry( $title, $page ?? array(), $entry_type );
			if ( $post_id ) {
				foreach ( $extra_terms as $taxonomy => $term_names ) {
					$term_ids = array();
					foreach ( $term_names as $name ) {
						$term = get_term_by( 'name', $name, $taxonomy );
						if ( $term ) {
							$term_ids[] = (int) $term->term_id;
						} else {
							$inserted = wp_insert_term( $name, $taxonomy );
							if ( ! is_wp_error( $inserted ) ) {
								$term_ids[] = (int) $inserted['term_id'];
							}
						}
					}
					if ( $term_ids ) {
						wp_set_object_terms( $post_id, $term_ids, $taxonomy, true );
					}
				}
				$seeded++;
				$results[] = array( 'title' => $title, 'success' => true );
			} else {
				$skipped++;
				$results[] = array( 'title' => $title, 'success' => false );
			}
		}

		$processed   = count( $results );
		$new_offset  = $offset + $processed;
		return array(
			'seeded'  => $seeded,
			'skipped' => $skipped,
			'results' => $results,
			'done'    => $new_offset >= $total,
			'offset'  => $new_offset,
			'total'   => $total,
		);
	}

	/** Fetch page extracts + thumbnails + Wikidata QID for up to 20 titles in one API call. */
	private static function wiki_fetch_pages_batch( array $titles ): array {
		$url = add_query_arg( array(
			'action'       => 'query',
			'prop'         => 'extracts|pageimages|pageprops',
			'exintro'      => '1',
			'exPlainText'  => '1',
			'pithumbsize'  => '640',
			'pilicense'    => 'any',
			'titles'       => implode( '|', $titles ),
			'redirects'    => '1',
			'format'       => 'json',
		), 'https://en.wikipedia.org/w/api.php' );

		$response = wp_remote_get( $url, array( 'timeout' => 20 ) );
		if ( is_wp_error( $response ) ) {
			return array();
		}

		$body  = json_decode( wp_remote_retrieve_body( $response ), true );
		$pages = $body['query']['pages'] ?? array();
		$out   = array();

		foreach ( $pages as $page ) {
			if ( isset( $page['missing'] ) ) {
				continue;
			}
			// Skip disambiguation pages — they contain no useful content
			if ( isset( $page['pageprops']['disambiguation'] ) ) {
				continue;
			}
			$out[ $page['title'] ] = $page;
		}

		return $out;
	}

	/** Create one pending culture_directory entry from Wikipedia page data. */
	private static function create_wiki_directory_entry( string $title, array $page, string $entry_type ): int {
		$extract = strip_tags( $page['extract'] ?? '' );
		$excerpt = '';
		$content = '';

		// Strip Wikipedia disambiguation suffix for the display title: "(2026 film)", "(novel)", etc.
		$display_title = trim( preg_replace( '/\s*\([^)]+\)\s*$/', '', $title ) );
		if ( empty( $display_title ) ) $display_title = $title;

		if ( $extract ) {
			$dot     = strpos( $extract, '. ' );
			$excerpt = $dot !== false
				? substr( $extract, 0, $dot + 1 )
				: substr( $extract, 0, 220 );

			// Use the full extract as content (including the first sentence).
			// The excerpt field is a separate WP field — it is not prepended
			// to post_content on the entry page, so omitting the first sentence
			// from content would leave a gap at the top of the article.
			$paras   = array_filter( array_map( 'trim', preg_split( '/\n{2,}/', $extract ) ) );
			$content = implode( "\n\n", array_map( function ( $p ) {
				return '<p>' . wp_kses_post( $p ) . '</p>';
			}, $paras ) );
		}

		if ( empty( $excerpt ) ) $excerpt = $display_title;
		if ( empty( $content ) ) $content = '<p>' . esc_html( $display_title ) . '</p>';

		// Extract year from Wikipedia's parenthetical, e.g. "(2026 film)" → "2026"
		$year_match = array();
		preg_match( '/\(.*?(\d{4}).*?\)/', $title, $year_match );
		$year = $year_match[1] ?? '';

		// Type-aware duplicate check: same display_title + same type only blocks.
		// A film named "Hope" and an album named "Hope" are distinct entries.
		global $wpdb;
		$existing_id = $wpdb->get_var( $wpdb->prepare(
			"SELECT p.ID FROM {$wpdb->posts} p
			 INNER JOIN {$wpdb->term_relationships} tr ON tr.object_id = p.ID
			 INNER JOIN {$wpdb->term_taxonomy} tt ON tt.term_taxonomy_id = tr.term_taxonomy_id
			 INNER JOIN {$wpdb->terms} t ON t.term_id = tt.term_id
			 WHERE p.post_type = 'culture_directory'
			   AND p.post_title = %s
			   AND tt.taxonomy = 'culture_dir_type'
			   AND t.slug = %s
			 LIMIT 1",
			$display_title, $entry_type
		) );

		if ( $existing_id ) {
			if ( $year ) {
				// Disambiguate with year (e.g. "Hope (2026)")
				$display_title = $display_title . ' (' . $year . ')';
				// Check whether the year-qualified title also already exists for this type
				$existing_id = $wpdb->get_var( $wpdb->prepare(
					"SELECT p.ID FROM {$wpdb->posts} p
					 INNER JOIN {$wpdb->term_relationships} tr ON tr.object_id = p.ID
					 INNER JOIN {$wpdb->term_taxonomy} tt ON tt.term_taxonomy_id = tr.term_taxonomy_id
					 INNER JOIN {$wpdb->terms} t ON t.term_id = tt.term_id
					 WHERE p.post_type = 'culture_directory'
					   AND p.post_title = %s
					   AND tt.taxonomy = 'culture_dir_type'
					   AND t.slug = %s
					 LIMIT 1",
					$display_title, $entry_type
				) );
				if ( $existing_id ) {
					return 0;
				}
			} else {
				return 0;
			}
		}

		$post_id = wp_insert_post( array(
			'post_type'    => 'culture_directory',
			'post_status'  => 'pending',
			'post_title'   => $display_title,
			'post_excerpt' => wp_strip_all_tags( $excerpt ),
			'post_content' => $content,
		), true );

		if ( is_wp_error( $post_id ) || ! $post_id ) {
			return 0;
		}

		// Assign entry type taxonomy term
		$term = get_term_by( 'slug', $entry_type, 'culture_dir_type' );
		if ( $term ) {
			wp_set_object_terms( $post_id, array( $term->term_id ), 'culture_dir_type' );
		}

		// Cover image meta from Wikipedia thumbnail
		$cover = $page['thumbnail']['source'] ?? '';
		if ( $cover ) {
			update_post_meta( $post_id, '_external_cover_url', esc_url_raw( $cover ) );
			update_post_meta( $post_id, '_culture_dir_image_url', esc_url_raw( $cover ) );
		}

		update_post_meta( $post_id, '_external_source', 'wikipedia' );
		update_post_meta( $post_id, '_external_id', $page['title'] ?? $title );
		update_post_meta( $post_id, '_ai_generated', '0' );
		update_post_meta( $post_id, '_wiki_title', $page['title'] ?? $title );

		// Fetch and save Wikidata structured fields (director, year, cast, genre, etc.)
		$qid = $page['pageprops']['wikibase_item'] ?? '';
		if ( $qid && $entry_type ) {
			$wd_fields = self::wiki_wikidata_fields( $qid, $entry_type );
			if ( ! empty( $wd_fields ) ) {
				self::save_infobox_to_acf( $post_id, $wd_fields, true );
			}
		}

		return $post_id;
	}

	// ── AJAX: Wikipedia backfill for existing published entries ──────────────

	/**
	 * Process one batch of published directory entries that have not yet been
	 * enriched from Wikipedia. Called repeatedly by JS until done:true.
	 *
	 * POST params: nonce, batch (int, 0-based page), overwrite (bool)
	 * Returns: { processed, updated, batch, total, done, results[] }
	 */
	public static function ajax_wiki_backfill() {
		check_ajax_referer( 'culture_dir_tools', 'nonce' );
		if ( ! current_user_can( 'manage_options' ) ) {
			wp_send_json_error( array( 'message' => 'Forbidden.' ) );
		}

		@set_time_limit( 120 );
		$result = self::run_backfill_batch( array(
			'batch_num'    => max( 0, (int) ( $_POST['batch'] ?? 0 ) ),
			'batch_size'   => 5,
			'overwrite'    => ! empty( $_POST['overwrite'] ),
			'retry_failed' => ! empty( $_POST['retry_failed'] ),
			'reenrich'     => ! empty( $_POST['reenrich'] ),
		) );
		if ( is_wp_error( $result ) ) {
			wp_send_json_error( array( 'message' => $result->get_error_message() ) );
		}
		wp_send_json_success( $result );
	}

	/**
	 * Core batch logic for Wikipedia backfill — shared by the browser-driven AJAX
	 * handler and the WP Cron background job. Returns a data array on success, WP_Error
	 * on hard failure.
	 *
	 * $params keys: batch_num (int), batch_size (int), overwrite (bool),
	 *               retry_failed (bool), reenrich (bool)
	 */
	private static function run_backfill_batch( array $params ) {
		global $wpdb;

		$batch_num    = max( 0, (int) ( $params['batch_num'] ?? 0 ) );
		$batch_size   = max( 1, (int) ( $params['batch_size'] ?? 5 ) );
		$overwrite    = ! empty( $params['overwrite'] );
		$retry_failed = ! empty( $params['retry_failed'] );
		$reenrich     = ! empty( $params['reenrich'] );
		$offset       = $batch_num * $batch_size;

		if ( $reenrich ) {
			// Re-enrich mode: entries that already have a Wikipedia match — re-fetch and
			// overwrite content with the full extract (fixes the truncated-first-paragraph bug).
			// Uses the stored _wiki_title so no opensearch round-trip is needed.
			$total = (int) $wpdb->get_var(
				"SELECT COUNT(DISTINCT p.ID)
				 FROM {$wpdb->posts} p
				 INNER JOIN {$wpdb->postmeta} pm
				     ON pm.post_id = p.ID AND pm.meta_key = '_wiki_title'
				 WHERE p.post_type = 'culture_directory'
				   AND pm.meta_value != '_not_found'"
			);

			$rows = $wpdb->get_results( $wpdb->prepare(
				"SELECT DISTINCT p.ID, pm.meta_value AS wiki_title
				 FROM {$wpdb->posts} p
				 INNER JOIN {$wpdb->postmeta} pm
				     ON pm.post_id = p.ID AND pm.meta_key = '_wiki_title'
				 WHERE p.post_type = 'culture_directory'
				   AND pm.meta_value != '_not_found'
				 ORDER BY p.ID ASC
				 LIMIT %d OFFSET %d",
				$batch_size,
				$offset
			), ARRAY_A );

			$ids_with_wiki = array();
			foreach ( $rows as $row ) {
				$ids_with_wiki[ (int) $row['ID'] ] = $row['wiki_title'];
			}
			$ids = array_keys( $ids_with_wiki );

		} elseif ( $retry_failed ) {
			// Retry mode: entries that were previously searched but not found.
			$total = (int) $wpdb->get_var(
				"SELECT COUNT(DISTINCT p.ID)
				 FROM {$wpdb->posts} p
				 INNER JOIN {$wpdb->postmeta} pm
				     ON pm.post_id = p.ID AND pm.meta_key = '_wiki_title'
				 WHERE p.post_type = 'culture_directory'
				   AND p.post_status = 'publish'
				   AND pm.meta_value = '_not_found'"
			);

			$ids = $wpdb->get_col( $wpdb->prepare(
				"SELECT DISTINCT p.ID
				 FROM {$wpdb->posts} p
				 INNER JOIN {$wpdb->postmeta} pm
				     ON pm.post_id = p.ID AND pm.meta_key = '_wiki_title'
				 WHERE p.post_type = 'culture_directory'
				   AND p.post_status = 'publish'
				   AND pm.meta_value = '_not_found'
				 ORDER BY p.ID ASC
				 LIMIT %d OFFSET %d",
				$batch_size,
				$offset
			) );

			// Clear the _not_found marker so a re-match can be saved.
			foreach ( $ids as $id ) {
				delete_post_meta( (int) $id, '_wiki_title' );
			}
		} else {
			// Normal mode: entries not yet processed (no _wiki_title meta row).
			$total = (int) $wpdb->get_var(
				"SELECT COUNT(DISTINCT p.ID)
				 FROM {$wpdb->posts} p
				 LEFT JOIN {$wpdb->postmeta} pm
				     ON pm.post_id = p.ID AND pm.meta_key = '_wiki_title'
				 WHERE p.post_type = 'culture_directory'
				   AND p.post_status = 'publish'
				   AND pm.meta_value IS NULL"
			);

			$ids = $wpdb->get_col( $wpdb->prepare(
				"SELECT DISTINCT p.ID
				 FROM {$wpdb->posts} p
				 LEFT JOIN {$wpdb->postmeta} pm
				     ON pm.post_id = p.ID AND pm.meta_key = '_wiki_title'
				 WHERE p.post_type = 'culture_directory'
				   AND p.post_status = 'publish'
				   AND pm.meta_value IS NULL
				 ORDER BY p.ID ASC
				 LIMIT %d OFFSET %d",
				$batch_size,
				$offset
			) );
		}

		if ( empty( $ids ) ) {
			return array(
				'processed' => 0,
				'updated'   => 0,
				'batch'     => $batch_num,
				'total'     => $total,
				'done'      => true,
				'results'   => array(),
			);
		}

		$updated = 0;
		$results = array();

		foreach ( $ids as $post_id ) {
			$post = get_post( (int) $post_id );
			if ( ! $post ) continue;

			// Determine entry type for search hint
			$terms      = wp_get_object_terms( (int) $post_id, 'culture_dir_type', array( 'fields' => 'slugs' ) );
			$entry_type = ( ! is_wp_error( $terms ) && ! empty( $terms ) ) ? $terms[0] : '';

			if ( $reenrich ) {
				// Re-enrich: skip opensearch — use the already-stored _wiki_title directly.
				$wiki_title = $ids_with_wiki[ $post_id ] ?? '';
				if ( ! $wiki_title ) {
					$results[] = array( 'title' => $post->post_title, 'found' => false );
					continue;
				}
			} else {
				// Normal / retry: search Wikipedia for the best match.
				// Pull the stored year so the search can try the year-specific title first.
				$bf_year = (string) ( get_post_meta( (int) $post_id, 'dir_infobox_year', true ) ?: '' );
				if ( ! $bf_year ) $bf_year = (string) ( get_post_meta( (int) $post_id, 'dir_infobox_year_published', true ) ?: '' );
				$bf_year = ( strlen( preg_replace( '/\D/', '', $bf_year ) ) === 4 ) ? preg_replace( '/\D/', '', $bf_year ) : '';
				$wiki_title = self::wiki_opensearch( $post->post_title, $entry_type, $bf_year );
				if ( ! $wiki_title ) {
					update_post_meta( (int) $post_id, '_wiki_title', '_not_found' );
					$results[] = array( 'title' => $post->post_title, 'found' => false );
					continue;
				}
			}

			// Fetch page data (extract + thumbnail + Wikidata QID)
			$pages = self::wiki_fetch_pages_batch( array( $wiki_title ) );
			$page  = $pages[ $wiki_title ] ?? null;

			if ( ! $page ) {
				foreach ( $pages as $pt => $pd ) {
					if ( strcasecmp( $pt, $wiki_title ) === 0 ) { $page = $pd; break; }
				}
			}

			if ( ! $page ) {
				if ( ! $reenrich ) {
					update_post_meta( (int) $post_id, '_wiki_title', '_not_found' );
				}
				$results[] = array( 'title' => $post->post_title, 'found' => false );
				continue;
			}

			$real_title = $page['title'] ?? $wiki_title;
			// Re-enrich always overwrites content (that's the point of the operation).
			$changes    = self::apply_wiki_data_to_post( (int) $post_id, $post, $page, $reenrich || $overwrite, $entry_type );

			update_post_meta( (int) $post_id, '_wiki_title', $real_title );
			update_post_meta( (int) $post_id, '_wiki_url',
				'https://en.wikipedia.org/wiki/' . rawurlencode( str_replace( ' ', '_', $real_title ) )
			);

			if ( ! empty( $changes ) ) $updated++;

			$results[] = array(
				'title'   => $post->post_title,
				'found'   => true,
				'changes' => $changes,
			);
		}

		$done = count( $ids ) < $batch_size || ( $offset + count( $ids ) ) >= $total;

		return array(
			'processed' => count( $ids ),
			'updated'   => $updated,
			'batch'     => $batch_num,
			'total'     => $total,
			'done'      => $done,
			'results'   => $results,
		);
	}

	/**
	 * Audit all enriched directory entries for bad Wikipedia matches and clear them.
	 *
	 * Scans every published entry that has a _wiki_title set (and not _not_found),
	 * runs wiki_title_matches() against it, and for every mismatch: deletes _wiki_title,
	 * _wiki_url, and all dir_infobox_* meta so a subsequent backfill re-fetches
	 * correct (or no) data.
	 *
	 * Returns: { checked, cleared, entries[] }
	 */
	public static function ajax_wiki_audit() {
		check_ajax_referer( 'culture_dir_tools', 'nonce' );
		if ( ! current_user_can( 'manage_options' ) ) {
			wp_send_json_error( 'Insufficient permissions.' );
		}

		global $wpdb;

		// Fetch all published entries that have a real (non-"_not_found") _wiki_title.
		$rows = $wpdb->get_results(
			"SELECT p.ID, p.post_title, pm.meta_value AS wiki_title
			   FROM {$wpdb->posts} p
			   INNER JOIN {$wpdb->postmeta} pm
			       ON pm.post_id = p.ID AND pm.meta_key = '_wiki_title'
			  WHERE p.post_type   = 'culture_directory'
			    AND p.post_status = 'publish'
			    AND pm.meta_value != '_not_found'",
			ARRAY_A
		);

		$checked = 0;
		$cleared = 0;
		$entries = array();

		foreach ( $rows as $row ) {
			$post_id    = (int) $row['ID'];
			$post_title = $row['post_title'];
			$wiki_title = $row['wiki_title'];

			$checked++;

			if ( ! self::wiki_title_matches( $post_title, $wiki_title ) ) {
				// Remove the Wikipedia tracking meta.
				delete_post_meta( $post_id, '_wiki_title' );
				delete_post_meta( $post_id, '_wiki_url' );

				// Remove all infobox fields that the backfiller may have written.
				$infobox_keys = $wpdb->get_col( $wpdb->prepare(
					"SELECT DISTINCT meta_key FROM {$wpdb->postmeta}
					  WHERE post_id = %d AND meta_key LIKE 'dir_infobox_%'",
					$post_id
				) );
				foreach ( $infobox_keys as $key ) {
					delete_post_meta( $post_id, $key );
				}

				$cleared++;
				$entries[] = array(
					'id'        => $post_id,
					'title'     => $post_title,
					'wiki_was'  => $wiki_title,
				);
			}
		}

		wp_send_json_success( array(
			'checked' => $checked,
			'cleared' => $cleared,
			'entries' => $entries,
		) );
	}

	/**
	 * Strip diacritics from a UTF-8 string and return plain ASCII lowercase.
	 * "Candomblé" → "candomble", "Ògún" → "ogun". Uses iconv TRANSLIT which
	 * is available in virtually every PHP setup.
	 */
	private static function ascii_lower( string $text ): string {
		$ascii = iconv( 'UTF-8', 'ASCII//TRANSLIT//IGNORE', $text );
		return strtolower( $ascii !== false ? $ascii : $text );
	}

	/**
	 * Checks whether a Wikipedia article title is a plausible match for the
	 * original directory entry title. At least one significant word (4+ chars,
	 * not a stopword) from the original must appear as a whole word in the
	 * candidate, or vice versa.
	 *
	 * Handles:
	 *  - Diacritics: "Candomblé" matches "Candomblé" after ASCII normalisation.
	 *  - Simple plurals: "Festival" matches "Festivals" and vice versa.
	 *  - Prevents false positives: "Water Margin" ≠ "Women on the Margins".
	 */
	private static function wiki_title_matches( string $original, string $candidate ): bool {
		static $stopwords = array( 'the', 'and', 'for', 'with', 'from', 'that', 'this', 'into', 'also', 'more', 'over', 'some', 'have', 'been', 'were', 'their' );

		$sig_words = function( string $text ) use ( $stopwords ): array {
			$words = preg_split( '/[^a-z0-9]+/', self::ascii_lower( $text ), -1, PREG_SPLIT_NO_EMPTY );
			return array_values( array_filter( $words, function( $w ) use ( $stopwords ) {
				return strlen( $w ) >= 4 && ! in_array( $w, $stopwords, true );
			} ) );
		};

		$orig_words = $sig_words( $original );
		$cand_words = $sig_words( $candidate );

		// Very short or all-stopword titles (e.g. "1984", "It") — skip validation.
		if ( empty( $orig_words ) ) return true;

		$cand_ascii = self::ascii_lower( $candidate );
		$orig_ascii = self::ascii_lower( $original );

		// Check a word (and its de-pluralised/pluralised form) against a haystack string.
		// Plural tolerance is only applied when the stem is 7+ characters long, which
		// avoids false positives like "margins" (stem "margin", 6 chars) matching "margin"
		// in "Water Margin", while still allowing "festivals" (stem "festival", 8 chars)
		// to match "festival" and vice versa.
		$word_in = function( string $word, string $haystack ): bool {
			if ( preg_match( '/\b' . preg_quote( $word, '/' ) . '\b/', $haystack ) ) {
				return true;
			}
			// Plural query word → check stem in haystack (only for long stems).
			if ( substr( $word, -1 ) === 's' ) {
				$stem = substr( $word, 0, -1 );
				if ( strlen( $stem ) >= 7 && preg_match( '/\b' . preg_quote( $stem, '/' ) . '\b/', $haystack ) ) {
					return true;
				}
			}
			// Singular query word → check pluralised form in haystack (only for long words).
			if ( strlen( $word ) >= 7 && preg_match( '/\b' . preg_quote( $word, '/' ) . 's\b/', $haystack ) ) {
				return true;
			}
			return false;
		};

		// For multi-word titles, require ≥2 matches in either direction so a
		// single shared word can't cause cross-matching between unrelated titles
		// (e.g. "Women on the Margins" ≠ "In the Margins").
		$min_match = count( $orig_words ) >= 2 ? 2 : 1;

		$orig_in_cand = 0;
		foreach ( $orig_words as $word ) {
			if ( $word_in( $word, $cand_ascii ) ) {
				$orig_in_cand++;
				if ( $orig_in_cand >= $min_match ) return true;
			}
		}

		$cand_in_orig = 0;
		foreach ( $cand_words as $word ) {
			if ( $word_in( $word, $orig_ascii ) ) {
				$cand_in_orig++;
				if ( $cand_in_orig >= $min_match ) return true;
			}
		}

		return false;
	}

	/** Search Wikipedia for the best-matching article title. */
	private static function wiki_opensearch( string $title, string $entry_type, string $year = '' ): ?string {
		static $hints = array( 'film' => 'film', 'book' => 'novel', 'album' => 'album' );
		$hint = $hints[ $entry_type ] ?? '';

		// Inner helper: run opensearch for a given query string and validate
		// that the returned title is actually related to the original.
		$search = function( string $q, string $validate_against ) use ( $hint ): ?string {
			$query = $hint ? "$q $hint" : $q;
			$url   = add_query_arg( array(
				'action'    => 'opensearch',
				'search'    => $query,
				'limit'     => '5',
				'redirects' => 'resolve',
				'format'    => 'json',
			), 'https://en.wikipedia.org/w/api.php' );

			$response = wp_remote_get( $url, array( 'timeout' => 10 ) );
			if ( is_wp_error( $response ) ) return null;

			$body   = json_decode( wp_remote_retrieve_body( $response ), true );
			$titles = $body[1] ?? array();

			// Prefer candidates that name the entry type in their parenthetical
			// (e.g. "City of God (2002 film)" over bare "City of God"), then
			// fall back to any candidate that word-matches the original title.
			// Skip disambiguation pages in both passes.
			$fallback = null;
			foreach ( $titles as $candidate ) {
				$c = (string) $candidate;
				if ( empty( $c ) || strpos( $c, '(disambiguation)' ) !== false ) continue;
				if ( ! self::wiki_title_matches( $validate_against, $c ) ) continue;
				// First match whose parenthetical contains the entry-type hint wins immediately.
				if ( $hint && preg_match( '/\(\d*\s*' . preg_quote( $hint, '/' ) . '\b/i', $c ) ) {
					return $c;
				}
				if ( null === $fallback ) $fallback = $c;
			}
			return $fallback;
		};

		// Pass 0: if the title already has a parenthetical qualifier (e.g. "The Thomas Crown Affair (1999 film)"),
		// try fetching that exact Wikipedia title directly. wiki_fetch_pages_batch skips disambiguation pages,
		// so if the exact article exists and is not a disambiguation page it's returned here.
		if ( preg_match( '/\s*\([^)]+\)\s*$/', $title ) ) {
			$pages = self::wiki_fetch_pages_batch( array( $title ) );
			if ( ! empty( $pages ) ) {
				$exact_page = reset( $pages );
				return (string) ( $exact_page['title'] ?? $title );
			}
		}

		// Pass 0b: For typed entries without an existing qualifier, try the standard
		// Wikipedia disambiguation suffix directly BEFORE falling through to opensearch.
		// When a year is known, prepend it — "City of God (2002 film)" is unambiguous
		// and found directly, avoiding the opensearch race between the film and the
		// Augustine of Hippo book. Falls back to the bare qualifier ("(film)") and
		// TV variants when no year is given or the year-specific title doesn't exist.
		static $type_qualifiers = array(
			'film'  => array( '(film)', '(TV film)' ),
			'book'  => array( '(novel)', '(book)' ),
			'album' => array( '(album)' ),
		);
		if ( $entry_type && isset( $type_qualifiers[ $entry_type ] ) && ! preg_match( '/\s*\([^)]+\)\s*$/', $title ) ) {
			// Year-specific form first (most precise), e.g. "City of God (2002 film)".
			$year_first = $year && $hint
				? array( "($year $hint)" )
				: array();
			$qualifiers = array_merge( $year_first, $type_qualifiers[ $entry_type ] );
			foreach ( $qualifiers as $qualifier ) {
				$qualified = $title . ' ' . $qualifier;
				$q_pages   = self::wiki_fetch_pages_batch( array( $qualified ) );
				if ( ! empty( $q_pages ) ) {
					$q_page = reset( $q_pages );
					return (string) ( $q_page['title'] ?? $qualified );
				}
			}
		}

		// Pass 1: full title.
		$result = $search( $title, $title );
		if ( $result ) return $result;

		// Pass 2: strip trailing disambiguation suffix in parentheses —
		// e.g. "Game of Thrones (TV series)" → "Game of Thrones",
		//      "Squid Game (TV series)" → "Squid Game",
		//      "Black Panther (film)" → "Black Panther".
		$paren_base = preg_replace( '/\s*\([^)]+\)\s*$/', '', $title );
		if ( $paren_base && $paren_base !== $title ) {
			$result = $search( $paren_base, $paren_base );
			if ( $result ) return $result;
		}

		// Pass 3: strip subtitle after ': ' — e.g. "The Tortured Poets Department: The Anthology"
		// → "The Tortured Poets Department".
		$colon_pos = strpos( $title, ': ' );
		if ( $colon_pos !== false ) {
			$colon_base = substr( $title, 0, $colon_pos );
			$result     = $search( $colon_base, $colon_base );
			if ( $result ) return $result;
		}

		// Pass 4: strip edition/variant suffix after ' - ' —
		// e.g. "Sense and Sensibility - Illustrated Edition" → "Sense and Sensibility".
		$dash_pos = strpos( $title, ' - ' );
		if ( $dash_pos !== false ) {
			$dash_base = substr( $title, 0, $dash_pos );
			$result    = $search( $dash_base, $dash_base );
			if ( $result ) return $result;
		}

		// Pass 5: Wikipedia CirrusSearch full-text — handles cases where the article title
		// differs substantially from the stored entry title, e.g. "The Odyssey of Homer" → "Odyssey".
		$query    = $hint ? "$title $hint" : $title;
		$fts_url  = add_query_arg( array(
			'action'   => 'query',
			'list'     => 'search',
			'srsearch' => $query,
			'srlimit'  => '3',
			'srinfo'   => '',
			'srprop'   => 'titlesnippet',
			'format'   => 'json',
		), 'https://en.wikipedia.org/w/api.php' );

		$fts_response = wp_remote_get( $fts_url, array( 'timeout' => 10 ) );
		if ( ! is_wp_error( $fts_response ) ) {
			$fts_body    = json_decode( wp_remote_retrieve_body( $fts_response ), true );
			$fts_results = $fts_body['query']['search'] ?? array();
			$fts_fallback = null;
			foreach ( $fts_results as $fts_result ) {
				$fts_title = (string) ( $fts_result['title'] ?? '' );
				if ( ! $fts_title || ! self::wiki_title_matches( $title, $fts_title ) ) continue;
				// Same preference as opensearch: type-hinted parenthetical wins first.
				if ( $hint && preg_match( '/\(\d*\s*' . preg_quote( $hint, '/' ) . '\b/i', $fts_title ) ) {
					return $fts_title;
				}
				if ( null === $fts_fallback ) $fts_fallback = $fts_title;
			}
			if ( $fts_fallback ) return $fts_fallback;
		}

		return null;
	}

	/**
	 * Wikidata property → ACF field name, per entry type.
	 * 'multi' entries collect multiple claim values (e.g. cast members).
	 */
	private static function wikidata_prop_map(): array {
		return array(
			'film' => array(
				'P57'   => array( 'acf' => 'dir_infobox_director',           'multi' => false ),
				'P577'  => array( 'acf' => 'dir_infobox_year',               'multi' => false, 'type' => 'time' ),
				'P2047' => array( 'acf' => 'dir_infobox_runtime',            'multi' => false, 'type' => 'quantity', 'suffix' => ' min' ),
				'P495'  => array( 'acf' => 'dir_infobox_country',            'multi' => false ),
				'P364'  => array( 'acf' => 'dir_infobox_language',           'multi' => false ),
				'P750'  => array( 'acf' => 'dir_infobox_distributor',        'multi' => false ),
				'P272'  => array( 'acf' => 'dir_infobox_production_company', 'multi' => false ),
				'P344'  => array( 'acf' => 'dir_infobox_cinematographer',    'multi' => false ),
				'P161'  => array( 'acf' => 'dir_infobox_starring',           'multi' => true, 'max' => 8 ),
				'P136'  => array( 'acf' => 'dir_infobox_genre',              'multi' => false ),
			),
			'book' => array(
				'P50'   => array( 'acf' => 'dir_infobox_author',             'multi' => false ),
				'P577'  => array( 'acf' => 'dir_infobox_year_published',     'multi' => false, 'type' => 'time' ),
				'P1104' => array( 'acf' => 'dir_infobox_pages',              'multi' => false, 'type' => 'quantity' ),
				'P136'  => array( 'acf' => 'dir_infobox_genre',              'multi' => false ),
				'P123'  => array( 'acf' => 'dir_infobox_publisher',          'multi' => false ),
				'P407'  => array( 'acf' => 'dir_infobox_language',           'multi' => false ),
				'P495'  => array( 'acf' => 'dir_infobox_country',            'multi' => false ),
			),
			'album' => array(
				'P175'  => array( 'acf' => 'dir_infobox_artist',             'multi' => false ),
				'P264'  => array( 'acf' => 'dir_infobox_record_label',       'multi' => false ),
				'P577'  => array( 'acf' => 'dir_infobox_year',               'multi' => false, 'type' => 'time' ),
				'P136'  => array( 'acf' => 'dir_infobox_genre',              'multi' => false ),
				'P2554' => array( 'acf' => 'dir_infobox_producer',           'multi' => false ),
				'P495'  => array( 'acf' => 'dir_infobox_country_of_origin',  'multi' => false ),
			),
			'person' => array(
				'P569'  => array( 'acf' => 'dir_infobox_born',               'multi' => false, 'type' => 'time' ),
				'P570'  => array( 'acf' => 'dir_infobox_died',               'multi' => false, 'type' => 'time' ),
				'P27'   => array( 'acf' => 'dir_infobox_nationality',        'multi' => false ),
				'P106'  => array( 'acf' => 'dir_infobox_occupation',         'multi' => false ),
				'P19'   => array( 'acf' => 'dir_infobox_origin_city',        'multi' => false ),
			),
			'place' => array(
				'P17'   => array( 'acf' => 'dir_infobox_country',            'multi' => false ),
				'P131'  => array( 'acf' => 'dir_infobox_region',             'multi' => false ),
				'P571'  => array( 'acf' => 'dir_infobox_founded',            'multi' => false, 'type' => 'time' ),
			),
		);
	}

	/**
	 * Fetch structured Wikidata fields for a QID and return them as an
	 * associative array keyed by ACF field name (e.g. 'dir_infobox_director').
	 * Entity-reference QIDs are batch-resolved to English labels.
	 */
	private static function wiki_wikidata_fields( string $qid, string $entry_type ): array {
		$prop_map = self::wikidata_prop_map()[ $entry_type ] ?? array();
		if ( empty( $prop_map ) ) return array();

		$url = add_query_arg( array(
			'action' => 'wbgetentities',
			'ids'    => $qid,
			'props'  => 'claims',
			'format' => 'json',
		), 'https://www.wikidata.org/w/api.php' );

		$response = wp_remote_get( $url, array( 'timeout' => 8 ) );
		if ( is_wp_error( $response ) ) return array();

		$body   = json_decode( wp_remote_retrieve_body( $response ), true );
		$claims = $body['entities'][ $qid ]['claims'] ?? array();
		if ( empty( $claims ) ) return array();

		$fields      = array();
		$entity_qids = array();
		$qid_to_acf  = array();

		foreach ( $prop_map as $prop_id => $spec ) {
			$acf_key   = $spec['acf'];
			$claim_arr = $claims[ $prop_id ] ?? array();
			if ( empty( $claim_arr ) ) continue;

			$is_multi = ! empty( $spec['multi'] );
			$max      = $is_multi ? ( $spec['max'] ?? 5 ) : PHP_INT_MAX;
			$values   = array();

			// Sort so preferred-rank claims come first; iterate all claims and
			// skip deprecated/novalue/somevalue sentinels rather than slicing up
			// front — a sentinel as the first entry would otherwise silently drop
			// the whole field (e.g. a director with a novalue placeholder claim).
			$sorted_claims = $claim_arr;
			usort( $sorted_claims, function( $a, $b ) {
				$rank = array( 'preferred' => 0, 'normal' => 1, 'deprecated' => 2 );
				return ( $rank[ $a['rank'] ?? 'normal' ] ?? 1 ) - ( $rank[ $b['rank'] ?? 'normal' ] ?? 1 );
			} );

			foreach ( $sorted_claims as $claim ) {
				if ( count( $values ) >= $max ) break;
				if ( ( $claim['rank'] ?? '' ) === 'deprecated' ) continue;
				$snak = $claim['mainsnak'] ?? array();
				if ( ( $snak['snaktype'] ?? '' ) !== 'value' ) continue;
				$val = $snak['datavalue']['value'] ?? null;
				if ( $val === null ) continue;

				if ( is_string( $val ) ) {
					$values[] = $val;
				} elseif ( is_array( $val ) ) {
					if ( isset( $val['text'] ) ) {
						$values[] = (string) $val['text'];
					} elseif ( isset( $val['amount'] ) && ( $spec['type'] ?? '' ) === 'quantity' ) {
						$num = (string) abs( (float) $val['amount'] );
						$values[] = $num . ( $spec['suffix'] ?? '' );
					} elseif ( isset( $val['time'] ) && ( $spec['type'] ?? '' ) === 'time' ) {
						$year = ltrim( substr( $val['time'], 1, 4 ), '0' );
						if ( $year && $year !== '0' ) $values[] = $year;
					} elseif ( isset( $val['id'] ) ) {
						$entity_qids[] = (string) $val['id'];
						$qid_to_acf[ (string) $val['id'] ] = $acf_key;
					}
				}
			}

			if ( ! empty( $values ) ) {
				$fields[ $acf_key ] = $is_multi
					? implode( "\n", $values )
					: $values[0];
			}
		}

		// Batch-resolve entity-reference labels (director name, genre, etc.)
		if ( ! empty( $entity_qids ) ) {
			$label_url = add_query_arg( array(
				'action'    => 'wbgetentities',
				'ids'       => implode( '|', array_unique( array_slice( $entity_qids, 0, 50 ) ) ),
				'props'     => 'labels',
				'languages' => 'en',
				'format'    => 'json',
			), 'https://www.wikidata.org/w/api.php' );

			$label_resp = wp_remote_get( $label_url, array( 'timeout' => 8 ) );
			if ( ! is_wp_error( $label_resp ) ) {
				$label_body   = json_decode( wp_remote_retrieve_body( $label_resp ), true );
				$entities     = $label_body['entities'] ?? array();
				$multi_values = array();

				foreach ( $entity_qids as $eq ) {
					$label = $entities[ $eq ]['labels']['en']['value'] ?? null;
					if ( ! $label ) continue;
					$acf = $qid_to_acf[ $eq ] ?? null;
					if ( ! $acf ) continue;
					$multi_values[ $acf ][] = $label;
				}

				foreach ( $multi_values as $acf => $labels ) {
					$spec     = array_values( array_filter( self::wikidata_prop_map()[ $entry_type ], function ( $s ) use ( $acf ) {
						return $s['acf'] === $acf;
					} ) )[0] ?? array();
					$is_multi = ! empty( $spec['multi'] );
					if ( ! isset( $fields[ $acf ] ) ) {
						$fields[ $acf ] = $is_multi
							? wp_json_encode( $labels )
							: $labels[0];
					}
				}
			}
		}

		return $fields;
	}

	/**
	 * Save a Wikidata infobox fields array to ACF post meta.
	 * Skips any field that already has a value unless $overwrite is true.
	 * Also syncs the genre field to the culture_dir_genre taxonomy.
	 * Returns the list of ACF field names that were written.
	 */
	private static function save_infobox_to_acf( int $post_id, array $fields, bool $overwrite = false ): array {
		$saved = array();
		foreach ( $fields as $acf_key => $value ) {
			if ( ! $value ) continue;
			$existing = get_post_meta( $post_id, $acf_key, true );
			if ( $existing && ! $overwrite ) continue;
			update_post_meta( $post_id, $acf_key, sanitize_textarea_field( $value ) );
			$saved[] = $acf_key;

			// Auto-sync genre to taxonomy for filterable queries
			if ( $acf_key === 'dir_infobox_genre' ) {
				$genre_terms = array_values( array_filter(
					array_map( 'trim', preg_split( '/[\n,]+/', $value ) )
				) );
				if ( ! empty( $genre_terms ) ) {
					// overwrite=true → replace existing; overwrite=false → append
					wp_set_object_terms( $post_id, $genre_terms, 'culture_dir_genre', ! $overwrite );
				}
			}
		}
		return $saved;
	}

	/**
	 * Apply Wikipedia page data to an existing directory entry.
	 * Also fetches Wikidata structured fields and saves them to ACF post meta.
	 * Returns an array of field names that were changed.
	 */
	private static function apply_wiki_data_to_post( int $post_id, WP_Post $post, array $page, bool $overwrite, string $entry_type = '' ): array {
		$changes = array();
		$extract = strip_tags( $page['extract'] ?? '' );
		$cover   = $page['thumbnail']['source'] ?? '';

		// Update content when empty / very thin, or when overwrite is set
		if ( $extract ) {
			$content_len = strlen( strip_tags( $post->post_content ) );
			if ( $overwrite || $content_len < 120 ) {
				$paras   = array_filter( array_map( 'trim', preg_split( '/\n{2,}/', $extract ) ) );
				$content = implode( "\n\n", array_map( function ( $p ) {
					return '<p>' . wp_kses_post( $p ) . '</p>';
				}, $paras ) );
				wp_update_post( array( 'ID' => $post_id, 'post_content' => $content ) );
				$changes[] = 'content';
			}
		}

		// Update excerpt when empty
		if ( $extract && empty( trim( $post->post_excerpt ) ) ) {
			$dot     = strpos( $extract, '. ' );
			$excerpt = $dot !== false ? substr( $extract, 0, $dot + 1 ) : substr( $extract, 0, 220 );
			wp_update_post( array( 'ID' => $post_id, 'post_excerpt' => wp_strip_all_tags( $excerpt ) ) );
			$changes[] = 'excerpt';
		}

		// Update cover meta:
		//   • always when no cover exists
		//   • always when the entry was AI-generated (_ai_generated=1 or _culture_dir_ai_generated=1)
		//   • when overwrite is explicitly requested
		// A manually set WP featured image (has_thumb=true AND not AI-flagged) is never touched.
		// When a Wikipedia article is found but has no thumbnail and overwrite=true, clear AI flags
		// so the entry is not forever stuck showing AI art.
		$has_thumb = (bool) get_the_post_thumbnail_url( $post_id, 'thumbnail' );
		$has_meta  = get_post_meta( $post_id, '_external_cover_url', true )
		          ?: get_post_meta( $post_id, '_culture_dir_image_url', true );
		// Check both meta keys — _ai_generated is used by directory-tools seeder;
		// _culture_dir_ai_generated is set by the auto-populate/submit pipeline.
		$is_ai     = get_post_meta( $post_id, '_ai_generated', true ) === '1'
		          || get_post_meta( $post_id, '_culture_dir_ai_generated', true ) === '1';

		if ( $cover ) {
			// Never replace a manually-set WP featured thumbnail unless it's AI-generated.
			if ( ! $has_thumb || $is_ai ) {
				if ( ! $has_meta || $is_ai || $overwrite ) {
					update_post_meta( $post_id, '_external_cover_url', esc_url_raw( $cover ) );
					update_post_meta( $post_id, '_culture_dir_image_url', esc_url_raw( $cover ) );
					// Clear both AI flags now that a real image is in place.
					delete_post_meta( $post_id, '_ai_generated' );
					delete_post_meta( $post_id, '_culture_dir_ai_generated' );
					$changes[] = 'cover';
				}
			}
		} elseif ( $overwrite && $is_ai ) {
			// No Wikipedia thumbnail available but we confirmed the article exists and an
			// explicit overwrite was requested — clear the AI flags so the entry is no
			// longer treated as AI-generated even though no replacement image was found.
			delete_post_meta( $post_id, '_ai_generated' );
			delete_post_meta( $post_id, '_culture_dir_ai_generated' );
			$changes[] = 'ai_flag_cleared';
		}

		// Fetch and save Wikidata structured fields (director, year, cast, genre, etc.)
		$qid = $page['pageprops']['wikibase_item'] ?? '';
		if ( $qid && $entry_type ) {
			$wd_fields = self::wiki_wikidata_fields( $qid, $entry_type );
			if ( ! empty( $wd_fields ) ) {
				$saved = self::save_infobox_to_acf( $post_id, $wd_fields, $overwrite );
				if ( ! empty( $saved ) ) {
					$changes[] = 'infobox';
				}
			}
		}

		return $changes;
	}

	/** All directory titles regardless of post status (lowercase, for de-dup). */
	private static function get_all_directory_titles(): array {
		$posts = get_posts( array(
			'post_type'              => 'culture_directory',
			'post_status'            => array( 'publish', 'pending', 'draft' ),
			'posts_per_page'         => -1,
			'fields'                 => 'all',
			'no_found_rows'          => true,
			'update_post_meta_cache' => false,
			'update_post_term_cache' => false,
		) );
		return array_map( function ( $p ) {
			return strtolower( trim( $p->post_title ) );
		}, $posts );
	}

	// ── AJAX: Infobox backfill for seeded entries missing Wikidata fields ────

	/**
	 * Finds entries with _wiki_title set (any post status, non-"_not_found") but
	 * no dir_infobox_* meta. For each, re-fetches the Wikipedia page to get the
	 * Wikidata QID, then fetches and saves structured infobox fields.
	 *
	 * POST params: nonce, batch (int), overwrite (bool)
	 * Returns: { processed, updated, batch, total, done, results[] }
	 */
	public static function ajax_wiki_infobox_fill() {
		check_ajax_referer( 'culture_dir_tools', 'nonce' );
		if ( ! current_user_can( 'manage_options' ) ) {
			wp_send_json_error( array( 'message' => 'Forbidden.' ) );
		}

		@set_time_limit( 120 );
		global $wpdb;

		$batch_num  = max( 0, (int) ( $_POST['batch'] ?? 0 ) );
		$batch_size = 5;
		$overwrite  = ! empty( $_POST['overwrite'] );
		$offset     = $batch_num * $batch_size;

		// Entries that have a matched Wikipedia title but no dir_infobox_* meta at all.
		$total = (int) $wpdb->get_var(
			"SELECT COUNT(DISTINCT p.ID)
			 FROM {$wpdb->posts} p
			 INNER JOIN {$wpdb->postmeta} pm
			     ON pm.post_id = p.ID AND pm.meta_key = '_wiki_title'
			 LEFT JOIN {$wpdb->postmeta} pm2
			     ON pm2.post_id = p.ID AND pm2.meta_key LIKE 'dir_infobox_%'
			 WHERE p.post_type = 'culture_directory'
			   AND pm.meta_value != '_not_found'
			   AND pm2.meta_key IS NULL"
		);

		$ids = $wpdb->get_col( $wpdb->prepare(
			"SELECT DISTINCT p.ID
			 FROM {$wpdb->posts} p
			 INNER JOIN {$wpdb->postmeta} pm
			     ON pm.post_id = p.ID AND pm.meta_key = '_wiki_title'
			 LEFT JOIN {$wpdb->postmeta} pm2
			     ON pm2.post_id = p.ID AND pm2.meta_key LIKE 'dir_infobox_%'
			 WHERE p.post_type = 'culture_directory'
			   AND pm.meta_value != '_not_found'
			   AND pm2.meta_key IS NULL
			 ORDER BY p.ID ASC
			 LIMIT %d OFFSET %d",
			$batch_size,
			$offset
		) );

		if ( empty( $ids ) ) {
			wp_send_json_success( array(
				'processed' => 0,
				'updated'   => 0,
				'batch'     => $batch_num,
				'total'     => $total,
				'done'      => true,
				'results'   => array(),
			) );
		}

		$updated = 0;
		$results = array();

		foreach ( $ids as $post_id ) {
			$post = get_post( (int) $post_id );
			if ( ! $post ) continue;

			$wiki_title = get_post_meta( (int) $post_id, '_wiki_title', true );
			if ( ! $wiki_title || $wiki_title === '_not_found' ) continue;

			$terms      = wp_get_object_terms( (int) $post_id, 'culture_dir_type', array( 'fields' => 'slugs' ) );
			$entry_type = ( ! is_wp_error( $terms ) && ! empty( $terms ) ) ? $terms[0] : '';

			// Re-fetch the Wikipedia page to get the Wikidata QID.
			$pages = self::wiki_fetch_pages_batch( array( $wiki_title ) );
			$page  = $pages[ $wiki_title ] ?? null;
			if ( ! $page ) {
				foreach ( $pages as $pt => $pd ) {
					if ( strcasecmp( $pt, $wiki_title ) === 0 ) { $page = $pd; break; }
				}
			}

			if ( ! $page ) {
				$results[] = array( 'title' => $post->post_title, 'found' => false, 'msg' => 'Page not found on Wikipedia' );
				continue;
			}

			$qid = $page['pageprops']['wikibase_item'] ?? '';
			if ( ! $qid || ! $entry_type ) {
				$results[] = array( 'title' => $post->post_title, 'found' => true, 'msg' => empty( $qid ) ? 'No Wikidata QID' : 'No entry type set' );
				continue;
			}

			$wd_fields = self::wiki_wikidata_fields( $qid, $entry_type );
			if ( ! empty( $wd_fields ) ) {
				$saved = self::save_infobox_to_acf( (int) $post_id, $wd_fields, $overwrite );
				if ( ! empty( $saved ) ) {
					$updated++;
					$results[] = array( 'title' => $post->post_title, 'found' => true, 'msg' => 'Saved: ' . implode( ', ', $saved ) );
					continue;
				}
			}

			$results[] = array( 'title' => $post->post_title, 'found' => true, 'msg' => 'No Wikidata fields returned for QID ' . $qid );
		}

		$done = count( $ids ) < $batch_size;

		wp_send_json_success( array(
			'processed' => count( $ids ),
			'updated'   => $updated,
			'batch'     => $batch_num,
			'total'     => $total,
			'done'      => $done,
			'results'   => $results,
		) );
	}

	// ── AJAX: Title cleanup for seeded entries with disambiguation suffixes ───

	/**
	 * Strips Wikipedia disambiguation suffixes like "(2026 film)" from the
	 * post_title of all entries with _external_source = 'wikipedia'.
	 * Leaves _wiki_title (the original Wikipedia title) untouched.
	 *
	 * Returns: { checked, updated, entries[] }
	 */
	public static function ajax_wiki_title_cleanup() {
		check_ajax_referer( 'culture_dir_tools', 'nonce' );
		if ( ! current_user_can( 'manage_options' ) ) {
			wp_send_json_error( array( 'message' => 'Forbidden.' ) );
		}

		global $wpdb;

		$rows = $wpdb->get_results(
			"SELECT p.ID, p.post_title
			 FROM {$wpdb->posts} p
			 INNER JOIN {$wpdb->postmeta} pm
			     ON pm.post_id = p.ID AND pm.meta_key = '_external_source'
			 WHERE p.post_type = 'culture_directory'
			   AND pm.meta_value = 'wikipedia'",
			ARRAY_A
		);

		$checked = 0;
		$updated = 0;
		$entries = array();

		foreach ( $rows as $row ) {
			$checked++;
			$old_title = $row['post_title'];
			$new_title = trim( preg_replace( '/\s*\([^)]+\)\s*$/', '', $old_title ) );

			if ( empty( $new_title ) || $new_title === $old_title ) continue;

			wp_update_post( array(
				'ID'         => (int) $row['ID'],
				'post_title' => $new_title,
			) );

			$updated++;
			$entries[] = array( 'old' => $old_title, 'new' => $new_title );
		}

		wp_send_json_success( array(
			'checked' => $checked,
			'updated' => $updated,
			'entries' => $entries,
		) );
	}

	// ── Page renderer ─────────────────────────────────────────────────────────

	// ── Community review template-type backfill ─────────────────────────────

	public static function ajax_backfill_review_types() {
		check_ajax_referer( 'culture_dir_tools', 'nonce' );
		if ( ! current_user_can( 'manage_options' ) ) {
			wp_send_json_error( array( 'message' => 'Insufficient permissions.' ) );
		}

		global $wpdb;
		$types = array(
			'film-review'  => '_film_overall_rating',
			'music-review' => '_music_overall_rating',
			'book-review'  => '_book_overall_rating',
		);

		$total  = 0;
		$counts = array();
		foreach ( $types as $template_type => $rating_key ) {
			$ids = $wpdb->get_col( $wpdb->prepare(
				"SELECT p.ID FROM {$wpdb->posts} p
				 INNER JOIN {$wpdb->postmeta} pm ON pm.post_id = p.ID AND pm.meta_key = %s
				 LEFT  JOIN {$wpdb->postmeta} tm ON tm.post_id = p.ID AND tm.meta_key = '_template_type'
				 WHERE p.post_type = 'culture_post' AND tm.meta_id IS NULL",
				$rating_key
			) );
			foreach ( $ids as $id ) {
				update_post_meta( (int) $id, '_template_type', $template_type );
				$total++;
			}
			$counts[ $template_type ] = count( $ids );
		}

		wp_send_json_success( array(
			'backfilled' => $total,
			'counts'     => $counts,
			'message'    => "Backfilled _template_type on {$total} community review posts.",
		) );
	}

	/**
	 * AJAX proxy: calls the Next.js /api/directory/wikipedia-import endpoint.
	 * Runs server-side so the CRON_SECRET is never exposed to the browser.
	 *
	 * POST params: nonce, category, genre_slugs (CSV), entry_type, batch_size, cmcontinue, cron_secret
	 */
	public static function ajax_tmdb_import() {
		check_ajax_referer( 'culture_dir_tools', 'nonce' );
		if ( ! current_user_can( 'manage_options' ) ) {
			wp_send_json_error( array( 'message' => 'Forbidden.' ) );
		}

		$category    = sanitize_text_field( $_POST['category']   ?? '' );
		$genre_csv   = sanitize_text_field( $_POST['genre_slugs'] ?? '' );
		$genre_slugs = array_values( array_filter( array_map( 'sanitize_key', array_map( 'trim', explode( ',', $genre_csv ) ) ) ) );
		$entry_type  = in_array( sanitize_text_field( $_POST['entry_type'] ?? '' ), array( 'film', 'tv-series' ), true )
			? sanitize_text_field( $_POST['entry_type'] )
			: 'film';
		$batch_size  = max( 1, min( 50, (int) ( $_POST['batch_size'] ?? 20 ) ) );
		$cmcontinue  = wp_unslash( $_POST['cmcontinue'] ?? '' );
		$cron_secret = sanitize_text_field( $_POST['cron_secret'] ?? '' );

		if ( empty( $category ) ) {
			wp_send_json_error( array( 'message' => 'Category name is required.' ) );
		}
		if ( empty( $cron_secret ) ) {
			wp_send_json_error( array( 'message' => 'CRON Secret is required. Find it in your Vercel environment variables.' ) );
		}

		$result = self::run_tmdb_batch( array(
			'category'    => $category,
			'genre_slugs' => $genre_slugs,
			'entry_type'  => $entry_type,
			'batch_size'  => $batch_size,
			'cmcontinue'  => $cmcontinue,
			'cron_secret' => $cron_secret,
		) );

		if ( is_wp_error( $result ) ) {
			wp_send_json_error( array( 'message' => $result->get_error_message() ) );
		}

		wp_send_json_success( $result );
	}

	/**
	 * Core batch logic for TMDB import — shared by the browser-driven AJAX handler
	 * and the WP Cron background job. Returns a data array on success, WP_Error on failure.
	 *
	 * $params keys: category (string), genre_slugs (array), entry_type (string),
	 *               batch_size (int), cmcontinue (string), cron_secret (string)
	 */
	private static function run_tmdb_batch( array $params ) {
		$category    = $params['category'] ?? '';
		$genre_slugs = $params['genre_slugs'] ?? array();
		$entry_type  = $params['entry_type'] ?? 'film';
		$batch_size  = max( 1, min( 50, (int) ( $params['batch_size'] ?? 20 ) ) );
		$cmcontinue  = $params['cmcontinue'] ?? '';
		$cron_secret = $params['cron_secret'] ?? '';

		$body = array(
			'category'    => $category,
			'genre_slugs' => $genre_slugs,
			'entry_type'  => $entry_type,
			'batch_size'  => $batch_size,
		);
		if ( $cmcontinue !== '' ) {
			$body['cmcontinue'] = $cmcontinue;
		}

		$response = wp_remote_post( 'https://themoveee.com/api/directory/wikipedia-import', array(
			'timeout' => 90,
			'headers' => array(
				'Content-Type'  => 'application/json',
				'Authorization' => 'Bearer ' . $cron_secret,
			),
			'body' => wp_json_encode( $body ),
		) );

		if ( is_wp_error( $response ) ) {
			return $response;
		}

		$status = (int) wp_remote_retrieve_response_code( $response );
		$data   = json_decode( wp_remote_retrieve_body( $response ), true );

		if ( $status !== 200 ) {
			$msg = ( is_array( $data ) && isset( $data['error'] ) ) ? $data['error'] : "HTTP {$status} from import endpoint.";
			return new WP_Error( 'tmdb_import', $msg );
		}

		if ( ! is_array( $data ) ) {
			return new WP_Error( 'tmdb_import', 'Unexpected response from import endpoint.' );
		}

		return $data;
	}


	// ── Background job system ─────────────────────────────────────────────────
	// Server-side WP Cron jobs for Backfill and TMDB Import. The browser-driven
	// AJAX loops still work; these jobs run even after the browser is closed.
	//
	// Job state is persisted in wp_options:
	//   culture_dir_bg_backfill  — backfill job
	//   culture_dir_bg_tmdb      — TMDB import job
	//
	// Status values: idle | running | paused | done | failed

	/** Append a line to the job state's ring-buffer log (last 200 lines). */
	private static function bg_log( array &$state, $line ) {
		$state['log'][]       = '[' . gmdate( 'H:i:s' ) . '] ' . $line;
		$state['updated_at']  = time();
		if ( count( $state['log'] ) > 200 ) {
			$state['log'] = array_slice( $state['log'], -200 );
		}
	}

	/** Return the default empty job state structure. */
	private static function bg_default_state() {
		return array(
			'status'     => 'idle',
			'params'     => array(),
			'progress'   => array(
				// Shared
				'batches'    => 0,
				// TMDB-specific
				'created'    => 0,
				'tagged'     => 0,
				'skipped'    => 0,
				'cmcontinue' => '',
				// Backfill-specific
				'batch_num'  => 0,
				'processed'  => 0,
				'updated'    => 0,
				'total'      => 0,
			),
			'log'        => array(),
			'started_at' => 0,
			'updated_at' => 0,
			'error'      => '',
		);
	}

	/**
	 * WP Cron handler — fires for one batch of a background job, then reschedules
	 * itself if more work remains. Uses a 60-second transient as a mutex so that
	 * overlapping cron invocations (e.g. two requests arriving at the same time)
	 * don't double-process.
	 *
	 * @param string $job_key  'backfill' or 'tmdb'
	 */
	public static function handle_bg_tick( $job_key ) {
		$option_key = 'culture_dir_bg_' . $job_key;
		$lock_key   = 'culture_dir_bg_lock_' . $job_key;

		// Mutex: bail if another tick is already running.
		if ( get_transient( $lock_key ) ) {
			return;
		}
		set_transient( $lock_key, 1, 60 );

		$state = get_option( $option_key, self::bg_default_state() );

		if ( $state['status'] !== 'running' ) {
			delete_transient( $lock_key );
			return;
		}

		@set_time_limit( 180 );

		try {
			if ( $job_key === 'backfill' ) {
				$p      = $state['progress'];
				$result = self::run_backfill_batch( array(
					'batch_num'    => (int) ( $p['batch_num'] ?? 0 ),
					'batch_size'   => (int) ( $state['params']['batch_size'] ?? 5 ),
					'overwrite'    => ! empty( $state['params']['overwrite'] ),
					'retry_failed' => ! empty( $state['params']['retry_failed'] ),
					'reenrich'     => ! empty( $state['params']['reenrich'] ),
				) );

				if ( is_wp_error( $result ) ) {
					$state['status'] = 'failed';
					$state['error']  = $result->get_error_message();
					self::bg_log( $state, 'ERROR: ' . $state['error'] );
				} else {
					$state['progress']['batch_num']  = $result['batch'] + 1;
					$state['progress']['processed'] += $result['processed'];
					$state['progress']['updated']   += $result['updated'];
					$state['progress']['total']      = $result['total'];
					$state['progress']['batches']++;

					foreach ( ( $result['results'] ?? array() ) as $r ) {
						$suffix = $r['found']
							? ( ! empty( $r['changes'] ) ? ' → updated: ' . implode( ', ', $r['changes'] ) : ' → no changes' )
							: ' → not found';
						self::bg_log( $state, ( $r['found'] ? '✓' : '–' ) . ' ' . $r['title'] . $suffix );
					}
					self::bg_log( $state, 'Batch ' . $state['progress']['batches'] . ': ' . $result['processed'] . ' processed, ' . $result['updated'] . ' updated.' );

					if ( $result['done'] ) {
						$state['status'] = 'done';
						self::bg_log( $state, 'Done — ' . $state['progress']['processed'] . ' processed, ' . $state['progress']['updated'] . ' updated.' );
					}
				}

			} elseif ( $job_key === 'tmdb' ) {
				$p      = $state['progress'];
				$result = self::run_tmdb_batch( array(
					'category'    => $state['params']['category'] ?? '',
					'genre_slugs' => $state['params']['genre_slugs'] ?? array(),
					'entry_type'  => $state['params']['entry_type'] ?? 'film',
					'batch_size'  => (int) ( $state['params']['batch_size'] ?? 20 ),
					'cmcontinue'  => $p['cmcontinue'] ?? '',
					'cron_secret' => $state['params']['cron_secret'] ?? '',
				) );

				if ( is_wp_error( $result ) ) {
					$state['status'] = 'failed';
					$state['error']  = $result->get_error_message();
					self::bg_log( $state, 'ERROR: ' . $state['error'] );
				} else {
					$state['progress']['batches']++;
					$state['progress']['created']    += (int) ( $result['created'] ?? 0 );
					$state['progress']['tagged']     += (int) ( $result['tagged']  ?? 0 );
					$state['progress']['skipped']    += (int) ( $result['skipped'] ?? 0 );
					$state['progress']['cmcontinue']  = $result['cmcontinue'] ?? '';
					self::bg_log( $state, 'Batch ' . $state['progress']['batches'] . ': +' . ( $result['created'] ?? 0 ) . ' created, +' . ( $result['tagged'] ?? 0 ) . ' tagged, ' . ( $result['skipped'] ?? 0 ) . ' skipped.' );

					if ( ! empty( $result['done'] ) ) {
						$state['status'] = 'done';
						self::bg_log( $state, 'Done — ' . $state['progress']['created'] . ' created, ' . $state['progress']['tagged'] . ' tagged, ' . $state['progress']['skipped'] . ' skipped.' );
					}
				}

			} elseif ( $job_key === 'seed' ) {
				$p = $state['progress'];

				// Log config once at the start so the user can verify entry_type/genres.
				if ( empty( $p['batches'] ) ) {
					$et        = $state['params']['entry_type'] ?? 'concept';
					$et_log    = 'Entry type: ' . $et;
					$et_log   .= '. Titles: ' . count( $state['params']['titles'] ?? array() );
					$genres    = $state['params']['extra_terms']['culture_dir_genre'] ?? array();
					if ( $genres ) {
						$et_log .= '. Genres: ' . implode( ', ', (array) $genres );
					}
					self::bg_log( $state, $et_log );
				}

				$result = self::run_seed_batch( array(
					'titles'        => $state['params']['titles'] ?? array(),
					'offset'        => (int) ( $p['offset'] ?? 0 ),
					'batch_size'    => (int) ( $state['params']['batch_size'] ?? 5 ),
					'entry_type'    => $state['params']['entry_type'] ?? 'concept',
					'extra_terms'   => $state['params']['extra_terms'] ?? array(),
					'skip_existing' => ! empty( $state['params']['skip_existing'] ),
				) );

				if ( is_wp_error( $result ) ) {
					$state['status'] = 'failed';
					$state['error']  = $result->get_error_message();
					self::bg_log( $state, 'ERROR: ' . $state['error'] );
				} else {
					$state['progress']['batches']++;
					$state['progress']['seeded']  = ( (int) ( $state['progress']['seeded']  ?? 0 ) ) + (int) ( $result['seeded']  ?? 0 );
					$state['progress']['skipped'] = ( (int) ( $state['progress']['skipped'] ?? 0 ) ) + (int) ( $result['skipped'] ?? 0 );
					$state['progress']['offset']  = $result['offset'];
					$state['progress']['total']   = $result['total'];
					foreach ( ( $result['results'] ?? array() ) as $r ) {
						self::bg_log( $state, ( $r['success'] ? '✓' : '–' ) . ' ' . $r['title'] );
					}
					self::bg_log( $state, 'Batch ' . $state['progress']['batches'] . ': +' . ( $result['seeded'] ?? 0 ) . ' seeded, ' . ( $result['skipped'] ?? 0 ) . ' skipped (' . ( $result['offset'] ?? 0 ) . '/' . ( $result['total'] ?? 0 ) . ').' );

					if ( ! empty( $result['done'] ) ) {
						$state['status'] = 'done';
						self::bg_log( $state, 'Done — ' . $state['progress']['seeded'] . ' seeded, ' . $state['progress']['skipped'] . ' skipped.' );
					}
				}
			}
		} catch ( \Throwable $e ) {
			$state['status'] = 'failed';
			$state['error']  = $e->getMessage();
			self::bg_log( $state, 'EXCEPTION: ' . $e->getMessage() );
		}

		update_option( $option_key, $state, false );
		delete_transient( $lock_key );

		// Reschedule if still running (self-rescheduling single-event pattern).
		if ( $state['status'] === 'running' ) {
			wp_schedule_single_event( time() + 2, 'culture_dir_bg_tick', array( $job_key ) );
		}
	}

	/**
	 * AJAX: stateless seed — run one batch and return progress.
	 * POST: titles[] (full list), offset (int), batch_size (int),
	 *       entry_type, extra_terms[taxonomy]=csv, skip_existing.
	 */
	public static function ajax_seed_batch() {
		check_ajax_referer( 'culture_dir_tools', 'nonce' );
		if ( ! current_user_can( 'manage_options' ) ) {
			wp_send_json_error( array( 'message' => 'Forbidden.' ) );
		}

		$titles = array_map( 'sanitize_text_field', (array) ( $_POST['titles'] ?? array() ) );
		if ( empty( $titles ) ) {
			wp_send_json_error( array( 'message' => 'No titles provided.' ) );
		}

		$entry_type  = sanitize_text_field( $_POST['entry_type'] ?? 'film' );
		$offset      = max( 0, (int) ( $_POST['offset']      ?? 0 ) );
		$batch_size  = max( 1, min( 10, (int) ( $_POST['batch_size'] ?? 5 ) ) );
		// total_count is set by the JS slim-request path (sends only the current slice
		// of titles to avoid PHP's max_input_vars truncation on large lists).
		$total_count = max( 0, (int) ( $_POST['total_count'] ?? 0 ) );

		$extra_terms = array();
		$raw_et      = $_POST['extra_terms'] ?? array();
		if ( is_array( $raw_et ) ) {
			foreach ( $raw_et as $taxonomy => $csv ) {
				$taxonomy = sanitize_key( $taxonomy );
				if ( ! taxonomy_exists( $taxonomy ) ) continue;
				$terms = array_values( array_filter( array_map( 'sanitize_text_field', array_map( 'trim', explode( ',', $csv ) ) ) ) );
				if ( $terms ) $extra_terms[ $taxonomy ] = $terms;
			}
		}

		$skip_existing = ! empty( $_POST['skip_existing'] );

		@set_time_limit( 180 );

		if ( $total_count > 0 ) {
			// Slim-request mode: $titles is already the current batch slice.
			// Process all of them (offset within the slice is 0), but report
			// progress against the full $total_count so the UI stays accurate.
			$result = self::run_seed_batch( array(
				'titles'        => $titles,
				'offset'        => 0,
				'batch_size'    => count( $titles ),
				'entry_type'    => $entry_type,
				'extra_terms'   => $extra_terms,
				'skip_existing' => $skip_existing,
			) );
			if ( ! is_wp_error( $result ) ) {
				$new_offset        = $offset + count( $result['results'] ?? array() );
				$result['offset']  = $new_offset;
				$result['total']   = $total_count;
				$result['done']    = $new_offset >= $total_count;
			}
		} else {
		$result = self::run_seed_batch( array(
			'titles'        => $titles,
			'offset'        => $offset,
			'batch_size'    => $batch_size,
			'entry_type'    => $entry_type,
			'extra_terms'   => $extra_terms,
			'skip_existing' => $skip_existing,
		) );
		}

		if ( is_wp_error( $result ) ) {
			wp_send_json_error( array( 'message' => $result->get_error_message() ) );
		}

		wp_send_json_success( $result );
	}

	/** AJAX: start a background job. POST: job_key, params (JSON). */
	public static function ajax_bg_start() {
		check_ajax_referer( 'culture_dir_tools', 'nonce' );
		if ( ! current_user_can( 'manage_options' ) ) {
			wp_send_json_error( array( 'message' => 'Forbidden.' ) );
		}

		$job_key = sanitize_key( $_POST['job_key'] ?? '' );
		if ( ! in_array( $job_key, array( 'backfill', 'tmdb', 'seed' ), true ) ) {
			wp_send_json_error( array( 'message' => 'Invalid job_key.' ) );
		}

		$raw_params    = $_POST['params'] ?? array();
		$params        = array();
		$resume_offset = 0;

		if ( $job_key === 'backfill' ) {
			$params = array(
				'batch_size'   => max( 1, min( 20, (int) ( $raw_params['batch_size'] ?? 5 ) ) ),
				'overwrite'    => ! empty( $raw_params['overwrite'] ),
				'retry_failed' => ! empty( $raw_params['retry_failed'] ),
				'reenrich'     => ! empty( $raw_params['reenrich'] ),
			);
		} elseif ( $job_key === 'tmdb' ) {
			$category = sanitize_text_field( $raw_params['category'] ?? '' );
			if ( empty( $category ) ) {
				wp_send_json_error( array( 'message' => 'Category is required.' ) );
			}
			$cron_secret = sanitize_text_field( $raw_params['cron_secret'] ?? '' );
			if ( empty( $cron_secret ) ) {
				wp_send_json_error( array( 'message' => 'CRON Secret is required.' ) );
			}
			$genre_csv   = sanitize_text_field( $raw_params['genre_slugs'] ?? '' );
			$genre_slugs = array_values( array_filter( array_map( 'sanitize_key', array_map( 'trim', explode( ',', $genre_csv ) ) ) ) );
			$params = array(
				'category'    => $category,
				'genre_slugs' => $genre_slugs,
				'entry_type'  => in_array( $raw_params['entry_type'] ?? 'film', array( 'film', 'tv-series' ), true ) ? $raw_params['entry_type'] : 'film',
				'batch_size'  => max( 1, min( 50, (int) ( $raw_params['batch_size'] ?? 20 ) ) ),
				'cron_secret' => $cron_secret,
			);
		} elseif ( $job_key === 'seed' ) {
			// If titles is a string it's the redacted count sent back by ajax_bg_status — this is a resume.
			if ( is_string( $raw_params['titles'] ?? null ) ) {
				$existing = get_option( 'culture_dir_bg_seed', array() );
				$titles   = $existing['params']['titles'] ?? array();
				if ( empty( $titles ) ) {
					wp_send_json_error( array( 'message' => 'Cannot resume: title list not found. Start a new job instead.' ) );
				}
				$resume_offset = (int) ( $existing['progress']['offset'] ?? 0 );
			} else {
				$titles = array_map( 'sanitize_text_field', (array) ( $raw_params['titles'] ?? array() ) );
				if ( empty( $titles ) ) {
					wp_send_json_error( array( 'message' => 'No titles provided.' ) );
				}
			}
			$entry_type  = sanitize_text_field( $raw_params['entry_type'] ?? 'concept' );
			$extra_terms = array();
			$raw_et      = $raw_params['extra_terms'] ?? array();
			if ( is_array( $raw_et ) ) {
				foreach ( $raw_et as $taxonomy => $csv ) {
					$taxonomy = sanitize_key( $taxonomy );
					if ( ! taxonomy_exists( $taxonomy ) ) continue;
					$tax_obj = get_taxonomy( $taxonomy );
					if ( ! in_array( 'culture_directory', (array) $tax_obj->object_type, true ) ) continue;
					$term_names = array_values( array_filter( array_map( 'sanitize_text_field', array_map( 'trim', explode( ',', $csv ) ) ) ) );
					if ( $term_names ) $extra_terms[ $taxonomy ] = $term_names;
				}
			}
			$params = array(
				'titles'        => array_slice( $titles, 0, 3000 ),
				'entry_type'    => $entry_type,
				'extra_terms'   => $extra_terms,
				'skip_existing' => ! empty( $raw_params['skip_existing'] ),
				'batch_size'    => max( 1, min( 10, (int) ( $raw_params['batch_size'] ?? 5 ) ) ),
			);
		}

		$option_key = 'culture_dir_bg_' . $job_key;
		$state      = self::bg_default_state();
		$state['status']     = 'running';
		$state['params']     = $params;
		$state['started_at'] = time();
		$state['updated_at'] = time();
		if ( $job_key === 'seed' && $resume_offset > 0 ) {
			$state['progress']['offset'] = $resume_offset;
			self::bg_log( $state, 'Resuming seed from offset ' . $resume_offset . '.' );
		} else {
			self::bg_log( $state, 'Job started.' );
		}
		update_option( $option_key, $state, false );

		// Clear any stale lock — JS-driven batching handles ticking directly.
		delete_transient( 'culture_dir_bg_lock_' . $job_key );
		wp_clear_scheduled_hook( 'culture_dir_bg_tick', array( $job_key ) );

		wp_send_json_success( array( 'status' => 'running' ) );
	}

	/**
	 * AJAX: run one batch synchronously and return the updated state.
	 * JS calls this repeatedly instead of relying on WP-Cron loopback.
	 */
	public static function ajax_bg_tick_direct() {
		check_ajax_referer( 'culture_dir_tools', 'nonce' );
		if ( ! current_user_can( 'manage_options' ) ) {
			wp_send_json_error( array( 'message' => 'Forbidden.' ) );
		}

		$job_key    = sanitize_key( $_POST['job_key'] ?? '' );
		if ( ! in_array( $job_key, array( 'backfill', 'tmdb', 'seed' ), true ) ) {
			wp_send_json_error( array( 'message' => 'Invalid job_key.' ) );
		}

		$option_key = 'culture_dir_bg_' . $job_key;
		$lock_key   = 'culture_dir_bg_lock_' . $job_key;

		// If locked, another request is mid-batch — tell JS to retry shortly.
		if ( get_transient( $lock_key ) ) {
			wp_send_json_success( array( 'status' => 'running', 'locked' => true, 'log' => array() ) );
			return;
		}
		set_transient( $lock_key, 1, 60 );

		$state = get_option( $option_key, self::bg_default_state() );

		if ( $state['status'] !== 'running' ) {
			delete_transient( $lock_key );
			wp_send_json_success( array( 'status' => $state['status'], 'locked' => false, 'log' => array() ) );
			return;
		}

		@set_time_limit( 180 );
		$log_before = count( $state['log'] );

		try {
			if ( $job_key === 'backfill' ) {
				$p      = $state['progress'];
				$result = self::run_backfill_batch( array(
					'batch_num'    => (int) ( $p['batch_num'] ?? 0 ),
					'batch_size'   => (int) ( $state['params']['batch_size'] ?? 5 ),
					'overwrite'    => ! empty( $state['params']['overwrite'] ),
					'retry_failed' => ! empty( $state['params']['retry_failed'] ),
					'reenrich'     => ! empty( $state['params']['reenrich'] ),
				) );

				if ( is_wp_error( $result ) ) {
					$state['status'] = 'failed';
					$state['error']  = $result->get_error_message();
					self::bg_log( $state, 'ERROR: ' . $state['error'] );
				} else {
					$state['progress']['batch_num']  = $result['batch'] + 1;
					$state['progress']['processed'] += $result['processed'];
					$state['progress']['updated']   += $result['updated'];
					$state['progress']['total']      = $result['total'];
					$state['progress']['batches']++;
					foreach ( ( $result['results'] ?? array() ) as $r ) {
						$suffix = $r['found']
							? ( ! empty( $r['changes'] ) ? ' → updated: ' . implode( ', ', $r['changes'] ) : ' → no changes' )
							: ' → not found';
						self::bg_log( $state, ( $r['found'] ? '✓' : '–' ) . ' ' . $r['title'] . $suffix );
					}
					self::bg_log( $state, 'Batch ' . $state['progress']['batches'] . ': ' . $result['processed'] . ' processed, ' . $result['updated'] . ' updated.' );
					if ( $result['done'] ) {
						$state['status'] = 'done';
						self::bg_log( $state, 'Done — ' . $state['progress']['processed'] . ' processed, ' . $state['progress']['updated'] . ' updated.' );
					}
				}

			} elseif ( $job_key === 'tmdb' ) {
				$p      = $state['progress'];
				$result = self::run_tmdb_batch( array(
					'category'    => $state['params']['category'] ?? '',
					'genre_slugs' => $state['params']['genre_slugs'] ?? array(),
					'entry_type'  => $state['params']['entry_type'] ?? 'film',
					'batch_size'  => (int) ( $state['params']['batch_size'] ?? 20 ),
					'cmcontinue'  => $p['cmcontinue'] ?? '',
					'cron_secret' => $state['params']['cron_secret'] ?? '',
				) );

				if ( is_wp_error( $result ) ) {
					$state['status'] = 'failed';
					$state['error']  = $result->get_error_message();
					self::bg_log( $state, 'ERROR: ' . $state['error'] );
				} else {
					$state['progress']['batches']++;
					$state['progress']['created']    += (int) ( $result['created'] ?? 0 );
					$state['progress']['tagged']     += (int) ( $result['tagged']  ?? 0 );
					$state['progress']['skipped']    += (int) ( $result['skipped'] ?? 0 );
					$state['progress']['cmcontinue']  = $result['cmcontinue'] ?? '';
					self::bg_log( $state, 'Batch ' . $state['progress']['batches'] . ': +' . ( $result['created'] ?? 0 ) . ' created, +' . ( $result['tagged'] ?? 0 ) . ' tagged, ' . ( $result['skipped'] ?? 0 ) . ' skipped.' );
					if ( ! empty( $result['done'] ) ) {
						$state['status'] = 'done';
						self::bg_log( $state, 'Done — ' . $state['progress']['created'] . ' created, ' . $state['progress']['tagged'] . ' tagged, ' . $state['progress']['skipped'] . ' skipped.' );
					}
				}

			} elseif ( $job_key === 'seed' ) {
				$p = $state['progress'];
				if ( empty( $p['batches'] ) ) {
					$et      = $state['params']['entry_type'] ?? 'concept';
					$et_log  = 'Entry type: ' . $et . '. Titles: ' . count( $state['params']['titles'] ?? array() );
					$genres  = $state['params']['extra_terms']['culture_dir_genre'] ?? array();
					if ( $genres ) $et_log .= '. Genres: ' . implode( ', ', (array) $genres );
					self::bg_log( $state, $et_log );
				}

				$result = self::run_seed_batch( array(
					'titles'        => $state['params']['titles'] ?? array(),
					'offset'        => (int) ( $p['offset'] ?? 0 ),
					'batch_size'    => (int) ( $state['params']['batch_size'] ?? 5 ),
					'entry_type'    => $state['params']['entry_type'] ?? 'concept',
					'extra_terms'   => $state['params']['extra_terms'] ?? array(),
					'skip_existing' => ! empty( $state['params']['skip_existing'] ),
				) );

				if ( is_wp_error( $result ) ) {
					$state['status'] = 'failed';
					$state['error']  = $result->get_error_message();
					self::bg_log( $state, 'ERROR: ' . $state['error'] );
				} else {
					$state['progress']['batches']++;
					$state['progress']['seeded']  = ( (int) ( $state['progress']['seeded']  ?? 0 ) ) + (int) ( $result['seeded']  ?? 0 );
					$state['progress']['skipped'] = ( (int) ( $state['progress']['skipped'] ?? 0 ) ) + (int) ( $result['skipped'] ?? 0 );
					$state['progress']['offset']  = $result['offset'];
					$state['progress']['total']   = $result['total'];
					foreach ( ( $result['results'] ?? array() ) as $r ) {
						self::bg_log( $state, ( $r['success'] ? '✓' : '–' ) . ' ' . $r['title'] );
					}
					self::bg_log( $state, 'Batch ' . $state['progress']['batches'] . ': +' . ( $result['seeded'] ?? 0 ) . ' seeded, ' . ( $result['skipped'] ?? 0 ) . ' skipped (' . ( $result['offset'] ?? 0 ) . '/' . ( $result['total'] ?? 0 ) . ').' );
					if ( ! empty( $result['done'] ) ) {
						$state['status'] = 'done';
						self::bg_log( $state, 'Done — ' . $state['progress']['seeded'] . ' seeded, ' . $state['progress']['skipped'] . ' skipped.' );
					}
				}
			}
		} catch ( \Throwable $e ) {
			$state['status'] = 'failed';
			$state['error']  = $e->getMessage();
			self::bg_log( $state, 'EXCEPTION: ' . $e->getMessage() );
		}

		$state['updated_at'] = time();
		update_option( $option_key, $state, false );
		delete_transient( $lock_key );

		// Return only the new log lines for this batch.
		$new_log = array_slice( $state['log'], $log_before );
		$safe    = array(
			'status'   => $state['status'],
			'locked'   => false,
			'progress' => $state['progress'],
			'error'    => $state['error'] ?? '',
			'log'      => $new_log,
		);
		wp_send_json_success( $safe );
	}

	/** AJAX: return current background job state (log and cron_secret redacted). */
	public static function ajax_bg_status() {
		check_ajax_referer( 'culture_dir_tools', 'nonce' );
		if ( ! current_user_can( 'manage_options' ) ) {
			wp_send_json_error( array( 'message' => 'Forbidden.' ) );
		}

		$job_key    = sanitize_key( $_POST['job_key'] ?? '' );
		$option_key = 'culture_dir_bg_' . $job_key;
		$state      = get_option( $option_key, self::bg_default_state() );

		// Redact the cron_secret before sending to the browser.
		$safe = $state;
		if ( isset( $safe['params']['cron_secret'] ) ) {
			$safe['params']['cron_secret'] = '••••••••';
		}
		// Redact large title arrays — only the count is needed by the browser.
		if ( isset( $safe['params']['titles'] ) && is_array( $safe['params']['titles'] ) ) {
			$safe['params']['titles'] = count( $safe['params']['titles'] ) . ' titles stored';
		}

		// Return last N log lines (the browser asks for a log_since offset).
		$since       = max( 0, (int) ( $_POST['log_since'] ?? 0 ) );
		$safe['log'] = array_slice( $state['log'], $since );

		wp_send_json_success( $safe );
	}

	/** AJAX: pause a running background job. */
	public static function ajax_bg_stop() {
		check_ajax_referer( 'culture_dir_tools', 'nonce' );
		if ( ! current_user_can( 'manage_options' ) ) {
			wp_send_json_error( array( 'message' => 'Forbidden.' ) );
		}

		$job_key    = sanitize_key( $_POST['job_key'] ?? '' );
		$option_key = 'culture_dir_bg_' . $job_key;
		$state      = get_option( $option_key, self::bg_default_state() );

		if ( $state['status'] === 'running' ) {
			$state['status'] = 'paused';
			self::bg_log( $state, 'Paused by user.' );
			update_option( $option_key, $state, false );
			wp_clear_scheduled_hook( 'culture_dir_bg_tick', array( $job_key ) );
		}

		wp_send_json_success( array( 'status' => $state['status'] ) );
	}

	/** AJAX: hard-reset a background job back to idle, clearing any stuck state. */
	public static function ajax_bg_reset() {
		check_ajax_referer( 'culture_dir_tools', 'nonce' );
		if ( ! current_user_can( 'manage_options' ) ) {
			wp_send_json_error( array( 'message' => 'Forbidden.' ) );
		}

		$job_key = sanitize_key( $_POST['job_key'] ?? '' );
		if ( ! in_array( $job_key, array( 'backfill', 'tmdb', 'seed' ), true ) ) {
			wp_send_json_error( array( 'message' => 'Invalid job_key.' ) );
		}

		$option_key = 'culture_dir_bg_' . $job_key;
		wp_clear_scheduled_hook( 'culture_dir_bg_tick', array( $job_key ) );
		delete_transient( 'culture_dir_bg_lock_' . $job_key );
		update_option( $option_key, self::bg_default_state(), false );

		wp_send_json_success( array( 'status' => 'idle' ) );
	}


	public static function render_page() {
		global $wpdb;

		$backfill_pending = (int) $wpdb->get_var(
			"SELECT COUNT(DISTINCT p.ID)
			 FROM {$wpdb->posts} p
			 LEFT JOIN {$wpdb->postmeta} pm
			     ON pm.post_id = p.ID AND pm.meta_key = '_wiki_title'
			 WHERE p.post_type = 'culture_directory'
			   AND p.post_status = 'publish'
			   AND pm.meta_value IS NULL"
		);
		$backfill_done = (int) $wpdb->get_var(
			"SELECT COUNT(DISTINCT p.ID)
			 FROM {$wpdb->posts} p
			 INNER JOIN {$wpdb->postmeta} pm
			     ON pm.post_id = p.ID AND pm.meta_key = '_wiki_title'
			 WHERE p.post_type = 'culture_directory'
			   AND p.post_status = 'publish'"
		);
		$backfill_total_pub = $backfill_pending + $backfill_done;

		$backfill_not_found = (int) $wpdb->get_var(
			"SELECT COUNT(DISTINCT p.ID)
			 FROM {$wpdb->posts} p
			 INNER JOIN {$wpdb->postmeta} pm
			     ON pm.post_id = p.ID AND pm.meta_key = '_wiki_title'
			 WHERE p.post_type = 'culture_directory'
			   AND p.post_status = 'publish'
			   AND pm.meta_value = '_not_found'"
		);

		$pending_refetch_count = (int) $wpdb->get_var(
			"SELECT COUNT(DISTINCT p.ID)
			 FROM {$wpdb->posts} p
			 LEFT JOIN {$wpdb->postmeta} pm
			     ON pm.post_id = p.ID AND pm.meta_key = '_wiki_title'
			 WHERE p.post_type = 'culture_directory'
			   AND p.post_status IN ('pending','draft')
			   AND (pm.meta_value IS NULL OR pm.meta_value = '' OR pm.meta_value = '_not_found')"
		);

		$review_types = array(
			'film-review'  => '_film_overall_rating',
			'music-review' => '_music_overall_rating',
			'book-review'  => '_book_overall_rating',
		);
		$review_pending = 0;
		foreach ( $review_types as $rating_key ) {
			$review_pending += (int) $wpdb->get_var( $wpdb->prepare(
				"SELECT COUNT(DISTINCT p.ID) FROM {$wpdb->posts} p
				 INNER JOIN {$wpdb->postmeta} pm ON pm.post_id = p.ID AND pm.meta_key = %s
				 LEFT  JOIN {$wpdb->postmeta} tm ON tm.post_id = p.ID AND tm.meta_key = '_template_type'
				 WHERE p.post_type = 'culture_post' AND tm.meta_id IS NULL",
				$rating_key
			) );
		}

		$nonce = wp_create_nonce( 'culture_dir_tools' );
		?>
		<div class="wrap cdt-wrap">
			<h1><?php esc_html_e( 'Directory Tools', 'culture-community' ); ?></h1>

			<nav class="nav-tab-wrapper" id="cdt-tab-nav">
				<a href="#tab-backfill" class="nav-tab"><?php esc_html_e( 'Wikipedia Backfill', 'culture-community' ); ?></a>
				<a href="#tab-pending"  class="nav-tab"><?php printf( esc_html__( 'Refetch Pending (%d)', 'culture-community' ), $pending_refetch_count ); ?></a>
				<a href="#tab-infobox"  class="nav-tab"><?php esc_html_e( 'Infobox Backfill', 'culture-community' ); ?></a>
				<a href="#tab-titles"   class="nav-tab"><?php esc_html_e( 'Title Cleanup', 'culture-community' ); ?></a>
				<a href="#tab-reviews"  class="nav-tab"><?php esc_html_e( 'Review Types', 'culture-community' ); ?></a>
				<a href="#tab-tmdb"     class="nav-tab"><?php esc_html_e( 'TMDB Import', 'culture-community' ); ?></a>
				<a href="#tab-seeder"   class="nav-tab"><?php esc_html_e( 'Wikipedia Seeder', 'culture-community' ); ?></a>
			</nav>

			<?php /* ── TAB: WIKIPEDIA BACKFILL ── */ ?>
			<div id="tab-backfill" class="cdt-tab-pane">
				<div class="cdt-panel">
					<h2><?php esc_html_e( 'Wikipedia Backfill', 'culture-community' ); ?></h2>
					<p class="description">
						<?php esc_html_e( 'Enrich all published directory entries that have not yet been matched to a Wikipedia article. For each entry the tool finds the best Wikipedia match, fills in the full description if the existing content is thin (< 120 characters), sets the cover image if none exists, and populates all infobox fields (director, year, cast, genre, etc.) from Wikidata. Genre is also saved to the directory genre taxonomy for filtering. Entries already processed are skipped automatically.', 'culture-community' ); ?>
					</p>

					<div class="cdt-progress-block">
						<div class="cdt-progress-label">
							<strong id="cdwb-done-count"><?php echo esc_html( $backfill_done ); ?></strong>
							<?php esc_html_e( ' of ', 'culture-community' ); ?>
							<strong><?php echo esc_html( $backfill_total_pub ); ?></strong>
							<?php esc_html_e( ' published entries enriched', 'culture-community' ); ?>
							<span class="cdt-pct" id="cdwb-pct"><?php echo $backfill_total_pub > 0 ? round( $backfill_done / $backfill_total_pub * 100 ) : 0; ?>%</span>
						</div>
						<div class="cdt-progress-bar">
							<div class="cdt-progress-fill" id="cdwb-fill" style="width:<?php echo $backfill_total_pub > 0 ? round( $backfill_done / $backfill_total_pub * 100 ) : 0; ?>%"></div>
						</div>
						<p class="description" style="margin-top:6px;" id="cdwb-remaining">
							<?php if ( $backfill_pending > 0 ) : ?>
								<?php echo esc_html( $backfill_pending ); ?><?php esc_html_e( ' entries still need enrichment', 'culture-community' ); ?>
							<?php else : ?>
								<span style="color:#00a32a;">&#10003; <?php esc_html_e( 'All published entries have been processed.', 'culture-community' ); ?></span>
							<?php endif; ?>
						</p>
					</div>

					<label style="display:block;margin-bottom:12px;">
						<input type="checkbox" id="cdwb-overwrite">
						<?php esc_html_e( 'Overwrite existing content and cover on all entries (AI-generated covers are always replaced even without this)', 'culture-community' ); ?>
					</label>

					<button id="cdwb-start-btn" class="button button-primary" <?php echo $backfill_pending < 1 ? 'disabled' : ''; ?>>
						<?php esc_html_e( 'Start backfill →', 'culture-community' ); ?>
					</button>
					<button id="cdwb-retry-btn" class="button button-secondary" style="margin-left:8px;" <?php echo $backfill_not_found < 1 ? 'disabled' : ''; ?>>
						<?php printf( esc_html__( 'Retry %d not-found →', 'culture-community' ), $backfill_not_found ); ?>
					</button>
					<button id="cdwb-reenrich-btn" class="button button-secondary" style="margin-left:8px;" title="Re-fetch Wikipedia content for all already-matched entries and overwrite their post_content with the full article text.">
						<?php esc_html_e( 'Re-enrich matched entries →', 'culture-community' ); ?>
					</button>
					<button id="cdwb-stop-btn" class="button" style="display:none;margin-left:8px;">
						<?php esc_html_e( 'Stop', 'culture-community' ); ?>
					</button>
					<p class="description" style="margin-top:8px;">
						<?php esc_html_e( '"Re-enrich matched entries" re-fetches Wikipedia for every entry that already has a match and rewrites their content with the full article text. Use this to fix entries seeded before the first-paragraph bug was fixed.', 'culture-community' ); ?>
					</p>
					<span class="spinner" id="cdwb-spinner" style="float:none;vertical-align:middle;margin-left:4px;"></span>
					<div id="cdwb-log" style="display:none;margin-top:12px;max-height:240px;overflow-y:auto;border:1px solid #c3c4c7;border-radius:3px;padding:8px 12px;background:#fafafa;font-size:12px;font-family:monospace;"></div>

					<hr style="margin:20px 0;border-color:#c3c4c7;">

					<h3 style="margin:0 0 6px;"><?php esc_html_e( 'Background Job', 'culture-community' ); ?></h3>
					<p class="description"><?php esc_html_e( 'Runs the backfill on the server via WP Cron — continues even after you close this tab. Pause and resume at any time.', 'culture-community' ); ?></p>

					<div id="cdwb-bg-status-row" style="margin:10px 0;padding:8px 12px;background:#f0f0f1;border:1px solid #c3c4c7;border-radius:3px;font-size:13px;display:none;">
						<strong><?php esc_html_e( 'Status:', 'culture-community' ); ?></strong> <span id="cdwb-bg-status-label">&mdash;</span>
						&nbsp;·&nbsp; <strong><?php esc_html_e( 'Processed:', 'culture-community' ); ?></strong> <span id="cdwb-bg-processed">0</span>
						&nbsp;·&nbsp; <strong><?php esc_html_e( 'Updated:', 'culture-community' ); ?></strong> <span id="cdwb-bg-updated">0</span>
						&nbsp;·&nbsp; <strong><?php esc_html_e( 'Batches:', 'culture-community' ); ?></strong> <span id="cdwb-bg-batches">0</span>
					</div>

					<button id="cdwb-bg-start-btn" class="button button-primary" <?php echo $backfill_pending < 1 ? 'disabled' : ''; ?>><?php esc_html_e( 'Run in Background →', 'culture-community' ); ?></button>
					<button id="cdwb-bg-retry-btn" class="button button-secondary" style="margin-left:8px;" <?php echo $backfill_not_found < 1 ? 'disabled' : ''; ?>><?php printf( esc_html__( 'BG Retry %d not-found', 'culture-community' ), $backfill_not_found ); ?></button>
					<button id="cdwb-bg-pause-btn" class="button" style="display:none;margin-left:8px;"><?php esc_html_e( 'Pause', 'culture-community' ); ?></button>
					<button id="cdwb-bg-resume-btn" class="button button-primary" style="display:none;margin-left:8px;"><?php esc_html_e( 'Resume →', 'culture-community' ); ?></button>
					<span class="spinner" id="cdwb-bg-spinner" style="float:none;vertical-align:middle;margin-left:4px;"></span>
					<div id="cdwb-bg-log" style="display:none;margin-top:12px;max-height:200px;overflow-y:auto;border:1px solid #c3c4c7;border-radius:3px;padding:8px 12px;background:#fafafa;font-size:12px;font-family:monospace;"></div>
				</div>

				<div class="cdt-panel">
					<h3 style="margin-top:0;"><?php esc_html_e( 'Audit: clear bad Wikipedia matches', 'culture-community' ); ?></h3>
					<p class="description">
						<?php esc_html_e( 'Scans all enriched entries and removes data for any entry whose stored Wikipedia article title does not share a significant word with the entry\'s own title (e.g. "Water Margin" stored for "Women on the Margins"). Cleared entries will be re-processed on the next backfill run.', 'culture-community' ); ?>
					</p>
					<button id="cdwb-audit-btn" class="button button-secondary">
						<?php esc_html_e( 'Audit & clear bad matches →', 'culture-community' ); ?>
					</button>
					<span class="spinner" id="cdwb-audit-spinner" style="float:none;vertical-align:middle;margin-left:4px;display:none;"></span>
					<div id="cdwb-audit-log" style="display:none;margin-top:12px;max-height:240px;overflow-y:auto;border:1px solid #c3c4c7;border-radius:3px;padding:8px 12px;background:#fafafa;font-size:12px;font-family:monospace;"></div>
				</div>
			</div><!-- #tab-backfill -->

			<?php /* ── TAB: REFETCH PENDING ── */ ?>
			<div id="tab-pending" class="cdt-tab-pane">
				<div class="cdt-panel">
					<h2><?php esc_html_e( 'Refetch Pending Entries', 'culture-community' ); ?></h2>
					<p class="description">
						<?php printf(
							esc_html__( 'Fetches Wikipedia/Wikidata data for all %d pending-status directory entries that have no data yet — the ones imported as empty shells. Each entry is searched on Wikipedia by title, its description, cover image, and infobox fields (director, year, cast, genre, etc.) are populated, and it stays in Pending status so you can review before publishing. Check "Publish on success" to auto-publish entries that get a Wikipedia match.', 'culture-community' ),
							$pending_refetch_count
						); ?>
					</p>

					<div class="cdt-progress-block" id="cdrp-progress-block" <?php echo $pending_refetch_count < 1 ? 'style="display:none"' : ''; ?>>
						<div class="cdt-progress-label">
							<strong id="cdrp-done-count">0</strong>
							<?php esc_html_e( ' of ', 'culture-community' ); ?>
							<strong id="cdrp-total-count"><?php echo esc_html( $pending_refetch_count ); ?></strong>
							<?php esc_html_e( ' pending entries processed', 'culture-community' ); ?>
							<span class="cdt-pct" id="cdrp-pct">0%</span>
						</div>
						<div class="cdt-progress-bar">
							<div class="cdt-progress-fill" id="cdrp-fill" style="width:0%"></div>
						</div>
						<p class="description" style="margin-top:6px;" id="cdrp-remaining-label">
							<?php echo esc_html( $pending_refetch_count ); ?><?php esc_html_e( ' entries still need fetching', 'culture-community' ); ?>
						</p>
					</div>
					<?php if ( $pending_refetch_count < 1 ) : ?>
						<p style="color:#00a32a;font-weight:600;">&#10003; <?php esc_html_e( 'No pending entries without data found.', 'culture-community' ); ?></p>
					<?php endif; ?>

					<label style="display:block;margin-bottom:12px;">
						<input type="checkbox" id="cdrp-publish">
						<?php esc_html_e( 'Publish on success (auto-publish entries that get a Wikipedia match)', 'culture-community' ); ?>
					</label>

					<button id="cdrp-start-btn" class="button button-primary" <?php echo $pending_refetch_count < 1 ? 'disabled' : ''; ?>>
						<?php printf( esc_html__( 'Start refetch (%d entries) →', 'culture-community' ), $pending_refetch_count ); ?>
					</button>
					<button id="cdrp-stop-btn" class="button" style="display:none;margin-left:8px;">
						<?php esc_html_e( 'Stop', 'culture-community' ); ?>
					</button>
					<span class="spinner" id="cdrp-spinner" style="float:none;vertical-align:middle;margin-left:4px;"></span>
					<div id="cdrp-log" style="display:none;margin-top:12px;max-height:300px;overflow-y:auto;border:1px solid #c3c4c7;border-radius:3px;padding:8px 12px;background:#fafafa;font-size:12px;font-family:monospace;"></div>
				</div>
			</div><!-- #tab-pending -->

			<?php /* ── TAB: INFOBOX BACKFILL ── */ ?>
			<div id="tab-infobox" class="cdt-tab-pane">
				<div class="cdt-panel">
					<h2><?php esc_html_e( 'Infobox Backfill (Seeded Entries)', 'culture-community' ); ?></h2>
					<p class="description">
						<?php esc_html_e( 'Populates missing Wikidata structured fields (director, year, cast, genre, etc.) for entries that were seeded from Wikipedia but are lacking infobox data. Only entries that already have a matched Wikipedia title but no dir_infobox_* meta are processed — others are skipped automatically.', 'culture-community' ); ?>
					</p>

					<p>
						<label>
							<input type="checkbox" id="cdif-overwrite">
							<?php esc_html_e( 'Overwrite existing infobox fields (if any)', 'culture-community' ); ?>
						</label>
					</p>

					<button id="cdif-start-btn" class="button button-secondary"><?php esc_html_e( 'Start infobox backfill →', 'culture-community' ); ?></button>
					<button id="cdif-stop-btn" class="button" style="display:none;"><?php esc_html_e( 'Stop', 'culture-community' ); ?></button>
					<span class="spinner" id="cdif-spinner" style="float:none;vertical-align:middle;margin-left:4px;display:none;"></span>
					<div id="cdif-log" style="display:none;margin-top:12px;max-height:240px;overflow-y:auto;border:1px solid #c3c4c7;border-radius:3px;padding:8px 12px;background:#fafafa;font-size:12px;font-family:monospace;"></div>
				</div>
			</div><!-- #tab-infobox -->

			<?php /* ── TAB: TITLE CLEANUP ── */ ?>
			<div id="tab-titles" class="cdt-tab-pane">
				<div class="cdt-panel">
					<h2 style="margin-top:0;"><?php esc_html_e( 'Clean up seeded entry titles', 'culture-community' ); ?></h2>
					<p class="description">
						<?php esc_html_e( 'Strips Wikipedia disambiguation suffixes like "(2026 film)" or "(novel)" from the display title of all Wikipedia-seeded entries. The original Wikipedia title stored in _wiki_title is left untouched.', 'culture-community' ); ?>
					</p>
					<button id="cdt-title-cleanup-btn" class="button button-secondary">
						<?php esc_html_e( 'Clean up titles →', 'culture-community' ); ?>
					</button>
					<span class="spinner" id="cdt-title-cleanup-spinner" style="float:none;vertical-align:middle;margin-left:4px;display:none;"></span>
					<div id="cdt-title-cleanup-log" style="display:none;margin-top:12px;max-height:240px;overflow-y:auto;border:1px solid #c3c4c7;border-radius:3px;padding:8px 12px;background:#fafafa;font-size:12px;font-family:monospace;"></div>
				</div>
			</div><!-- #tab-titles -->

			<?php /* ── TAB: REVIEW TYPES ── */ ?>
			<div id="tab-reviews" class="cdt-tab-pane">
				<div class="cdt-panel">
					<h2><?php esc_html_e( 'Backfill Review Template Types', 'culture-community' ); ?></h2>
					<p class="description">
						<?php esc_html_e( 'Fixes old film, music, and book reviews that are missing the _template_type meta key — caused by those reviews being posted before the WP REST meta registration existed. Without this fix, those reviews are invisible to the Recently Reviewed homepage rails. Only posts that already have a rating field stored (film/music/book overall rating) but no template type are touched.', 'culture-community' ); ?>
					</p>
					<?php if ( $review_pending > 0 ) : ?>
						<p><strong style="color:#d63638;"><?php echo esc_html( $review_pending ); ?><?php esc_html_e( ' review(s) need backfilling.', 'culture-community' ); ?></strong></p>
					<?php else : ?>
						<p><strong style="color:#00a32a;">&#10003; <?php esc_html_e( 'All reviews already have template types set.', 'culture-community' ); ?></strong></p>
					<?php endif; ?>
					<button id="cdrbt-run-btn" class="button button-primary" <?php echo $review_pending < 1 ? 'disabled' : ''; ?>>
						<?php esc_html_e( 'Run backfill →', 'culture-community' ); ?>
					</button>
					<span class="spinner" id="cdrbt-spinner" style="float:none;vertical-align:middle;margin-left:4px;display:none;"></span>
					<div id="cdrbt-result" style="display:none;margin-top:12px;"></div>
				</div>
			</div><!-- #tab-reviews -->

			<?php /* ── TAB: TMDB IMPORT ── */ ?>
			<div id="tab-tmdb" class="cdt-tab-pane">
				<div class="cdt-panel">
					<h2><?php esc_html_e( 'TMDB Import (Wikipedia Category + Genre Tagging)', 'culture-community' ); ?></h2>
					<p class="description">
						<?php esc_html_e( 'Import directory entries from a Wikipedia category using TMDB for rich metadata (cover, year, overview). Films already in the directory get the genre tag applied without re-importing. Run multiple times with different categories to build up genre tags on the same entries.', 'culture-community' ); ?>
					</p>

					<table class="form-table cdt-form-table">
						<tr>
							<th><label for="cdti-category"><?php esc_html_e( 'Wikipedia category', 'culture-community' ); ?></label></th>
							<td>
								<input type="text" id="cdti-category" class="regular-text" placeholder="e.g. Netflix_original_films  or  2026_American_films">
								<p class="description"><?php esc_html_e( 'The "Category:" prefix is optional — it will be added automatically.', 'culture-community' ); ?></p>
							</td>
						</tr>
						<tr>
							<th><label for="cdti-genre-slugs"><?php esc_html_e( 'Genre slug(s)', 'culture-community' ); ?></label></th>
							<td>
								<input type="text" id="cdti-genre-slugs" class="regular-text" placeholder="e.g. netflix-original  or  american-film, drama">
								<p class="description"><?php esc_html_e( 'Comma-separated culture_dir_genre slugs. Applied to every entry created or matched in this run.', 'culture-community' ); ?></p>
							</td>
						</tr>
						<tr>
							<th><label for="cdti-entry-type"><?php esc_html_e( 'Entry type', 'culture-community' ); ?></label></th>
							<td>
								<select id="cdti-entry-type">
									<option value="film"><?php esc_html_e( 'Film', 'culture-community' ); ?></option>
									<option value="tv-series"><?php esc_html_e( 'TV Series', 'culture-community' ); ?></option>
								</select>
							</td>
						</tr>
						<tr>
							<th><label for="cdti-batch-size"><?php esc_html_e( 'Batch size', 'culture-community' ); ?></label></th>
							<td>
								<input type="number" id="cdti-batch-size" value="20" min="1" max="50" style="width:70px;">
								<p class="description"><?php esc_html_e( 'Wikipedia titles processed per round (1–50). Lower = more progress updates; higher = faster.', 'culture-community' ); ?></p>
							</td>
						</tr>
						<tr>
							<th><label for="cdti-cron-secret"><?php esc_html_e( 'CRON_SECRET', 'culture-community' ); ?></label></th>
							<td>
								<input type="password" id="cdti-cron-secret" class="regular-text" placeholder="From Vercel → Settings → Environment Variables" autocomplete="off">
								<p class="description"><?php esc_html_e( 'Your Vercel CRON_SECRET value. Sent over HTTPS; stored only in your browser for this session.', 'culture-community' ); ?></p>
							</td>
						</tr>
					</table>

					<div id="cdti-stats" style="display:none;margin:12px 0;padding:10px 14px;background:#f0f0f1;border:1px solid #c3c4c7;border-radius:3px;font-size:13px;">
						<strong>Created:</strong> <span id="cdti-stat-created">0</span>
						&nbsp;·&nbsp;
						<strong>Tagged (existing):</strong> <span id="cdti-stat-tagged">0</span>
						&nbsp;·&nbsp;
						<strong>Skipped (no TMDB match):</strong> <span id="cdti-stat-skipped">0</span>
						&nbsp;·&nbsp;
						<strong>Batches:</strong> <span id="cdti-stat-batches">0</span>
					</div>

					<button id="cdti-start-btn" class="button button-primary"><?php esc_html_e( 'Start import →', 'culture-community' ); ?></button>
					<button id="cdti-stop-btn" class="button" style="display:none;margin-left:8px;"><?php esc_html_e( 'Stop', 'culture-community' ); ?></button>
					<span class="spinner" id="cdti-spinner" style="float:none;vertical-align:middle;margin-left:4px;"></span>
					<div id="cdti-log" style="display:none;margin-top:12px;max-height:280px;overflow-y:auto;border:1px solid #c3c4c7;border-radius:3px;padding:8px 12px;background:#fafafa;font-size:12px;font-family:monospace;"></div>

					<hr style="margin:20px 0;border-color:#c3c4c7;">

					<h3 style="margin:0 0 6px;"><?php esc_html_e( 'Background Job', 'culture-community' ); ?></h3>
					<p class="description"><?php esc_html_e( 'Runs TMDB import on the server via WP Cron — continues even after you close this tab. Paste your CRON_SECRET above first, then click Run in Background.', 'culture-community' ); ?></p>

					<div id="cdti-bg-status-row" style="margin:10px 0;padding:8px 12px;background:#f0f0f1;border:1px solid #c3c4c7;border-radius:3px;font-size:13px;display:none;">
						<strong><?php esc_html_e( 'Status:', 'culture-community' ); ?></strong> <span id="cdti-bg-status-label">&mdash;</span>
						&nbsp;·&nbsp; <strong><?php esc_html_e( 'Created:', 'culture-community' ); ?></strong> <span id="cdti-bg-created">0</span>
						&nbsp;·&nbsp; <strong><?php esc_html_e( 'Tagged:', 'culture-community' ); ?></strong> <span id="cdti-bg-tagged">0</span>
						&nbsp;·&nbsp; <strong><?php esc_html_e( 'Batches:', 'culture-community' ); ?></strong> <span id="cdti-bg-batches">0</span>
					</div>

					<button id="cdti-bg-start-btn" class="button button-primary"><?php esc_html_e( 'Run in Background →', 'culture-community' ); ?></button>
					<button id="cdti-bg-pause-btn" class="button" style="display:none;margin-left:8px;"><?php esc_html_e( 'Pause', 'culture-community' ); ?></button>
					<button id="cdti-bg-resume-btn" class="button button-primary" style="display:none;margin-left:8px;"><?php esc_html_e( 'Resume →', 'culture-community' ); ?></button>
					<span class="spinner" id="cdti-bg-spinner" style="float:none;vertical-align:middle;margin-left:4px;"></span>
					<div id="cdti-bg-log" style="display:none;margin-top:12px;max-height:200px;overflow-y:auto;border:1px solid #c3c4c7;border-radius:3px;padding:8px 12px;background:#fafafa;font-size:12px;font-family:monospace;"></div>
				</div>
			</div><!-- #tab-tmdb -->

			<?php /* ── TAB: WIKIPEDIA SEEDER ── */ ?>
			<div id="tab-seeder" class="cdt-tab-pane">
				<div class="cdt-panel">
					<h2><?php esc_html_e( 'Wikipedia Seeder', 'culture-community' ); ?></h2>
					<p class="description">
						<?php esc_html_e( 'Seed directory entries from Wikipedia categories or a manual title list. Each entry is created as a draft (pending review) with the Wikipedia intro as its content, the Wikipedia thumbnail as its cover, and all infobox fields (director, year, genre, etc.) populated from Wikidata. Genre is automatically saved to the directory genre taxonomy.', 'culture-community' ); ?>
					</p>

					<table class="form-table cdt-form-table">
						<tr>
							<th><label for="cdw-entry-type"><?php esc_html_e( 'Entry type', 'culture-community' ); ?></label></th>
							<td>
								<select id="cdw-entry-type">
									<?php
									$dir_types      = get_terms( array( 'taxonomy' => 'culture_dir_type', 'hide_empty' => false ) );
									$default_type   = 'film'; // most common use-case; JS overrides with sessionStorage if set
									if ( is_array( $dir_types ) ) {
										foreach ( $dir_types as $t ) {
											$sel = selected( $t->slug, $default_type, false );
											echo '<option value="' . esc_attr( $t->slug ) . '"' . $sel . '>' . esc_html( $t->name ) . '</option>';
										}
									}
									?>
								</select>
								<script>
								(function(){
									var saved = '';
									try { saved = sessionStorage.getItem('cdw_entry_type') || ''; } catch(e){}
									if (saved) {
										var sel = document.getElementById('cdw-entry-type');
										if (sel) {
											for (var i = 0; i < sel.options.length; i++) {
												if (sel.options[i].value === saved) { sel.selectedIndex = i; break; }
											}
										}
									}
									var el = document.getElementById('cdw-entry-type');
									if (el) el.addEventListener('change', function(){
										try { sessionStorage.setItem('cdw_entry_type', this.value); } catch(e){}
									});
								}());
								</script>
							</td>
						</tr>
						<tr>
							<th><label for="cdw-tax-culture_dir_genre"><?php esc_html_e( 'Genre', 'culture-community' ); ?></label></th>
							<td>
								<input type="text" id="cdw-tax-culture_dir_genre" class="cdw-extra-tax regular-text" placeholder="<?php esc_attr_e( 'e.g. silent film, drama', 'culture-community' ); ?>">
								<p class="description"><?php esc_html_e( 'Comma-separated. Applied to all entries in this batch. Leave blank to skip genre.', 'culture-community' ); ?></p>
								<script>
								(function(){
									var inp = document.getElementById('cdw-tax-culture_dir_genre');
									if (!inp) return;
									try { var v = sessionStorage.getItem('cdw_genre'); if (v) inp.value = v; } catch(e){}
									inp.addEventListener('input', function(){
										try { sessionStorage.setItem('cdw_genre', this.value); } catch(e){}
									});
								}());
								</script>
							</td>
						</tr>
						<tr>
							<th><label for="cdw-tax-culture_interest"><?php esc_html_e( 'Interests', 'culture-community' ); ?></label></th>
							<td>
								<input type="text" id="cdw-tax-culture_interest" class="cdw-extra-tax regular-text" placeholder="<?php esc_attr_e( 'e.g. music, culture', 'culture-community' ); ?>">
								<p class="description"><?php esc_html_e( 'Comma-separated. Applied to all entries in this batch.', 'culture-community' ); ?></p>
							</td>
						</tr>
						<tr>
							<th><label><?php esc_html_e( 'Source', 'culture-community' ); ?></label></th>
							<td>
								<label><input type="radio" name="cdw-source" value="category" checked> Wikipedia Category</label>
								&nbsp;&nbsp;
								<label><input type="radio" name="cdw-source" value="manual"> Manual title list</label>
							</td>
						</tr>
						<tr id="cdw-row-category">
							<th><label for="cdw-category"><?php esc_html_e( 'Category slug', 'culture-community' ); ?></label></th>
							<td>
								<input type="text" id="cdw-category" class="regular-text" placeholder="e.g. Nigerian_films  or  Category:Afrobeats_musicians">
								<p class="description"><?php esc_html_e( 'The "Category:…" prefix is optional — it will be added automatically.', 'culture-community' ); ?></p>
							</td>
						</tr>
						<tr id="cdw-row-recursive">
							<th></th>
							<td>
								<label><input type="checkbox" id="cdw-recursive"> <?php esc_html_e( 'Crawl subcategories (recursive)', 'culture-community' ); ?></label>
								<p class="description"><?php esc_html_e( 'Use for umbrella categories like "Indie pop albums by American artists" that contain subcategories rather than direct article members. Crawls up to 3 levels deep.', 'culture-community' ); ?></p>
							</td>
						</tr>
						<tr id="cdw-row-manual" style="display:none;">
							<th><label for="cdw-manual-titles"><?php esc_html_e( 'Titles', 'culture-community' ); ?></label></th>
							<td>
								<textarea id="cdw-manual-titles" class="large-text" rows="6" placeholder="One Wikipedia article title per line"></textarea>
							</td>
						</tr>
					</table>

					<button id="cdw-fetch-btn" class="button button-secondary"><?php esc_html_e( 'Fetch article list →', 'culture-community' ); ?></button>
					<span class="spinner" id="cdw-fetch-spinner" style="float:none;vertical-align:middle;margin-left:4px;"></span>
					<div id="cdw-fetch-result" class="cdt-result" style="display:none;"></div>
					<div id="cdw-recursive-progress" style="display:none;margin-top:8px;padding:8px 10px;background:#f0f0f1;border:1px solid #c3c4c7;border-radius:3px;font-size:13px;"></div>

					<div id="cdw-seed-panel" style="display:none;margin-top:20px;">
						<div id="cdw-checklist" style="max-height:280px;overflow-y:auto;border:1px solid #c3c4c7;border-radius:3px;padding:8px 12px;margin-bottom:12px;background:#fafafa;font-size:13px;"></div>
						<div style="margin-bottom:10px;">
							<label><input type="checkbox" id="cdw-check-all"> <?php esc_html_e( 'Select / deselect all', 'culture-community' ); ?></label>
						</div>
						<div style="margin-bottom:10px;">
							<label><input type="checkbox" id="cdw-skip-existing" checked> <?php esc_html_e( 'Skip already-imported entries (uncheck to re-process / update existing)', 'culture-community' ); ?></label>
						</div>
						<div id="cdws-progress" style="margin:6px 0;font-size:13px;display:none;">
							<span id="cdws-seeded">0</span> seeded &middot; <span id="cdws-skipped">0</span> skipped &middot; <span id="cdws-offset">0</span>/<span id="cdws-total">0</span>
						</div>
						<button id="cdw-seed-btn" class="button button-primary"><?php esc_html_e( 'Seed selected →', 'culture-community' ); ?></button>
						<span class="spinner" id="cdws-spinner" style="float:none;vertical-align:middle;margin-left:4px;"></span>
						<button id="cdws-stop-btn" class="button" style="display:none;color:#a00;border-color:#a00;"><?php esc_html_e( 'Stop', 'culture-community' ); ?></button>
						<div id="cdws-log" style="display:none;margin-top:10px;max-height:220px;overflow-y:auto;background:#f6f7f7;border:1px solid #c3c4c7;border-radius:3px;padding:8px;font-size:12px;font-family:monospace;white-space:pre-wrap;"></div>
					</div>
				</div>
			</div><!-- #tab-seeder -->

		</div>

		<script>
		(function($) {
			var ajaxUrl = '<?php echo esc_js( admin_url( 'admin-ajax.php' ) ); ?>';
			var nonce   = '<?php echo esc_js( $nonce ); ?>';

			/* ── Tab navigation ── */
			(function() {
				var $nav   = $('#cdt-tab-nav');
				var $panes = $('.cdt-tab-pane');

				function activate(hash) {
					if (!hash || !$(hash).hasClass('cdt-tab-pane')) hash = '#tab-backfill';
					$nav.find('.nav-tab').removeClass('nav-tab-active');
					$nav.find('[href="' + hash + '"]').addClass('nav-tab-active');
					$panes.hide();
					$(hash).show();
					try { sessionStorage.setItem('cdt_active_tab', hash); } catch(e) {}
				}

				var init;
				try { init = sessionStorage.getItem('cdt_active_tab'); } catch(e) {}
				if (window.location.hash && $(window.location.hash).hasClass('cdt-tab-pane')) {
					init = window.location.hash;
				}
				activate(init || '#tab-backfill');

				$nav.on('click', '.nav-tab', function(e) {
					e.preventDefault();
					var hash = $(this).attr('href');
					activate(hash);
					if (history.replaceState) history.replaceState(null, '', hash);
				});
			}());

			/* ── Wikipedia Backfill ── */
			(function() {
				var running = false;
				var currentBatch = 0;
				var totalProcessed = 0;
				var totalUpdated = 0;
				var retryMode = false;
				var reenrichMode = false;

				function log(text, isError) {
					var $log = $('#cdwb-log').show();
					var color = isError ? '#d63638' : '#3c434a';
					$log.append('<div style="color:' + color + ';">' + $('<span>').text(text).html() + '</div>');
					$log.scrollTop($log[0].scrollHeight);
				}

				function tick() {
					if (!running) return;

					$.post(ajaxUrl, {
						action:        'culture_dir_wiki_backfill',
						nonce:         nonce,
						batch:         currentBatch,
						overwrite:     $('#cdwb-overwrite').is(':checked') ? '1' : '',
						retry_failed:  retryMode ? '1' : '',
						reenrich:      reenrichMode ? '1' : '',
					})
					.done(function(res) {
						if (!running) return;

						if (!res.success) {
							log('Error: ' + (res.data && res.data.message ? res.data.message : 'unknown'), true);
							stop();
							return;
						}

						var d = res.data;
						totalProcessed += d.processed;
						totalUpdated   += d.updated;
						currentBatch++;

						(d.results || []).forEach(function(r) {
							var suffix = r.found
								? (r.changes && r.changes.length ? ' → updated: ' + r.changes.join(', ') : ' → no changes needed')
								: ' → not found on Wikipedia';
							log((r.found ? '✓' : '–') + ' ' + r.title + suffix);
						});

						log('Batch ' + currentBatch + ': ' + d.processed + ' processed, ' + d.updated + ' updated. ' + (d.total - (currentBatch * 5)) + ' remaining.');

						if (d.done) {
							log('Done — ' + totalProcessed + ' entries processed, ' + totalUpdated + ' updated.', false);
							stop();
							setTimeout(function() { location.reload(); }, 2000);
							return;
						}

						setTimeout(tick, 400);
					})
					.fail(function() {
						log('Request failed — stopping.', true);
						stop();
					});
				}

				function stop() {
					running = false;
					$('#cdwb-start-btn, #cdwb-retry-btn, #cdwb-reenrich-btn').prop('disabled', false);
					$('#cdwb-stop-btn').hide();
					$('#cdwb-spinner').hide();
				}

				function start(isRetry, isReenrich) {
					running = true;
					retryMode   = !!isRetry;
					reenrichMode = !!isReenrich;
					currentBatch = 0;
					totalProcessed = 0;
					totalUpdated = 0;
					$('#cdwb-start-btn, #cdwb-retry-btn, #cdwb-reenrich-btn').prop('disabled', true);
					$('#cdwb-stop-btn').show();
					$('#cdwb-spinner').show();
					$('#cdwb-log').empty().show();
					if (isRetry)    log('Retrying not-found entries with improved subtitle search…');
					if (isReenrich) log('Re-enriching all matched entries — rewriting content with full Wikipedia text…');
					tick();
				}

				$('#cdwb-start-btn').on('click', function() { start(false, false); });
				$('#cdwb-retry-btn').on('click', function() { start(true, false); });
				$('#cdwb-reenrich-btn').on('click', function() { start(false, true); });

				$('#cdwb-stop-btn').on('click', function() {
					log('Stopped by user.');
					stop();
				});
			}());

			/* ── Audit: clear bad Wikipedia matches ── */
			$('#cdwb-audit-btn').on('click', function() {
				var $btn     = $(this);
				var $spinner = $('#cdwb-audit-spinner');
				var $log     = $('#cdwb-audit-log');

				$btn.prop('disabled', true);
				$spinner.show();
				$log.empty().show().append('<div>Scanning all enriched entries…</div>');

				$.post(ajaxurl, {
					action: 'culture_dir_wiki_audit',
					nonce:  '<?php echo esc_js( wp_create_nonce( 'culture_dir_tools' ) ); ?>',
				})
				.done(function(res) {
					$spinner.hide();
					$btn.prop('disabled', false);
					if (!res.success) {
						$log.append('<div style="color:red;">Error: ' + (res.data || 'Unknown error') + '</div>');
						return;
					}
					var d = res.data;
					$log.append('<div><strong>' + d.checked + '</strong> entries checked, <strong>' + d.cleared + '</strong> bad matches cleared.</div>');
					if (d.entries && d.entries.length) {
						$log.append('<div style="margin-top:6px;color:#8a2d10;font-weight:600;">Cleared entries (will be re-processed on next backfill):</div>');
						$.each(d.entries, function(i, e) {
							$log.append('<div>✕ ' + $('<span>').text(e.title).html() + ' <span style="color:#999;">(was: ' + $('<span>').text(e.wiki_was).html() + ')</span></div>');
						});
					} else {
						$log.append('<div style="color:green;">No bad matches found — all stored Wikipedia titles look correct.</div>');
					}
					if (d.cleared > 0) {
						$log.append('<div style="margin-top:8px;">Run <strong>Start backfill</strong> to re-enrich the cleared entries.</div>');
					}
				})
				.fail(function() {
					$spinner.hide();
					$btn.prop('disabled', false);
					$log.append('<div style="color:red;">Request failed.</div>');
				});
			});

			/* ── Refetch Pending ── */
			(function() {
				var running = false;
				var currentBatch = 0;
				var totalProcessed = 0;
				var totalUpdated = 0;
				var grandTotal = parseInt($('#cdrp-total-count').text(), 10) || 0;

				function log(text, isError) {
					var $log = $('#cdrp-log').show();
					var color = isError ? '#d63638' : '#3c434a';
					$log.append('<div style="color:' + color + ';">' + $('<span>').text(text).html() + '</div>');
					$log.scrollTop($log[0].scrollHeight);
				}

				function updateProgress(processed, remaining) {
					var done = grandTotal - remaining;
					$('#cdrp-done-count').text(done);
					$('#cdrp-remaining-label').text(remaining + ' entries still need fetching');
					if (grandTotal > 0) {
						var pct = Math.round(done / grandTotal * 100);
						$('#cdrp-pct').text(pct + '%');
						$('#cdrp-fill').css('width', pct + '%');
					}
				}

				function tick() {
					if (!running) return;

					$.post(ajaxUrl, {
						action:            'culture_dir_wiki_refetch_pending',
						nonce:             nonce,
						batch:             currentBatch,
						publish_on_success: $('#cdrp-publish').is(':checked') ? '1' : '',
					})
					.done(function(res) {
						if (!running) return;
						if (!res.success) {
							log('Error: ' + (res.data && res.data.message ? res.data.message : 'unknown'), true);
							stop(); return;
						}
						var d = res.data;
						totalProcessed += d.processed;
						totalUpdated   += d.updated;
						currentBatch++;

						(d.results || []).forEach(function(r) {
							var suffix = r.found
								? (r.changes && r.changes.length ? ' → ' + r.changes.join(', ') : ' → no new content')
								: ' → not found on Wikipedia';
							log((r.found ? '✓' : '–') + ' ' + r.title + suffix);
						});

						updateProgress(totalProcessed, d.remaining);
						log('Batch ' + currentBatch + ': ' + d.processed + ' processed, ' + d.updated + ' matched. ' + d.remaining + ' remaining.');

						if (d.done) {
							log('Done — ' + totalProcessed + ' processed, ' + totalUpdated + ' matched and enriched.', false);
							stop();
							setTimeout(function() { location.reload(); }, 2500);
							return;
						}
						setTimeout(tick, 400);
					})
					.fail(function() { log('Request failed — stopping.', true); stop(); });
				}

				function stop() {
					running = false;
					$('#cdrp-start-btn').prop('disabled', false);
					$('#cdrp-stop-btn').hide();
					$('#cdrp-spinner').hide();
				}

				$('#cdrp-start-btn').on('click', function() {
					running = true;
					currentBatch = 0;
					totalProcessed = 0;
					totalUpdated = 0;
					$(this).prop('disabled', true);
					$('#cdrp-stop-btn').show();
					$('#cdrp-spinner').show();
					$('#cdrp-log').empty().hide();
					tick();
				});

				$('#cdrp-stop-btn').on('click', function() { stop(); });
			}());

			/* ── Infobox Backfill ── */
			(function() {
				var running = false;
				var currentBatch = 0;
				var totalProcessed = 0;
				var totalUpdated = 0;

				function log(text, isError) {
					var $log = $('#cdif-log').show();
					var color = isError ? '#d63638' : '#3c434a';
					$log.append('<div style="color:' + color + ';">' + $('<span>').text(text).html() + '</div>');
					$log.scrollTop($log[0].scrollHeight);
				}

				function tick() {
					if (!running) return;
					$.post(ajaxUrl, {
						action:    'culture_dir_wiki_infobox_fill',
						nonce:     nonce,
						batch:     currentBatch,
						overwrite: $('#cdif-overwrite').is(':checked') ? '1' : '',
					})
					.done(function(res) {
						if (!running) return;
						if (!res.success) {
							log('Error: ' + (res.data && res.data.message ? res.data.message : 'unknown'), true);
							stop();
							return;
						}
						var d = res.data;
						totalProcessed += d.processed;
						totalUpdated   += d.updated;
						currentBatch++;

						(d.results || []).forEach(function(r) {
							log((r.found ? '✓' : '–') + ' ' + r.title + ' — ' + (r.msg || ''));
						});

						log('Batch ' + currentBatch + ': ' + d.processed + ' processed, ' + d.updated + ' updated.');

						if (d.done) {
							log('Done — ' + totalProcessed + ' checked, ' + totalUpdated + ' infoboxes saved.', false);
							stop();
							return;
						}
						setTimeout(tick, 400);
					})
					.fail(function() { log('Request failed — stopping.', true); stop(); });
				}

				function stop() {
					running = false;
					$('#cdif-start-btn').prop('disabled', false);
					$('#cdif-stop-btn').hide();
					$('#cdif-spinner').hide();
				}

				$('#cdif-start-btn').on('click', function() {
					running = true;
					currentBatch = 0;
					totalProcessed = 0;
					totalUpdated = 0;
					$('#cdif-start-btn').prop('disabled', true);
					$('#cdif-stop-btn').show();
					$('#cdif-spinner').show();
					$('#cdif-log').empty().show();
					tick();
				});

				$('#cdif-stop-btn').on('click', function() { log('Stopped by user.'); stop(); });
			}());

			/* ── Title Cleanup ── */
			$('#cdt-title-cleanup-btn').on('click', function() {
				var $btn     = $(this).prop('disabled', true);
				var $spinner = $('#cdt-title-cleanup-spinner').show();
				var $log     = $('#cdt-title-cleanup-log').empty().show().append('<div>Scanning seeded entries…</div>');

				$.post(ajaxUrl, {
					action: 'culture_dir_wiki_title_cleanup',
					nonce:  nonce,
				})
				.done(function(res) {
					$spinner.hide();
					$btn.prop('disabled', false);
					if (!res.success) {
						$log.append('<div style="color:red;">Error: ' + (res.data && res.data.message ? res.data.message : 'unknown') + '</div>');
						return;
					}
					var d = res.data;
					$log.append('<div><strong>' + d.checked + '</strong> entries checked, <strong>' + d.updated + '</strong> titles cleaned.</div>');
					if (d.entries && d.entries.length) {
						$.each(d.entries, function(i, e) {
							$log.append('<div>✓ ' + $('<span>').text(e.old).html() + ' → <em>' + $('<span>').text(e.new).html() + '</em></div>');
						});
					} else {
						$log.append('<div style="color:green;">No disambiguation suffixes found — all titles already clean.</div>');
					}
				})
				.fail(function() {
					$spinner.hide();
					$btn.prop('disabled', false);
					$log.append('<div style="color:red;">Request failed.</div>');
				});
			});

			/* ── Wikipedia Seeder ── */
			$('input[name="cdw-source"]').on('change', function() {
				var v = $(this).val();
				$('#cdw-row-category').toggle(v === 'category');
				$('#cdw-row-recursive').toggle(v === 'category');
				$('#cdw-row-manual').toggle(v === 'manual');
			});

			/* Shared helper: populate the checklist and show the seed panel. */
			function cdwShowChecklist(titles, summaryHtml) {
				$('#cdw-fetch-result').html(summaryHtml).show();
				var $list = $('#cdw-checklist').empty();
				titles.forEach(function(t) {
					$list.append(
						'<label style="display:block;padding:3px 0;"><input type="checkbox" class="cdw-title-cb" value="' +
						$('<span>').text(t).html().replace(/"/g, '&quot;') +
						'" checked> ' + $('<span>').text(t).html() + '</label>'
					);
				});
				$('#cdw-seed-panel').show();
			}

			$('#cdw-fetch-btn').on('click', function() {
				var source    = $('input[name="cdw-source"]:checked').val();
				var category  = $('#cdw-category').val().trim();
				var manual    = $('#cdw-manual-titles').val().trim();
				var recursive = source === 'category' && $('#cdw-recursive').is(':checked');

				if (source === 'category' && !category) { alert('Enter a Wikipedia category slug.'); return; }
				if (source === 'manual'   && !manual)   { alert('Enter at least one title.'); return; }

				var $btn  = $(this).prop('disabled', true);
				var $sp   = $('#cdw-fetch-spinner').show();
				var $res  = $('#cdw-fetch-result').hide().html('');
				var $prog = $('#cdw-recursive-progress').hide().html('');
				$('#cdw-seed-panel').hide();

				/* ── Simple (non-recursive) fetch ── */
				if (!recursive) {
					$.post(ajaxUrl, {
						action:   'culture_dir_wiki_fetch',
						nonce:    nonce,
						source:   source,
						category: category,
						titles:   manual,
					})
					.done(function(r) {
						if (!r.success) {
							$res.html('<div class="notice notice-error inline"><p>' + $('<span>').text(r.data.message).html() + '</p></div>').show();
							return;
						}
						var d       = r.data;
						var titles  = d.titles || [];
						var skipped = d.skipped || 0;

						if (!titles.length) {
							$res.html('<div class="notice notice-warning inline"><p>No new articles found (all ' + d.total + ' already in directory).</p></div>').show();
							return;
						}

						cdwShowChecklist(
							titles,
							'<p class="description">' + titles.length + ' new article(s) found' +
							(skipped ? ' · ' + skipped + ' already in directory (skipped)' : '') + '.</p>'
						);
					})
					.fail(function() { $res.html('<div class="notice notice-error inline"><p>Request failed.</p></div>').show(); })
					.always(function() { $btn.prop('disabled', false); $sp.hide(); });
					return;
				}

				/* ── Recursive subcategory crawl ── */
				// Queue items: { category: string, cmcontinue: string, depth: int }
				var queue      = [{category: category, cmcontinue: '', depth: 0}];
				var allTitles  = [];              // ordered, for display
				var titleSet   = {};             // for fast dedup
				var visitedCats = {};            // prevent loops
				var catsProcessed = 0;
				var stopped    = false;
				var MAX_DEPTH  = 3;
				var MAX_TITLES = 3000;

				$sp.show();
				$prog.show();

				function updateProgress() {
					$prog.html(
						'<strong>Crawling:</strong> ' + catsProcessed + ' categor' + (catsProcessed === 1 ? 'y' : 'ies') +
						' scanned · ' + allTitles.length + ' articles found · ' + queue.length + ' remaining in queue…'
					);
				}

				function finish() {
					stopped = true;
					$btn.prop('disabled', false);
					$sp.hide();

					if (!allTitles.length) {
						$res.html('<div class="notice notice-warning inline"><p>No articles found in this category or its subcategories.</p></div>').show();
						$prog.hide();
						return;
					}

					$prog.html(
						'<strong>Done.</strong> Crawled ' + catsProcessed + ' subcategor' + (catsProcessed === 1 ? 'y' : 'ies') +
						', found ' + allTitles.length + ' article' + (allTitles.length === 1 ? '' : 's') + '.'
					);

					cdwShowChecklist(
						allTitles,
						'<p class="description"><strong>' + allTitles.length + ' article(s) found</strong> across ' + catsProcessed + ' subcategories.</p>'
					);
				}

				function step() {
					if (stopped || !queue.length || allTitles.length >= MAX_TITLES) {
						finish();
						return;
					}

					var item = queue.shift();
					var catKey = item.category.toLowerCase();

					// Skip if already visited (loop prevention)
					if (item.cmcontinue === '' && visitedCats[catKey]) {
						step();
						return;
					}
					if (item.cmcontinue === '') {
						visitedCats[catKey] = true;
						catsProcessed++;
					}

					updateProgress();

					$.post(ajaxUrl, {
						action:     'culture_dir_wiki_fetch',
						nonce:      nonce,
						source:     'category',
						category:   item.category,
						recursive:  '1',
						cmcontinue: item.cmcontinue,
					})
					.done(function(r) {
						if (stopped) return;

						if (r.success) {
							var d = r.data;

							// Accumulate titles (dedup)
							(d.titles || []).forEach(function(t) {
								var key = t.toLowerCase();
								if (!titleSet[key] && allTitles.length < MAX_TITLES) {
									titleSet[key] = true;
									allTitles.push(t);
								}
							});

							// Pagination: if more pages exist for this category, re-queue it
							if (d.continue) {
								queue.unshift({category: item.category, cmcontinue: d.continue, depth: item.depth});
							}

							// Enqueue subcategories (up to MAX_DEPTH)
							if (item.depth < MAX_DEPTH) {
								(d.subcategories || []).forEach(function(subcat) {
									var sk = subcat.toLowerCase();
									if (!visitedCats[sk]) {
										queue.push({category: subcat, cmcontinue: '', depth: item.depth + 1});
									}
								});
							}
						}
						// Silently skip errors on subcategories; don't abort the crawl

						// 300 ms between requests — stay within Wikipedia's rate limits
						setTimeout(step, 300);
					})
					.fail(function() {
						if (!stopped) setTimeout(step, 500); // retry delay on network error
					});
				}

				step();
			});

			$('#cdw-check-all').on('change', function() {
				$('.cdw-title-cb').prop('checked', $(this).is(':checked'));
			});

			/* ── TMDB Import ── */
			(function() {
				var running = false;
				var cmcontinue = '';
				var totalCreated = 0;
				var totalTagged  = 0;
				var totalSkipped = 0;
				var batches      = 0;

				// Restore saved secret from sessionStorage (never localStorage — survives only this tab)
				try {
					var saved = sessionStorage.getItem('cdti_cron_secret');
					if (saved) $('#cdti-cron-secret').val(saved);
				} catch(e) {}

				function log(text, isError) {
					var $log = $('#cdti-log').show();
					var color = isError ? '#d63638' : '#3c434a';
					$log.append('<div style="color:' + color + ';">' + $('<span>').text(text).html() + '</div>');
					$log.scrollTop($log[0].scrollHeight);
				}

				function updateStats() {
					$('#cdti-stats').show();
					$('#cdti-stat-created').text(totalCreated);
					$('#cdti-stat-tagged').text(totalTagged);
					$('#cdti-stat-skipped').text(totalSkipped);
					$('#cdti-stat-batches').text(batches);
				}

				function stop(isDone) {
					running = false;
					$('#cdti-start-btn').prop('disabled', false);
					$('#cdti-stop-btn').hide();
					$('#cdti-spinner').hide();
					if (isDone) {
						log('✓ Import complete — ' + totalCreated + ' created, ' + totalTagged + ' tagged, ' + totalSkipped + ' skipped across ' + batches + ' batches.');
					}
				}

				function tick() {
					if (!running) return;

					var secret = $('#cdti-cron-secret').val().trim();
					try { sessionStorage.setItem('cdti_cron_secret', secret); } catch(e) {}

					$.post(ajaxUrl, {
						action:      'culture_dir_tmdb_import',
						nonce:       nonce,
						category:    $('#cdti-category').val().trim(),
						genre_slugs: $('#cdti-genre-slugs').val().trim(),
						entry_type:  $('#cdti-entry-type').val(),
						batch_size:  $('#cdti-batch-size').val(),
						cmcontinue:  cmcontinue,
						cron_secret: secret,
					})
					.done(function(res) {
						if (!running) return;

						if (!res.success) {
							log('Error: ' + (res.data && res.data.message ? res.data.message : 'unknown'), true);
							stop(false);
							return;
						}

						var d = res.data;
						batches++;
						totalCreated += (d.created || 0);
						totalTagged  += (d.tagged  || 0);
						totalSkipped += (d.skipped || 0);
						cmcontinue    = d.cmcontinue || '';

						updateStats();
						log('Batch ' + batches + ': +' + d.created + ' created, +' + d.tagged + ' tagged, ' + d.skipped + ' skipped (total ' + d.total + ' titles this batch)' + (d.done ? ' — DONE' : ''));

						if (d.done) {
							stop(true);
							return;
						}

						// 500ms between batches — be polite to Wikipedia + TMDB
						setTimeout(tick, 500);
					})
					.fail(function() {
						log('Request failed — stopping.', true);
						stop(false);
					});
				}

				$('#cdti-start-btn').on('click', function() {
					var category = $('#cdti-category').val().trim();
					var secret   = $('#cdti-cron-secret').val().trim();

					if (!category) { alert('Enter a Wikipedia category slug.'); return; }
					if (!secret)   { alert('Enter your CRON_SECRET.'); return; }

					running      = true;
					cmcontinue   = '';
					totalCreated = 0;
					totalTagged  = 0;
					totalSkipped = 0;
					batches      = 0;

					$('#cdti-start-btn').prop('disabled', true);
					$('#cdti-stop-btn').show();
					$('#cdti-spinner').show();
					$('#cdti-log').empty().show();
					$('#cdti-stats').show();
					updateStats();
					tick();
				});

				$('#cdti-stop-btn').on('click', function() {
					log('Stopped by user after ' + batches + ' batches.');
					stop(false);
				});
			}());

			/* ── Background Jobs (Backfill + TMDB) ── */
			(function() {
				var POLL_INTERVAL = 3000; // ms between status polls
				var timers = { backfill: null, tmdb: null, seed: null };
				var logOffsets = { backfill: 0, tmdb: 0, seed: 0 };

				function bgLog(prefix, text, isError) {
					var $log = $('#' + prefix + '-bg-log').show();
					var color = isError ? '#d63638' : '#3c434a';
					$log.append('<div style="color:' + color + ';">' + $('<span>').text(text).html() + '</div>');
					$log.scrollTop($log[0].scrollHeight);
				}

				function updateStatusRow(prefix, state) {
					var $row = $('#' + prefix + '-bg-status-row').show();
					var p    = state.progress || {};
					$('#' + prefix + '-bg-status-label').text(state.status || '—');

					if (prefix === 'cdwb') {
						$('#cdwb-bg-processed').text(p.processed || 0);
						$('#cdwb-bg-updated').text(p.updated || 0);
						$('#cdwb-bg-batches').text(p.batches || 0);
					} else if (prefix === 'cdws') {
						$('#cdws-bg-seeded').text(p.seeded || 0);
						$('#cdws-bg-skipped').text(p.skipped || 0);
						$('#cdws-bg-batches').text(p.batches || 0);
					} else {
						$('#cdti-bg-created').text(p.created || 0);
						$('#cdti-bg-tagged').text(p.tagged || 0);
						$('#cdti-bg-batches').text(p.batches || 0);
					}
				}

				function setRunningUI(prefix, running) {
					if (prefix === 'cdwb') {
						$('#cdwb-bg-start-btn, #cdwb-bg-retry-btn').prop('disabled', running);
						$('#cdwb-bg-pause-btn').toggle(running);
						$('#cdwb-bg-resume-btn').hide();
						$('#cdwb-bg-spinner').toggle(running);
					} else if (prefix === 'cdws') {
						$('#cdw-seed-btn').prop('disabled', running);
						$('#cdws-bg-pause-btn').toggle(running);
						$('#cdws-bg-resume-btn').hide();
						$('#cdws-bg-reset-btn').toggle(running);
						$('#cdws-bg-spinner').toggle(running);
					} else {
						$('#cdti-bg-start-btn').prop('disabled', running);
						$('#cdti-bg-pause-btn').toggle(running);
						$('#cdti-bg-resume-btn').hide();
						$('#cdti-bg-spinner').toggle(running);
					}
				}

				function setPausedUI(prefix) {
					if (prefix === 'cdwb') {
						$('#cdwb-bg-start-btn, #cdwb-bg-retry-btn').prop('disabled', false);
						$('#cdwb-bg-pause-btn').hide();
						$('#cdwb-bg-resume-btn').show();
						$('#cdwb-bg-spinner').hide();
					} else if (prefix === 'cdws') {
						$('#cdw-seed-btn').prop('disabled', false);
						$('#cdws-bg-pause-btn').hide();
						$('#cdws-bg-resume-btn').show();
						$('#cdws-bg-reset-btn').show();
						$('#cdws-bg-spinner').hide();
					} else {
						$('#cdti-bg-start-btn').prop('disabled', false);
						$('#cdti-bg-pause-btn').hide();
						$('#cdti-bg-resume-btn').show();
						$('#cdti-bg-spinner').hide();
					}
				}

				function setIdleUI(prefix) {
					if (prefix === 'cdwb') {
						$('#cdwb-bg-start-btn, #cdwb-bg-retry-btn').prop('disabled', false);
						$('#cdwb-bg-pause-btn, #cdwb-bg-resume-btn').hide();
						$('#cdwb-bg-spinner').hide();
					} else if (prefix === 'cdws') {
						$('#cdw-seed-btn').prop('disabled', false);
						$('#cdws-bg-pause-btn, #cdws-bg-resume-btn, #cdws-bg-reset-btn').hide();
						$('#cdws-bg-spinner').hide();
					} else {
						$('#cdti-bg-start-btn').prop('disabled', false);
						$('#cdti-bg-pause-btn, #cdti-bg-resume-btn').hide();
						$('#cdti-bg-spinner').hide();
					}
				}

				function pollStatus(jobKey, prefix) {
					$.post(ajaxUrl, {
						action:    'culture_dir_bg_status',
						nonce:     nonce,
						job_key:   jobKey,
						log_since: logOffsets[jobKey],
					})
					.done(function(res) {
						if (!res || !res.success) return;
						var state = res.data;
						updateStatusRow(prefix, state);

						(state.log || []).forEach(function(line) {
							bgLog(prefix, line, line.indexOf('ERROR') === 0 || line.indexOf('EXCEPTION') === 0);
						});
						logOffsets[jobKey] += (state.log || []).length;

						if (state.status === 'running') {
							setRunningUI(prefix, true);
							scheduleNextPoll(jobKey, prefix);
						} else if (state.status === 'paused') {
							setPausedUI(prefix);
						} else {
							setIdleUI(prefix);
							if (state.status === 'done') {
								bgLog(prefix, '✓ Job complete.');
							} else if (state.status === 'failed') {
								bgLog(prefix, 'Job failed: ' + (state.error || 'unknown'), true);
							}
						}
					});
				}

				function scheduleNextPoll(jobKey, prefix) {
					timers[jobKey] = setTimeout(function() { pollStatus(jobKey, prefix); }, POLL_INTERVAL);
				}

				// JS-driven batching: runs one batch directly then recurses.
				function runNextBatch(jobKey, prefix) {
					if (timers[jobKey]) { clearTimeout(timers[jobKey]); timers[jobKey] = null; }
					$.post(ajaxUrl, {
						action:    'culture_dir_bg_tick_direct',
						nonce:     nonce,
						job_key:   jobKey,
						log_since: logOffsets[jobKey],
					})
					.done(function(res) {
						if (!res || !res.success) return;
						var d = res.data;
						(d.log || []).forEach(function(line) {
							bgLog(prefix, line, line.indexOf('ERROR') === 0 || line.indexOf('EXCEPTION') === 0);
						});
						logOffsets[jobKey] += (d.log || []).length;
						if (d.progress) updateStatusRow(prefix, { status: d.status, progress: d.progress });

						if (d.locked) {
							// Another request is mid-batch; retry after a short wait.
							timers[jobKey] = setTimeout(function() { runNextBatch(jobKey, prefix); }, 1000);
						} else if (d.status === 'running') {
							runNextBatch(jobKey, prefix);
						} else {
							setIdleUI(prefix);
							if (d.status === 'done') {
								bgLog(prefix, '✓ Job complete.');
							} else if (d.status === 'paused') {
								setPausedUI(prefix);
							} else if (d.status === 'failed') {
								bgLog(prefix, 'Job failed: ' + (d.error || 'unknown'), true);
							}
						}
					})
					.fail(function() {
						// Network error — retry after a short delay.
						timers[jobKey] = setTimeout(function() { runNextBatch(jobKey, prefix); }, 3000);
					});
				}

				function startBgJob(jobKey, prefix, params) {
					logOffsets[jobKey] = 0;
					$('#' + prefix + '-bg-log').empty().show();
					$('#' + prefix + '-bg-status-row').show();
					setRunningUI(prefix, true);

					$.post(ajaxUrl, {
						action:  'culture_dir_bg_start',
						nonce:   nonce,
						job_key: jobKey,
						params:  params,
					})
					.done(function(res) {
						if (!res || !res.success) {
							var msg = res && res.data && res.data.message ? res.data.message : 'Failed to start job.';
							bgLog(prefix, msg, true);
							setIdleUI(prefix);
							return;
						}
						bgLog(prefix, 'Job started.');
						runNextBatch(jobKey, prefix);
					})
					.fail(function() {
						bgLog(prefix, 'Request failed.', true);
						setIdleUI(prefix);
					});
				}

				function pauseBgJob(jobKey, prefix) {
					if (timers[jobKey]) { clearTimeout(timers[jobKey]); timers[jobKey] = null; }
					$.post(ajaxUrl, { action: 'culture_dir_bg_stop', nonce: nonce, job_key: jobKey });
					setPausedUI(prefix);
					bgLog(prefix, 'Pause requested — current batch will finish before stopping.');
				}

				/* ── Backfill background buttons ── */
				$('#cdwb-bg-start-btn').on('click', function() {
					startBgJob('backfill', 'cdwb', {
						batch_size: 5,
						overwrite:  $('#cdwb-overwrite').is(':checked') ? '1' : '',
					});
				});
				$('#cdwb-bg-retry-btn').on('click', function() {
					startBgJob('backfill', 'cdwb', {
						batch_size:   5,
						retry_failed: '1',
					});
				});
				$('#cdwb-bg-pause-btn').on('click',  function() { pauseBgJob('backfill', 'cdwb'); });
				$('#cdwb-bg-resume-btn').on('click', function() {
					logOffsets.backfill = 0;
					// Resume = re-start the cron tick (the job is still 'paused' in DB, so just start fresh)
					startBgJob('backfill', 'cdwb', {
						batch_size: 5,
						overwrite:  $('#cdwb-overwrite').is(':checked') ? '1' : '',
					});
				});

				/* ── TMDB background buttons ── */
				$('#cdti-bg-start-btn').on('click', function() {
					var category = $('#cdti-category').val().trim();
					var secret   = $('#cdti-cron-secret').val().trim();
					if (!category) { alert('Enter a Wikipedia category slug.'); return; }
					if (!secret)   { alert('Enter your CRON_SECRET.'); return; }
					try { sessionStorage.setItem('cdti_cron_secret', secret); } catch(e) {}

					startBgJob('tmdb', 'cdti', {
						category:    category,
						genre_slugs: $('#cdti-genre-slugs').val().trim(),
						entry_type:  $('#cdti-entry-type').val(),
						batch_size:  $('#cdti-batch-size').val(),
						cron_secret: secret,
					});
				});
				$('#cdti-bg-pause-btn').on('click',  function() { pauseBgJob('tmdb', 'cdti'); });
				$('#cdti-bg-resume-btn').on('click', function() {
					var category = $('#cdti-category').val().trim();
					var secret   = $('#cdti-cron-secret').val().trim();
					if (!category || !secret) { alert('Re-enter category and CRON_SECRET to resume.'); return; }
					startBgJob('tmdb', 'cdti', {
						category:    category,
						genre_slugs: $('#cdti-genre-slugs').val().trim(),
						entry_type:  $('#cdti-entry-type').val(),
						batch_size:  $('#cdti-batch-size').val(),
						cron_secret: secret,
					});
				});

				/* ── Seeder (simple stateless batching) ── */
				var seedStopped   = false;
				var seedTitles    = [];
				var seedEntryType = '';
				var seedExtra     = {};
				var seedSkip      = true;
				var seedSeeded    = 0;
				var seedSkippedCt = 0;
				var seedRunId     = 0; // incremented on every new run; stale callbacks check this

				function seedLog(msg, isErr) {
					var $log = $('#cdws-log');
					var line = $('<div>').text(msg);
					if (isErr) line.css('color', '#a00');
					$log.append(line);
					$log[0].scrollTop = $log[0].scrollHeight;
				}

				function runSeedBatch(offset, runId) {
					if (seedStopped || runId !== seedRunId) {
						if (runId === seedRunId) {
							$('#cdw-seed-btn').prop('disabled', false);
							$('#cdws-stop-btn').prop('disabled', false).text('Stop').hide();
							$('#cdws-spinner').hide();
							seedLog('Stopped.');
						}
						return;
					}
					var batchSize   = 5;
					var batchTitles = seedTitles.slice(offset, offset + batchSize);
					$.post(ajaxUrl, {
						action:        'culture_dir_seed_batch',
						nonce:         nonce,
						titles:        batchTitles,
						total_count:   seedTitles.length,
						offset:        offset,
						batch_size:    batchSize,
						entry_type:    seedEntryType,
						extra_terms:   seedExtra,
						skip_existing: seedSkip ? '1' : '',
					})
					.done(function(res) {
						if (runId !== seedRunId) return; // stale callback — discard
						if (!res || !res.success) {
							seedLog('Error: ' + (res && res.data && res.data.message ? res.data.message : 'Request failed.'), true);
							$('#cdw-seed-btn').prop('disabled', false);
							$('#cdws-stop-btn').hide();
							$('#cdws-spinner').hide();
							return;
						}
						var d = res.data;
						seedSeeded    += (d.seeded  || 0);
						seedSkippedCt += (d.skipped || 0);
						$('#cdws-seeded').text(seedSeeded);
						$('#cdws-skipped').text(seedSkippedCt);
						$('#cdws-offset').text(d.offset || 0);
						$('#cdws-total').text(d.total || 0);
						(d.results || []).forEach(function(r) {
							seedLog((r.success ? '✓ ' : '– ') + r.title);
						});
						if (d.done) {
							seedLog('Done — ' + seedSeeded + ' seeded, ' + seedSkippedCt + ' skipped.');
							$('#cdw-seed-btn').prop('disabled', false);
							$('#cdws-stop-btn').hide();
							$('#cdws-spinner').hide();
						} else {
							runSeedBatch(d.offset, runId);
						}
					})
					.fail(function() {
						if (runId !== seedRunId) return;
						seedLog('Network error — retrying in 3 s…');
						setTimeout(function() { runSeedBatch(offset, runId); }, 3000);
					});
				}

				$('#cdw-seed-btn').on('click', function() {
					seedTitles = [];
					$('.cdw-title-cb:checked').each(function() { seedTitles.push($(this).val()); });
					if (!seedTitles.length) { alert('Select at least one article.'); return; }

					seedEntryType = $('#cdw-entry-type').val();
					seedExtra     = {};
					$('.cdw-extra-tax').each(function() {
						var tax = $(this).attr('id').replace('cdw-tax-', '');
						var val = $(this).val().trim();
						if (val) seedExtra[tax] = val;
					});
					seedSkip      = $('#cdw-skip-existing').is(':checked');
					seedStopped   = false;
					seedSeeded    = 0;
					seedSkippedCt = 0;
					seedRunId++;

					$('#cdws-log').empty().show();
					$('#cdws-progress').show();
					$('#cdws-seeded').text(0);
					$('#cdws-skipped').text(0);
					$('#cdws-offset').text(0);
					$('#cdws-total').text(seedTitles.length);
					$('#cdw-seed-btn').prop('disabled', true);
					$('#cdws-stop-btn').prop('disabled', false).text('Stop').show();
					$('#cdws-spinner').show();

					runSeedBatch(0, seedRunId);
				});

				$('#cdws-stop-btn').on('click', function() {
					seedStopped = true;
					$(this).prop('disabled', true).text('Stopping…');
				});

				/* ── Auto-load job status on page load (backfill + TMDB only) ── */
				(function checkOnLoad() {
					[{ key: 'backfill', prefix: 'cdwb' }, { key: 'tmdb', prefix: 'cdti' }].forEach(function(j) {
						$.post(ajaxUrl, { action: 'culture_dir_bg_status', nonce: nonce, job_key: j.key, log_since: 0 })
						.done(function(res) {
							if (!res || !res.success) return;
							var state = res.data;
							if (!state || state.status === 'idle') return;
							updateStatusRow(j.prefix, state);
							$('#' + j.prefix + '-bg-status-row').show();
							$('#' + j.prefix + '-bg-log').show();
							(state.log || []).forEach(function(line) {
								bgLog(j.prefix, line, line.indexOf('ERROR') === 0 || line.indexOf('EXCEPTION') === 0);
							});
							logOffsets[j.key] = (state.log || []).length;
							if (state.status === 'running') {
								setRunningUI(j.prefix, true);
								runNextBatch(j.key, j.prefix);
							} else if (state.status === 'paused') {
								setPausedUI(j.prefix);
							}
							setTimeout(function() {
								var el = document.getElementById(j.prefix + '-bg-status-row');
								if (el) el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
							}, 300);
						});
					});
				}());
			}());

			// ── Community review template-type backfill ──
			$('#cdrbt-run-btn').on('click', function() {
				var $btn = $(this).prop('disabled', true);
				var $sp  = $('#cdrbt-spinner').show();
				var $res = $('#cdrbt-result').hide().html('');

				$.post(ajaxUrl, { action: 'culture_backfill_review_types', nonce: nonce })
				.done(function(r) {
					if (!r.success) {
						$res.html('<div class="notice notice-error inline"><p>' + $('<span>').text(r.data && r.data.message ? r.data.message : 'Unknown error.').html() + '</p></div>').show();
						$btn.prop('disabled', false);
						return;
					}
					var d = r.data;
					var html = '<div class="notice notice-success inline"><p><strong>' + d.backfilled + ' review(s) updated.</strong></p>';
					if (d.counts) {
						html += '<ul style="margin:4px 0 0 16px;list-style:disc;font-size:13px;">';
						$.each(d.counts, function(type, count) { html += '<li>' + count + ' × ' + type + '</li>'; });
						html += '</ul>';
					}
					html += '</div>';
					$res.html(html).show();
					setTimeout(function() { location.reload(); }, 2500);
				})
				.fail(function() {
					$res.html('<div class="notice notice-error inline"><p>Request failed.</p></div>').show();
					$btn.prop('disabled', false);
				})
				.always(function() { $sp.hide(); });
			});

		}(jQuery));
		</script>
		<?php
	}

	// ── Inline CSS ────────────────────────────────────────────────────────────

	private static function inline_css() {
		return '
		.cdt-wrap h1 { margin-bottom: 8px; }
		/* Tab panes: hidden by default; JS shows the active one */
		.cdt-tab-pane { display: none; padding-top: 20px; }
		.cdt-panel {
			background: #fff;
			border: 1px solid #c3c4c7;
			border-radius: 3px;
			padding: 24px 28px;
			margin-bottom: 24px;
			max-width: 900px;
		}
		.cdt-panel h2 { margin-top: 0; padding-top: 0; border: none; }
		.cdt-progress-block { margin: 16px 0 24px; }
		.cdt-progress-label { font-size: 13px; margin-bottom: 8px; }
		.cdt-pct { margin-left: 8px; color: #646970; }
		.cdt-progress-bar {
			height: 12px;
			background: #f0f0f0;
			border-radius: 6px;
			overflow: hidden;
			border: 1px solid #dcdcde;
		}
		.cdt-progress-fill {
			height: 100%;
			background: linear-gradient(90deg, #00a32a, #72aee6);
			border-radius: 6px;
			transition: width 0.4s;
		}
		.cdt-remaining-list { color: #646970; font-size: 12px; }
		.cdt-form-table th { width: 160px; }
		.cdt-result { margin-top: 16px; }
		.cdt-result ul { margin: 4px 0 0 16px; list-style: disc; font-size: 13px; }
		';
	}
}
