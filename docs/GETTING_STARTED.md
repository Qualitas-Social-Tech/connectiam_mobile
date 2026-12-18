# Getting Started

This guide walks through cloning the repository, installing dependencies,
configuring the environment, and running Connectia'm locally.

## Prerequisites

- **Node.js** ≥ 20 (LTS recommended) and **npm** ≥ 10.
- **Git**.
- For mobile builds:
  - **Android Studio** (Hedgehog or newer) with Android SDK 35 installed,
    plus a JDK 17+.
  - **Xcode** 15+ on macOS, with command-line tools, plus
    **CocoaPods** (`sudo gem install cocoapods`).
- A reachable Frappe site running a backend app that implements the
  API described in [Backend Integration](BACKEND_INTEGRATION.md).

## 1. Clone & install

```bash
git clone <your-repo-url> connectiam
cd connectiam
npm install
```

## 2. Configure environment

Create a `.env` file at the project root. The minimal set:

```bash
VITE_FRAPPE_API_URL=https://frappe.example.com
VITE_FRAPPE_SOCKET_URL=https://frappe.example.com
VITE_FRAPPE_SITE_NAME=frappe.example.com
VITE_FRAPPE_APP_NAME=community_management
VITE_ENABLE_SOCKET=true
VITE_GOOGLE_MAPS_API_KEY=your-google-maps-key
```

See [Configuration](CONFIGURATION.md) for the full list and what each value does.

## 3. Run the web app

```bash
npm run dev
```

Vite serves the SPA on http://localhost:3000 with proxies for `/api`,
`/private/files`, and `/socket.io` pointing at `VITE_FRAPPE_API_URL`.

## 4. Run on Android (development)

```bash
npm run build
npx cap sync android
npx cap open android   # opens Android Studio
```

In Android Studio, choose a connected device or emulator (API 23+) and
press **Run**. See [Build — Android](BUILD_ANDROID.md) for release builds.

## 5. Run on iOS (development, macOS only)

```bash
npm run build
npx cap sync ios
cd ios/App && pod install && cd ../..
npx cap open ios       # opens Xcode
```

In Xcode, select a simulator or device and press **Run**. See
[Build — iOS](BUILD_IOS.md) for release builds.

## Useful npm scripts

| Script           | Purpose                                    |
|------------------|--------------------------------------------|
| `npm run dev`    | Start Vite dev server with API proxies.    |
| `npm run build`  | Produce a production bundle in `dist/`.    |
| `npm run preview`| Serve the production bundle locally.       |

## Common follow-ups

- After installing or updating native plugins, **always run
  `npx cap sync`** so the native projects pick up the changes.
- After every `npm run build`, run `npx cap sync` to refresh the
  bundled web assets in the Android and iOS projects.
- For push notifications, follow [Push Notifications Setup](PUSH_NOTIFICATIONS_SETUP.md).
