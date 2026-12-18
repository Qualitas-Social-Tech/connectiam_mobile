# Connectia'm

> **This project is not maintained.** It is published as-is, for
> reference. Issues and pull requests won't be reviewed.

Cross-platform community-management application built with **Vue 3 +
Vite** and shipped to the web, Android, and iOS through **Capacitor 7**.
The app is a client for a [Frappe](https://frappeframework.com/) site
running a custom Frappe app that exposes the API described in
[Backend Integration](docs/BACKEND_INTEGRATION.md).

## Quick start

```bash
npm install
cp .env.example .env   # then fill in values for your backend
npm run dev
```

Open http://localhost:3000.

## Documentation

Full developer documentation lives in [`docs/`](docs/):

- [Overview](docs/OVERVIEW.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Getting Started](docs/GETTING_STARTED.md)
- [Configuration](docs/CONFIGURATION.md)
- [Build — Web](docs/BUILD_WEB.md)
- [Build — Android](docs/BUILD_ANDROID.md)
- [Build — iOS](docs/BUILD_IOS.md)
- [Backend Integration](docs/BACKEND_INTEGRATION.md)
- [Push Notifications Setup](docs/PUSH_NOTIFICATIONS_SETUP.md)
- [Avatar Caching](docs/AVATAR_CACHING.md)
- [Internationalization](docs/I18N.md)
- [Troubleshooting](docs/TROUBLESHOOTING.md)

## Known limitations

Chat is built on [Raven](https://github.com/The-Commit-Company/raven)'s
API (`raven.api.*`). Raven is licensed under AGPL-3.0, so code derived
from Raven's own client implementation was removed before this project
was released under MIT. As a result:

- **Online status is incomplete.** The app doesn't report the user's own
  presence, and doesn't load who is online when it starts. It only shows
  presence changes that happen while it is open.
- **Unread counts are less precise.** A single channel's count is no
  longer updated in real time or cleared while you are viewing that
  channel; counts change only when the whole list refreshes.
- **No realtime connection health check.** The periodic check that
  reconnected the socket was removed; Socket.IO's own automatic
  reconnection still applies.
- **No qualitative interview screen.** It was removed from this
  release.
- **Scroll position isn't kept when loading older messages.** The
  chat view jumps after older messages load.
- **Poll results don't show percentages.** After voting, a poll lists
  its options and the total vote count, but not each option's share of
  the votes or which option you picked.

## License

Released under the [MIT License](LICENSE). Code adapted from other
open-source projects is credited in
[THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
