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

# Exercise actual generated Next routes with only local authored/permissive fixtures.
export NVCHESS_SYNTHETIC_BROWSER=1
node node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 3839 > /tmp/nvchess-offline-next.log 2>&1 &
server=$!
trap 'kill "$server" 2>/dev/null || true' EXIT
for attempt in $(seq 1 60); do
  if ! kill -0 "$server" 2>/dev/null; then cat /tmp/nvchess-offline-next.log; exit 1; fi
  if curl -fsS -A 'Mozilla/5.0' http://127.0.0.1:3839/ >/dev/null; then break; fi
  sleep 1
done
node docs/ci-fixtures/browser-smoke.mjs
node docs/ci-fixtures/catalogue-browser.mjs
node docs/ci-fixtures/brand-status-empty-browser.mjs
node docs/ci-fixtures/mobile-navigation-voiceover-browser.mjs
node docs/ci-fixtures/native-mobile-game-browser.mjs
node docs/ci-fixtures/artwork-cors-browser.mjs
node docs/ci-fixtures/catalogue-receipt-browser.mjs
NVCHESS_EXPECT_SETTLED=1 NVCHESS_ENGINE_REPRO_RECEIPT="$PWD/test-results/nvchess-native-mobile-game/engine-iteration.json" node docs/ci-fixtures/engine-multipv-reproduction.mjs

node docs/ci-fixtures/palette-contrast.mjs
node docs/ci-fixtures/tournament-information-browser.mjs
node docs/ci-fixtures/plyresults-030-browser.mjs
node docs/ci-fixtures/chesscom-source-aware-browser.mjs
