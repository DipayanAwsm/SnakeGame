# Neon Snake Rush (Capacitor + Android)

Complete mobile Snake game with campaign levels, retention loops, and monetization hooks.

## Features

- Classic Snake core loop with mobile swipe + on-screen buttons
- 15 campaign levels + 1 hidden secret level
- Level progression lock/unlock system
- Dynamic difficulty scaling (speed, obstacles, traps, mazes)
- Rare golden food (5x points)
- Power-ups: slow motion, shield, magnet
- Pause/resume flow
- High score + persistent profile saved in local storage
- Daily reward streak system
- Achievement system
- Shop with skins + coin economy
- Ad placements: banner, interstitial, rewarded hooks
- IAP hooks: remove ads, premium skins (RevenueCat plugin style)
- Lightweight canvas rendering suitable for lower-end Android devices

## Project Structure

- `index.html` - screens, HUD, controls, overlays
- `style.css` - responsive mobile-first dark/neon UI
- `game.js` - game engine, level logic, retention systems, ad/IAP service wrappers
- `assets/` - optional media assets (kept light)
- `assets/logo.svg` - game logo used in app header and branding
- `scripts/` - build and Play Store asset generation scripts
- `playstore/` - store assets, metadata templates, and release checklist
- `capacitor.config.ts` - Capacitor app config
- `package.json` - scripts and dependencies

## Quick Start (Web Preview)

1. Install dependencies:
   ```bash
   npm install
   ```
2. Start local server:
   ```bash
   npm run dev
   ```
3. Open `http://localhost:5173`

## Build Web Assets for Android

```bash
npm run build
```

This copies the deployable web files into `dist/` (Capacitor `webDir`).

## Capacitor Android Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Add Android platform:
   ```bash
   npm run cap:add:android
   ```
3. Sync web + plugins:
   ```bash
   npm run cap:sync
   ```
4. Open Android Studio:
   ```bash
   npm run cap:open
   ```

## AdMob Integration

### 1) Update ad unit IDs

Edit `game.js` and replace placeholder IDs in `CONFIG.admob`:

- `androidBannerId`
- `androidInterstitialId`
- `androidRewardedId`

Set `isTesting: false` only for production release.

### 2) Set AdMob App ID in Android

In Android Studio project (`android/app/src/main/AndroidManifest.xml`), add/update:

```xml
<meta-data
    android:name="com.google.android.gms.ads.APPLICATION_ID"
    android:value="ca-app-pub-XXXXXXXXXXXXXXXX~YYYYYYYYYY" />
```

### 3) Test ads before release

- Use Google test device IDs
- Verify banner/interstitial/rewarded behavior in native build

## In-App Purchase Integration (Optional)

Current code includes purchase hooks that work with a Capacitor purchase plugin pattern.

Recommended path: RevenueCat + Google Play Billing.

### 1) Create products in Play Console

- `snake.remove_ads` (non-consumable)
- `snake.premium_skins` (non-consumable)

### 2) Configure RevenueCat

- Create app and connect Play Store
- Import products
- Copy Android public SDK key

### 3) Update IDs in `game.js`

Edit `CONFIG.iap`:

- `revenueCatApiKeyAndroid`
- `removeAdsProductId`
- `premiumSkinsProductId`

### 4) Validate purchase flow on internal testing track

- Buy remove-ads product
- Buy premium-skins product
- Test restore purchases button

## Build APK / AAB

### Debug APK

```bash
npm run android:debug
```

Output typically in `android/app/build/outputs/apk/debug/`.

### Release AAB (Play Store)

```bash
npm run android:release
```

Output typically in `android/app/build/outputs/bundle/release/`.

Use Android Studio to configure signing (`Build > Generate Signed Bundle/APK`) if needed.

## Play Store Release Structure

- `playstore/assets/` - app icon, feature graphic, screenshots folder
- `playstore/metadata/` - store listing text template
- `playstore/release/` - release script + checklist + signing template
- `playstore/release/SIGNING_SETUP.md` - keystore and release-signing setup

### Generate Play Store assets

```bash
npm run playstore:assets
```

### Apply logo to Android launcher icons

```bash
npm run android:apply-logo
```

### Build Play Store AAB pipeline

```bash
npm run playstore:build
```

## Play Store Deployment Checklist

1. Create application in Google Play Console
2. Set package name to match `appId` in `capacitor.config.ts`
3. Upload signed AAB
4. Fill store listing (title, description, screenshots, feature graphic)
5. Upload privacy policy URL
6. Complete Data safety form (ads + purchases + local storage usage)
7. Set content rating and pricing
8. Push to internal testing, then production

## Performance Notes (<50MB target)

- Game uses Canvas + generated audio (no large media files)
- Keep `assets/` compact and compressed
- Avoid oversized textures and long audio tracks
- Trap updates are throttled for low-end device stability

## Hidden Mechanics Included

- Golden food spawn (rare score spike)
- Secret level unlock via input pattern: `up, up, down, down, left, right, left, right`
- Daily rewards for returning users
- Achievement rewards for progression targets
- Rewarded ad choices for extra life / bonus coins
