#!/usr/bin/env bash
set -euo pipefail

case ${1:-} in
  --preflight|--hosted) mode=$1 ;;
  *) echo 'Pass --preflight or --hosted.' >&2; exit 64 ;;
esac

repository=https://github.com/eaglevisiondigital/championlife.git
main=34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b
candidate=a5b87829c01e40ed2e0c8955ee72bc6d404d1a83
pr_merge=f903b4fcc6ea66f0794dee67a2474eb773dc0eb0
origin=https://6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app
dashboard="$origin/staff-outreach-registration.html"

test "$(git rev-parse HEAD)" = "$candidate"
refs=$(git ls-remote "$repository" refs/heads/main \
  refs/pull/181/head refs/pull/181/merge)
printf '%s\n' "$refs"
test "$(awk '$2 == "refs/heads/main" {print $1}' <<< "$refs")" = "$main"
test "$(awk '$2 == "refs/pull/181/head" {print $1}' <<< "$refs")" = "$candidate"
test "$(awk '$2 == "refs/pull/181/merge" {print $1}' <<< "$refs")" = "$pr_merge"

test -x "${CHROME_EXECUTABLE:-/usr/bin/chromium}"
(cd tools/backend-tests && node --input-type=module -e 'await import("playwright")')
runner=$(mktemp tools/backend-tests/.r15-2-hosted-dashboard.XXXXXX.mjs)
trap 'rm -f "$runner"' EXIT

node --input-type=module - "$runner" "$origin" <<'NODE'
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';

const [destination, origin] = process.argv.slice(2);
const source = readFileSync('tools/backend-tests/sowgo-hosted-dashboard.browser.mjs', 'utf8');
const pin = "const hostedOrigin = 'https://6b0c22ecd8ca064a7ef8eff5--championlifechurch.netlify.app';";
const sections = source.split(pin);
assert.equal(sections.length, 2, 'expected the original immutable origin exactly once');
writeFileSync(destination, sections.join(`const hostedOrigin = ${JSON.stringify(origin)};`));
NODE
node --check "$runner"
printf 'Prepared exact-head Chromium harness for %s\n' "$origin"

if [[ $mode == --preflight ]]; then
  printf 'Network boundary: GET %s awaits exact-host authorization and runner allowlist readback.\n' "$dashboard"
  exit 0
fi

set +e
http_code=$(curl --silent --show-error --max-time 20 --output /dev/null \
  --write-out '%{http_code}' "$dashboard")
curl_exit=$?
set -e
printf 'GET %s HTTP %s curl_exit=%s\n' "$dashboard" "$http_code" "$curl_exit"
test "$curl_exit" -eq 0
test "$http_code" = 200

export CHROME_EXECUTABLE=${CHROME_EXECUTABLE:-/usr/bin/chromium}
node "$runner"
