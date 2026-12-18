# Build — Android

## Prerequisites

- **Android Studio** (Hedgehog or newer).
- **Android SDK 35** installed (compileSdk/targetSdk = 35; minSdk = 23).
- **JDK 17+**.
- A `google-services.json` provisioned for the target Firebase project,
  placed at `android/app/google-services.json` (required for push
  notifications). Without it, the build still succeeds but FCM is
  disabled — see [PUSH_NOTIFICATIONS_SETUP.md](PUSH_NOTIFICATIONS_SETUP.md).

## Project metadata

These values live in `android/app/build.gradle`:

| Field            | Value                              |
|------------------|------------------------------------|
| `namespace`      | `com.example.connectiam`      |
| `applicationId`  | `com.example.connectiam`      |
| `versionCode`    | integer, bump on every release     |
| `versionName`    | semver string (e.g. `1.7`)         |
| `compileSdk`     | 35 (from `variables.gradle`)       |
| `minSdk`         | 23 (from `variables.gradle`)       |
| `targetSdk`      | 35 (from `variables.gradle`)       |

When you bump the version, update both `versionCode` and `versionName`.

## Build steps

### 1. Build the web bundle

```bash
npm run build
```

### 2. Sync into the Android project

```bash
npx cap sync android
```

This copies `dist/` into `android/app/src/main/assets/public/` and
updates plugin native registrations.

### 3. Open in Android Studio

```bash
npx cap open android
```

Or run Gradle directly from the command line.

### Debug APK

```bash
cd android
./gradlew assembleDebug
# Output: android/app/build/outputs/apk/debug/app-debug.apk
```

### Release AAB (Play Store)

```bash
cd android
./gradlew bundleRelease
# Output: android/app/build/outputs/bundle/release/app-release.aab
```

The release build expects a signing config. Configure it in
`~/.gradle/gradle.properties` (preferred over checking secrets in):

```properties
CONNECTIAM_KEYSTORE_FILE=/absolute/path/to/keystore.jks
CONNECTIAM_KEYSTORE_PASSWORD=...
CONNECTIAM_KEY_ALIAS=...
CONNECTIAM_KEY_PASSWORD=...
```

Then add a `signingConfigs.release { ... }` block to
`android/app/build.gradle` and reference it from `buildTypes.release`.

### Release APK (sideload / non-Play distribution)

```bash
cd android
./gradlew assembleRelease
# Output: android/app/build/outputs/apk/release/app-release.apk
```

## Renaming / rebranding

If you ship under a different `applicationId` than the default
`com.example.connectiam`:

1. Update `applicationId` and `namespace` in `android/app/build.gradle`.
2. Update `appId` in `capacitor.config.json`.
3. Update `android/app/src/main/res/values/strings.xml` —
   `app_name`, `title_activity_main`, `package_name`, `custom_url_scheme`.
4. Regenerate `google-services.json` from Firebase for the new package
   name and replace the file under `android/app/`.
5. Run `npx cap sync android`.

## Icons & splash

Icons and splash screens are generated with `@capacitor/assets`:

```bash
npm install -D @capacitor/assets   # already in devDependencies
npx capacitor-assets generate --android
```

First add your own master assets in an `assets/` directory at the
project root (`assets/icon.png`, `assets/splash.png`).

## Push notifications

See the [Push Notifications Setup](PUSH_NOTIFICATIONS_SETUP.md) guide.

## Troubleshooting

- **`google-services.json not found`** — push notifications won't work
  but the build still succeeds. Add the file or accept the warning.
- **`Cleartext HTTP traffic … not permitted`** — ensure
  `android.allowMixedContent` is `true` in `capacitor.config.json` (it
  already is) and that your test server uses HTTPS in production.
- **`SDK location not found`** — set `ANDROID_HOME` or create
  `android/local.properties` with `sdk.dir=/path/to/Android/Sdk`.
