#!/usr/bin/env bash
set -euo pipefail
# Run inside an isolated network namespace. Packages must already be installed.
# No deployment artifacts from this fixture build may be published.
cd "$(dirname "$0")/../.."
: "${NVCHESS_OFFLINE_CI:?run only inside an explicitly isolated CI verification environment}"
export NEXT_TELEMETRY_DISABLED=1
export NEXT_FONT_GOOGLE_MOCKED_RESPONSES="$PWD/docs/ci-fixtures/font-responses.cjs"
# Reserved local unreachable endpoint; prevent fallback to local developer DB.
export DATABASE_URL='postgresql://ci_fixture:ci_fixture@127.0.0.1:1/ci_fixture'
unset NEON_DATABASE_URL CRON_SECRET VERCEL_TOKEN PGHOST PGPORT PGDATABASE PGUSER PGPASSWORD
npm exec --offline -- next typegen
npm run typecheck
npm test -- --runInBand --testPathIgnorePatterns=lib/__tests__/live.test.ts
npm run build
