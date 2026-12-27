# Temporary direct broadcast feeds (historical workaround)

This describes the temporary direct-only mode. Neon is now the primary broadcast store, with direct provider feeds available as a fallback. See [Caching and Refresh Architecture](caching-architecture.md) for the current pipeline.

During the workaround, NVChess tournament lists and details came from Lichess and Chess.com.
Neither the homepage, future page, archive, API endpoints, refresh button nor
Vercel cron calls Neon. The older Neon code and database are left intact for
later investigation.

- Lichess official feed: https://lichess.org/api/broadcast?nb=100 (maximum 100).
- Additional active broadcasts and recent past previews:
  https://lichess.org/api/broadcast/top?page=1.
- Individual Lichess broadcasts: https://lichess.org/api/broadcast/{id}
  to fetch their full rounds even when only a top-page preview is listed.
- Chess.com: existing Chess.com event API integration, deduplicated against Lichess.
- In-memory and Next fetch cache TTL: approximately 90 seconds; manual Refresh
  bypasses upstream caching with GET /api/broadcasts?force=1.
- Archive: limited to recent tournaments returned in direct provider feeds.
  It will not reproduce the full historical Neon archive.
- Meta: source lichess+chesscom-direct with no Neon hash.
- Daily Vercel cron still runs, but only fetches direct data; no DB write.
- No database credentials were changed and existing Neon data was not deleted.

Lichess unauthenticated API calls may be rate-limited. Restoring Neon later will
require a code change to restore the old database-backed routes.
