# Contributing to NVChess

NVChess is an accessibility-first chess broadcast application. Keep changes small, test keyboard and screen-reader behavior, and describe concrete reproduction steps. Never include account tokens, private database URLs, identifiable private data, or proprietary source/fixtures in issues, commits, or tests. Use lawful synthetic fixtures for automated checks.

Use Node 22, `npm ci`, `npx next typegen`, `npm run typecheck`, `npm test -- --testPathIgnorePatterns=lib/__tests__/live.test.ts` and `npm run build`. The last step may depend on upstream fetching in the legacy code; use the separately qualified offline CI approach when available. Live provider smoke tests are explicit and rate-limited, not part of public PR CI. Do not use production credentials or trigger production deployments from feature branches.

Contributions to the original application must be compatible with GPL-3.0-or-later. Identify third-party and copied/adapted source with exact upstream revision, copyright and license; do not add code or assets without appropriate rights. Preserve existing attributions. Real-device VoiceOver/JAWS/NVDA testing is required before accessibility claims.
