# Configuration

All build-time configuration is exposed via [Vite environment
variables](https://vitejs.dev/guide/env-and-mode.html). Anything
prefixed with `VITE_` is **inlined into the client bundle at build
time** — treat them as public, never put real secrets in there.

## Where env vars come from

Vite loads, in order (later files override earlier ones):

1. `.env`
2. `.env.local`
3. `.env.<mode>` (e.g. `.env.development`, `.env.production`)
4. `.env.<mode>.local`
5. Variables already present in the shell environment.

The mode is `development` for `npm run dev` and `production` for
`npm run build`. Override with `--mode <name>` if needed.

A template with every supported variable is committed at the project
root: [`.env.example`](../.env.example). Copy it to `.env` and fill in
the values:

```bash
cp .env.example .env
```

Only `.env.example` is tracked in git. All other `.env*` files are
gitignored.

## Variables

### Backend connection

#### `VITE_FRAPPE_API_URL`
- **Required.** Base URL of the Frappe site hosting the backend app —
  e.g. `https://frappe.example.com`.
- **Used by:** axios base URL, Capacitor `nativeHttp` helper, image
  URL builders for chat/avatars/saved messages, the dev-server proxy
  target, and Socket.IO connection setup.
- **Consumers:** `src/services/api/config.js`,
  `src/services/api/nativeHttp.js`, `src/services/authService.js`,
  `src/services/api/socket.js`, `src/composables/useAvatarCache.js`,
  `src/composables/useAuthenticatedImage.js`,
  `src/composables/useBackgroundImageLoader.js`,
  `src/views/{SavedMessagesView,ChatDetailView}.vue`,
  `src/components/chat/{ChannelMembersPopup,ImagePreviewPopup,ChatMessageItem,AddMembersPopup}.vue`,
  `vite.config.js`.
- **Format:** absolute HTTPS URL, no trailing slash.
- **Example:** `https://frappe.example.com`

#### `VITE_FRAPPE_SITE_NAME`
- **Required.** Frappe site name (host portion only). Sent in the
  Socket.IO handshake so the Frappe socketio server routes events to
  the right site.
- **Used by:** `src/services/api/socket.js`,
  `src/services/api/frappeSocketPlugin.js`.
- **Format:** hostname, no scheme, no trailing slash.
- **Example:** `frappe.example.com`
- **Default if unset:** the hostname the SPA is served from
  (`window.location.hostname`).

#### `VITE_FRAPPE_APP_NAME`
- **Required.** Python module name of the custom Frappe app on the
  backend that exposes the whitelisted API methods. Every custom
  endpoint is built as `/api/method/<VITE_FRAPPE_APP_NAME>.api.<method>`
  by `apiMethod()`.
- **Used by:** `src/services/api/endpoints.js` (and every service/view
  that calls `apiMethod()`).
- **Format:** Frappe app module name (snake_case).
- **Example:** `community_management`
- **Default if unset:** `community_management`.

### Realtime

#### `VITE_ENABLE_SOCKET`
- **Optional.** Gate for the Socket.IO realtime layer. When the value
  is exactly the string `"true"`, document-level event listeners
  attach in production builds. In development (`import.meta.env.DEV`)
  the listeners always attach regardless of this flag.
- **Used by:** `src/composables/useFrappeEventListener.js`,
  `src/composables/useFrappeDocTypeListener.js`.
- **Values:** `true` | `false` (default).
- **Example:** `VITE_ENABLE_SOCKET=true`

> **Naming inconsistency in code.** [src/main.js:48](../src/main.js#L48)
> reads **`VITE_ENABLE_SOCKETS`** (plural — without an env-file
> entry, it's always `undefined`), while every other consumer reads
> **`VITE_ENABLE_SOCKET`** (singular). This looks like a typo and
> should be reconciled. Until then, the gate in `main.js` is always
> falsy.

### Maps

#### `VITE_GOOGLE_MAPS_API_KEY`
- **Optional.** Google Maps JavaScript API key, read by
  [src/utils/googleMaps.js](../src/utils/googleMaps.js). Maps features
  fail to load when it is not set.
- **Format:** Google Maps JavaScript API key.
- **Restriction:** restrict the key by HTTP referrer (web) and bundle
  id / SHA-1 (Android, iOS) in the GCP console — `VITE_*` values ship
  to clients.

### Variables retired / not in use

The following names appear in legacy `.env` files but are not read by
any current source file. They can be removed from your environment
without effect:

- `VITE_FRAPPE_SOCKET_URL` — the socket layer derives its URL from
  `VITE_FRAPPE_API_URL` and `VITE_FRAPPE_SITE_NAME` directly.

## Built-in Vite variables

You may also see these in code; they are provided by Vite and do not
need to be set by you:

- `import.meta.env.DEV` — `true` for `npm run dev`, `false` for
  `npm run build`. Used to gate verbose logging and dev-only socket
  behavior.
- `import.meta.env.PROD` — inverse of `DEV`.
- `import.meta.env.MODE` — the active mode string.

## Complete `.env` example

```bash
# Backend
VITE_FRAPPE_API_URL=https://frappe.example.com
VITE_FRAPPE_SITE_NAME=frappe.example.com
VITE_FRAPPE_APP_NAME=community_management

# Realtime
VITE_ENABLE_SOCKET=true

# Maps
VITE_GOOGLE_MAPS_API_KEY=
```

## Setting variables in CI

`VITE_*` variables are compiled into the bundle at build time. In CI,
either commit a `.env.production` file (without secrets) or export
the variables before running `npm run build`:

```bash
export VITE_FRAPPE_API_URL=https://frappe.example.com
export VITE_FRAPPE_SITE_NAME=frappe.example.com
export VITE_FRAPPE_APP_NAME=community_management
export VITE_ENABLE_SOCKET=true
export VITE_GOOGLE_MAPS_API_KEY=$MAPS_KEY
npm run build
```

Because the values are baked into the bundle, **rebuild and redeploy
whenever any `VITE_*` value changes** — there is no runtime override.

## Capacitor configuration

Native-app configuration is separate from Vite env vars and lives in
[`capacitor.config.json`](../capacitor.config.json):

- `appId` — bundle identifier / Android application id.
  Default: `com.example.connectiam`.
- `appName` — display name. Default: `Connectia'm`.
- `webDir` — directory to copy to native projects. Must match Vite's
  build output (`dist`).
- `server.allowNavigation` — host allow-list for in-app navigation.
- `plugins.*` — per-plugin configuration (StatusBar, Keyboard,
  PushNotifications, App deep-links, Filesystem).

When changing `appId`, also update:

- `android/app/build.gradle` (`namespace` and `applicationId`)
- `android/app/src/main/res/values/strings.xml`
  (`custom_url_scheme`, app name, etc.)
- `android/app/google-services.json` (regenerate from Firebase)
- iOS bundle identifier in Xcode (target → General → Bundle Identifier)
- `ios/App/App/GoogleService-Info.plist`

## Development proxies

`vite.config.js` sets up dev-server proxies so the SPA can call the
backend without CORS issues. The proxy target is `VITE_FRAPPE_API_URL`:

| Path prefix       | Target                  | Notes                          |
|-------------------|-------------------------|--------------------------------|
| `^/api`           | `VITE_FRAPPE_API_URL`   | All Frappe API calls.          |
| `^/private/files` | `VITE_FRAPPE_API_URL`   | Private file downloads.        |
| `^/socket.io`     | `VITE_FRAPPE_API_URL`   | WebSocket upgrade enabled.     |

In production builds and on native, requests go directly to
`VITE_FRAPPE_API_URL` over HTTPS — there is no proxy.

## Native HTTP

`@capacitor/core` ships `CapacitorHttp` (enabled in
`capacitor.config.json`). The helper `src/services/api/nativeHttp.js`
prefers the native HTTP client on iOS/Android to avoid WebView CORS
quirks; on the web it falls back to axios.
