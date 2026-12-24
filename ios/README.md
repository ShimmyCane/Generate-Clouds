# Generate Clouds on an iPhone or iPad

The app is the web page from this repository inside a small native shell (`App.swift`). It opens without a network; live weather and map tiles need one.

## Install with Sideloadly

1. Download `GenerateClouds-<version>.ipa` from the repository's **Releases** page.
2. Open [Sideloadly](https://sideloadly.io) on a computer, plug in the phone, drag the `.ipa` in, type your Apple ID and press Start.
3. On the phone: Settings → General → VPN & Device Management → trust your Apple ID. On iOS 16 and later also turn on Settings → Privacy & Security → Developer Mode.

With a free Apple ID the app stops opening after 7 days; install it again with Sideloadly (your settings stay if you do not delete the app).

## New builds

- A new **major** version (2 → 3) on `main` builds and publishes a release by itself (`.github/workflows/ios.yml`).
- Any other time: GitHub → Actions → **iOS app** → Run workflow (on `main`). It replaces the `.ipa` of the current version's release.
- On a Mac with Xcode: `bash ios/build.sh`, then take the file from `dist/`.

The app carries its own copy of the page: a change to the page reaches the phone only with a new build.

## Files

| File | What it is |
|---|---|
| `build.sh` | copies the page, compiles the shell, makes the icon, packs the `.ipa` |
| `App.swift` | full-screen web view; saving through the share sheet; location; motion sensors; links open in Safari |
| `Info.plist` | app name, identifier, the permission questions |
| `icon.jpg` | a picture the page drew (cumulus) |
