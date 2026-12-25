# shellcheck shell=bash disable=SC2034  # sourced by the tests, which use what is set here
# Shared by the tests in this folder: a test sources this, calls check, and ends with finish.
set -euo pipefail
REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
# Temporary repositories must not pick up this computer's git settings (signing, hooks, default names).
export GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_NOSYSTEM=1
export GIT_AUTHOR_NAME=test GIT_AUTHOR_EMAIL=test GIT_COMMITTER_NAME=test GIT_COMMITTER_EMAIL=test
failures=0

# check "what should happen" expected actual
check() {
  if [ "$2" = "$3" ]; then
    echo "  ok    $1"
  else
    echo "  FAIL  $1"; echo "        expected: $2"; echo "        got:      $3"
    failures=$((failures + 1))
  fi
}
# has TEXT FILE: yes or no
has() { if grep -qF -- "$1" "$2"; then echo yes; else echo no; fi; }
finish() { [ "$failures" = 0 ]; }
