# Troubleshooting

## Web / Vite

**`npm run dev` proxies fail with `ECONNREFUSED`.**
The dev server proxies `/api`, `/private/files`, and `/socket.io` to
`VITE_FRAPPE_API_URL`. Make sure that variable is set and the target
site is reachable from your machine.

**CORS errors after deploying to a different origin.**
The simplest fix is to host the SPA on the same origin as the Frappe
site. Otherwise, configure CORS on Frappe (`allow_cors` in
`site_config.json`) and ensure axios sends credentials where required.

**Stale assets after deploy.**
The `dist/` filenames are content-hashed, but `index.html` is not. If
your CDN caches `index.html`, set `Cache-Control: no-cache` for it
(see [BUILD_WEB.md](BUILD_WEB.md)).

## Capacitor

**Native plugin not registered.**
After installing or upgrading a Capacitor plugin, run
`npx cap sync` (and `pod install` for iOS). Restart the app.

**`webDir` mismatch.**
`capacitor.config.json` must point at `dist/` (Vite's output).

## Android

**`google-services.json not found, google-services plugin not applied.
Push Notifications won't work`** — informational. Place the file under
`android/app/google-services.json` if you need FCM.

**Build fails with `SDK location not found`.**
Set `ANDROID_HOME` in your shell, or create
`android/local.properties`:

```
sdk.dir=/Users/<you>/Library/Android/sdk
```

**App can't reach the dev backend.**
The Android emulator can't see `localhost` on your host machine. Use
`10.0.2.2` (emulator → host loopback) or expose the backend on your
LAN address.

## iOS

**`No such module 'Capacitor'`.**
You opened `App.xcodeproj` instead of `App.xcworkspace`. Close it and
open the workspace.

**Pods out of sync after Capacitor upgrade.**
```bash
cd ios/App
pod repo update
pod install
```

**Push token never delivered.**
- The **Push Notifications** capability must be enabled on the App target.
- Build and provisioning profile must include push entitlements.
- The APNs key must be uploaded to Firebase (see
  [PUSH_NOTIFICATIONS_SETUP.md](PUSH_NOTIFICATIONS_SETUP.md)).
- Push tokens are not delivered on the iOS Simulator unless you're on
  iOS 16+ with a paired Mac signed into iCloud.

## Backend / API

**Login returns 401.**
- Verify the user exists on the Frappe site and has the right role.
- Check the SPA origin is allowed (CORS / cookie domain).
- For phone login, confirm the SMS gateway is configured on Frappe.

**`<app>.api.* is not whitelisted`.**
The Frappe app is not installed on the target site, the API method is
not exposed via `@frappe.whitelist()`, or `VITE_FRAPPE_APP_NAME` does
not match the app's module name. Check the variable, install the app,
and restart the Frappe site.

**Socket connection drops constantly.**
- Ensure `VITE_FRAPPE_SOCKET_URL` matches the public host (with
  HTTPS).
- Verify the Frappe socketio service is running (`bench start`
  includes it in dev).
- Some corporate proxies break long-lived WebSockets — try
  disabling them or set `VITE_ENABLE_SOCKET=false` to confirm.

## Push notifications

See [PUSH_NOTIFICATIONS_SETUP.md](PUSH_NOTIFICATIONS_SETUP.md) for the
full setup checklist.
