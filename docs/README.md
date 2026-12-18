# Connectia'm — Documentation

Welcome to the Connectia'm app documentation. This folder collects guides for
developers, integrators, and maintainers working on the application.

Connectia'm is a cross-platform mobile and web application for community
management, built with **Vue 3 + Vite** on the frontend and packaged for
mobile through **Capacitor 7**. It connects to a [Frappe](https://frappeframework.com/)
backend (a custom Frappe app, configured with `VITE_FRAPPE_APP_NAME`)
over HTTP and Socket.IO.

## Index

- [Project Overview](OVERVIEW.md) — what the app does, target users, main features.
- [Architecture](ARCHITECTURE.md) — high-level architecture, folder layout, data flow.
- [Getting Started](GETTING_STARTED.md) — clone, install, configure, run locally.
- [Configuration](CONFIGURATION.md) — environment variables and runtime configuration.
- [Build — Web](BUILD_WEB.md) — building and deploying the web/PWA bundle.
- [Build — Android](BUILD_ANDROID.md) — building, signing, and shipping the Android app.
- [Build — iOS](BUILD_IOS.md) — building, signing, and shipping the iOS app.
- [Backend Integration](BACKEND_INTEGRATION.md) — how the app talks to the Frappe backend.
- [Push Notifications Setup](PUSH_NOTIFICATIONS_SETUP.md) — Firebase / APNs configuration.
- [Avatar Caching](AVATAR_CACHING.md) — multi-layer avatar cache implementation.
- [Internationalization](I18N.md) — supported languages and how to add new ones.
- [Troubleshooting](TROUBLESHOOTING.md) — common issues and fixes.

## Glossary

- **Connectia'm** — the application documented here (web + Android + iOS).
- **Backend app** — the custom Frappe app whose whitelisted methods
  (`<app>.api.*`) the client calls. Its module name is set with
  `VITE_FRAPPE_APP_NAME`.
- **Frappe** — the underlying web framework that hosts the backend app.

## License

This project is released under the [MIT License](../LICENSE).
