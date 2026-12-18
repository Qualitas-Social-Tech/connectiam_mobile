# Architecture

## High-level architecture

```
+----------------------------+         HTTPS / WSS         +----------------------------+
|   Connectia'm client       |  <----------------------->  |   Frappe site              |
|   (Vue 3 SPA / Capacitor)  |     /api/method/...         |   custom backend app       |
|                            |     /socket.io              |   (VITE_FRAPPE_APP_NAME)   |
|                            |                             |                            |
+----------------------------+                             +----------------------------+
        |        |
        |        +---- FCM (Android) / APNs (iOS) push notifications
        |
        +---- IndexedDB (avatar cache, etc.) and in-memory cache
```

A single Vue 3 codebase is bundled by Vite into `dist/`. The same `dist/`
directory is consumed by Capacitor and copied into the Android and iOS
projects via `npx cap sync`.

## Folder layout

```
.
├── android/                    # Capacitor-generated Android project (Gradle)
├── ios/                        # Capacitor-generated iOS project (Xcode + Pods)
├── public/                     # Static assets copied verbatim into dist/
├── src/
│   ├── App.vue                 # Root component
│   ├── main.js                 # App entry; plugins, i18n, router, global cleanups
│   ├── style.css               # Tailwind entry point
│   ├── components/             # Reusable UI components
│   │   ├── acl/                # Access-control wrappers
│   │   ├── chat/               # Chat-specific components
│   │   └── common/             # Shared primitives
│   ├── composables/            # Vue composition functions (useXxx.js / .ts)
│   ├── i18n/                   # vue-i18n locale messages
│   ├── policies/               # Permission / UI policies
│   ├── router/                 # vue-router routes
│   ├── services/               # Network and domain services
│   │   ├── api/                # axios + socket.io plumbing
│   │   ├── activityService.js
│   │   ├── authService.js
│   │   ├── beneficiaryService.js
│   │   ├── communityAgentService.js
│   │   ├── hobbyService.js
│   │   ├── municipalityService.js
│   │   ├── phoneLoginService.js
│   │   ├── surveyService.js
│   │   ├── userService.js
│   │   └── volunteerService.js
│   ├── utils/                  # Pure helpers
│   └── views/                  # Route-level page components
├── docs/                       # This documentation
├── capacitor.config.json       # Capacitor configuration
├── vite.config.js              # Vite build/dev configuration
├── tailwind.config.js          # Tailwind theme & purge configuration
├── postcss.config.js           # PostCSS pipeline
├── package.json
└── LICENSE
```

## Data flow

1. **HTTP requests** go through axios instances configured in
   [`src/services/api/`](../src/services/api/). On native platforms the
   `CapacitorHttp` plugin can be used (see `nativeHttp.js`) to bypass the
   WebView's CORS restrictions.
2. **Realtime updates** go through Socket.IO; the client connects to
   `VITE_FRAPPE_SOCKET_URL` and listens for Frappe document events
   (`useFrappeEventListener`, `useFrappeDocTypeListener`,
   `useFrappeSocket`, `useChannels`, `useChannelUpdates`,
   `useChatMessages`).
3. **Authentication state** is owned by `authService.js`, which calls
   `/api/method/<app>.api.boot_api.get_boot` to hydrate the
   session.
4. **Caching** is handled per-domain. The avatar cache is described in
   [Avatar Caching](AVATAR_CACHING.md).
5. **Routing** is centralized in `src/router/index.js`; route guards
   enforce auth and ACL policies (`src/policies/`).

## Native integration (Capacitor)

- Configuration: [`capacitor.config.json`](../capacitor.config.json).
  - `appId`: `com.example.connectiam`
  - `appName`: `Connectia'm`
  - `webDir`: `dist`
  - Plugins enabled: `CapacitorHttp`, `StatusBar`, `Keyboard`,
    `PushNotifications`, `App` (deep links), `Filesystem`.
- The Android project uses `compileSdk 35` and `minSdk 23`. For push
  notifications, add your own Firebase `google-services.json`.
- The iOS project uses CocoaPods (`ios/App/Podfile`). For push
  notifications, add your own Firebase `GoogleService-Info.plist`.

## Build pipeline

```
Source → vite build → dist/ → npx cap sync → android/ + ios/ → native build
```

See platform build guides for detailed steps:

- [Web](BUILD_WEB.md)
- [Android](BUILD_ANDROID.md)
- [iOS](BUILD_IOS.md)
