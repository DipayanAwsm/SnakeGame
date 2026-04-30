# Play Store Folder Structure

This folder keeps all release materials in one place.

## Folders

- `playstore/assets/`
  - `app-icon-512.png` (Play Console app icon)
  - `app-icon-1024.png` (master icon source)
  - `feature-graphic-1024x500.png`
  - `screenshots/` (upload-ready screenshot files)

- `playstore/metadata/`
  - `store-listing.en-US.md` (short/full description template)

- `playstore/release/`
  - `build-release.sh` (build + sync + release AAB)
  - `PLAYSTORE_CHECKLIST.md`
  - `key.properties.example`
  - `SIGNING_SETUP.md`

## Fast Release Commands

1. Generate store assets:
   ```bash
   npm run playstore:assets
   ```
2. Apply app logo to Android launcher icons:
   ```bash
   npm run android:apply-logo
   ```
3. Build signed-ready AAB pipeline:
   ```bash
   npm run playstore:build
   ```

## Optional Dependency

`npm run playstore:assets` uses Python Pillow (`PIL`) to generate PNG assets.
