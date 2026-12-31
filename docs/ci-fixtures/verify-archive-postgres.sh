#!/usr/bin/env bash
set -euo pipefail
# Run on local disposable PostgreSQL only, never point at a real service.
cd "$(dirname "$0")/../.."
pgbin=${NVCHESS_TEST_PG_BIN:-$(pg_config --bindir)}
test -x "$pgbin/initdb"
work=$(mktemp -d /tmp/nvchess-archive-pg.XXXXXX)
umask 077
mkdir "$work/socket"
trap '"$pgbin/pg_ctl" -D "$work/data" -m fast stop >/dev/null 2>&1 || true; rm -rf -- "$work"' EXIT
"$pgbin/initdb" -D "$work/data" -A trust --no-locale -U debian >/dev/null
"$pgbin/pg_ctl" -D "$work/data" -l "$work/log" -o "-c listen_addresses= -c unix_socket_directories=$work/socket -p 54481" start >/dev/null
for testcase in archive-postgres archive-ingestion-postgres; do
 "$pgbin/createdb" -h "$work/socket" -p 54481 -U debian nvchess_archive_test
 NVCHESS_ARCHIVE_TEST_SOCKET="$work/socket" npm test -- --runInBand "lib/__tests__/$testcase.test.ts"
 "$pgbin/dropdb" -h "$work/socket" -p 54481 -U debian nvchess_archive_test
done
"$pgbin/createdb" -h "$work/socket" -p 54481 -U debian nvchess_archive_test
NVCHESS_ARCHIVE_TEST_SOCKET="$work/socket" node docs/ci-fixtures/archive-query-audit.mjs
