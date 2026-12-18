# Project Overview

**Connectia'm** is a community-management application aimed at social organizations
and cooperatives that work with beneficiaries, volunteers, and community agents.
It provides tools for activity planning, beneficiary follow-up, surveys,
and team chat.

The app ships as:

- a **Vue 3** web application (Vite-bundled SPA), and
- native **Android** and **iOS** applications wrapped with **Capacitor 7**.

The same codebase produces all three artifacts.

## Main features

- **Authentication** — email/password and phone-based (SMS magic link) login.
- **Beneficiaries** — directory, profile details, surveys.
- **Volunteers & Community Agents** — directory and profile screens.
- **Activities** — listing, filters by type, scheduling, attendance management,
  candidate participants, blueprints, and creation from blueprints.
- **Calendar** — per-beneficiary and current-user calendar events.
- **Surveys** — assigned surveys, survey details, and response flow.
- **Chat** — channels, direct messages, message search, saved messages,
  channel info, member management; built on Socket.IO.
- **Push Notifications** — Firebase Cloud Messaging on Android, APNs on iOS.
- **Internationalization** — Catalan, Spanish, English (extensible).
- **Avatar Caching** — in-memory + IndexedDB cache with LRU eviction.

## Target backend

The app connects to a Frappe site that runs a custom Frappe app, whose
module name is set with `VITE_FRAPPE_APP_NAME`. All custom API endpoints
live under `/api/method/<app>.api.*`. See
[Backend Integration](BACKEND_INTEGRATION.md) for details.

## Tech stack

| Layer            | Technology                                |
|------------------|-------------------------------------------|
| Framework        | Vue 3 (`<script setup>` SFCs)             |
| Bundler          | Vite 6                                    |
| Routing          | vue-router 4                              |
| State / hooks    | Composition API, `@vueuse/core`           |
| Styling          | Tailwind CSS 3 + PostCSS                  |
| HTTP             | axios                                     |
| Realtime         | socket.io-client                          |
| Native wrapper   | Capacitor 7 (Android & iOS)               |
| Push             | `@capacitor/push-notifications` + Firebase|
| i18n             | vue-i18n 9                                |
| Icons            | `@heroicons/vue`, `flag-icons`            |
| Search           | fuse.js                                   |
| Sanitization     | DOMPurify                                 |
| Date utilities   | date-fns                                  |
