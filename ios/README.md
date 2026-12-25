# Generate Clouds on an iPhone or iPad

The app is the web page from this repository inside a small native shell (`App.swift`). It opens without a network; live weather and map tiles need one.

## Install with Sideloadly

1. Download `GenerateClouds-<version>.ipa` from the repository's **Releases** page.
2. Open [Sideloadly](https://sideloadly.io) on a computer, plug in the phone, drag the `.ipa` in, type your Apple ID and press Start.
3. On the phone: Settings → General → VPN & Device Management → trust your Apple ID. On iOS 16 and later also turn on Settings → Privacy & Security → Developer Mode.

With a free Apple ID the app stops opening after 7 days; install it again with Sideloadly (your settings stay if you do not delete the app).

## New builds

`.github/workflows/ios.yml` runs on GitHub:

- A merge to `main` that changes what goes into the app (`index.html`, `sky.html`, `css/`, `js/`, `ios/` or the workflow) is tested, built and started in an iPhone simulator. A merge of notes or research alone does nothing.
- The `.ipa` is always attached to that run: Actions → **iOS app** → the run → Artifacts (zipped; you need to be signed in).
- A **release** is published when the version in `js/core.js` has none yet. A merge without a new version leaves the release as it is.
- A pull request that touches those paths is tested and built, never published.
- By hand: Actions → **iOS app** → Run workflow. On `main` it also replaces the `.ipa` of the current version's release.
- The run keeps a screenshot from the simulator (`launch-check-…`). A warning "Launch check skipped" means the simulator was not available and the app was not tried.

On a Mac with Xcode: `bash ios/build.sh`, then take the file from `dist/`.

The app carries its own copy of the page: a change to the page reaches the phone only with a new build.

## Files

| File | What it is |
|---|---|
| `build.sh` | copies the page, compiles the shell, makes the icon, packs the `.ipa` |
| `App.swift` | full-screen web view; saving through the share sheet; location; motion sensors; links open in Safari |
| `Info.plist` | app name, identifier, the permission questions |
| `icon.jpg` | a picture the page drew (cumulus) |
| `version.sh` | reads the version from `js/core.js` |
| `decide.sh` | for the workflow: build? publish? |
| `publish.sh` | for the workflow: puts the `.ipa` on a release; overwrites only in a run started by hand |
| `smoke.sh` | starts the app in the simulator and checks that it stays running |
| `tests/` | tests of the above, the page copy and the workflow file: `bash ios/tests/run.sh` (no Mac needed) |
