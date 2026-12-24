#!/usr/bin/env bash
# The gate (ios/decide.sh): which runs build, which publish.
. "$(dirname "$0")/lib.sh"

# A small repository of its own, holding the two scripts the gate needs.
repo="$TMP/repo"
mkdir -p "$repo/ios" "$repo/js" "$repo/css" "$repo/research" "$TMP/bin"
cp "$REPO_ROOT"/ios/decide.sh "$REPO_ROOT"/ios/version.sh "$repo/ios/"
echo "  GC.VERSION = '2.0.0';" > "$repo/js/core.js"
echo body > "$repo/css/a.css"
echo code > "$repo/js/a.js"
git -C "$repo" init -q
commit() { git -C "$repo" add -A; git -C "$repo" commit -qm change; }
head_now() { git -C "$repo" rev-parse HEAD; }
commit

# A stand-in for gh: it runs the gate's own --jq filter over a made-up list of releases.
cat > "$TMP/bin/gh" <<'SH'
#!/usr/bin/env bash
echo "$*" >> "$GH_CALLS"
[ -z "${FAKE_GH_FAIL:-}" ] || { echo "HTTP 500" >&2; exit 1; }
while [ "$1" != --jq ]; do shift; done
jq -r "$2" <<< "$FAKE_RELEASES"
SH
chmod +x "$TMP/bin/gh"
export GH_CALLS="$TMP/gh_calls"

# gate EVENT REF BEFORE: "build publish replace" as the workflow would receive them, or "error".
gate() {
  : > "$TMP/output"
  (cd "$TMP" && PATH="$TMP/bin:$PATH" EVENT="$1" REF="$2" BEFORE="$3" AFTER="$(head_now)" REPO=owner/name \
    GITHUB_OUTPUT="$TMP/output" bash "$repo/ios/decide.sh" > "$TMP/log" 2>&1) || { echo error; return 0; }
  grep -E '^(build|publish|replace)=' "$TMP/output" | cut -d= -f2 | tr '\n' ' ' | sed 's/ $//'
}
# change FILE: one commit that touches FILE
change() { mkdir -p "$(dirname "$repo/$1")"; echo "more" >> "$repo/$1"; commit; }
# push_of FILE: the gate's answer to a push to main that changes FILE
push_of() { local before; before="$(head_now)"; change "$1"; gate push refs/heads/main "$before"; }

released='[{"tag_name":"v2.0.0","draft":false}]'
none='[]'
zeros=0000000000000000000000000000000000000000
gone=1234567890123456789012345678901234567890

export FAKE_RELEASES="$released"
# What counts as a change to the app.
for file in index.html sky.html css/a.css js/a.js js/phenomena/b.js ios/App.swift .github/workflows/ios.yml; do
  check "push changing $file, version released: build, no publish" "true false false" "$(push_of "$file")"
done
for file in research/notes.md research/js/x.js spec/ux.md todo.md CLAUDE.md notes/index.html tools/bake.py .github/workflows/other.yml; do
  check "push changing only $file: nothing" "false false false" "$(push_of "$file")"
done

export FAKE_RELEASES="$none"
check "push changing the app, no release: build and publish" "true true false" "$(push_of js/a.js)"
check "  it asked for this repository's releases" yes "$(has "api --paginate repos/owner/name/releases" "$GH_CALLS")"
check "push changing only notes, no release: nothing" "false false false" "$(push_of research/notes.md)"
export FAKE_RELEASES="$released"

before="$(head_now)"; change js/c.js; change research/notes.md
check "push of two commits, the app in the first: build" "true false false" "$(gate push refs/heads/main "$before")"
before="$(head_now)"; git -C "$repo" mv js/c.js research/c.js; commit
check "push moving a file out of js/: build" "true false false" "$(gate push refs/heads/main "$before")"
before="$(head_now)"; git -C "$repo" rm -q css/a.css; commit
check "push deleting an app file: build" "true false false" "$(gate push refs/heads/main "$before")"

# No commit to compare with: build, and the releases still decide about publishing.
change research/notes.md
check "first push (all zeros), version released: build only" "true false false" "$(gate push refs/heads/main $zeros)"
check "no 'before' at all: build only" "true false false" "$(gate push refs/heads/main '')"
check "force push, 'before' commit gone: build only" "true false false" "$(gate push refs/heads/main $gone)"
check "  and it says why" yes "$(has "force push" "$TMP/log")"
export FAKE_RELEASES="$none"
check "first push, no release: build and publish" "true true false" "$(gate push refs/heads/main $zeros)"
check "force push, no release: build and publish" "true true false" "$(gate push refs/heads/main $gone)"

# Other events.
: > "$GH_CALLS"
check "pull request: build, never publish (even with no release)" "true false false" "$(gate pull_request refs/pull/1/merge '')"
check "run by hand on main: build, publish, may replace" "true true true" "$(gate workflow_dispatch refs/heads/main '')"
export FAKE_RELEASES="$released"
check "run by hand on main, released: same" "true true true" "$(gate workflow_dispatch refs/heads/main '')"
check "run by hand on another branch: build only" "true false false" "$(gate workflow_dispatch refs/heads/work '')"
check "  none of these asked GitHub for releases" "" "$(cat "$GH_CALLS")"
check "push to another branch: never publish" "true false false" "$(gate push refs/heads/work $zeros)"
check "unknown event: stop" error "$(gate schedule refs/heads/main '')"

# Which releases count.
export FAKE_RELEASES='[{"tag_name":"v2.0.0","draft":true}]'
check "only a draft of this version: counts as not released" "true true false" "$(push_of js/a.js)"
export FAKE_RELEASES='[{"tag_name":"v12.0.0","draft":false},{"tag_name":"v2.0.0-old","draft":false},{"tag_name":"v2.0.01","draft":false}]'
check "look-alike tags do not count" "true true false" "$(push_of js/a.js)"
export FAKE_RELEASES="$released"
FAKE_GH_FAIL=1; export FAKE_GH_FAIL
check "releases cannot be read: stop, do not guess" error "$(push_of js/a.js)"
check "  and nothing was handed to the workflow" "" "$(cat "$TMP/output")"
unset FAKE_GH_FAIL

echo "  GC.VERSION = '2.0.1';" > "$repo/js/core.js"
check "a new patch version (not only a major one) publishes" "true true false" "$(push_of js/core.js.note)"
check "  the version is handed on" yes "$(has "version=2.0.1" "$TMP/output")"
echo "no version here" > "$repo/js/core.js"
check "no version in js/core.js: stop" error "$(push_of js/a.js)"

finish
