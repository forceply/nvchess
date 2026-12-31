# Probe provider artwork transport
## Objective
Determine whether the actual protected Vercel beta environment can retrieve the publicly supplied Lichess signed tournament thumbnail using an ordinary credential-free GET. This is a temporary protected-beta-only diagnostic, not an approved production image proxy.
## Constraints
- Exact stored broadcast identity, fixed single test event and exact signed public URL shape; no user-supplied arbitrary URL, redirect, cookies, browser identity spoofing, challenge bypass, or additional upstream catalogue fetch.
- Bounded time, size and format; reject challenges, explicit restrictive CORP, private responses, malformed images and non-success statuses.
- No permanent storage, cache, database write, client-side integration or production/main rollout. If origin test fails, do not ship a proxy. If it succeeds, review provider permission and production rate limits before any user-facing change.
