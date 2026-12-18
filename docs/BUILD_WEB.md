# Build — Web (PWA / SPA)

The web build produces a static SPA in `dist/` that can be served by any
static host (Nginx, S3 + CloudFront, Netlify, Vercel, Frappe's own
asset server, etc.).

## 1. Install dependencies

```bash
npm install
```

## 2. Configure environment

Create `.env.production` (or pass variables in your CI environment) with
the values appropriate for the target backend. Minimal example:

```bash
VITE_FRAPPE_API_URL=https://frappe.example.com
VITE_FRAPPE_SOCKET_URL=https://frappe.example.com
VITE_FRAPPE_SITE_NAME=frappe.example.com
VITE_FRAPPE_APP_NAME=community_management
VITE_ENABLE_SOCKET=true
VITE_GOOGLE_MAPS_API_KEY=your-key
```

See [Configuration](CONFIGURATION.md) for the complete list.

## 3. Build

```bash
npm run build
```

Output goes to `dist/`:

- `index.html`
- hashed `assets/*.js`, `assets/*.css`
- everything from `public/` is copied as-is.

## 4. Preview locally

```bash
npm run preview
```

Serves the production bundle on http://localhost:4173.

## 5. Deploy

Upload the contents of `dist/` to your static host. The app is a single-
page application — configure your host so that all unknown paths fall
back to `index.html` (so `vue-router` can handle them).

### Example: Nginx

```nginx
server {
    listen 443 ssl http2;
    server_name app.example.org;

    root /var/www/connectiam;
    index index.html;

    location / {
        try_files $uri $uri/ /index.html;
    }

    # Long cache for hashed assets, no-cache for index.html
    location ~* \.(js|css|woff2?|svg|png|jpe?g|webp)$ {
        expires 1y;
        add_header Cache-Control "public, immutable";
    }
    location = /index.html {
        add_header Cache-Control "no-cache, no-store, must-revalidate";
    }
}
```

### CORS / same-origin

The SPA expects the Frappe site to be reachable at `VITE_FRAPPE_API_URL`.
If the SPA and the Frappe site are on **different origins**, configure
CORS on the Frappe site to allow the SPA origin and to send credentials.

The simplest deployment is to host the SPA **on the Frappe site itself**
under `/assets/` or behind the same domain — that avoids CORS entirely.

## Source maps

Source maps are not produced by default. To enable them for staging
builds, set `build.sourcemap: true` in `vite.config.js` or pass
`--sourcemap` to `vite build`.
