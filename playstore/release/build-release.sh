#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT_DIR"

echo "[1/5] Ensuring Play Store assets exist..."
if [ ! -f "playstore/assets/app-icon-1024.png" ] || [ ! -f "playstore/assets/feature-graphic-1024x500.png" ]; then
  npm run playstore:assets
else
  echo "Using existing assets in playstore/assets/"
fi

echo "[2/5] Applying launcher logo to Android mipmap assets..."
npm run android:apply-logo

echo "[3/5] Syncing Capacitor Android project..."
npm run cap:sync

echo "[4/5] Building Android App Bundle (AAB)..."
(cd android && ./gradlew bundleRelease)

echo "[5/5] Done. AAB location:"
echo "android/app/build/outputs/bundle/release/app-release.aab"
