#!/usr/bin/env bash
# All the tests of the iOS build and its workflow. No GitHub and no Mac needed:  bash ios/tests/run.sh
# (uses git, jq, python3, perl and ruby, which the GitHub Linux runners have).
set -uo pipefail
cd "$(dirname "$0")" || exit 1
status=0
for test in test_*.sh; do
  echo "== $test"
  bash "$test" || { echo "== $test FAILED"; status=1; }
done
[ "$status" = 0 ] && echo "All tests passed."
exit "$status"
