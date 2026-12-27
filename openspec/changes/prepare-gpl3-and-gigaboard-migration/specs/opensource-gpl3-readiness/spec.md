## ADDED Requirements

### Requirement: Full git-history and working-tree secret hygiene audit
Before the repository visibility is changed to public, the entire git history across all refs and the current working tree SHALL be audited for leaked credentials, database connection strings (Neon/Postgres), Vercel tokens, cron secrets, `.env` files, private cookies, or private operational endpoints. If any sensitive material is discovered, credentials SHALL be rotated and history remediated before public release.

#### Scenario: Secret hygiene verified across history and working tree
- **WHEN** an automated secret scan and manual history review are executed across all git commits and tracked files
- **THEN** zero unredacted credentials, tokens, connection strings, or private operational secrets exist in the publishable git history, and the audit report is recorded for owner sign-off.

### Requirement: Upstream broadcast integration disclosure review
All broadcast integration modules and documentation (`lib/chesscom.ts`, `lib/broadcasts.ts`, `lib/directBroadcasts.ts`, `app/api/**`, `docs/features/chesscom-broadcasts.md`) SHALL be reviewed prior to publication to verify that no private session tokens, undocumented private credentials, or unsafe operational details are exposed, and that environment variables are documented via an example template without real values.

#### Scenario: Integration code and docs cleared for public visibility
- **WHEN** the broadcast API routes, client helpers, and feature docs are audited
- **THEN** every external configuration uses standard environment variables documented safely (e.g., `.env.example`) with zero hardcoded secrets or private operational metadata.

### Requirement: GPL-3.0-or-later licensing and third-party notices
The repository SHALL include a root `LICENSE` file containing the full GNU General Public License v3.0 text (`GPL-3.0-or-later`), update `package.json` license metadata accordingly, and provide a `THIRD_PARTY_NOTICES.md` file accurately attributing all bundled/vendored copyleft and permissive software (`@lichess-org/pgn-viewer`, `chessground`, `chessops`, `stockfish` WASM assets, and any added ForcePly MIT packages).

#### Scenario: License and attribution files verified
- **WHEN** a contributor or end user inspects the repository root and `package.json`
- **THEN** `GPL-3.0-or-later` licensing and complete third-party license notices are clearly present and consistent with all distributed browser assets.

### Requirement: Public source-code link, accurate About copy, and ForcePly attribution
The live web application SHALL expose a clear link to the public GPL-3.0 source repository in the footer (`app/Footer.tsx`) alongside light ForcePly ecosystem attribution, and `app/about/page.tsx` SHALL replace the outdated claim that neither major chess platform allows blind users to follow live tournaments with accurate, verifiable positioning describing NVChess's multi-source screen-reader-first workflow.

#### Scenario: Footer and About page reflect truthful open-source status
- **WHEN** a visitor loads the footer or `/about` page
- **THEN** the footer includes an accessible link to the public source repository and ForcePly ecosystem note, and `/about` makes no inaccurate exclusivity claims about Lichess or other platforms.

### Requirement: Public repository documentation and safe offline CI
`README.md` SHALL clearly state that NVChess is a free, open-source (`GPL-3.0-or-later`) ForcePly web application (not a supported reusable npm library), document local setup and accessibility testing expectations, and include `CONTRIBUTING.md` and `SECURITY.md`. A GitHub Actions CI workflow SHALL run `npm run typecheck`, `npm test`, and `npm run build` safely without requiring production secrets or live database access once the repository is public.

#### Scenario: Public CI workflow runs cleanly without secrets
- **WHEN** CI executes on a pull request or push to `main` after publication
- **THEN** typechecking, unit/regression tests, and production Next.js build succeed in a clean runner with no production credentials configured.

### Requirement: Explicit owner gate before visibility flip
No agent SHALL flip the GitHub repository visibility to public or trigger hosted GitHub Actions while the repository remains private; visibility change SHALL occur only after all Phase 1 checklist items pass and the owner grants explicit approval.

#### Scenario: Private-repo CI policy respected until owner sign-off
- **WHEN** Phase 1 preparation is completed locally on an isolated development host
- **THEN** all checks run locally without dispatching hosted GitHub CI, and a concise sign-off summary is delivered for the owner to authorize making the repository public.
