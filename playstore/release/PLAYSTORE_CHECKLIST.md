# Play Store Release Checklist

## 1) App Signing
- Create or locate your release keystore
- Configure `android/key.properties` from `playstore/release/key.properties.example`
- Ensure release signing is wired in `android/app/build.gradle`

## 2) Build Artifacts
- Run `npm run playstore:build`
- Confirm output exists: `android/app/build/outputs/bundle/release/app-release.aab`

## 3) Play Console Setup
- App package name: `com.neonsnakerush.game`
- Upload app icon (512x512)
- Upload feature graphic (1024x500)
- Add at least 2 phone screenshots
- Fill short/full descriptions from `playstore/metadata/store-listing.en-US.md`

## 4) Policy & Safety
- Provide privacy policy URL
- Complete Data Safety form (ads, local storage, purchases)
- Complete content rating questionnaire
- Verify age group and target audience

## 5) Testing Before Production
- Internal testing track upload
- Verify install/update works
- Verify ad placements and purchase flow
- Verify level unlock, daily reward, and save persistence

## 6) Production Rollout
- Start staged rollout (recommended 10-20%)
- Monitor crashes/ANRs and conversion metrics
- Ramp to 100% after stable results
