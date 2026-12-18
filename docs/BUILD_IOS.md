# Build — iOS

iOS builds require **macOS** with a recent Xcode and a paid Apple
Developer account (for distribution).

## Prerequisites

- **macOS** with **Xcode 15+** and the matching Command Line Tools.
- **CocoaPods** (`sudo gem install cocoapods`) or `brew install cocoapods`.
- An Apple Developer team for code signing.
- A `GoogleService-Info.plist` from the target Firebase project, placed
  at `ios/App/App/GoogleService-Info.plist` (required for push
  notifications).

## Project metadata

These values live in `ios/App/App.xcodeproj/project.pbxproj` (edit via
Xcode's **General** tab on the App target):

| Field                       | Default                              |
|-----------------------------|--------------------------------------|
| Bundle Identifier           | `com.example.connectiam`        |
| `MARKETING_VERSION`         | semver string (e.g. `1.6`)           |
| `CURRENT_PROJECT_VERSION`   | build number (integer)               |
| Deployment target           | matches Capacitor 7 minimum (iOS 14+)|

Bump both `MARKETING_VERSION` and `CURRENT_PROJECT_VERSION` on every
release.

## Build steps

### 1. Build the web bundle

```bash
npm run build
```

### 2. Sync into the iOS project

```bash
npx cap sync ios
```

This copies `dist/` into `ios/App/App/public/` and refreshes plugin
podspecs.

### 3. Install pods

```bash
cd ios/App
pod install
cd ../..
```

### 4. Open in Xcode

```bash
npx cap open ios
```

This opens `ios/App/App.xcworkspace`. **Always open the workspace, not
the project** — pods are linked through the workspace.

### Run on a simulator

In Xcode: select a simulator in the run-destination dropdown, then
**Product → Run** (`⌘R`).

### Run on a device

1. Connect the device.
2. Select the device in the run-destination dropdown.
3. Set the development team under **Signing & Capabilities** on the
   App target.
4. Trust the development certificate on the device the first time.
5. **Product → Run**.

### Archive for distribution

1. Set the run destination to **Any iOS Device (arm64)**.
2. **Product → Archive**.
3. In **Window → Organizer → Archives**, choose **Distribute App** and
   pick **App Store Connect** (TestFlight / App Store) or **Ad Hoc**.

## Capabilities

Configured under **Signing & Capabilities** on the App target:

- **Push Notifications** — required for FCM/APNs.
- **Background Modes** — *Remote notifications* enabled for silent push.
- **Associated Domains** — needed if you wire up Universal Links.

## Renaming / rebranding

If you ship under a different bundle identifier than the default
`com.example.connectiam`:

1. Update **Bundle Identifier** in Xcode (target → General).
2. Update `appId` in `capacitor.config.json`.
3. Replace `ios/App/App/GoogleService-Info.plist` with one generated for
   the new bundle id.
4. Run `npx cap sync ios && cd ios/App && pod install`.

## Icons & splash

```bash
npx capacitor-assets generate --ios
```

First add your own master assets as `assets/icon.png` /
`assets/splash.png` at the project root.

## Push notifications

See [Push Notifications Setup](PUSH_NOTIFICATIONS_SETUP.md) for APNs
keys and Firebase wiring.

## Troubleshooting

- **`Sandbox: rsync(...) deny file-write-create`** — close Xcode, run
  `pod deintegrate && pod install`, reopen the workspace.
- **`No such module 'Capacitor'`** — you opened the `.xcodeproj`
  instead of the `.xcworkspace`. Close it and open the workspace.
- **Pod install errors after upgrading Capacitor** —
  `cd ios/App && pod repo update && pod install`.
- **Push token never arrives** — verify the **Push Notifications**
  capability is enabled, the APNs key is uploaded to Firebase, and the
  app was built with a provisioning profile that includes push.
