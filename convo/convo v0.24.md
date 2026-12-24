# Generate Clouds — convo v0.24 (2026-12-24)

## Request
"This repo is great. Let's create lessons learned. I want to have a script that takes the contents of this repo and converts it into an ios app. For sideloadly. Also setup a workflow so that for every major change (lets call this V2) it will fire. test this with agents. merge"

## Built (2.0.0)
- `lessons.md`: lessons across the whole project.
- `ios/build.sh` makes `GenerateClouds-<version>.ipa`; `ios/App.swift` is the shell around the page; install steps in `ios/README.md`.
- `.github/workflows/ios.yml`: a release with the `.ipa` on each new major version; "Run workflow" at any time.
- Layout: controls keep clear of the notch and the rounded edges, upright and sideways.

## Choices made (to redirect if wanted)
1. "Major change" is read as the first number of the version (2, then 3). Other changes do not build by themselves.
2. The app carries its own copy of the page and does not update from the website.
3. The release is public, like the repository.
4. The name under the icon is "Clouds"; the icon is a cumulus the page drew.
5. The simulator check used in testing is not kept (test scripts stay out of the repo). It could run before every release.

## Tested
- Two agents: one reviewed the native code and workflow, one drove the packaged page as an iPhone. They found the permission method that would never be called and the settings button under the status bar; both fixed.
- On GitHub's Mac: built, and launched eight times in the iPhone simulator. The first picture, live weather, the map underfoot, settings saved between launches, location, motion permission and the share sheet worked.
- Seen once: on one of the eight launches both the location and the share sheet failed. Four logged launches straight after all passed, so the cause is not known. The app now falls back to the last known location.

## Not checked
A real iPhone or iPad, and Sideloadly itself.
