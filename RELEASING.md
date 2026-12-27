# Releasing NVChess

NVChess follows Semantic Versioning and **tag-gated production releases** (matching the ForcePly ecosystem release discipline):

1. **Preview / Experimental Branches:** Feature and migration branches (such as `release/v0.5.0-alpha.1-gigaboard`) deploy to preview/staging URLs only—never directly to production.
2. **Release Preparation:**
   - Verify `npx next typegen`, `npm run typecheck`, `npm test`, and `npm run build` locally on an isolated development host.
   - Complete NVDA and VoiceOver manual accessibility checks on preview.
   - Bump `package.json` version and add a `CHANGELOG.md` entry.
3. **Production Publication:**
   - Only pushing an immutable version tag matching `v*` (for example `v0.5.0` after alpha sign-off) triggers the production release workflow (`docs/release-workflow.yml`, moved to `.github/workflows/release.yml` once the repository is public and owner-approved).
   - Do **not** trigger hosted GitHub Actions while the repository remains private.
