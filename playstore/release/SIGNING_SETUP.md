# Android Release Signing Setup

## 1) Create Keystore (one time)

```bash
keytool -genkeypair -v -keystore release-keystore.jks -alias release -keyalg RSA -keysize 2048 -validity 10000
```

## 2) Place Files

- Put keystore at `android/keystore/release-keystore.jks`
- Copy `playstore/release/key.properties.example` to `android/key.properties`
- Update passwords and alias in `android/key.properties`

## 3) Build Release AAB

```bash
npm run playstore:build
```

Result:
- `android/app/build/outputs/bundle/release/app-release.aab`

## Notes

- Never commit the real keystore or real `android/key.properties`
- Keep a secure backup of your keystore, you cannot update the same app without it
